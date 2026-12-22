# UptimeX repository context

## Identity

- **Product:** UptimeX, an open-source, self-hosted uptime monitoring tool.
- **Origin:** independent MIT-licensed fork of
  [Uptime Kuma](https://github.com/louislam/uptime-kuma), owned by
  `VibhuviOiO/UptimeX`.
- **Attribution:** keep the upstream copyright and permission notice in
  `LICENSE`. UptimeX is not affiliated with or endorsed by Uptime Kuma.
- **Version:** `package.json` is the source of truth (`1.2.0`). The server and
  the About page's frontend/backend version both derive from it.
- **Product page:** `https://vibhuvioio.com/uptimex/` holds the OiO website
  reference, screenshots and GitHub home link; the app's Help item links there.
- **AI Factory owner:** `uptimex_engineer`. All UptimeX requests in the OiO
  workspace are routed to that agent.

## Stack

- **Frontend:** Vue 3, Vite, Bootstrap 5, Socket.IO client, Chart.js, Vue I18n.
- **Backend:** Node.js >= 26.2, Express 4, Socket.IO 4, Knex + redbean-node,
  Better Auth, monitor types and notification providers.
- **Databases:** SQLite (`better-sqlite3`), MariaDB/MySQL (`mysql2`) and
  PostgreSQL (`pg`) are supported. The PostgreSQL integration test covers
  bootstrap, migrations, Better Auth and CRUD; the broader app-level matrix is
  still being expanded.
- **Tests:** `node:test` unit/integration tests, Testcontainers for database
  tests, and Playwright for browser flows.

## Repository map

```text
src/                       Vue 3 SPA
  pages/                   routed screens (Dashboard, Honeycomb, Setup, …)
  components/              shared components, including HoneycombTile.vue
  mixins/socket.js         realtime/session state (legacy hotspot)
  honeycomb-layout.ts      pure hex geometry
  honeycomb-model.ts       pure status/uptime/ping helpers
  brand.ts                 product identity and repository links
server/                    Node/Express/Socket.IO backend
  monitor-types/           one monitor type per class
  notification-providers/  one provider per service
  model/                   persistence models
  routers/                 REST routes
  socket-handlers/         socket handlers
  database.js              connection, Knex, auth DB and migrations
db/knex_migrations/        versioned schema migrations
test/                      frontend-test, backend-test, e2e
docs/ENGINEERING.md        SOLID, math, UI and database rules
docs/assets/               product screenshots
```

Legacy hotspots: `server/server.js`, `server/client.js`,
`server/database.js`, `server/uptime-calculator.js` and
`src/mixins/socket.js`. Add new logic in focused modules and make the hotspots
call them.

## Product state

- Brand and logo are UptimeX (`src/brand.ts`, `public/icon.svg`).
- The `/` route is the default home and is titled **Monitors**; `/monitors`
  remains as a compatibility URL for the same page. It
  renders every service on one honeycomb-style board. Group membership is shown only by the colour of each
  tile; there are no group headings or group cards. The board chooses its
  column count and tile size against both the available width and height;
  partial rows reserve invisible slots so the half-tile row offset never
  collides with the row above. It keeps search, a multi-select group filter
  with removable selected-group chips (matching the status chips with colour
  dots and counts), status filters and light/dark themes.
  Hovering a tile opens an interactive white stats card
  with a compact heartbeat bar, current/average response or ping, and 24h,
  30-day and 1-year uptime. The page owns that single card, so rapid hovering
  cannot leave duplicate popups open. The card stays open while the pointer is
  inside it and closes shortly after leaving. Clicking a tile opens a page-owned
  slide-over drawer with the full stats view: monitor target, heartbeat
  history, the same uptime/ping metrics, certificate/domain expiry when
  available, the ping chart and recent events. The heartbeat bar has a
  persisted range selector (auto, 24h, 7d, 30d, 90d, 1y) stored in
  localStorage; longer ranges come from the server's aggregated stat buckets.
  Heartbeat bars use a compact density so the drawer shows more, tighter
  strips. The drawer header is two lines: monitor name/id and status, then
  group/target and check interval.
  The drawer header/top also carries the monitor's description, tags, target
  and Pause/Resume, Edit, Clone and Delete actions; delete of a group supports
  the child-monitor option, and destructive actions use the normal confirms.
  Admin maintenance stays in the Maintenance page. Paused tiles are greyed;
  status icons are larger; under-maintenance detection uses the monitor's
  maintenance flag as well as heartbeat status. Compact tiles still show the
  heartbeat strips; only the ping text is hidden in compact mode.
  It does not navigate to the monitor details page; modified clicks still
  follow the tile link. The Monitors page uses the full viewport width with
  the same side padding as the navbar. Its status filter chips are also the
  service KPI list, so they count the 55 service tiles rather than group
  containers; they sit beside the multi-select group filter. The navbar has a
  Home icon and the brand logo both returning to `/`; Events is not a
  navbar item because the alerts bell's "View all events" opens the global
  events drawer. Status Pages is in the profile menu before Maintenance, not
  the top navbar. The list icon sits to the left of the Monitors title. The
  legacy Dashboard route is
  hidden from navigation and retained for monitor detail routes and existing
  automation; it no longer lays out a monitor-list sidebar. The hidden
  `/dashboard` page renders the legacy monitor list full-width for automation,
  while monitor detail/edit pages use the full content width. `/honeycomb`
  redirects to `/`. The navbar bell sits
  beside the profile menu and shows the current down-service count (matching
  the favicon and Down filter, with paused and group containers excluded)
  plus a recent-alerts dropdown that can open the full events drawer, not
  heartbeat toasts. Opening the bell does not clear its badge. The
  Monitors header has a Bulk Import button beside Create Monitor. Its modal
  downloads CSV (Excel-compatible) and YAML templates covering all 34 monitor
  types, selects import options, and runs the import as a server socket job
  with row-by-row progress, result counts and error details. Parent groups
  can be referenced by name or id and optionally created automatically.
  The
  drawer's ping chart now offers 30d, 90d and All (the server's one-year
  retained history) and defaults to All when no period is saved.
