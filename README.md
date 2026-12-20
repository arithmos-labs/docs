# Arithmos Developer Docs

Source of [developers.arithmos.fun](https://developers.arithmos.fun): the guide for building and operating your own EVM-to-Arithmos route.

It covers source-chain setup, the source and Arithmos contracts, Shield, Unshield, route factories, attestors, password-encrypted ML-DSA-87 authorization (what Arithmos Markets uses) with an optional SLH-DSA withdrawal check for developer-built routes, deployment, and events.

## Network

| Field | Value |
| --- | --- |
| Chain ID | 7777002 (0x76aaea) |
| RPC | https://rpc.arithmos.fun |
| Explorer | https://explorer.arithmos.fun |

## Run locally

```sh
pnpm install
pnpm dev
```

## Build

```sh
pnpm install --frozen-lockfile
pnpm build
```

The output in `dist/` is a static site with no server, database, or secrets.

## Contributing

Corrections are welcome. Open an issue or a pull request. The page content lives in `src/App.tsx` (the `sections` array) and the code samples in `src/lib/contract-examples.ts`.

## License

Documentation text and code samples are licensed under [CC BY 4.0](LICENSE).

Related repositories: [arithmos-node](https://github.com/arithmos-labs/arithmos-node), [arithmos-ledger](https://github.com/arithmos-labs/arithmos-ledger).
