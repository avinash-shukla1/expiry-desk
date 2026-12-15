# Expiry Desk

A shop counter can see eight packs in stock and still miss that three expire before the rest. Expiry Desk is a small inventory tool designed to help the person at the counter pick the right batch and see how much stock is at risk.

**Status: planning only on the public repository.** There is no published app, runnable release, or passing CI run here yet. See [PLAN.md](PLAN.md) for the acceptance criteria and [AGENTS.md](AGENTS.md) for development conventions.

## Planned counter workflow

1. Record deliveries by product, batch code, pack count, cost, and expiry date.
2. See which stock has expired and which expires within seven calendar days, including today. Risk uses acquisition cost, not projected revenue.
3. Preview a sale with the earliest eligible expiry first. If stock is short, reject the whole sale. Log the exact batches and quantities for committed sales or discards.

The practice shop is designed to be separate from the personal book. The app is planned as a static, phone-friendly site with storage on the device. A preview must be rechecked in an IndexedDB transaction before saving so another tab or a date change cannot silently change the sale.

## Before the first release

- Verify that selling four against batches of three and five takes three plus one, and that a subsequent request for five leaves all four remaining packs unchanged.
- Check expiry day boundaries, invalid quantities and dates, duplicate batches, stale previews, refresh persistence, and practice/personal separation.
- Add automated stock tests and a browser smoke test, then link a public demo or runnable release with setup instructions.
