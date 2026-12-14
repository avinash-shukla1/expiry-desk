# Counter problem

Two deliveries of the same product can carry different dates. A total like “8 packs” hides the 3 packs that need to move first. A counter worker should be able to find the earlier lot and record a sale without doing stock arithmetic.

## Decisions

1. One product is a single pack size. Match by trimmed, case-insensitive product name. Batch codes identify individual deliveries per product.
2. The expiry date is the last sellable local calendar day. Exclude earlier dates. The next seven days include today through day six. Show acquisition cost, not projected revenue.
3. Preview a sale using earliest expiry first, then batch code. A shortfall rejects the whole sale. Record the exact picking list and quantities with the movement.
4. Separate a practice shop from a blank personal book. Keep records on the device. Use an IndexedDB transaction to recheck the preview against current stock before writing.
5. Ship a static phone-friendly site. Automate the stock tests and a browser check of the actual site.

## Acceptance

- With 3 early and 5 later packs, a 4-pack sale takes 3 and 1. A second request for 5 fails without changing the remaining 4.
- Expired packs cannot be sold. Discarding expired stock must show up in the activity log.
- Reject fractional amounts of a pack, negative units, duplicate batch codes and impossible dates.
- A stale tab cannot overwrite another sale. Midnight must not silently substitute a different batch.
- Demo actions do not change the personal book. A refresh keeps the last committed state.
