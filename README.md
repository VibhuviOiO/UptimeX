<div align="center">
    <img src="./public/icon.svg" width="128" alt="UptimeX logo" />
</div>

# UptimeX

**UptimeX is an open-source, self-hosted uptime monitoring tool** — a modern fork of
[Uptime Kuma](https://github.com/louislam/uptime-kuma), built and maintained in the open.

UptimeX is not affiliated with or endorsed by the Uptime Kuma project. The original work is
MIT licensed and its copyright notice remains in [LICENSE](./LICENSE).

Product page: [vibhuvioio.com/uptimex](https://vibhuvioio.com/uptimex/)

## What is different

- **Monitors home** — the default `/` page (also served at `/monitors`) shows a live hex map of every service on one board, with group
  membership shown by colour, fitted to the screen and filterable by search, multiple
  groups and status. The alerts bell opens the full alert-history drawer; clicking
  a tile opens a full stats drawer with monitor details, actions, dense range-selectable
  heartbeat history, the target, uptime, recent events and a ping chart covering up to
  the one year of retained stats. See the
  [screenshot](./docs/assets/honeycomb-light.png).
- **Navbar alerts** — important monitor events appear behind a bell with a
  persistent down-service count, matching the favicon and Down filter, and a
  recent-alerts dropdown instead of interrupting the page with toasts.
- **Bulk import** — the Monitors header opens a bulk-import dialog with CSV
  (Excel-compatible) and YAML templates covering every monitor type. The
  server processes the file and reports progress and row errors in the dialog.
- **Monitor List page** — `/list` is a full-page grouped monitor list sharing the
  same header and search/group/status/tag filter bar as the Monitors home, with the
  table view as its only content on desktop (cards on mobile). Rows show status,
  24h uptime, average ping and the full heartbeat bar, and open the same stats
  drawer as the Monitors home, while modified clicks still follow the detail-page
  link. The **checkbox** left of the Name column enables bulk
  pause/resume/delete with group-to-service selection cascading. Live beats
  received before a lazy row mounts are merged with the fetched heartbeat
  history, so the bar does not shrink to only recent live beats.
- **Setup sliders** — Create Monitor and Schedule Maintenance open their
  existing forms in right-side sliders over the current page. The maintenance
  list, Settings and all its subpages, and Status Pages management/Add/Edit
  status page open in the same slider over Monitors or the List; the status page
  editor keeps its own edit sidebar and preview. Create Group,
  Set Up Notification, Set Up Proxy, Set Up Docker Host and Add Remote Browser
  open the same way from their existing triggers, with their logic unchanged.
- **Brand identity** — UptimeX name, logo and dark/light theme defaults.
- **Multi-database** — SQLite, MariaDB/MySQL and PostgreSQL are supported. PostgreSQL additionally
  has a Testcontainers integration test for bootstrap, migrations, auth and CRUD.
- **Engineering guardrails** — pure math modules with tests, a lightweight CI, and the rules in
  [docs/ENGINEERING.md](./docs/ENGINEERING.md).

## Hub

![UptimeX Monitors view](./docs/assets/honeycomb-light.png)

## Features

- Uptime monitoring for HTTP(s), TCP, HTTP(s) keyword/JSON query, WebSocket, ping, DNS, push,
  Docker, gRPC, MQTT, Redis, SNMP, Steam, real-browser and database checks.
- Real-time updates over Socket.IO with a reactive Monitors home.
- Notification support for 90+ services (Telegram, Discord, Slack, email, webhooks, …).
- Status pages, maintenance windows, incidents, tags, groups, badges and metrics.
- Built-in authentication with 2FA, API keys, and user management.
- SQLite, MariaDB/MySQL and PostgreSQL storage.
- Localisation into 60+ languages.
- Modern Vue 3 + Vite frontend and Node.js/Express backend.

## Quick start

Requirements: Node.js >= 26.2.0, npm, and a writable data directory.

```bash
npm ci
npm run build
npm start
```

Then open <http://localhost:3001>. On first run the setup page lets you choose SQLite (recommended
for small installs), MariaDB/MySQL or PostgreSQL.

### Development

```bash
npm run dev            # Vite frontend + tsx --watch backend (hot reload)
npm run lint           # ESLint + Stylelint
npm run test-backend   # unit and integration tests (node:test)

npx playwright install chromium
HEADLESS_E2E_TESTS=1 npm run test-e2e
# Or a single spec
HEADLESS_E2E_TESTS=1 npx playwright test test/e2e/specs/monitor-details.spec.js
HEADLESS_E2E_TESTS=1 npx playwright test test/e2e/specs/bulk-import.spec.js
```

Local development is native Node.js and does **not** need Docker. Use SQLite
for day-to-day work. Docker is optional and only used for database integration
tests, the lightweight demo target containers below and release images. Skip
the database integration tests with `SKIP_TESTCONTAINER=1` when Docker is not
available. It is not required to run or build the app locally.

### Local demo data

Lightweight HTTP, HTTPS and Redis target containers are available for testing
the Monitors view and monitor checks:

```bash
npm run test-targets:up

# In another terminal, after creating the admin account:
UPTIMEX_URL=http://localhost:3001 \
UPTIMEX_USERNAME=admin \
UPTIMEX_PASSWORD='your-password' \
npm run seed-demo
```

The seed also creates one ungrouped **Example Website** monitor so the
top-level list row can be tested.

The targets are:

- nginx HTTP: `http://localhost:8080` (includes a keyword page and `status.json`)
- Caddy HTTPS: `https://localhost:8443` (internal CA; the monitor sets `ignoreTls`)
- Redis: `localhost:6379`

The seed creates four groups: **Local test targets**, **Port checks**,
**Network checks** and **Public websites**. It covers HTTP, HTTP keyword, JSON
query, HTTPS, TCP port, Redis, ping, DNS and public HTTPS domain monitors.
Re-running the seed skips existing names and resumes demo groups that were
paused. For scale testing it adds 25 ping checks to **Local test targets** and
15 public HTTPS websites to **Public websites**. Stop the targets with:

```bash
npm run test-targets:down
```

Ping is not forwarded through Docker port mapping, so its sample monitors use
host-reachable addresses (`127.0.0.1` and `1.1.1.1`) instead of a container IP.

## Databases

| Backend | Status |
|---|---|
| SQLite | Supported |
| MariaDB / MySQL | Supported |
| PostgreSQL | Supported (integration-tested) |

The database layer is Knex based. New dialects must be covered by the same integration tests, not
just a driver entry in `package.json`.

## Roadmap

1. Expand the multi-database CI matrix and add browser setup coverage for PostgreSQL.
2. Complete the UptimeX brand pass across server notifications and docs.
3. Extract remaining logic from the legacy hotspots into testable modules.
4. Expand unit coverage for uptime, latency and chart calculations.
5. Keep the full Uptime Kuma feature set and E2E suite green.

## Contributing

Read [docs/ENGINEERING.md](./docs/ENGINEERING.md) before changing code. It defines the SOLID
boundaries, the pure-math modules, and the verification commands expected for every change.

## Credits

- Hive icon from [Google Material Icons](https://fonts.google.com/icons), licensed under the
  Apache License 2.0.

## License

MIT. UptimeX is based on Uptime Kuma, Copyright (c) 2021 Louis Lam. See [LICENSE](./LICENSE).
