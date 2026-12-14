import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clipboard,
  Code2,
  Copy,
  FileCode2,
  GitBranch,
  Globe2,
  KeyRound,
  Layers3,
  Menu,
  Moon,
  Network,
  Search,
  ShieldCheck,
  Sun,
  Terminal,
  X,
  type LucideIcon,
} from "lucide-react";
import { contractExamples, type ContractExample } from "@/lib/contract-examples";

type DocBlock =
  | { kind: "text"; title?: string; body: string }
  | { kind: "callout"; title: string; body: string; tone?: "green" | "gold" | "blue" }
  | { kind: "steps"; title: string; items: { title: string; body: string }[] }
  | { kind: "list"; title: string; items: string[] }
  | { kind: "table"; title: string; headers: string[]; rows: string[][] }
  | { kind: "flow"; title: string; items: { title: string; body: string }[] }
  | { kind: "code"; exampleId: string };

type DocSection = {
  id: string;
  label: string;
  subtitle: string;
  icon: LucideIcon;
  keywords: string;
  blocks: DocBlock[];
};

const sections: DocSection[] = [
  {
    id: "start",
    label: "Start here",
    subtitle: "Build an EVM route to Arithmos",
    icon: BookOpen,
    keywords: "overview quickstart getting started bridge evm arithmos",
    blocks: [
      {
        kind: "callout",
        title: "Set the source Chain ID from the chain you choose",
        body: "Read eth_chainId from the source network RPC. The source vault emits block.chainid; pass the matching decimal value as sourceChainId_ when deploying the Arithmos receiver. Chain ID 4663 is only for a Robinhood source route.",
        tone: "green",
      },
      {
        kind: "flow",
        title: "A complete route has two sides and an operator layer",
        items: [
          { title: "EVM source", body: "Lock the original ERC-20 in a route-specific vault and emit a uniquely identified Shield event." },
          { title: "Attestors", body: "Three independent operators verify the finalized event and sign the same typed message; two signatures form quorum." },
          { title: "Arithmos", body: "The receiver checks the route, proof, recipient Ledger, and replay state before minting the mirror." },
          { title: "Return path", body: "A Ledger-originated Unshield burns the mirror; a matching quorum proof releases the source token once." },
        ],
      },
      {
        kind: "steps",
        title: "Build in this order",
        items: [
          { title: "Choose the source network", body: "Read its chain ID, select the source token, record decimals, and set the finality rule." },
          { title: "Deploy source custody", body: "Deploy the EVM source vault with the token, Arithmos Chain ID, and three attestor addresses." },
          { title: "Deploy the Arithmos route", body: "Pass the source chain ID and source contract addresses to the Arithmos factory or receiver." },
          { title: "Link the route", body: "Set the destination gateway once on the source vault and link the mirror token once on Arithmos." },
          { title: "Run and test operations", body: "Operate independent attestors and a relayer; verify Shield, Unshield, replay rejection, and backing." },
        ],
      },
      {
        kind: "table",
        title: "Choose the ownership model",
        headers: ["Route type", "Who deploys it", "Registration model"],
        rows: [
          ["Creator-operated route", "You deploy source vault, Arithmos receiver, mirror, attestors, and relayer.", "Operates independently under the creator's route configuration."],
          ["Registry-based route", "Register the route through the configured Arithmos asset registry and its authorization rules.", "One canonical mapping controls the source asset and destination issuer."],
        ],
      },
    ],
  },
  {
    id: "model",
    label: "Bridge model",
    subtitle: "Map custody, messages, and the Arithmos Ledger",
    icon: Network,
    keywords: "architecture lock mint ledger custody mirror flow",
    blocks: [
      {
        kind: "text",
        title: "A bridge moves a claim, not the original token",
        body: "The source network keeps custody of the original ERC-20 in an escrow contract. Arithmos records a corresponding mirror balance in an authorized Ledger. The route's accounting must keep the mirror supply aligned with source backing, fees, pending messages, and completed returns.",
      },
      {
        kind: "flow",
        title: "Shield message lifecycle",
        items: [
          { title: "Lock", body: "User approves the source vault and calls shield(destinationVault, amount)." },
          { title: "Finalize", body: "Attestors wait for the route's source-chain finality rule and verify the full event." },
          { title: "Attest", body: "Each signer produces EIP-712 signatures for the exact route, amount, nonce, and recipient." },
          { title: "Relay", body: "The relayer submits the proof to the Arithmos receiver; the receiver rejects duplicates." },
          { title: "Credit", body: "The receiver mints the mirror to the specified authorized Ledger." },
        ],
      },
      {
        kind: "flow",
        title: "Unshield message lifecycle",
        items: [
          { title: "Request", body: "The owner authorizes the action through their Ledger; the gateway burns the mirror and emits a request." },
          { title: "Verify", body: "Attestors verify the finalized Arithmos request, route, recipient, and net amount." },
          { title: "Release", body: "Two signatures authorize the source vault to transfer escrowed tokens to the requested address." },
          { title: "Reconcile", body: "The processed request and nonce prevent a second release; operators compare locked backing and mirror supply." },
        ],
      },
      {
        kind: "table",
        title: "Contract and service responsibilities",
        headers: ["Component", "On-chain responsibility", "Operator responsibility"],
        rows: [
          ["Source vault", "Lock ERC-20, emit Shield events, validate release proofs.", "Expose reliable RPC and monitor escrow balance."],
          ["Arithmos receiver", "Verify source route, attestations, Ledger recipient, and replay state.", "Keep route configuration and address book accurate."],
          ["Mirror token", "Restrict issuance and destruction to the gateway; enforce Ledger transfer rules.", "Publish metadata and token verification details."],
          ["Attestors", "No persistent contract role; signatures authorize a specific message.", "Independently verify chain, finality, contracts, event fields, and amounts."],
          ["Relayer", "Submit already signed messages; it cannot change proof fields.", "Retry idempotently, track receipts, and report stuck messages."],
        ],
      },
    ],
  },
  {
    id: "source-evm",
    label: "Choose source EVM",
    subtitle: "Set the exact network ID and asset identity",
    icon: Globe2,
    keywords: "source chain id eth_chainId rpc confirmations finality token decimals",
    blocks: [
      {
        kind: "callout",
        title: "Use the source network's actual Chain ID",
        body: "Query eth_chainId against the exact RPC endpoint used by the bridge. Compare the returned value with the network's official documentation. Configure the same decimal value as sourceChainId_ on Arithmos and verify it against source events.",
        tone: "gold",
      },
      {
        kind: "code",
        exampleId: "chain-id",
      },
      {
        kind: "steps",
        title: "Source network checklist",
        items: [
          { title: "Confirm identity", body: "Record chain ID, network name, RPC URL, explorer URL, and native currency. Never identify a network by its display name alone." },
          { title: "Select the canonical token", body: "Record the ERC-20 contract address, decimals, token behavior, and deployment verification link. Address plus sourceChainId is the identity." },
          { title: "Choose finality", body: "Set confirmation depth or a finality signal based on the selected chain. Keep the rule consistent across all three attestors." },
          { title: "Check transfer behavior", body: "Test transferFrom and balance deltas. The example vault rejects fee-on-transfer behavior because the locked amount must equal the event amount." },
          { title: "Configure the route", body: "Use sourceChainId, sourceVault, sourceToken, destinationChainId, and destinationGateway together in route IDs and typed messages." },
        ],
      },
      {
        kind: "list",
        title: "Route identity fields",
        items: [
          "sourceChainId: decimal chain ID returned by the source network RPC.",
          "sourceVault: escrow contract address deployed on that source chain.",
          "sourceToken: ERC-20 contract address on the source chain.",
          "destinationChainId: 7777002 for Arithmos mainnet.",
          "destinationGateway: receiver address on Arithmos.",
          "destinationVault: the recipient's authorized Arithmos Ledger.",
        ],
      },
    ],
  },
  {
    id: "source-contract",
    label: "Source contracts",
    subtitle: "Lock source assets and authorize return releases",
    icon: FileCode2,
    keywords: "source vault solidity escrow safeerc20 reentrancy lock shield release unshield",
    blocks: [
      {
        kind: "text",
        title: "Source vault deployment inputs",
        body: "Deploy on the selected EVM source. The contract reads its own source chain from block.chainid, stores the source ERC-20 and Arithmos destination Chain ID, and receives the fixed three-signer set. After the destination receiver exists, call linkDestinationGateway once with that exact Arithmos address.",
      },
      { kind: "code", exampleId: "quorum" },
      { kind: "code", exampleId: "source-vault" },
      {
        kind: "list",
        title: "What the source vault binds into the route",
        items: [
          "Shield event: source chain, source token, vault, sender, destination Ledger, amount, nonce, destination chain, and gateway.",
          "Unshield release proof: request ID, source and destination chain IDs, both gateway addresses, source token, recipient, amount, nonce, and deadline.",
          "State transitions: lockedTotal increases after exact token receipt and decreases before an authorized release.",
          "Replay control: the request ID and Unshield nonce can each be processed only once.",
        ],
      },
      {
        kind: "callout",
        title: "Escrow has no administrative drain path",
        body: "There is no owner-only balance withdrawal in this route. The source token leaves escrow only when releaseUnshield verifies the configured quorum and an unused finalized request.",
        tone: "blue",
      },
    ],
  },
  {
    id: "arithmos-contract",
    label: "Arithmos contracts",
    subtitle: "Verify route proofs and issue the Ledger mirror",
    icon: Layers3,
    keywords: "destination receiver mirror token factory route ledger mint uservault",
    blocks: [
      {
        kind: "steps",
        title: "Deploy the destination side",
        items: [
          { title: "Get the Ledger registry", body: "Use the registry that recognizes the UserVault/Ledger addresses permitted by this route." },
          { title: "Pass source configuration", body: "Set sourceChainId_ to the exact decimal eth_chainId result; pass sourceVault and sourceToken from the source deployment." },
          { title: "Deploy the receiver", body: "Configure the three attestors and immutable route identity on Arithmos." },
          { title: "Deploy and link the mirror", body: "Set the receiver as the sole token gateway; call linkMirrorToken once." },
          { title: "Verify route state", body: "Read the receiver's sourceChainId, sourceVault, sourceToken, attestor set, registry, and mirrorToken values." },
        ],
      },
      { kind: "code", exampleId: "destination-gateway" },
      { kind: "code", exampleId: "mirror-token" },
      {
        kind: "callout",
        title: "Factory-created routes still need source deployment",
        body: "The Arithmos factory creates the destination receiver and mirror. It cannot deploy a contract on another chain. Deploy the source vault separately, then link the destination gateway on that source chain.",
        tone: "gold",
      },
      { kind: "code", exampleId: "route-factory" },
    ],
  },
  {
    id: "shield",
    label: "Shield",
    subtitle: "Move source ERC-20 value into an Arithmos Ledger",
    icon: ArrowDownToLine,
    keywords: "shield deposit lock approval transfer event mint",
    blocks: [
      {
        kind: "steps",
        title: "Shield transaction sequence",
        items: [
          { title: "Approve the vault", body: "The sender approves the source escrow for the exact amount or a deliberate allowance." },
          { title: "Call shield", body: "Call shield(destinationVault, amount). The vault checks the recipient and amount, transfers the ERC-20, and compares its before/after balance." },
          { title: "Wait for source finality", body: "The attestor set waits until the configured source confirmation policy is met." },
          { title: "Build one typed payload", body: "Every signer verifies chain ID, route addresses, event, amount, recipient, nonce, and destination configuration before signing." },
          { title: "Submit the proof", body: "The relayer calls claimShield. The receiver checks quorum, EIP-712 domain, route fields, Ledger authorization, and duplicate state." },
          { title: "Credit the Ledger", body: "The gateway mints the same base-unit amount to the requested authorized Ledger and emits ShieldClaimed." },
        ],
      },
      {
        kind: "table",
        title: "Shield proof fields",
        headers: ["Field", "Source of truth", "Destination check"],
        rows: [
          ["messageId", "Source vault event and deterministic route hash.", "Must match the expected hash and be unprocessed."],
          ["sourceChainId", "block.chainid in the source vault event.", "Must equal receiver.sourceChainId."],
          ["sourceVault / sourceToken", "Source contract and event.", "Must match the configured addresses."],
          ["destinationVault", "User-selected Arithmos Ledger.", "Must be authorized by the Arithmos registry."],
          ["amount / nonce", "Source event.", "Must be signed and bound to the route; nonce is unique per source vault."],
          ["destinationChainId / gateway", "Receiver address and block.chainid.", "Must equal the executing Arithmos route."],
        ],
      },
      {
        kind: "callout",
        title: "Credit after finality, not after seeing a transaction",
        body: "An RPC transaction receipt is not the same thing as a finalized source event. Attestors use the route's selected finality policy before they sign.",
        tone: "green",
      },
    ],
  },
  {
    id: "unshield",
    label: "Unshield",
    subtitle: "Burn the Arithmos mirror before releasing source assets",
    icon: ArrowUpFromLine,
    keywords: "unshield withdrawal burn release request ledger uservault",
    blocks: [
      {
        kind: "steps",
        title: "Unshield transaction sequence",
        items: [
          { title: "Authorize the Ledger action", body: "The Ledger owner authorizes the request through the UserVault action flow; the gateway accepts calls from authorized vault contracts." },
          { title: "Choose the source recipient", body: "The action contains the destination source-chain address and the exact amount to return." },
          { title: "Burn the mirror", body: "The Arithmos gateway burns the mirror from the calling Ledger and emits UnshieldRequested with route, recipient, amount, and nonce." },
          { title: "Verify Arithmos finality", body: "Attestors confirm the request event is final and matches the route, destination gateway, Ledger, source chain, and source vault." },
          { title: "Release from source escrow", body: "The relayer submits the quorum proof to releaseUnshield. The source vault marks request ID and nonce processed before token transfer." },
          { title: "Reconcile balances", body: "Compare mirror burned, source amount released, fee accounting, and remaining escrow backing." },
        ],
      },
      {
        kind: "table",
        title: "Unshield release checks",
        headers: ["Check", "Contract enforcement"],
        rows: [
          ["Authorized request origin", "Only an authorized Ledger contract can call the Arithmos request method."],
          ["Route identity", "Source chain, source vault, source token, Arithmos chain, and gateway are included in the typed proof."],
          ["Signer quorum", "At least two distinct configured attestors must sign the same EIP-712 payload."],
          ["Replay protection", "A processed request ID or nonce cannot release tokens again."],
          ["Escrow accounting", "Release amount cannot exceed the route's remaining lockedTotal."],
          ["Expiry", "Expired signatures are rejected; operators generate a fresh proof from the same finalized request."],
        ],
      },
      {
        kind: "callout",
        title: "Only the normal proof-based release flow moves escrow",
        body: "The source contract has no emergency withdrawal or owner sweep function. A return transfer requires a finalized Arithmos request and the configured attestor quorum.",
        tone: "blue",
      },
    ],
  },
  {
    id: "factory",
    label: "Factory and route registry",
    subtitle: "Deploy independent routes or register a canonical asset",
    icon: GitBranch,
    keywords: "factory creator route registry canonical chainId source token",
    blocks: [
      {
        kind: "text",
        title: "A factory is optional for a single route",
        body: "A creator can deploy one source vault, one Arithmos receiver, and one mirror token directly. A factory is useful when the creator plans to deploy many route instances with the same reviewed contract logic. A factory on Arithmos does not deploy the source contract; each source-chain instance is deployed separately.",
      },
      {
        kind: "list",
        title: "Factory inputs that must be explicit per route",
        items: [
          "sourceChainId — value read from the selected source RPC; do not default to 4663.",
          "sourceVault — escrow address deployed on that source chain.",
          "sourceToken — ERC-20 address on the same source chain.",
          "attestors — three distinct signer addresses, ordered during proof verification.",
          "vaultRegistry — Arithmos registry used to validate destination Ledgers.",
          "token metadata — display name and symbol; never use either as the asset's unique identity.",
        ],
      },
      { kind: "code", exampleId: "route-factory" },
      {
        kind: "table",
        title: "Independent route versus registry listing",
        headers: ["Capability", "Creator-operated route", "Registry-based route"],
        rows: [
          ["Deploy route contracts", "Creator deploys source vault, receiver, mirror, and factory if useful.", "Uses the configured Arithmos asset registry and canonical asset rules."],
          ["Set source Chain ID", "Creator passes the actual source chain ID to the Arithmos receiver.", "Registration records the sourceChainId/sourceToken tuple."],
          ["Token identity", "Unique to creator's route; publish its route ID and contract addresses.", "One canonical mapping prevents duplicate listings for the same source asset."],
          ["Mint authority", "Only creator's route receiver issues the route mirror.", "Only the registered route gateway/issuer credits the canonical token."],
        ],
      },
      {
        kind: "callout",
        title: "4663 is a Robinhood route value, not a universal default",
        body: "For every other source EVM, read eth_chainId from its RPC and configure that value on the Arithmos route. Keep sourceChainId in the route key, event schema, attestor payload, and receiver checks.",
        tone: "gold",
      },
    ],
  },
  {
    id: "attestors",
    label: "Attestors and relayer",
    subtitle: "Verify finalized events and move signed proofs",
    icon: KeyRound,
    keywords: "attestor quorum sign eip712 relayer rpc finality operators",
    blocks: [
      {
        kind: "steps",
        title: "Attestor responsibility for Shield",
        items: [
          { title: "Read the configured RPC", body: "Query the exact source network; confirm eth_chainId equals the route's configured sourceChainId." },
          { title: "Verify the event", body: "Confirm emitter address, token, event signature, sender, destination Ledger, amount, nonce, and destination gateway." },
          { title: "Wait for finality", body: "Apply the route's confirmation threshold and reject reorganized or non-final events." },
          { title: "Sign typed data", body: "Use EIP-712 domain separation and the Arithmos receiver address as verifyingContract for the Shield proof." },
          { title: "Keep signer independent", body: "Each operator controls one signer; do not place private keys in the browser, relayer, or shared configuration file." },
        ],
      },
      {
        kind: "steps",
        title: "Attestor responsibility for Unshield",
        items: [
          { title: "Read Arithmos request", body: "Verify the Arithmos Chain ID, gateway event, authorized Ledger, source route, recipient, amount, and nonce." },
          { title: "Wait for Arithmos finality", body: "Apply the Arithmos confirmation policy before treating the request as releasable." },
          { title: "Create the source-domain proof", body: "Sign the exact EIP-712 message expected by the EVM source vault, including source chain and escrow addresses." },
          { title: "Relay idempotently", body: "Submit the same request ID until confirmed; read processed status before reporting success." },
        ],
      },
      { kind: "code", exampleId: "quorum" },
      {
        kind: "list",
        title: "Relayer responsibilities",
        items: [
          "Listen for eligible source and Arithmos events and checkpoint its scan cursor.",
          "Collect two or three signatures for the exact typed message.",
          "Submit transactions with fee estimation, bounded retries, and receipt tracking.",
          "Never alter recipient, amount, route, nonce, or deadline after signatures are collected.",
          "Recover from restart by scanning from a finalized cursor and checking on-chain processed state.",
        ],
      },
    ],
  },
  {
    id: "ledger-auth",
    label: "Local password and dual-signature auth",
    subtitle: "Integrate password-encrypted ML-DSA and SLH-DSA withdrawal checks",
    icon: KeyRound,
    keywords: "local password passphrase ML-DSA-87 SLH-DSA post quantum dual signature credential scrypt AES-GCM UserVault ledger authorization permit EIP-712 key rotation",
    blocks: [
      {
        kind: "text",
        title: "Wallet connection does not authorize withdrawals",
        body: "A wallet connection identifies the selected EVM account; it does not grant permission to move funds. Each operation needs its own checks: wallet transaction approval, typed-data signatures, local Ledger credentials, asset-registry or bridge attestations, and protected service credentials. Keep user authorization separate from bridge-proof verification and operator access.",
      },
      {
        kind: "table",
        title: "Every authorization layer",
        headers: ["Layer", "Who or what it proves", "Where it is used"],
        rows: [
          ["Wallet connection", "Which EVM account the user selected; connection alone does not authorize a transaction.", "Wallet identity across the source EVM network and Arithmos."],
          ["Account and chain checks", "The requested account is still connected and the wallet is on the expected chain.", "Before source actions on Robinhood Chain 4663 and Ledger actions on Arithmos Chain 7777002."],
          ["ERC-20 allowance", "The token owner explicitly lets the Robinhood source vault transfer a bounded token amount.", "Before Shield or Add backing when the current allowance is below the requested amount. The wallet signs approve, then signs the deposit separately."],
          ["EVM wallet transaction", "The wallet owner approves a specific on-chain transaction.", "Source deposits, route registration, fee claims, and other direct wallet transactions."],
          ["EIP-712 wallet signature", "The EOA approves exact typed fields, domain, chain, verifying contract, nonce, and deadline without sending that signature as a transaction by itself.", "Ledger creation, registration of both post-quantum public keys, and the user side of an Arithmos Ledger action permit."],
          ["Local Ledger password", "The user decrypts their browser-stored post-quantum credential; it is not an app login password.", "Creating or unlocking local keys for Arithmos Ledger actions. It never goes to a server or contract."],
          ["ML-DSA-87 proof", "The registered post-quantum key signed the exact Arithmos action hash.", "Used for Arithmos Ledger actions. For withdrawals, it is one of two required post-quantum proofs, not sufficient by itself."],
          ["SLH-DSA proof", "A second, independent post-quantum signature required by the withdrawal policy.", "Withdrawals must validate both ML-DSA and SLH-DSA over the same contract-computed action."],
          ["Action-auth service permit", "The isolated service verifies the registered keys and proofs, then signs a short-lived EIP-712 authorization.", "The on-chain Action Verifier checks this service signature together with the user's wallet signature and both withdrawal proof commitments."],
          ["Asset-registry attestations", "Independent signatures confirm that a token address and listing data meet the configured registry policy.", "Canonical asset registration. The creator still sends the registration transaction from their wallet."],
          ["Bridge attestor quorum", "Independent operators agree on a finalized cross-chain event and its exact route fields.", "Shield credit, return release, and other cross-chain proofs. This is settlement authorization, not user login."],
          ["Backend-to-relayer bearer token", "The Arithmos web backend is allowed to call the private transaction service.", "Server-to-server setup and transaction relay. Keep it in server secrets; never put it in browser code."],
          ["Protocol owner and quorum controls", "A configured owner or the required attestor quorum may perform narrowly defined configuration actions.", "Setting system modules or the action signer, and quorum-controlled pause or attestor rotation. Keep these operator keys separate from user and relayer keys."],
        ],
      },
      {
        kind: "flow",
        title: "Credential and action lifecycle",
        items: [
          { title: "Create both keys locally", body: "Generate an ML-DSA-87 keypair and a keypair for the route's fixed SLH-DSA FIPS 205 profile in the browser. Derive an encryption key from the user's password and encrypt both secret keys before storing anything." },
          { title: "Register both commitments", body: "Hash both public keys and have the EVM wallet sign a chain- and verifier-bound registration for both hashes. A relayer submits the signed registration to Arithmos." },
          { title: "Bind a real action", body: "The Ledger contract computes an action hash from its exact parameters, current nonce, deadline, and block.chainid." },
          { title: "Authorize and submit", body: "Unlock the credential. For a withdrawal, sign the same exact action hash with both algorithms, get the EIP-712 wallet signature and a permit committing to both proofs, then let a relayer submit the call." },
        ],
      },
      {
        kind: "callout",
        title: "Withdrawal policy requires two post-quantum signatures",
        body: "A withdrawal must be rejected unless both ML-DSA and SLH-DSA signatures verify against the same exact, contract-computed action hash, alongside the wallet authorization and short-lived service permit. Never accept one valid signature as a substitute for the other.",
        tone: "gold",
      },
      {
        kind: "table",
        title: "Credential profile for integrating apps",
        headers: ["Field", "Integration profile", "Why it matters"],
        rows: [
          ["Password", "Require at least 8 characters; use it only in the browser to unlock the local credential.", "It is never included in a wallet request, API request, contract call, RPC call, or relayer payload."],
          ["Key algorithms", "Generate one ML-DSA-87 keypair and one keypair for the fixed SLH-DSA FIPS 205 parameter set configured for the route.", "Register both public-key commitments. Keep the profile fixed in app and verifier configuration; do not accept a client-selected profile."],
          ["Key derivation", "scrypt with N=32768, r=8, p=1; 16-byte random salt; 32-byte output.", "Store the salt and KDF parameters with the credential so the same password can derive the decryption key later."],
          ["Encryption", "AES-GCM with a fresh 12-byte IV and a 128-bit authentication tag for each encrypted secret key.", "Bind each ciphertext to the credential version, wallet address, algorithm identifier, and matching public-key hash as additional authenticated data."],
          ["Stored record", "Version, both algorithm identifiers, scrypt settings and salt, both public keys and hashes, separate AES-GCM IVs, and encrypted ML-DSA and SLH-DSA secret keys.", "No plaintext password or secret-key field is stored."],
          ["Browser storage", "Encrypted record is stored in localStorage under a key scoped to the lower-case wallet address.", "Clearing this browser's site data removes the local credential; a password alone cannot recreate a lost secret key."],
          ["Signing memory", "Decrypt only when the user enters the password; clear the derived key and both secret-key byte arrays after use.", "Keep the unlocked key lifetime short and never log it or persist it in app state."],
        ],
      },
      {
        kind: "steps",
        title: "Ledger setup and public-key registration",
        items: [
          { title: "Confirm account and network", body: "Confirm the intended EOA is connected and switch to Arithmos Chain ID 7777002. Reject a wallet/account change before requesting signatures." },
          { title: "Create or unlock both keys", body: "Create an ML-DSA-87 keypair and a keypair for the fixed SLH-DSA profile on first setup, then encrypt both locally. If a credential already exists for this account, require its password to unlock both keys instead of silently replacing either." },
          { title: "Create the Ledger authorization", body: "The EOA signs EIP-712 CreateVault data: owner, configured relayer, factory nonce, and deadline. Domain: Arithmos User Vault Factory, version 1, chain 7777002, verifying contract = the deployed UserVault factory." },
          { title: "Register both key commitments", body: "The EOA signs EIP-712 RegisterPQKeys data: account, keccak256(mlDsaPublicKey), keccak256(slhDsaPublicKey), verifier nonce, and deadline. Domain: Arithmos Action Verifier, version 1, chain 7777002, verifying contract = the configured verifier." },
          { title: "Relay only public setup data", body: "The setup service checks the EIP-712 signer, chain, nonces, addresses, and deadlines, then submits the factory and key-registration transactions. Its request contains signatures and public-key hashes—not the password, secret keys, or decrypted credential." },
          { title: "Confirm chain state", body: "Wait for both receipts, then read vaultOf(account) and both registered key hashes. Do not show setup as complete until the owner and both commitments match." },
        ],
      },
      {
        kind: "table",
        title: "What withdrawal authorization must bind",
        headers: ["Proof", "Message to verify", "Required result"],
        rows: [
          ["Transfer action hash", "TransferToVault type hash, owner, Ledger address, token, recipient Ledger, amount, action nonce, deadline, and block.chainid.", "The proof cannot be replayed for another recipient, token, amount, Ledger, nonce, deadline, or chain."],
          ["Withdrawal action hash", "Unshield type hash, owner, Ledger address, token, marketId, Robinhood recipient, gross amount, action nonce, deadline, and block.chainid. A backing exit uses its position ID, market, token, amount, recipient, nonce, deadline, and chain.", "Changing the destination, position, or amount requires new signatures for that exact action."],
          ["ML-DSA-87 signature", "The exact 32-byte action hash, signed with context ARITHMOS_ACTION_V1.", "Verify the signature against the registered ML-DSA public key."],
          ["SLH-DSA signature", "The same exact 32-byte withdrawal action hash, using the route's fixed FIPS 205 parameter set and context ARITHMOS_WITHDRAWAL_V1.", "Verify independently; a valid ML-DSA signature cannot substitute for a missing or invalid SLH-DSA signature."],
          ["Proof commitments", "mlDsaProofHash = keccak256(abi.encode(mlDsaPublicKeyHash, keccak256(mlDsaSignature))); slhDsaProofHash = keccak256(abi.encode(slhDsaPublicKeyHash, keccak256(slhDsaSignature))).", "Bind both proof hashes and registered key commitments to the same wallet, chain, action, nonce, and expiry."],
        ],
      },
      {
        kind: "steps",
        title: "Action authorization request and verification",
        items: [
          { title: "Compute from the contract", body: "Read the current nonce and ask the Ledger contract for its action hash, or reproduce the contract's exact abi.encode formula and compare it with the contract result before prompting the user." },
          { title: "Unlock and sign locally", body: "Use the password to decrypt both keys in browser memory. For a withdrawal, produce both ML-DSA and SLH-DSA signatures over the same 32-byte action hash; keep their key material separate and clear decrypted bytes immediately after signing." },
          { title: "Get the wallet signature", body: "The EOA signs EIP-712 ActionAuthorization(account, actionHash, mlDsaPublicKeyHash, slhDsaPublicKeyHash, mlDsaProofHash, slhDsaProofHash, validUntil). Domain: Arithmos Action Verifier, version 1, Arithmos chain ID, and the exact verifier address." },
          { title: "Ask the isolated verifier service", body: "Send account, actionHash, both public keys, both signatures, walletSignature, and validUntil—never either secret key or password. The service verifies both keys against their registered commitments, independently verifies both signatures and the EOA signature, then signs a permit committing to both proofs." },
          { title: "Enforce before state changes", body: "The Ledger passes account, actionHash, and the encoded authorization to verifyAction. It must revert before moving tokens unless both post-quantum proofs, their registered key commitments, action hash, expiry, wallet signature, and authorized service signature all match." },
        ],
      },
      {
        kind: "table",
        title: "Expiry and trust boundaries",
        headers: ["Control", "Integration profile", "Enforced by"],
        rows: [
          ["Key registration deadline", "Set the client deadline to 240 seconds and enforce a 300-second maximum.", "Arithmos Action Verifier and setup relay."],
          ["Action permit expiry", "Use a 60-second client expiry; cap service permits at 90 seconds and contract acceptance at 120 seconds.", "Client, authorization service, and Arithmos Action Verifier."],
          ["Post-quantum verification", "The isolated action-auth service independently verifies ML-DSA-87 and the configured SLH-DSA profile for each withdrawal.", "The on-chain verifier checks both proof commitments, both registered key hashes, user signature, service signature, and expiry; it trusts the configured service signer for cryptographic verification."],
          ["Service signer", "One configured EOA signs the short-lived permit.", "This key is a critical trust boundary; isolate it, restrict access, monitor rotation, and never reuse a relayer key."],
          ["Transaction relayer", "Submits the authorized transaction and may pay gas.", "It cannot alter action fields or make valid wallet, post-quantum, or service signatures."],
        ],
      },
      {
        kind: "table",
        title: "Authorization by user operation",
        headers: ["Action", "User authorization"],
        rows: [
          ["Connect wallet", "The wallet connection identifies the selected EVM account but does not authorize a spend."],
          ["Create Ledger and register both keys", "Local password encrypts both new keys; the EOA signs Ledger-creation and paired-key-registration EIP-712 messages; the setup relay submits both transactions."],
          ["Shield or add backing on Robinhood", "If needed, the wallet signs an ERC-20 approve transaction for the requested amount, then separately signs the source-vault deposit transaction. This deposit client does not request the local password or an ML-DSA proof."],
          ["Ledger transfer on Arithmos", "Local password unlock, ML-DSA-87 signature, EIP-712 user signature, and short-lived action-service permit; the relayer submits the resulting transaction."],
          ["Unshield or backing exit from Arithmos", "Local password unlock, verified ML-DSA and SLH-DSA signatures over the same action, EIP-712 user signature, and a short-lived service permit committing to both proofs."],
          ["Register a canonical asset", "The route obtains the registry's required listing attestations, then its creator signs the registration transaction on the source EVM."],
          ["Settle a cross-chain Shield or return", "The relevant bridge contract requires its configured 2-of-3 attestor signatures over the finalized proof. This quorum is separate from the user's Ledger authorization."],
          ["Claim creator or backing fees", "The claimant's connected wallet signs the claim transaction on Robinhood; the receipt must contain the matching claim event."],
        ],
      },
      {
        kind: "list",
        title: "Implementation and recovery requirements",
        items: [
          "Use HTTPS, a strict Content Security Policy, and minimal third-party scripts. Browser storage encryption does not protect a password or unlocked key from malicious same-origin JavaScript.",
          "Never send, log, analytics-track, or include the password or either post-quantum secret key in API, RPC, wallet, contract, or relayer payloads.",
          "Never accept a client-supplied action hash without recomputing or checking it against the contract's exact action parameters and current nonce.",
          "If the browser credential is lost, the password cannot recover it. Use a wallet-authorized rotation of both public-key commitments with the current on-chain nonce; explain this recovery path before users create a Ledger.",
          "Treat both browser-held post-quantum keys, the wallet EOA, action-auth signer, bridge attestors, and gas-paying relayer as separate roles with separate secrets and permissions.",
          "Each bridge creator must operate their own authorization endpoint, protected service signer, transaction relay, monitoring, and recovery process unless Arithmos explicitly offers a shared service.",
        ],
      },
    ],
  },
  {
    id: "security",
    label: "Security and accounting",
    subtitle: "Keep route identity, backing, and replay state aligned",
    icon: ShieldCheck,
    keywords: "security accounting backing caps pause invariant replay eip712",
    blocks: [
      {
        kind: "list",
        title: "Route invariants",
        items: [
          "One sourceChainId + sourceVault + sourceToken tuple identifies one source asset route.",
          "Every Arithmos mint corresponds to a finalized, quorum-signed source lock.",
          "Every source release corresponds to a finalized, quorum-signed Arithmos burn/request.",
          "Each Shield message ID and Unshield request ID can be processed once.",
          "The sum of outstanding mirror supply and any explicitly accounted pending states never exceeds available backing after fees and returns.",
          "A relayer can submit a proof but cannot change its signed content or create a valid signature.",
        ],
      },
      {
        kind: "table",
        title: "Checks at each boundary",
        headers: ["Boundary", "Required validation"],
        rows: [
          ["Token ingress", "Safe transfer, exact balance delta, token address, decimals, transfer behavior."],
          ["Message construction", "Complete route tuple, nonce, deadline, amount, recipient, chain IDs."],
          ["Signature verification", "EIP-712 domain, signer allow-list, unique sorted signers, quorum."],
          ["Destination credit", "Authorized Ledger, matching route, unprocessed message ID."],
          ["Source release", "Finalized request, matching destination gateway, unused request and nonce, locked balance."],
          ["Operations", "Independent RPCs, signer separation, transaction receipts, cursor recovery, backing reconciliation."],
        ],
      },
      {
        kind: "callout",
        title: "Keep the normal bridge flow explicit",
        body: "This route has no emergency balance sweep. If an operation is paused, the ordinary Shield/Unshield authorization rules still determine which transactions can complete.",
        tone: "green",
      },
    ],
  },
  {
    id: "deploy",
    label: "Deploy and test",
    subtitle: "Install both route sides and verify the full lifecycle",
    icon: Terminal,
    keywords: "deploy foundry forge test verify source destination factory",
    blocks: [
      {
        kind: "steps",
        title: "Deployment sequence",
        items: [
          { title: "Read source Chain ID", body: "Call eth_chainId on the selected source RPC and record the numeric value." },
          { title: "Deploy source vault", body: "Deploy EvmSourceVault with the source token address, Arithmos Chain ID 7777002, and three distinct attestors." },
          { title: "Create destination Ledger", body: "Use the Arithmos UserVault/Ledger flow and record the authorized vault address for the test." },
          { title: "Deploy destination receiver", body: "Pass the exact source Chain ID, source vault, source token, UserVault registry, and same signer set." },
          { title: "Deploy mirror or use the route factory", body: "Set the receiver as sole gateway and link the token to the receiver." },
          { title: "Link gateway on source", body: "Call linkDestinationGateway once on the source vault with the Arithmos receiver address." },
          { title: "Verify every address", body: "Read the receiver's route fields, mirror issuer, registry, and attestors; compare with deployment records." },
          { title: "Start three attestors", body: "Use separate operators and signing keys; configure the same source and destination finality rules." },
          { title: "Start the relayer", body: "Configure RPCs, contract addresses, confirmation policies, cursor storage, and transaction sender." },
          { title: "Run Shield then Unshield", body: "Send a low-value test, confirm mirror issuance, burn it through the Ledger action, and confirm source release." },
        ],
      },
      {
        kind: "list",
        title: "Required lifecycle tests",
        items: [
          "A correct source lock reaches the intended authorized Ledger.",
          "A source chain ID mismatch is rejected by the Arithmos receiver.",
          "A wrong source vault or token address cannot produce a route credit.",
          "One signature fails; two distinct authorized signatures pass; duplicate signer signatures fail.",
          "A duplicate Shield message or Unshield request cannot be processed twice.",
          "Expired signatures, zero amounts, invalid recipients, and amounts above lockedTotal revert.",
          "Fee-on-transfer token behavior fails the exact-received check.",
          "A failed external token transfer reverts state and leaves the message retryable.",
          "An RPC or relayer restart resumes from finalized cursor without duplicate credit.",
        ],
      },
      {
        kind: "code",
        exampleId: "chain-id",
      },
    ],
  },
  {
    id: "events",
    label: "Events and troubleshooting",
    subtitle: "Inspect route messages and resolve pending transfers",
    icon: Activity,
    keywords: "events logs abi api troubleshoot pending retry duplicate",
    blocks: [
      {
        kind: "table",
        title: "Route event map",
        headers: ["Event", "Emitted by", "Indexer / relayer use"],
        rows: [
          ["ShieldLocked", "EvmSourceVault", "Source message source of truth; includes chain, token, escrow, destination Ledger, amount, nonce, and gateway."],
          ["ShieldClaimed", "ArithmosEvmReceiver", "Confirms the destination receiver accepted and credited a Shield message."],
          ["UnshieldRequested", "ArithmosEvmReceiver", "Finalized request for source release; includes source route, Ledger, recipient, amount, nonce, and destination gateway."],
          ["UnshieldReleased", "EvmSourceVault", "Confirms source escrow transferred the requested amount after quorum verification."],
          ["RouteCreated", "ArithmosRouteFactory", "Maps route ID to source identity, receiver, mirror, and creator."],
        ],
      },
      {
        kind: "table",
        title: "Troubleshooting",
        headers: ["Symptom", "Check", "Next action"],
        rows: [
          ["Shield not credited", "Source finality, source vault event, signer quorum, receiver sourceChainId.", "Resume event scanning; collect valid signatures and relay the same message ID."],
          ["Receiver rejects proof", "Chain IDs, source vault/token, destination gateway, Ledger authorization, deadline, signature domain.", "Compare each proof field with deployed contract getters and emitted event."],
          ["Attestors disagree", "RPC block height, reorg status, event log, route configuration, payload normalization.", "Stop relay until all operators derive the same finalized event and typed data."],
          ["Relayer transaction reverted", "Processed state, gas, mirror issuer, token balance, recipient registry.", "Read revert reason and on-chain state; retry only after correcting the failed condition."],
          ["Unshield not released", "Arithmos request finality, recipient, amount, source escrow backing, request nonce.", "Collect a source-domain proof for the same finalized request; submit idempotently."],
          ["Chain ID mismatch", "eth_chainId result from the exact source RPC versus receiver.sourceChainId.", "Correct route configuration; never substitute a network display name."],
        ],
      },
    ],
  },
  {
    id: "faq",
    label: "FAQ",
    subtitle: "Common route and contract questions",
    icon: CircleHelp,
    keywords: "faq any evm chain id new factory asset registry deploy",
    blocks: [
      {
        kind: "table",
        title: "Frequently asked questions",
        headers: ["Question", "Answer"],
        rows: [
          ["Can I use an EVM chain that is not Robinhood?", "Yes. Deploy the source vault there, read its eth_chainId, and configure that exact value on the Arithmos receiver."],
          ["Does Arithmos need to add my EVM chain first?", "No for a creator-operated route: the creator deploys the source contract, Arithmos receiver, attestors, and relayer. Registry-based canonical asset listing is a separate step."],
          ["Do I need a factory for one bridge?", "No. Deploy one route's contracts directly. Use a factory when repeatable route creation is useful."],
          ["Can one Arithmos factory deploy on both chains?", "No. A contract factory executes on its own chain. Deploy source escrow on the source EVM and destination receiver/factory on Arithmos."],
          ["Why does the guide mention 4663?", "That is the configured Robinhood source Chain ID in the example. Other routes must use their own source chain ID."],
          ["Who can mint the mirror?", "Only the route receiver/gateway. It checks the signed source proof and destination Ledger before minting."],
          ["What authorizes source release?", "A finalized Arithmos Unshield request plus at least two distinct signatures from the configured attestors."],
          ["Can an administrator sweep escrow?", "No. The source route example only releases tokens through its proof-checked Unshield function."],
        ],
      },
    ],
  },
];