- A full-page **Monitor List** is available at `/list`. It uses the same shared
  Monitors header and filter bar as the board: title, list/board switch, search,
  Bulk Import, Create Monitor, groups, tags, and status (All, Up, Down, Pending,
  Maintenance, Unknown, Running, Paused). The page content is only the grouped
  list, rendered as a compact table on desktop and cards on mobile. Both views
  use the same service-only filter helpers, so option sets and counts stay in
  sync. Groups keep their collapse chevrons; rows show status, 24h uptime,
  average ping and the full heartbeat bar and open the same stats drawer as Monitors home
  (modified clicks still open the detail page). Clicking a group row opens its
  drawer; the chevron is the collapse control. A **checkbox** in the
  table header, left of the Name column, enters bulk selection; mobile shows a
  Select bar above the cards. Group checkboxes cascade to their services and
  the bulk toolbar offers Pause, Resume and Delete. All filter buttons use the
  same compact pill sizing, including the Tags dropdown. The table virtualizes
  each flat row, so group expand/collapse updates the visible list immediately.
  Heartbeat history requests still run when a lazy row/drawer mounts after live
  beats have accumulated; live beats are merged with the fetched history
  instead of causing the history request to be skipped.
  The list icon on Monitors opens this page. The legacy Dashboard route is kept
  for existing detail links and automation.
- Setup forms are slides, not separate pages: Create Monitor (`/add`) opens the
  existing `EditMonitor` form in a right-side `FormSlider` over the Monitors
  home (or `/list` when opened from the list). The maintenance list, Schedule
  Maintenance and maintenance edit/clone routes all open in the same slider.
  Settings (`/settings` and every `/settings/*` subpage) opens the existing
  Settings layout and subpages in a slider, preserving the Monitors or List
  page behind it. Status Pages management, Add Status Page and Edit Status Page
  open in the same slider over the current Monitors or List page; the status
  page editor is embedded in the slider with its own edit sidebar and preview.
  The editor never replaces the app's global heartbeat list with the
  status-page-only public heartbeat snapshot, so other monitors keep their
  history while it is open. Public history is visible by default for the last
  7 days; the creator can choose the default 7/30/60/90/180/365-day range or
  hide history from visitors. Visitors get a history range selector on the
  public page, and their selected range drives the bars and the uptime pill.
  Hidden history returns only the latest heartbeat for live status and no
  aggregate/uptime data. The public heartbeat payload keeps the raw list for
  live status and adds aggregated bucket bars; the editor previews an unsaved
  range without replacing the global heartbeat list. Each public group card shows a
  summary row inside the same card with its worst component status, a
  component count, and an aggregate full-width heartbeat bar whose bucket is
  split vertically into one coloured segment per component; expanding the
  group reveals the component rows and their own full-width history bars. Status
  pages have public or internal
  visibility; internal pages require a signed-in session on the HTML, public
  API, RSS, manifest and badge routes, bypass the shared cache, send
  `private, no-store`, and are excluded from public entry-page choices. The
  global dashboard loading bar resets when entering non-dashboard routes, so
  public status pages and settings do not keep a stale loading bar; it also
  does not restart when returning to the dashboard after the monitor list is
  already loaded. Existing
  edit/clone
  monitor routes remain full
  pages. Create Group, Set Up
  Notification, Set Up Proxy, Set Up
  Docker Host and Add Remote Browser use right-side Bootstrap modal sliders
  (`modal-slider`) from their existing triggers, including nested over the
  create-monitor and settings sliders. Their submit/IPC logic is unchanged.
  The unused Twemoji country-flag font is not bundled, so no CC-BY emoji-font
  credit is shown.
