# EndorseAI

EndorseAI is a dApp where athletes license their likeness to brands for AI-generated advertising. A brand sends an offer with the intended use, channels, region, licence period and payment. The payment is held in escrow by a smart contract and earned by the athlete linearly over the licence period. The athlete can revoke consent at any time: the unearned part goes back to the brand and image access stops immediately.

No personal data is stored on chain. Athletes are identified by their wallet, a salted profile hash and the hash of their reference images.

## Live contract (Sepolia)

| | |
| --- | --- |
| Contract | `0xb510b07621710a0dfc46850fe8b651db7a27a7d3` |
| Network | Ethereum Sepolia (chain id 11155111) |
| Etherscan | [sepolia.etherscan.io/address/0xb510…a7d3](https://sepolia.etherscan.io/address/0xb510b07621710a0dfc46850fe8b651db7a27a7d3) |
| Verified source | [Sourcify (exact match)](https://repo.sourcify.dev/11155111/0xb510b07621710a0dfc46850fe8b651db7a27a7d3) |

## Architecture

| Part | Where | What it does |
| --- | --- | --- |
| Smart contract | `packages/hardhat/contracts/EndorseAI.sol` | Offers, escrow, licence periods, linear earning, claim and revocation. |
| Contract tests | `packages/hardhat/test/EndorseAI.ts` | 61 unit tests, including time-dependent payouts and reentrancy attacks (`contracts/test/ReentrantReceiver.sol`). |
| Frontend | `packages/nextjs/app/athlete`, `packages/nextjs/app/company`, `packages/nextjs/components/endorseai` | Athlete and company dashboards, offer cards and agreement history read from contract events. |
| Backend API | `packages/nextjs/app/api`, `packages/nextjs/services/endorseai/server.ts` | Stores profiles, salts and versioned image folders, and serves images only during an active licence. |
| Off-chain storage | `packages/nextjs/.data/` (git-ignored) | `profiles.json` and `images/<address>/<imagesHash>/`. |

### API routes

Every request is signed with the caller's wallet. The signed message names the action, the address and a timestamp, and is valid for 5 minutes.

| Route | Caller | Checks |
| --- | --- | --- |
| `POST /api/profile` | Athlete | Registered on chain, and `keccak256(salt:profile)` equals the profile hash on chain. |
| `POST /api/images` | Athlete | Registered on chain. Stores the images in a new folder named after their hash. |
| `POST /api/images/access` | Company | Caller is the offer's company, `isLicenceActive` is true, and the stored images still match the hash frozen in the offer. |
| `POST /api/profile/delete` | Athlete | Deletes the profile, the salt and every image version that no active licence uses. |

## Smart contract

`packages/hardhat/contracts/EndorseAI.sol`

| Function | Who | What it does |
| --- | --- | --- |
| `registerAthlete(profileHash)` | Any wallet | Registers the caller as an athlete. |
| `updateProfileHash(profileHash)` | Athlete | Replaces the profile hash. |
| `setImagesHash(imagesHash)` | Athlete | Sets the hash of the athlete's current image set. |
| `createOffer(athlete, termsHash, expiresAt, licenceStart, licenceEnd)` | Company | Creates a Pending offer, holds the payment in escrow and snapshots the athlete's images hash. |
| `acceptOffer(id)` / `rejectOffer(id)` | Athlete | Accepts the offer, or rejects it and refunds the company. |
| `withdrawOffer(id)` | Company | Withdraws a Pending offer (also after expiry) and gets a refund. |
| `claim(id)` | Athlete | Pays out what has been earned so far and not yet claimed. |
| `revokeLicence(id)` | Athlete | Ends the licence early: pays the athlete what was earned and credits the rest to the company. |
| `withdrawRefund()` | Company | Withdraws refunds credited by `revokeLicence` (pull payment). |
| `earned(id)`, `isLicenceActive(id)`, `getOffer(id)`, `getOffersByAthlete(address)`, `getOffersByCompany(address)` | Anyone | Read-only views. |

Funds are only moved with Checks-Effects-Interactions and OpenZeppelin's `ReentrancyGuard`.

## Running the app

Requirements: Node 22 or later, Yarn and MetaMask.

```
yarn install
yarn start
```

Open http://localhost:3000 and connect MetaMask on Sepolia. The app uses the deployed contract above, and the backend runs inside the Next.js app.

### Local backup (no testnet needed)

```
yarn chain
yarn deploy
NEXT_PUBLIC_USE_LOCAL_CHAIN=true yarn start
```

Then switch the wallet to the Hardhat network in the app. Scaffold-ETH's burner wallet and faucet work on the local chain.

## Tests and documentation

```
yarn test
```

- `docs/security-review.md`: security review of the contract.
- `docs/e2e-checklist.md`: manual end-to-end test of the full flow.
- `docs/project-log.md`: project log.

## What comes from Scaffold-ETH 2

The project was started from the Scaffold-ETH 2 template (create-eth 2.1.0). From the template come the Hardhat and Next.js setup, the deploy tooling, the `scaffold-eth` hooks and components, the wallet connection, the debug page and the block explorer page. Everything listed under Architecture was written for EndorseAI. The layout, header, footer, start page and styling were redesigned for EndorseAI.

## Built on Scaffold-ETH 2

<h4 align="center">
  <a href="https://docs.scaffoldeth.io">Documentation</a> |
  <a href="https://scaffoldeth.io">Website</a>
</h4>

🧪 An open-source, up-to-date toolkit for building decentralized applications (dapps) on the Ethereum blockchain. It's designed to make it easier for developers to create and deploy smart contracts and build user interfaces that interact with those contracts.

> [!NOTE]
> 🤖 Scaffold-ETH 2 is AI-ready! It has everything agents need to build on Ethereum. Check `.agents/`, `.claude/`, `.opencode` or `.cursor/` for more info.

⚙️ Built using NextJS, RainbowKit, Hardhat, Wagmi, Viem, and Typescript.

- ✅ **Contract Hot Reload**: Your frontend auto-adapts to your smart contract as you edit it.
- 🪝 **[Custom hooks](https://docs.scaffoldeth.io/hooks/)**: Collection of React hooks wrapper around [wagmi](https://wagmi.sh/) to simplify interactions with smart contracts with typescript autocompletion.
- 🧱 [**Components**](https://docs.scaffoldeth.io/components/): Collection of common web3 components to quickly build your frontend.
- 🔥 **Burner Wallet & Local Faucet**: Quickly test your application with a burner wallet and local faucet.
- 🔐 **Integration with Wallet Providers**: Connect to different wallet providers and interact with the Ethereum network.

![Debug Contracts tab](https://github.com/scaffold-eth/scaffold-eth-2/assets/55535804/b237af0c-5027-4849-a5c1-2e31495cccb1)

## Requirements

Before you begin, you need to install the following tools:

- [Node (>= v22.13.0)](https://nodejs.org/en/download/)
- Yarn ([v1](https://classic.yarnpkg.com/en/docs/install/) or [v2+](https://yarnpkg.com/getting-started/install))
- [Git](https://git-scm.com/downloads)

## Quickstart

To get started with Scaffold-ETH 2, follow the steps below:

1. Install dependencies if it was skipped in CLI:

```
cd my-dapp-example
yarn install
```

2. Run a local network in the first terminal:

```
yarn chain
```

This command starts a local Ethereum network using Hardhat. The network runs on your local machine and can be used for testing and development. You can customize the network configuration in `packages/hardhat/hardhat.config.ts`.

3. On a second terminal, deploy the test contract:

```
yarn deploy
```

This command deploys a test smart contract to the local network. The contract is located in `packages/hardhat/contracts` and can be modified to suit your needs. The `yarn deploy` command uses the deploy script located in `packages/hardhat/deploy` to deploy the contract to the network. You can also customize the deploy script.

4. On a third terminal, start your NextJS app:

```
yarn start
```

Visit your app on: `http://localhost:3000`. You can interact with your smart contract using the `Debug Contracts` page. You can tweak the app config in `packages/nextjs/scaffold.config.ts`.

Run smart contract test with `yarn hardhat:test`

- Edit your smart contracts in `packages/hardhat/contracts`
- Edit your frontend homepage at `packages/nextjs/app/page.tsx`. For guidance on [routing](https://nextjs.org/docs/app/building-your-application/routing/defining-routes) and configuring [pages/layouts](https://nextjs.org/docs/app/building-your-application/routing/pages-and-layouts) checkout the Next.js documentation.
- Edit your deployment scripts in `packages/hardhat/deploy`


## Documentation

Visit our [docs](https://docs.scaffoldeth.io) to learn how to start building with Scaffold-ETH 2.

To know more about its features, check out our [website](https://scaffoldeth.io).

## Contributing to Scaffold-ETH 2

We welcome contributions to Scaffold-ETH 2!

Please see [CONTRIBUTING.MD](https://github.com/scaffold-eth/scaffold-eth-2/blob/main/CONTRIBUTING.md) for more information and guidelines for contributing to Scaffold-ETH 2.