const exampleById = new Map<string, ContractExample>(
  contractExamples.map((example) => [example.id, example] as const),
);

const groups = [
  { title: "Build", ids: ["start", "model", "source-evm"] },
  { title: "Contracts", ids: ["source-contract", "arithmos-contract", "shield", "unshield", "factory"] },
  { title: "Operate", ids: ["attestors", "ledger-auth", "security", "deploy", "events", "faq"] },
];

function CodePanel({ example }: { example: ContractExample }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(example.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="code-panel" data-testid={`code-${example.id}`}>
      <div className="code-panel-head">
        <div className="code-title">
          <Code2 size={15} />
          <span>{example.title}</span>
          <span className="code-filename">{example.filename}</span>
        </div>
        <button
          className="copy-button"
          onClick={copyCode}
          data-testid={`button-copy-${example.id}`}
          aria-label={`Copy ${example.title}`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="code-description">{example.description}</p>
      <pre className="code-scroll"><code>{example.code}</code></pre>
    </div>
  );
}

function BlockView({ block }: { block: DocBlock }) {
  if (block.kind === "text") {
    return (
      <section className="doc-block">
        {block.title && <h2>{block.title}</h2>}
        <p className="body-copy">{block.body}</p>
      </section>
    );
  }

  if (block.kind === "callout") {
    return (
      <aside className={`callout callout-${block.tone ?? "green"}`} data-testid="callout-content">
        <div className="callout-mark"><ShieldCheck size={17} /></div>
        <div><h3>{block.title}</h3><p>{block.body}</p></div>
      </aside>
    );
  }

  if (block.kind === "steps") {
    return (
      <section className="doc-block">
        <h2>{block.title}</h2>
        <div className="step-list">
          {block.items.map((item, index) => (
            <article className="step-item" key={item.title} data-testid={`step-${index + 1}`}>
              <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
              <div><h3>{item.title}</h3><p>{item.body}</p></div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (block.kind === "list") {
    return (
      <section className="doc-block">
        <h2>{block.title}</h2>
        <ul className="detail-list">
          {block.items.map((item) => <li key={item}><span className="list-dot" />{item}</li>)}
        </ul>
      </section>
    );
  }

  if (block.kind === "flow") {
    return (
      <section className="doc-block">
        <h2>{block.title}</h2>
        <div className="flow-row">
          {block.items.map((item, index) => (
            <article className="flow-card" key={item.title}>
              <span className="flow-index">{String(index + 1).padStart(2, "0")}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              {index < block.items.length - 1 && <ArrowRight className="flow-arrow" size={17} />}
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (block.kind === "table") {
    return (
      <section className="doc-block">
        <h2>{block.title}</h2>
        <div className="table-wrap">
          <table>
            <thead><tr>{block.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={`${block.title}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  const example = exampleById.get(block.exampleId);
  return example ? <CodePanel example={example} /> : null;
}

function ChainIdExample() {
  return (
    <div className="rpc-example">
      <div className="rpc-example-head"><span>JSON-RPC</span><span>Read the source network</span></div>
      <pre>{`curl -sS "$SOURCE_RPC" \\
  -H "content-type: application/json" \\
  --data '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'`}</pre>
      <div className="rpc-response"><span>Use the returned hex value</span><code>parse as a decimal uint256 → sourceChainId_</code></div>
      <div className="rpc-example-head rpc-ts-head"><span>TypeScript · viem</span><span>Confirm the same endpoint</span></div>
      <pre>{`const chain = await publicClient.getChainId();
const sourceChainId = BigInt(chain);

// Pass this exact value when configuring the Arithmos receiver.
await deployReceiver({ sourceChainId_ : sourceChainId });`}</pre>
      <p className="rpc-note">On the source contract, use <code>block.chainid</code> rather than a manually copied constant.</p>
    </div>
  );
}

const groupOf = (id: string) => groups.find((group) => group.ids.includes(id))?.title ?? "Docs";

const ILLUSTRATIONS: Record<string, { clip: string; eyebrow: string; title: string; body: string }> = {
  model: { clip: "dev-bridge", eyebrow: "How a route moves value", title: "Lock on the source. Prove it. Credit on Arithmos.", body: "Every Shield and Unshield crosses the same path: a source vault event, a 2-of-3 attestor proof, and an Arithmos contract that checks it before minting or releasing." },
  shield: { clip: "dev-bridge", eyebrow: "Shield", title: "One finalized lock, one credit.", body: "The receiver only mints after it sees two distinct attestor signatures over the exact source event." },
  unshield: { clip: "dev-bridge", eyebrow: "Unshield", title: "Burn on Arithmos, release at the source.", body: "The return path mirrors Shield: a finalized request, a fresh quorum proof, and a one-time release." },
  "ledger-auth": { clip: "dev-keys", eyebrow: "Post-quantum authorization", title: "Two post-quantum signatures guard every withdrawal.", body: "ML-DSA-87 and SLH-DSA sign the same contract-computed action. Neither one can stand in for the other." },
  security: { clip: "dev-keys", eyebrow: "Security", title: "Invariants first, then features.", body: "Route identity, replay state, and backing stay aligned at every boundary." },
  deploy: { clip: "dev-code", eyebrow: "Deploy and test", title: "Ship the route, then try to break it.", body: "Deploy both sides, start three attestors and a relayer, and run the full lifecycle on a low-value test." },
  attestors: { clip: "dev-code", eyebrow: "Operators", title: "Three signers, two to agree.", body: "Each attestor runs on its own keys and RPCs and signs only finalized events." },
};

function LoopClip({ clip, label }: { clip: string; label: string }) {
  const base = import.meta.env.BASE_URL;
  return (
    <video
      className="loop-clip"
      src={`${base}media/${clip}.mp4?v=1`}
      poster={`${base}media/${clip}-poster.jpg?v=1`}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
    />
  );
}

function SectionView({ section }: { section: DocSection }) {
  const art = ILLUSTRATIONS[section.id];
  return (
    <div className="section-view">
      <div className="section-heading">
        <div className="breadcrumb"><span>Developer docs</span><ChevronRight size={12} /><span>{groupOf(section.id)}</span></div>
        <h1>{section.label}</h1>
        <p>{section.subtitle}</p>
      </div>
      {section.id === "start" && (
        <div className="hero-panel" data-testid="hero-start">
          <div className="hero-copy">
            <span className="eyebrow eyebrow-light">Arithmos developer portal</span>
            <h2>Build a route<br />that you operate.</h2>
            <p>Deploy an escrow on your source EVM network, configure the matching receiver on Arithmos, and run your own attestors and relayer through Shield and Unshield.</p>
            <div className="hero-meta">
              <span><Globe2 size={14} /> Chain ID <strong>7777002</strong></span>
              <span><ShieldCheck size={14} /> Quorum <strong>2 of 3</strong></span>
              <span><KeyRound size={14} /> <strong>ML-DSA-87 + SLH-DSA</strong></span>
            </div>
          </div>
          <div className="hero-art"><LoopClip clip="dev-code" label="A developer writing and deploying route code" /></div>
        </div>
      )}
      {art && (
        <div className="illustration-card" data-testid={`illustration-${section.id}`}>
          <div className="illustration-media"><LoopClip clip={art.clip} label={art.title} /></div>
          <div className="illustration-copy">
            <span className="eyebrow">{art.eyebrow}</span>
            <h2>{art.title}</h2>
            <p>{art.body}</p>
          </div>
        </div>
      )}
      <div className="doc-content">
        {section.blocks.map((block, index) => (
          block.kind === "code" && block.exampleId === "chain-id"
            ? <ChainIdExample key={`${section.id}-${index}`} />
            : <BlockView key={`${section.id}-${index}`} block={block} />
        ))}
      </div>
      <div className="section-footer">
        <span><Clipboard size={13} /> Arithmos developer guide</span>
        <span>{section.label}</span>
      </div>
    </div>
  );
}

function App() {
  const initialSection = window.location.hash.slice(1);
  const [activeId, setActiveId] = useState(
    sections.some((section) => section.id === initialSection) ? initialSection : "start",
  );
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return window.localStorage.getItem("arithmos-developer-docs-theme") === "dark" ? "dark" : "light";
    } catch {
      return "dark";
    }
  });
  const [query, setQuery] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const activeSection = sections.find((section) => section.id === activeId) ?? sections[0];
  const ActiveSectionIcon = activeSection.icon;
  const normalizedQuery = query.trim().toLowerCase();

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("arithmos-developer-docs-theme", theme);
    } catch {
      // Keep the selected theme for this session when storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    const syncHash = () => {
      const id = window.location.hash.slice(1);
      if (sections.some((section) => section.id === id)) setActiveId(id);
    };
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.key === "/"
        && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName ?? "")
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    window.addEventListener("keydown", handleShortcut);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
      window.removeEventListener("keydown", handleShortcut);
    };
  }, []);

  const filteredGroups = useMemo(
    () => groups.map((group) => ({
      ...group,
      items: group.ids
        .map((id) => sections.find((section) => section.id === id))
        .filter((section): section is DocSection => Boolean(section))
        .filter((section) =>
          !normalizedQuery
          || `${section.label} ${section.subtitle} ${section.keywords} ${JSON.stringify(section.blocks)}`
            .toLowerCase()
            .includes(normalizedQuery),
        ),
    })).filter((group) => group.items.length > 0),
    [normalizedQuery],
  );

  function selectSection(id: string) {
    setActiveId(id);
    window.history.pushState(null, "", `#${id}`);
    setMobileNavOpen(false);
    setQuery("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="docs-app">
      <header className="topbar">
        <button className="mobile-menu-button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation" data-testid="button-open-navigation">
          <Menu size={20} />
        </button>
        <a className="brand-lockup" href="https://arithmos.fun" aria-label="Arithmos home">
          <img src={`${import.meta.env.BASE_URL}arithmos-logo.png`} alt="" />
          <strong>Arithmos Developers</strong>
        </a>
        <div className="topbar-actions">
          <button
            className="icon-button"
            type="button"
            onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            aria-pressed={theme === "dark"}
            data-testid="button-toggle-theme"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <a className="button-primary" href="https://markets.arithmos.fun" data-testid="link-markets">Open Markets <ArrowRight size={14} /></a>
          <a className="button-chip" href="https://explorer.arithmos.fun" target="_blank" rel="noreferrer" data-testid="link-explorer-top"><span className="live-dot" /> Mainnet</a>
        </div>
      </header>
      <div className="docs-layout">
        {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
        <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`} data-testid="sidebar-navigation">
          <div className="sidebar-topline">
            <div className="sidebar-heading">Documentation</div>
            <button className="mobile-close-button" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" data-testid="button-close-navigation"><X size={18} /></button>
          </div>
          <label className="search-box">
            <Search size={15} />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the docs"
              aria-label="Search documentation"
              data-testid="input-search-docs"
            />
            <kbd>/</kbd>
          </label>
          <div className="nav-groups">
            {filteredGroups.length === 0 && <p className="no-results">No sections match “{query}”.</p>}
            {filteredGroups.map((group) => (
              <div className="nav-group" key={group.title}>
                <div className="nav-group-title">{group.title}</div>
                {group.items.map((item) => {
                  return (
                    <button
                      className={`nav-item ${activeId === item.id ? "nav-item-active" : ""}`}
                      key={item.id}
                      onClick={() => selectSection(item.id)}
                      data-testid={`nav-${item.id}`}
                      aria-current={activeId === item.id ? "page" : undefined}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="sidebar-bottom">
            <div className="sidebar-network-card">
              <span className="network-status"><span className="live-dot" /> Network target</span>
              <strong>Arithmos Mainnet</strong>
              <code>chainId 7777002</code>
            </div>
            <a className="sidebar-external" href="https://explorer.arithmos.fun" target="_blank" rel="noreferrer" data-testid="link-explorer">
              Open Explorer <ArrowRight size={14} />
            </a>
          </div>
        </aside>
        <main className="main-panel" data-testid="main-document-content">
          <div className="mobile-current">
            <span><ActiveSectionIcon size={15} /> {activeSection.label}</span>
            <button onClick={() => setMobileNavOpen(true)} data-testid="button-menu-mobile">Sections <Menu size={15} /></button>
          </div>
          <SectionView section={activeSection} />
        </main>
      </div>
    </div>
  );
}

export default App;
