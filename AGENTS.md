# Expiry Desk

This is an independent shop counter app. A shopkeeper needs to know which pack to pick and which stock to pull from the shelf.

## Working rules

- Keep sample stock separate from personal stock. Use synthetic products for tests and screenshots.
- Keep expiry, money, quantity, and allocation rules in docs/stock.js. Work in integer paise and calendar days.
- Demo success case: receive 3 early units and 5 later units, sell 4, verify the split is 3 + 1 and 4 remain. A rejected sale must leave no partial movement.
- Cover changes with node --test. The site in docs/ must work without a build, CDN, API key, or remote database.
- Check the sale preview, a stale preview, empty stock, and phone layout after UI changes. Use real buttons, labels, and keyboard focus.
- Keep evidence factual. Record actual commands and failures. Never publish account details, chat transcripts, or private shop data in the repository.
