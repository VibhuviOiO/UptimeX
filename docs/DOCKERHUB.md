# UptimeX

[![Docker Pulls](https://img.shields.io/docker/pulls/vibhuvioio/uptimex?logo=docker&logoColor=white)](https://hub.docker.com/r/vibhuvioio/uptimex)
[![Docker Image Size](https://img.shields.io/docker/image-size/vibhuvioio/uptimex/latest)](https://hub.docker.com/r/vibhuvioio/uptimex)
[![GitHub release](https://img.shields.io/github/v/release/VibhuviOiO/UptimeX)](https://github.com/VibhuviOiO/UptimeX/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/VibhuviOiO/UptimeX/blob/main/LICENSE)

**Open-source, self-hosted uptime monitoring with a live service board, status
pages, heartbeat history, alerts and maintenance windows.**

UptimeX is an independent MIT-licensed fork of
[Uptime Kuma](https://github.com/louislam/uptime-kuma). It is not affiliated with
or endorsed by the Uptime Kuma project. Upstream attribution is retained.

[Product page](https://vibhuvioio.com/uptimex/) · [GitHub](https://github.com/VibhuviOiO/UptimeX) · [Releases](https://github.com/VibhuviOiO/UptimeX/releases)

![UptimeX dashboard](https://raw.githubusercontent.com/VibhuviOiO/UptimeX/main/docs/assets/uptimex-all-ui.jpg)

## Quick start

```bash
curl -L0 https://raw.githubusercontent.com/VibhuviOiO/UptimeX/main/docker-compose.yml
docker compose up -d
```

Open [http://localhost:3001](http://localhost:3001) and complete the first-run
setup. The `/app/data` directory holds the application data and configuration;
keep it on a named volume or a bind mount.

Legacy `UPTIME_KUMA_*` environment variable names are still accepted for
existing deployments.

### Run with Docker directly

```bash
docker run -d \
  --name uptimex \
  --restart unless-stopped \
  -p 3001:3001 \
  -v uptimex-data:/app/data \
  vibhuvioio/uptimex:latest
```

The same image is published to GitHub Container Registry:

```bash
docker pull ghcr.io/vibhuvioio/uptimex:latest
```

### Docker Compose

```yaml
services:
  uptimex:
    image: vibhuvioio/uptimex:latest
    container_name: uptimex
    restart: unless-stopped
    ports:
      - "3001:3001"
    volumes:
      - uptimex-data:/app/data

volumes:
  uptimex-data:
```

## What is included

- Live hex monitor board at `/` and a grouped monitor list at `/list`
- HTTP, TCP, ping, DNS, Docker, push and other monitor types
- Public and internal status pages, with a 7/30/60/90/180/365-day history selector
- Group cards with component counts and heartbeat strips split by component status
- Maintenance windows, incidents and status-page history
- Alerts through 90+ notification services
- Setup sliders for monitors, groups, notifications, proxies and status pages
- SQLite by default; MariaDB/MySQL and PostgreSQL are supported
- 60+ UI languages
- `linux/amd64` and `linux/arm64` images

## Image tags

- `latest` — newest stable release
- `x.y.z` — immutable release tag, for example `1.1.2`
- `latest` and version tags are built from the same release image and pushed to both Docker Hub and GHCR

## Configuration

The container listens on port `3001` and stores its data under `/app/data`.

### Port and data

| Setting | Default | Description |
| --- | --- | --- |
| Container port | `3001` | HTTP port exposed by the image |
| `UPTIMEX_PORT` or `PORT` | `3001` | Override the listen port |
| Data directory | `/app/data` | Persistent application data and `db-config.json` |

### Database

SQLite is the default. To use an external database, set the environment
variables below. They are also available through the web setup flow.

| Variable | Description |
| --- | --- |
| `UPTIMEX_DB_TYPE` | `sqlite`, `mariadb`, `postgres` or `embedded-mariadb` |
| `UPTIMEX_DB_HOSTNAME` | Database hostname |
| `UPTIMEX_DB_PORT` | Database port |
| `UPTIMEX_DB_NAME` | Database name |
| `UPTIMEX_DB_USERNAME` | Database username |
| `UPTIMEX_DB_PASSWORD` | Database password |
| `UPTIMEX_DB_SSL` | Set to `true` to enable SSL |
| `UPTIMEX_DB_CA` | CA certificate for SSL connections |
| `UPTIMEX_DB_SOCKET` | Optional Unix socket path |
| `UPTIMEX_ENABLE_EMBEDDED_MARIADB` | Enabled by default in the full image; set to `0` to disable |

For secret values, `UPTIMEX_DB_USERNAME_FILE`, `UPTIMEX_DB_PASSWORD_FILE`,
`UPTIMEX_DB_SSL_FILE` and `UPTIMEX_DB_CA_FILE` can point to Docker
secret files. Use either the direct variable or its `_FILE` variant, not both.

### Healthcheck

The image defines a Docker `HEALTHCHECK`. Use Docker or your orchestrator's
container health status to monitor it.

## Upgrading

```bash
docker pull vibhuvioio/uptimex:latest
docker rm -f uptimex
docker run -d \
  --name uptimex \
  --restart unless-stopped \
  -p 3001:3001 \
  -v uptimex-data:/app/data \
  vibhuvioio/uptimex:latest
```

Keep the `/app/data` volume between upgrades. For production, pin an immutable
`x.y.z` tag and read the release notes before upgrading.

## Security notes

- The first-run setup creates the administrator account. Use a strong password.
- Put UptimeX behind an HTTPS reverse proxy before exposing it to the internet.
- Internal status pages require a signed-in UptimeX user. They are protected by
  the application session, not by third-party SSO groups or IP allowlists.
- Keep the data volume and database credentials private.

## Links

- [Documentation and source](https://github.com/VibhuviOiO/UptimeX)
- [Product page](https://vibhuvioio.com/uptimex/)
- [Release notes](https://github.com/VibhuviOiO/UptimeX/releases)
- [Report an issue](https://github.com/VibhuviOiO/UptimeX/issues)

## License

MIT. UptimeX is based on Uptime Kuma, Copyright (c) 2021 Louis Lam. See
[LICENSE](https://github.com/VibhuviOiO/UptimeX/blob/main/LICENSE).
