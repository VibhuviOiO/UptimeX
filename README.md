# UptimeX

UptimeX is an open-source, self-hosted uptime monitoring tool. It is MIT licensed.

Product page: [vibhuvioio.com/uptimex](https://vibhuvioio.com/uptimex/)

![UptimeX dashboard with alerts and live service stats](./docs/assets/uptimex-all-ui.jpg)

## Highlights

- Live hex monitor dashboard at `/`, with a grouped monitor list at `/list`
- Status pages, maintenance windows, alerts and 90+ notification services
- Setup sliders for monitors, groups, settings, proxies and status pages
- SQLite, MariaDB/MySQL and PostgreSQL support
- 60+ UI languages; Vue 3 frontend and Node.js backend

## Run

Requires Node.js >= 26.2.0.

```bash
npm ci
npm run build
npm start
```

Open <http://localhost:3001>. The first-run setup supports SQLite,
MariaDB/MySQL and PostgreSQL.

## Develop

```bash
npm run dev
npm run lint
npm run test-backend
npx playwright install chromium
HEADLESS_E2E_TESTS=1 npm run test-e2e
```

See [docs/ENGINEERING.md](./docs/ENGINEERING.md) for contribution rules.

## Run Container local
```bash
npm run build

docker build \
  -f docker/dockerfile \
  --target release \
  -t vibhuvioio/uptimex:latest \
  .

docker run -d \
  --name uptimex-local \
  -p 3001:3001 \
  -v uptimex-data:/app/data \
  vibhuvioio/uptimex:latest
```

## Bulk Import Local
- Run the containers for monitoring
```bash
# Start Services
docker compose -f docker/dev/monitor-containers/docker-compose.yml --profile heavy up -d
# Stop Services
docker compose -f docker/dev/monitor-containers/docker-compose.yml --profile heavy up -d
```
- Bulk import from the files saved in the `docker/dev/bulk-import-local-targets.yml`

## Bootstrap from YAML
- Create the yaml file for the zero setup time, run the applicaiton with monitors. 
```bash
version: 1

users:
  - username: admin
    role: admin
    password: { env: UPTIMEX_ADMIN_PASSWORD }
  - username: ops
    role: editor
    password: { env: UPTIMEX_OPS_PASSWORD }
  - username: auditor
    role: viewer
    password: { env: UPTIMEX_VIEWER_PASSWORD }

monitorGroups:
  - name: Today

monitors:
  - name: Profile
    type: http
    group: Today
    url: https://jinnabalu.com
    interval: 60
  - name: Vibhuvi OIO
    type: http
    group: Today
    url: https://vibhuvioio.com
    interval: 60
```

- Run the container with monitors and users:

```bash
cd /Users/balu/OiO/repos/uptimex/dev/bootstrap-test-data

export UPTIMEX_ADMIN_PASSWORD='Admin-Bootstrap-9f4Q2xR9p'
export UPTIMEX_OPS_PASSWORD='Editor-Bootstrap-8f4Q2xR9p'
export UPTIMEX_VIEWER_PASSWORD='Viewer-Bootstrap-7f4Q2xR9p'

DATA_DIR="$PWD/data"
mkdir -p "$DATA_DIR"

docker run -d --rm --name uptimex-bootstrap-users \
  -p 3002:3001 \
  -e UPTIMEX_DB_TYPE=sqlite \
  -e UPTIMEX_BOOTSTRAP_FILE=/app/bootstrap.yml \
  -e UPTIMEX_ADMIN_PASSWORD \
  -e UPTIMEX_OPS_PASSWORD \
  -e UPTIMEX_VIEWER_PASSWORD \
  -e UPTIMEX_DISABLE_LEAK_PWD_CHECK=1 \
  -v "$PWD/bootstrap.yml:/app/bootstrap.yml:ro" \
  -v "$DATA_DIR:/app/data" \
  vibhuvioio/uptimex:latest

For a fresh automated deployment, set `UPTIMEX_BOOTSTRAP_FILE` to a YAML file
that defines the first users (admin, editor or viewer), monitor groups and
monitors. See [docs/BOOTSTRAP.md](./docs/BOOTSTRAP.md) for the schema, roles and
one-shot behaviour.

## License

MIT. See [LICENSE](./LICENSE) for the copyright and permission notices.

Hive icon from [Google Material Icons](https://fonts.google.com/icons), licensed
under Apache-2.0.
