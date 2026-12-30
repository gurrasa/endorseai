# Security review of EndorseAI.sol

Review of `packages/hardhat/contracts/EndorseAI.sol` against the checklist in plan section 10.3 (issue #8). Deployed version: `0xb510b07621710a0dfc46850fe8b651db7a27a7d3` on Sepolia.

## 1. Access control

| Function | Who may call | Check |
| --- | --- | --- |
| `registerAthlete` | Any unregistered wallet | `!registered` |
| `updateProfileHash`, `setImagesHash` | Registered athlete | `onlyRegistered` |
| `createOffer` | Any wallet except the athlete | `msg.sender != athlete` |
| `acceptOffer`, `rejectOffer`, `claim`, `revokeLicence` | The offer's athlete | `msg.sender == offer.athlete` |
| `withdrawOffer` | The offer's company | `msg.sender == offer.company` |
| `withdrawRefund` | Any wallet, own balance only | reads `refunds[msg.sender]` |

An offer id that does not exist has `athlete` and `company` set to `address(0)`, so every call on it fails the access check. Result: **pass**. All access checks are covered by unit tests.

## 2. ETH transfers: nonReentrant and Checks-Effects-Interactions

| Function | `nonReentrant` | State changed before the transfer |
| --- | --- | --- |
| `rejectOffer` | Yes | `status = Rejected` |
| `withdrawOffer` | Yes | `status = Withdrawn` |
| `claim` | Yes | `claimed += payout` |
| `revokeLicence` | Yes | `status = Revoked`, `revokedAt`, `claimed`, `refunds[company]` |
| `withdrawRefund` | Yes | `refunds[msg.sender] = 0` |

Every transfer uses `call` and checks the result. Result: **pass**. The tests "cannot refund twice" and "Nothing to claim" show that a second call pays nothing.

## 3. Events for every status change

| Change | Event |
| --- | --- |
| Registration, profile and images update | `AthleteRegistered`, `ProfileUpdated`, `ImagesUpdated` |
| → Pending | `OfferCreated` |
| → Accepted / Rejected / Withdrawn / Revoked | `OfferAccepted`, `OfferRejected`, `OfferWithdrawn`, `LicenceRevoked` |
| Payouts | `Claimed`, `RefundWithdrawn` |

Expiry is not a stored status: an offer counts as expired when `block.timestamp >= expiresAt`, so it has no event. Result: **pass**.

## 4. No personal data on chain

The contract only stores wallet addresses, hashes (`profileHash`, `imagesHash`, `termsHash`), amounts and timestamps. The frontend builds `profileHash` as `keccak256(salt:profile)` with a random 32-byte salt, so the profile cannot be guessed from the hash. Images are hashed in the browser and never uploaded to the chain. Result: **pass**.

## Findings and decisions

1. **Push refunds could block a revocation (fixed by design).** If `revokeLicence` sent the company's refund directly, a company contract that rejects ETH could make every revocation fail and keep the licence alive. The refund is therefore credited to `refunds[company]` and withdrawn with `withdrawRefund` (pull over push).
2. **Rejecting or withdrawing can fail for a company that rejects ETH.** This only affects that company's own refund. The athlete can let the offer expire instead. Accepted risk.
3. **Late acceptance earns retroactively.** If `expiresAt` is after `licenceStart` and the athlete accepts late, `earned` counts from `licenceStart`. This follows the agreed licence period. Accepted.
4. **Rounding.** `earned` rounds down, so the athlete can be a few wei behind during the licence. At `licenceEnd` the full amount is earned. Accepted.
5. **Unbounded id lists.** `getOffersByAthlete` and `getOffersByCompany` return whole arrays. They are only called off chain as views, so there is no gas risk for transactions. Accepted.
