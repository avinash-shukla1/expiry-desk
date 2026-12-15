# Expiry Desk

An offline-first inventory desk for small shops. It helps you pick the earliest-expiring batch and see how much acquisition cost is at risk before stock goes to waste.

## Run locally

From the repository root, run `python -m http.server 8000 --directory docs` (use `python3` or `py` if needed), then open [http://localhost:8000](http://localhost:8000). There is no app build, API key, or hosted database. Do not open the HTML directly as a file; browser modules and storage need a web origin.

- **Demo shop** has synthetic deliveries. Preview a four-pack sale of fresh curd to see three packs from the earlier batch and one from the later batch.
- **My shop** starts blank. Add batch quantities, per-pack acquisition cost, and expiry dates.
- **Expiry watch** shows the seven-day acquisition-cost exposure and takes you straight to the batches due soon.
- **Activity** shows committed sales and discards. **Compare** uses a synthetic fixture to show FIFO versus first-expiry-first-out (FEFO); it is not a real-world savings claim.

Expiry day is the last sellable local calendar day. Seven-day exposure includes today through day six. Sales are all or nothing; a second tab or a day change invalidates a stale preview. Browser storage is per device and origin and is not a backup. Clearing browser data removes personal records.

## Verify

Requires Node.js 22+ for tests.

```sh
node --test
npm install --no-save --package-lock=false playwright@1.58.2
npx playwright install chromium
node scripts/browser-smoke.mjs
```

The smoke test runs the real static entry point in an isolated browser at a 390px viewport by default (set `EXPIRY_VIEWPORT=1440` to check desktop). It checks stock picking, shortfalls, concurrent tabs, persistence, discards, the comparison view, and separate books. See [PLAN.md](PLAN.md) and [AGENTS.md](AGENTS.md) for project decisions and conventions.
