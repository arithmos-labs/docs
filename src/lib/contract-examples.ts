export type ContractExample = {
  id: string;
  title: string;
  filename: string;
  description: string;
  code: string;
};

export const contractExamples: ContractExample[] = [
  {
    id: "quorum",
    title: "Shared 2-of-3 EIP-712 quorum",
    filename: "AttestorQuorum.sol",
    description:
      "Both destination claims and source releases recover signatures from the same three configured attestor addresses. Signatures must be unique and sorted by signer address.",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

abstract contract AttestorQuorum is EIP712 {
    mapping(address => bool) public isAttestor;
    uint8 public constant QUORUM = 2;
    uint8 public constant SIGNER_COUNT = 3;

    error InvalidAttestors();
    error InvalidQuorum();

    constructor(address[3] memory signers, string memory domainName)
        EIP712(domainName, "1")
    {
        for (uint256 i; i < SIGNER_COUNT; ++i) {
            address signer = signers[i];
            if (signer == address(0) || isAttestor[signer]) {
                revert InvalidAttestors();
            }
            isAttestor[signer] = true;
        }
    }

    function _verifyQuorum(
        bytes32 structHash,
        bytes[] calldata signatures
    ) internal view {
        if (signatures.length < QUORUM || signatures.length > SIGNER_COUNT) {
            revert InvalidQuorum();
        }

        bytes32 digest = _hashTypedDataV4(structHash);
        address previousSigner;

        for (uint256 i; i < signatures.length; ++i) {
            address signer = ECDSA.recover(digest, signatures[i]);
            if (!isAttestor[signer]) revert InvalidQuorum();
            if (uint160(signer) <= uint160(previousSigner)) {
                revert InvalidQuorum();
            }
            previousSigner = signer;
        }
    }
}`,
  },
  {
    id: "source-vault",
    title: "EVM source escrow",
    filename: "EvmSourceVault.sol",
    description:
      "The source contract derives its source Chain ID from block.chainid. It locks exact ERC-20 amounts and releases them only for a destination Unshield request signed by the configured quorum.",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AttestorQuorum} from "./AttestorQuorum.sol";

contract EvmSourceVault is AttestorQuorum, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable sourceToken;
    uint256 public immutable destinationChainId;
    address public immutable routeConfigurator;

    address public destinationGateway;
    uint256 public nextShieldNonce;
    uint256 public lockedTotal;

    mapping(bytes32 => bool) public releasedRequest;
    mapping(uint256 => bool) public releasedUnshieldNonce;

    bytes32 private constant UNSHIELD_TYPEHASH = keccak256(
        "Unshield(bytes32 requestId,uint256 sourceChainId,address sourceVault,"
        "address sourceToken,uint256 destinationChainId,address destinationGateway,"
        "address recipient,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    error InvalidRoute();
    error InvalidAmount();
    error InvalidRecipient();
    error InvalidProof();
    error ExpiredProof();
    error RouteAlreadyLinked();
    error NotRouteConfigurator();
    error DuplicateRequest();
    error DuplicateNonce();
    error InsufficientLockedBalance();
    error UnsupportedTokenBehavior();

    event DestinationGatewayLinked(address indexed gateway);
    event ShieldLocked(
        bytes32 indexed messageId,
        uint256 indexed sourceChainId,
        address indexed sourceToken,
        address sourceVault,
        address sender,
        address destinationVault,
        uint256 amount,
        uint256 nonce,
        uint256 destinationChainId,
        address destinationGateway
    );
    event UnshieldReleased(
        bytes32 indexed requestId,
        uint256 indexed nonce,
        address indexed recipient,
        uint256 amount
    );

    constructor(
        IERC20 token,
        uint256 arithmosChainId,
        address[3] memory signers
    ) AttestorQuorum(signers, "ArithmosEvmBridgeSource") {
        if (address(token).code.length == 0 || arithmosChainId == 0) {
            revert InvalidRoute();
        }
        sourceToken = token;
        destinationChainId = arithmosChainId;
        routeConfigurator = msg.sender;
    }

    function linkDestinationGateway(address gateway) external {
        if (msg.sender != routeConfigurator) revert NotRouteConfigurator();
        if (destinationGateway != address(0)) revert RouteAlreadyLinked();
        if (gateway == address(0)) revert InvalidRoute();

        destinationGateway = gateway;
        emit DestinationGatewayLinked(gateway);
    }

    function shield(address destinationVault, uint256 amount)
        external
        nonReentrant
        returns (bytes32 messageId)
    {
        address gateway = destinationGateway;
        if (gateway == address(0) || destinationVault == address(0)) {
            revert InvalidRoute();
        }
        if (amount == 0) revert InvalidAmount();

        uint256 balanceBefore = sourceToken.balanceOf(address(this));
        sourceToken.safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = sourceToken.balanceOf(address(this)) - balanceBefore;
        if (received != amount) revert UnsupportedTokenBehavior();

        uint256 nonce = nextShieldNonce++;
        uint256 sourceChainId = block.chainid;
        messageId = keccak256(
            abi.encode(
                sourceChainId,
                address(this),
                nonce,
                destinationChainId,
                gateway
            )
        );

        lockedTotal += amount;
        emit ShieldLocked(
            messageId,
            sourceChainId,
            address(sourceToken),
            address(this),
            msg.sender,
            destinationVault,
            amount,
            nonce,
            destinationChainId,
            gateway
        );
    }

    function releaseUnshield(
        bytes32 requestId,
        address recipient,
        uint256 amount,
        uint256 nonce,
        uint256 deadline,
        bytes[] calldata signatures
    ) external nonReentrant {
        if (
            destinationGateway == address(0)
                || requestId == bytes32(0)
                || amount == 0
        ) revert InvalidProof();
        if (recipient == address(0)) revert InvalidRecipient();
        if (block.timestamp > deadline) revert ExpiredProof();
        if (releasedRequest[requestId]) revert DuplicateRequest();
        if (releasedUnshieldNonce[nonce]) revert DuplicateNonce();
        if (amount > lockedTotal) revert InsufficientLockedBalance();

        bytes32 structHash = keccak256(
            abi.encode(
                UNSHIELD_TYPEHASH,
                requestId,
                block.chainid,
                address(this),
                address(sourceToken),
                destinationChainId,
                destinationGateway,
                recipient,
                amount,
                nonce,
                deadline
            )
        );
        _verifyQuorum(structHash, signatures);

        releasedRequest[requestId] = true;
        releasedUnshieldNonce[nonce] = true;
        lockedTotal -= amount;

        sourceToken.safeTransfer(recipient, amount);
        emit UnshieldReleased(requestId, nonce, recipient, amount);
    }
}`,
  },
  {
    id: "mirror-token",
    title: "Arithmos route mirror token",
    filename: "ArithmosRouteMirror.sol",
    description:
      "Only the route gateway can mint or burn, and mint/burn destinations must be authorized Arithmos vaults. Transfers stay between authorized vault contracts.",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

interface IAuthorizedVaultRegistry {
    function isAuthorizedVault(address account) external view returns (bool);
}

contract ArithmosRouteMirror is ERC20 {
    address public immutable gateway;
    IAuthorizedVaultRegistry public immutable vaultRegistry;

    error OnlyGateway();
    error UnauthorizedVault();

    constructor(
        string memory name_,
        string memory symbol_,
        address gateway_,
        IAuthorizedVaultRegistry registry_
    ) ERC20(name_, symbol_) {
        require(gateway_ != address(0), "zero gateway");
        require(address(registry_).code.length != 0, "invalid registry");
        gateway = gateway_;
        vaultRegistry = registry_;
    }

    function mintToVault(address vault, uint256 amount) external {
        if (msg.sender != gateway) revert OnlyGateway();
        if (!vaultRegistry.isAuthorizedVault(vault)) revert UnauthorizedVault();
        _mint(vault, amount);
    }

    function burnFromVault(address vault, uint256 amount) external {
        if (msg.sender != gateway) revert OnlyGateway();
        if (!vaultRegistry.isAuthorizedVault(vault)) revert UnauthorizedVault();
        _burn(vault, amount);
    }

    function _update(address from, address to, uint256 amount)
        internal
        override
    {
        if (from != address(0) && !vaultRegistry.isAuthorizedVault(from)) {
            revert UnauthorizedVault();
        }
        if (to != address(0) && !vaultRegistry.isAuthorizedVault(to)) {
            revert UnauthorizedVault();
        }
        super._update(from, to, amount);
    }
}`,
  },
  {
    id: "destination-gateway",
    title: "Arithmos receiver and Unshield request gateway",
    filename: "ArithmosEvmReceiver.sol",
    description:
      "Configure sourceChainId_ with the decimal value returned by eth_chainId for the selected EVM source. The source escrow independently emits block.chainid, and this receiver rejects proofs whose route fields do not match.",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AttestorQuorum} from "./AttestorQuorum.sol";

interface IArithmosRouteMirror {
    function mintToVault(address vault, uint256 amount) external;
    function burnFromVault(address vault, uint256 amount) external;
}

interface IUserVaultRegistry {
    function isAuthorizedVault(address account) external view returns (bool);
}

contract ArithmosEvmReceiver is AttestorQuorum {
    struct ShieldProof {
        bytes32 messageId;
        uint256 sourceChainId;
        address sourceVault;
        address sourceToken;
        address sender;
        address destinationVault;
        uint256 amount;
        uint256 nonce;
        uint256 destinationChainId;
        address destinationGateway;
        uint256 deadline;
    }

    uint256 public immutable sourceChainId;
    address public immutable sourceVault;
    address public immutable sourceToken;
    IUserVaultRegistry public immutable vaultRegistry;
    address public immutable routeConfigurator;

    IArithmosRouteMirror public mirrorToken;
    uint256 public nextUnshieldNonce;
    mapping(bytes32 => bool) public processedMessages;

    bytes32 private constant SHIELD_TYPEHASH = keccak256(
        "Shield(bytes32 messageId,uint256 sourceChainId,address sourceVault,"
        "address sourceToken,address sender,address destinationVault,"
        "uint256 amount,uint256 nonce,uint256 destinationChainId,"
        "address destinationGateway,uint256 deadline)"
    );

    error InvalidRoute();
    error InvalidProof();
    error ExpiredProof();
    error DuplicateMessage();
    error UnauthorizedVault();
    error RouteAlreadyLinked();
    error NotRouteConfigurator();
    error InvalidAmount();
    error InvalidRecipient();

    event MirrorTokenLinked(address indexed token);
    event ShieldClaimed(
        bytes32 indexed messageId,
        address indexed destinationVault,
        uint256 amount
    );
    event UnshieldRequested(
        bytes32 indexed requestId,
        uint256 indexed sourceChainId,
        address indexed sourceVault,
        address sourceToken,
        address destinationVault,
        address sourceRecipient,
        uint256 amount,
        uint256 nonce,
        uint256 destinationChainId,
        address destinationGateway
    );

    constructor(
        uint256 sourceChainId_,
        address sourceVault_,
        address sourceToken_,
        IUserVaultRegistry registry_,
        address[3] memory signers
    ) AttestorQuorum(signers, "ArithmosEvmBridgeDestination") {
        if (
            sourceChainId_ == 0
                || sourceVault_ == address(0)
                || sourceToken_ == address(0)
                || address(registry_).code.length == 0
        ) revert InvalidRoute();

        sourceChainId = sourceChainId_;
        sourceVault = sourceVault_;
        sourceToken = sourceToken_;
        vaultRegistry = registry_;
        routeConfigurator = msg.sender;
    }

    function linkMirrorToken(IArithmosRouteMirror token) external {
        if (msg.sender != routeConfigurator) revert NotRouteConfigurator();
        if (address(mirrorToken) != address(0)) revert RouteAlreadyLinked();
        if (address(token).code.length == 0) revert InvalidRoute();

        mirrorToken = token;
        emit MirrorTokenLinked(address(token));
    }

    function claimShield(
        ShieldProof calldata proof,
        bytes[] calldata signatures
    ) external {
        if (address(mirrorToken) == address(0)) revert InvalidRoute();
        if (
            proof.messageId == bytes32(0)
                || proof.sourceChainId != sourceChainId
                || proof.sourceVault != sourceVault
                || proof.sourceToken != sourceToken
                || proof.destinationChainId != block.chainid
                || proof.destinationGateway != address(this)
                || proof.destinationVault == address(0)
                || proof.sender == address(0)
                || proof.amount == 0
        ) revert InvalidProof();
        if (block.timestamp > proof.deadline) revert ExpiredProof();
        if (processedMessages[proof.messageId]) revert DuplicateMessage();
        if (!vaultRegistry.isAuthorizedVault(proof.destinationVault)) {
            revert UnauthorizedVault();
        }

        bytes32 expectedMessageId = keccak256(
            abi.encode(
                proof.sourceChainId,
                proof.sourceVault,
                proof.nonce,
                proof.destinationChainId,
                proof.destinationGateway
            )
        );
        if (proof.messageId != expectedMessageId) revert InvalidProof();

        bytes32 structHash = keccak256(
            abi.encode(
                SHIELD_TYPEHASH,
                proof.messageId,
                proof.sourceChainId,
                proof.sourceVault,
                proof.sourceToken,
                proof.sender,
                proof.destinationVault,
                proof.amount,
                proof.nonce,
                proof.destinationChainId,
                proof.destinationGateway,
                proof.deadline
            )
        );
        _verifyQuorum(structHash, signatures);

        processedMessages[proof.messageId] = true;
        mirrorToken.mintToVault(proof.destinationVault, proof.amount);
        emit ShieldClaimed(
            proof.messageId,
            proof.destinationVault,
            proof.amount
        );
    }

    function requestUnshield(address sourceRecipient, uint256 amount)
        external
        returns (bytes32 requestId)
    {
        if (!vaultRegistry.isAuthorizedVault(msg.sender)) {
            revert UnauthorizedVault();
        }
        if (sourceRecipient == address(0)) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();
        if (address(mirrorToken) == address(0)) revert InvalidRoute();

        uint256 nonce = nextUnshieldNonce++;
        requestId = keccak256(
            abi.encode(
                block.chainid,
                address(this),
                sourceChainId,
                sourceVault,
                nonce,
                msg.sender,
                sourceRecipient,
                amount
            )
        );

        mirrorToken.burnFromVault(msg.sender, amount);
        emit UnshieldRequested(
            requestId,
            sourceChainId,
            sourceVault,
            sourceToken,
            msg.sender,
            sourceRecipient,
            amount,
            nonce,
            block.chainid,
            address(this)
        );
    }
}`,
  },
  {
    id: "route-factory",
    title: "Per-route Arithmos factory",
    filename: "ArithmosRouteFactory.sol",
    description:
      "The factory accepts the selected source chain ID and source addresses per route. It deploys a destination receiver and its matching mirror token; the source vault is deployed independently on the selected EVM network.",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ArithmosEvmReceiver} from "./ArithmosEvmReceiver.sol";
import {ArithmosRouteMirror} from "./ArithmosRouteMirror.sol";
import {IUserVaultRegistry, IArithmosRouteMirror} from "./ArithmosEvmReceiver.sol";
import {IAuthorizedVaultRegistry} from "./ArithmosRouteMirror.sol";

contract ArithmosRouteFactory {
    struct Route {
        uint256 sourceChainId;
        address sourceVault;
        address sourceToken;
        address receiver;
        address mirrorToken;
        address creator;
    }

    IUserVaultRegistry public immutable vaultRegistry;
    mapping(bytes32 => Route) public routes;
    mapping(bytes32 => bool) public routeExists;

    error InvalidRoute();
    error RouteAlreadyExists();

    event RouteCreated(
        bytes32 indexed routeId,
        uint256 indexed sourceChainId,
        address indexed sourceVault,
        address sourceToken,
        address receiver,
        address mirrorToken,
        address creator
    );

    constructor(IUserVaultRegistry registry_) {
        if (address(registry_).code.length == 0) revert InvalidRoute();
        vaultRegistry = registry_;
    }

    function createRoute(
        uint256 sourceChainId_,
        address sourceVault_,
        address sourceToken_,
        address[3] calldata signers,
        string calldata tokenName,
        string calldata tokenSymbol
    ) external returns (bytes32 routeId, address receiver, address mirror) {
        if (
            sourceChainId_ == 0
                || sourceVault_ == address(0)
                || sourceToken_ == address(0)
                || bytes(tokenName).length == 0
                || bytes(tokenSymbol).length == 0
        ) revert InvalidRoute();

        routeId = keccak256(
            abi.encode(sourceChainId_, sourceVault_, sourceToken_)
        );
        if (routeExists[routeId]) revert RouteAlreadyExists();

        ArithmosEvmReceiver newReceiver = new ArithmosEvmReceiver(
            sourceChainId_,
            sourceVault_,
            sourceToken_,
            vaultRegistry,
            signers
        );
        ArithmosRouteMirror newMirror = new ArithmosRouteMirror(
            tokenName,
            tokenSymbol,
            address(newReceiver),
            IAuthorizedVaultRegistry(address(vaultRegistry))
        );
        newReceiver.linkMirrorToken(
            IArithmosRouteMirror(address(newMirror))
        );

        routeExists[routeId] = true;
        routes[routeId] = Route({
            sourceChainId: sourceChainId_,
            sourceVault: sourceVault_,
            sourceToken: sourceToken_,
            receiver: address(newReceiver),
            mirrorToken: address(newMirror),
            creator: msg.sender
        });

        emit RouteCreated(
            routeId,
            sourceChainId_,
            sourceVault_,
            sourceToken_,
            address(newReceiver),
            address(newMirror),
            msg.sender
        );
        return (routeId, address(newReceiver), address(newMirror));
    }
}`,
  },
];
