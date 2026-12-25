<div align="center">
    <img src="./public/icon.svg" width="128" alt="UptimeX logo" />
    <br />
    <a href="https://www.producthunt.com/products/uptimex-2?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-uptimex-2" target="_blank" rel="noopener noreferrer"><img alt="UptimeX - Open Source Self-Hosted Uptime Monitoring | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1381866&amp;theme=light&amp;t=1798183499739"></a>
</div>

# UptimeX

UptimeX is an open-source, self-hosted uptime monitoring tool and an independent
fork of [Uptime Kuma](https://github.com/louislam/uptime-kuma). It is MIT licensed.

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

## License

MIT. UptimeX is based on Uptime Kuma, Copyright (c) 2021 Louis Lam. See
[LICENSE](./LICENSE). UptimeX is not affiliated with or endorsed by the Uptime
Kuma project.

Hive icon from [Google Material Icons](https://fonts.google.com/icons), licensed
under Apache-2.0.
