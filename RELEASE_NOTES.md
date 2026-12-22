# UptimeX release notes

## 1.2.0 — 2026-12-23

This release unifies the monitor views and moves monitor inspection into a right-side drawer.

### Unified monitor views

- Home and Monitor List now share the same filters: search, groups, tags and status.
- The duplicate filter row inside the list card was removed.
- `/list` now uses compact monitor rows with bulk selection, pause, resume and delete actions.
- Group collapse-all remains available, and empty groups are visible when no filters are active.
- `/dashboard` redirects to `/list`; `/dashboard/<id>` monitor-detail pages remain available.
- Switching between Home and List stays inside the application without a full page refresh.

### Monitor drawer

- Clicking a monitor in the list opens a right-side drawer without leaving `/list`.
- The drawer provides pause/resume, edit, clone and delete actions, heartbeat history, response history and recent events.
- KPIs are now a compact strip above both charts.
- Both charts use one shared History range: `Auto`, `24h`, `7d`, `30d`, `90d` and `1y`.
- `Auto` is the default and keeps the heartbeat strip populated from recent beats.
- Grey heartbeat segments are labeled **No Data** and represent time slices without heartbeat records.
- Chart legends use rounded markers instead of square swatches.
- The standalone monitor-detail page keeps its own independent chart range.

### Verification

- Lint and production build passed.
- Frontend unit tests passed: 102 tests.
- Full Playwright E2E suite passed: 96 tests.
- Backend test suite passed.
- Local release-image validation passed: image artifacts, SQLite setup, admin setup, list, push monitor, status pages and status-page access controls (10/10 UI checks).
- Database schema changes: none.

### Container images

- Docker Hub: `vibhuvioio/uptimex:1.2.0`
- GitHub Container Registry: `ghcr.io/vibhuvioio/uptimex:1.2.0`
- Multi-architecture builds: `linux/amd64` and `linux/arm64`
- `latest` points to `1.2.0` on both registries.

UptimeX remains an independent MIT-licensed fork of Uptime Kuma with upstream attribution retained.
