# UptimeX engineering guidelines

This document is the working agreement for the UptimeX fork. It exists so that "modernise the
code" means concrete, reviewable rules rather than a rewrite every second month.

## 1. Shape of the system

```
src/                     Vue 3 SPA
  pages/                 routed screens (compose components, hold no persistence logic)
  components/            reusable view components
  mixins/socket.js       the socket state shared by the SPA (legacy hotspot)
  *-model.ts             pure domain/model helpers
  *-layout.ts            pure geometry helpers
  honeycomb-groups.ts    pure cluster grouping and color assignment
  heartbeat-range.ts     pure heartbeat-window aggregation
  brand.ts               product identity
server/                  Node.js + Express + Socket.IO backend
  monitor-types/         one class per monitor type
  notification-providers/ one class per notification provider
  monitor-import.js      CSV/YAML monitor import templates and normalization
  model/                 persistence models
  socket-handlers/       socket event handlers
  routers/               REST routes
  uptime-calculator.js   inherited uptime/statistics calculator (extract gradually)
  uptime-data-result.js  pure uptime/latency result shared by stats, charts and Prometheus
  redbean-postgres.js    PostgreSQL compatibility adapter for redbean-node
db/                      Knex migrations
test/                    unit, integration and E2E suites
```

`server/server.js`, `server/client.js`, `server/database.js` and `src/mixins/socket.js` are legacy
hotspots. They are allowed to remain for compatibility, but new business logic belongs in focused
modules that they call.

## 2. SOLID in practice

- **Single responsibility** — one module owns one reason to change. A Vue page composes data and
  views; it does not format uptime, request history or lay out tiles itself.
- **Open/closed** — monitor types and notification providers are registered and selected through
  their existing contracts. Adding a provider should not edit a central switch statement.
- **Liskov substitution** — every monitor type and notification provider must honour the
  interface of its base class/contract, including error and timeout behaviour.
- **Interface segregation** — pass the smallest data a function needs. Pure helpers take plain
  objects, not the Vue root or a live socket.
- **Dependency inversion** — domain logic does not depend on Vue, Socket.IO, Express or Knex.
  Adapters call into it, not the other way round.

Concrete rules that follow:

1. Pure math, layout, parsing and state derivation live in `src/*-model.ts` or `src/*-layout.ts`
   and are covered by `node:test` tests under `test/frontend-test/`.
2. Components read state through computed properties. They do not reach into the DOM or mutate
   shared state in place.
3. New socket events are added in a dedicated socket handler and documented in the UI contract;
   do not grow `src/mixins/socket.js` with feature-specific branches.
4. New persistence code goes through a model/repository. If a query needs a dialect-specific
   expression, isolate it behind a repository method and test it for every supported database.
5. Extract first, then add. If a feature needs more than a few lines inside a hotspot, create the
   module and make the hotspot call it.

## 3. Math rules

| Concept | Contract |
|---|---|
| Uptime ratio | `0..1`, displayed as `ratio * 100` with two decimals, clamped to `0..100`. Missing data shows `—`. |
| Latency | Stored in milliseconds. Round only at display time. |
| Ping average | Weighted by the number of actual ping samples (`pingCount` in the bucket), not by UP beats. An UP beat with no finite latency still counts toward uptime but not toward latency. |
| Honeycomb geometry | Pointy-top hexagons with height `width * 2 / sqrt(3)`. Rows alternate `N` and `N-1` tiles and are centred, which creates the half-tile offset. |
| Honeycomb sizing | Columns are limited by container width, tile count and a maximum row length. See `computeHoneycombLayout`. |
| Status counts | Computed from `lastBeatRaw` on the throttled `heartbeatVersion` trigger, not on every heartbeat, so a dashboard with thousands of monitors stays responsive. |

New formulas need tests that cover normal values, boundaries and bad data. Never hide a math bug
with a rounding change; add a failing test first.

## 4. UI rules

- Use the existing design tokens and theme variables. New screens must work in light and dark mode.
- Every interactive element needs a role/label or aria attribute. Visual-only tiles must have a
  text alternative (the honeycomb tiles expose an aria-label and a tooltip).
- Colour is not the only status signal; icons, text or tooltips must accompany it.
- Respect `prefers-reduced-motion` when adding animation.
- Keep colours for statuses consistent with the existing app: up = green, down = red,
  pending = amber, maintenance = blue, paused = grey.
- New views must include loading and empty states.

## 5. Database rules

- SQLite, MariaDB/MySQL and PostgreSQL are supported. PostgreSQL has adapter-level
  integration coverage; the app-level database matrix is still being expanded.
- All schema changes go through a new Knex migration under `db/knex_migrations/`.
- Avoid raw dialect-specific SQL unless it is isolated in a repository and covered by tests.
- Test new queries against every supported database in CI; a driver in `package.json` is not
  support.

## 6. Verification harness

Run before every commit:

```bash
npm run lint
npm run build
node --import=tsx --import=./test/setup.ts --test test/frontend-test/*.ts
```

Run the broader suites when relevant:

```bash
npm run test-backend
npm run test-e2e       # requires a built frontend
```

Definition of done for a change:

1. `npm run lint` and `npm run build` pass.
2. New pure logic has unit tests; fixed bugs have regression tests.
3. Existing E2E flows still pass when selectors or routes are touched.
4. UI changes are checked in both themes and at a phone-sized viewport.
5. No new code is added to the legacy hotspots without a module boundary.

## 7. Current priorities

1. **PostgreSQL hardening** — add an explicit CI matrix and browser setup coverage; keep the
   adapter integration tests green.
2. **Brand pass** — finish replacing upstream branding in server-side notification defaults and
   documentation.
3. **Refactor hotspots** — extract socket event groups, monitor scheduling and stats math into
   testable modules.
4. **Uptime math coverage** — pin down the uptime calculator's boundary and bucket behaviour.
5. **Release pipeline** — define UptimeX containers and version tags once the product stabilises.