- Local demo data: `npm run test-targets:up` starts the lightweight HTTP/HTTPS
  and Redis target containers, and `npm run seed-demo` creates the sample
  groups and monitors after an admin account exists, plus one ungrouped
  "Example Website" monitor. The sample set covers
  HTTP, keyword, JSON query, HTTPS, port, Redis, ping, DNS and public HTTPS
  checks.
- Playwright bulk-import coverage lives in
  `test/e2e/specs/bulk-import.spec.js`: template downloads, all-34-type YAML
  import with starting disabled, CSV row errors, continue-on-error behavior,
  missing parent group creation and group/child rendering in the list.
- Database support includes PostgreSQL connection, schema bootstrap,
  migrations, Better Auth pool, dialect-portable SQL and a Testcontainers
  integration test. An app-level smoke (setup page, admin creation, HTTP
  monitor, heartbeat and Monitors view) also passed on PostgreSQL.
- Existing Uptime Kuma features must remain available: monitor types,
  notifications, status pages, maintenance, incidents, tags, badges, metrics,
  2FA/API keys.
- Docker publishing is tag-triggered only (`v*.*.*`) and never on main. One
  build pushes to Docker Hub and GHCR. Other GitHub Actions workflows remain
  manual-only unless the operator asks for automatic runs.
- Heartbeat alert toasts are intentionally replaced by the navbar bell,
  persistent down-service count and recent-alerts dropdown; the Events drawer
  holds the full alert history.

## Verification

The source of truth is `.agent/harness.yaml`:

```bash
npm ci
npm run build
npm run lint
node --import=tsx --import=./test/setup.ts --test test/frontend-test/*.ts
npm run test-backend
npm run test-e2e
```

Do not run the Playwright E2E suite between incremental changes. Use it as a
milestone check or when the operator asks; otherwise give the operator the
commands above. Local app runs are native (`npm run dev`, hot reload), not
containers.

Database integration tests need Docker. A PostgreSQL change is not done until
the testcontainer migration/auth/CRUD test passes and SQLite/MariaDB remain
green.

Local development does not need Docker or a container: `npm run dev` runs the
Vite frontend and the backend under `tsx --watch` for hot reload. Docker is
only a CI/integration-test and release-image dependency.

## Contract rules

1. Socket.IO event names/payloads/acks, REST route paths, cookie semantics and
   schema migration order are contracts. Do not change them to make an
   implementation easier; raise the E2E/upgrade impact instead.
2. Keep MIT attribution and upstream license notices.
3. Never send generated contributions to the upstream repository on the
   owner's behalf.
4. Use `src/brand.ts` for identity; do not scatter product strings in new code.
5. New pure logic (`*-model.ts`, `*-layout.ts`) gets unit tests.
6. SQL changes must be reviewed for SQLite, MariaDB/MySQL and PostgreSQL.

## Working method

1. Load `product-profile` and the relevant `uptimex-*` skill.
2. Search durable memory and DSH session recall for earlier UptimeX decisions.
3. Read the real files and cite `file:line`; this file is context, not evidence.
4. For a change: FINDINGS → DECISION → PATCH PLAN → VERIFICATION → RISKS.

## Release image validation

Published images v1.0.0, v1.1.0 and v1.1.1 were repaired in place and now
contain the frontend. Their tags point at fixed builds on both Docker Hub and
GHCR. New releases must be built from a tag through the fixed multi-arch
pipeline; do not publish branch builds.

`development/` is local-only tooling: it is intentionally ignored by Git and by
the Docker build context.

The tag workflow builds the frontend on the runner before Docker; the Dockerfile
requires `dist/index.html` and precompiles the server. The Docker build context
must include the server runtime TypeScript sources (all of `src/`); missing
runtime modules now fail the build through the post-precompile require guard.

For every image release, run the executable manual validation script:

```bash
development/validate-release-image.mjs <image-ref> [--pull] [--skip-e2e]
```

It verifies the image contents, starts an isolated container with a fresh data
volume, runs a Playwright UI smoke test against the container, runs the complete
headless Playwright E2E suite, and writes a Markdown report under
`development/reports/` (ignored by Git). It does not call an AI service. Reports
include E2E and container UI results.

Local E2E runs must use `HEADLESS_E2E_TESTS=1`; headed minimized Playwright
screenshots can hang. `E2E_PORT` can isolate the test server from the running dev
server. New release features must be covered by the E2E suite before the release
is called complete.

## Environment naming

Runtime environment variables use `UPTIMEX_*` canonical names. Legacy `UPTIME_KUMA_*` names remain accepted by `server/env.js`, the Docker healthcheck and the logger fallback. Keep attribution and intentional internal upstream identifiers separate from user-facing configuration names.
