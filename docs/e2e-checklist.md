# End-to-end test checklist

Manual test of the complete flow (plan section 10.4, issue #18), first on a local Hardhat node and then on Sepolia. Two wallets are used: one for the athlete (Elin Berg) and one for the company (Kinetic Drinks).

Mark each step with ✅ (passed) or ❌ (failed), and write what happened under Notes.

| Date | Tester | Contract (Sepolia) |
| --- | --- | --- |
| | | `0xb510b07621710a0dfc46850fe8b651db7a27a7d3` |

## Steps

| # | Step | How to test | Expected result | Local | Sepolia | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Registration | Athlete wallet: Athlete page → fill in name and sport → Register. | Transaction succeeds, profile hash shown under On-chain records, profile saved in `.data/profiles.json`. | | | |
| 2 | Image upload | Athlete: choose 2–3 images → Upload images. | Images saved in `.data/images/<address>/<imagesHash>/`, images hash shown on chain. | | | |
| 3 | Offer created and accepted | Company wallet: Company page → select the athlete → fill in the offer (licence start a few minutes ahead) → Send offer. Athlete: Accept. | Offer is Pending with the amount in escrow, then Accepted. | | | |
| 4 | Download during the licence | Company: after the licence has started, Download images on the offer. | The images are shown and can be saved. | | | |
| 5 | Claim | Athlete: Claim on the offer. | The athlete receives the earned amount, Claimed increases, a Claimed event appears in the history. | | | |
| 6 | Revocation | Athlete: Revoke licence. | Status becomes Revoked, the athlete receives the remaining earned amount. | | | |
| 7 | Refund to the company | Company: Withdraw in the refund box. | The company receives the unearned amount. | | | |
| 8 | Download refused after revocation | Company: Download images again. | Error "Access denied: the licence is not active". | | | |
| 9 | Profile deletion | Athlete: Delete profile → Delete my profile. | Profile and salt removed from `profiles.json`, image versions without an active licence removed. | | | |

## Extra checks

| Check | Expected result | Result | Notes |
| --- | --- | --- | --- |
| Reject an offer | Status Rejected, company refunded at once. | | |
| Withdraw an expired offer | Status Withdrawn, company refunded. | | |
| Offer to an athlete without images | The athlete cannot be selected in the list. | | |
| Paste wrong terms text on an offer | "The terms do NOT match the hash on chain." | | |

## Bugs found

| # | Description | Fixed in |
| --- | --- | --- |
| | | |
