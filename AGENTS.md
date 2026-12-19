# UptimeX engineering guide

UptimeX is an independent, MIT-licensed fork of Uptime Kuma. This repository is its own product:
it has its own name, releases and roadmap. Upstream's contributor policy (including its
anti-AI-slop warning) was written for pull requests sent to
`louislam/uptime-kuma`; it is not the working policy for this repository. Do not submit
LLM-generated pull requests to upstream on the user's behalf.

## Rules

- Follow the boundaries and conventions in [docs/ENGINEERING.md](./docs/ENGINEERING.md).
- Keep product identity in [src/brand.ts](./src/brand.ts). Do not scatter the product name in new
  components.
- Put pure logic (math, layout, parsing, state derivation) in small `*-model.ts` / `*-layout.ts`
  modules and test it. UI components should stay thin.
- Prefer repositories/services or focused modules over adding code to the legacy hotspots:
  `server/server.js`, `server/client.js`, `server/database.js` and `src/mixins/socket.js`.
- New features must not break the existing E2E selectors or flows.
- Keep the LICENSE and upstream copyright notices. Never remove attribution.

## Verify before committing

```bash
npm run lint
npm run build
node --import=tsx --import=./test/setup.ts --test test/frontend-test/*.ts
npm run test-backend
```

For UI flows, also run the relevant Playwright spec after `npm run build`.

## E2E timing

Do not run the Playwright E2E suite as part of an intermediate edit loop. It is
slow and is a milestone check, not a unit test. During development use lint,
build and the fast unit/integration tests. Run E2E at the end of a milestone or
when the operator explicitly asks. When the operator should run it, hand them
the commands instead:

```bash
npm run build
npm run test-e2e
npx playwright test test/e2e/specs/<spec>.spec.js
```

## Uptime math

- Uptime is stored as a ratio in `[0, 1]`; display clamps it to `[0, 100]` and formats two
  decimals. Unknown values display as an em dash.
- Latency is stored in milliseconds and rounded only at display time.
- Average latency is weighted by the number of actual ping samples; an UP beat without a
  finite latency still counts toward uptime but must not dilute the average.
- Every new formula needs a unit test under `test/frontend-test` or `test/backend-test`.
- Honeycomb orientation, gaps and row offsets are defined by
  [src/honeycomb-layout.ts](./src/honeycomb-layout.ts) and covered by tests; do not re-derive the
  geometry inside components.
