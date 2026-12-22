# Dev test stacks

Local only. Fake passwords only. Do not use in production.

## Files

| Test | Compose file |
| --- | --- |
| MariaDB | `docker/dev/mariadb/docker-compose.yml` |
| MySQL | `docker/dev/mysql/docker-compose.yml` |
| PostgreSQL | `docker/dev/postgres/docker-compose.yml` |
| Monitor targets | `docker/dev/monitor-containers/docker-compose.yml` |
| Bulk import | `docker/dev/bulk-import-local-targets.yml` |

Each compose file pins the UptimeX image (`image: ghcr.io/vibhuvioio/uptimex:1.2.0`).
Edit that line to test another version.

Each DB stack publishes UptimeX on `http://localhost:3101/`.
Run only one DB stack at a time.

## Database tests 

> You can run any one of the following databse out of MariaDB, MySQL, Postgres

```bash
docker compose -f docker/dev/postgres/docker-compose.yml up -d
docker compose -f docker/dev/postgres/docker-compose.yml ps
docker compose -f docker/dev/postgres/docker-compose.yml logs --tail=80 uptimex
curl -fsSL -o /dev/null -w 'HTTP %{http_code}\n' http://localhost:3101/
```

Swap `postgres` with `mysql` or `mariadb`.

Open `http://localhost:3101/`.

1. DB setup is skipped.
2. Create admin.
3. Create monitor or do bulk import
4. Create status page.
5. Restart UptimeX.
6. Confirm data persists.

Check tables:

```bash
# PostgreSQL
docker compose -f docker/dev/postgres/docker-compose.yml exec db \
  psql -U uptimex -d uptimex -c "\dt"

# MySQL
docker compose -f docker/dev/mysql/docker-compose.yml exec db \
  mysql -uuptimex -pchange-this-password -D uptimex -e "SHOW TABLES;"

# MariaDB
docker compose -f docker/dev/mariadb/docker-compose.yml exec db \
  mariadb -uuptimex -pchange-this-password -D uptimex -e "SHOW TABLES;"
```

Stop and delete local data:

```bash
# PostgreSQL
docker compose -f docker/dev/postgres/docker-compose.yml down -v
rm -rf docker/dev/postgres/uptimex-data docker/dev/postgres/pg-data

# MySQL
docker compose -f docker/dev/mysql/docker-compose.yml down -v
rm -rf docker/dev/mysql/uptimex-data docker/dev/mysql/mysql-data

# MariaDB
docker compose -f docker/dev/mariadb/docker-compose.yml down -v
rm -rf docker/dev/mariadb/uptimex-data docker/dev/mariadb/mariadb-data
```

## Monitor targets

```bash
docker compose -f docker/dev/monitor-containers/docker-compose.yml up -d
```

Heavy targets:

```bash
docker compose -f docker/dev/monitor-containers/docker-compose.yml --profile heavy up -d
```

Stop:

```bash
docker compose -f docker/dev/monitor-containers/docker-compose.yml down -v
```

Use `host.docker.internal` instead of `localhost` when UptimeX is in Docker.
Config files live in `docker/dev/monitor-containers/conf/`.
HTTP content lives in `docker/dev/monitor-containers/http-content/`.

| Monitor type | Target |
| --- | --- |
| HTTP / Keyword / JSON / Real Browser | `http://host.docker.internal:8080` |
| JSON | `http://host.docker.internal:8080/status.json` |
| HTTPS | `https://host.docker.internal:8443` — enable Ignore TLS |
| TCP Port | any port in this table |
| Redis | `redis://host.docker.internal:6379/0` |
| MySQL / MariaDB | `mysql://uptimex:change-this-password@host.docker.internal:3306/uptimex` |
| PostgreSQL | `postgres://uptimex:change-this-password@host.docker.internal:15432/uptimex` |
| MongoDB | `mongodb://host.docker.internal:27017/uptimex` |
| MQTT | `host.docker.internal:1883`, topic `uptimex/ping`, expected `ok` |
| RabbitMQ | `host.docker.internal:5672`, `uptimex` / `change-this-password` |
| SMTP | `host.docker.internal:1025` |
| DNS | resolver `host.docker.internal:15353`, name `local.uptimex.test`, type A |
| NTP | `host.docker.internal:123` |
| SNMP | `host.docker.internal:161`, community `public`, OID `1.3.6.1.2.1.1.3.0`, v2c |
| SFTP | `host.docker.internal:2222`, `uptimex` / `change-this-password` |
| gRPC | `host.docker.internal:50051`, proto `docker/dev/monitor-containers/conf/grpcbin.proto`, service `grpcbin.GRPCBin`, method `specificError`, body `{"code":1,"reason":"hello"}`, keyword `hello` |
| WebSocket | `ws://host.docker.internal:8081` |

Heavy profile:

| Type | Target |
| --- | --- |
| SQL Server | `host.docker.internal:1433`, `sa` / `ChangeThisStrongPassword1!` |
| Oracle | `host.docker.internal:1521` |
| Kafka | `host.docker.internal:19092` |

Not container targets:

- Ping: use `host.docker.internal`
- Docker / system-service / PM2: host integration, not target containers
- Tailscale / Globalping: external services
- Push / Manual / Group: no target
- SIP / RADIUS / GameDig / Steam: no lightweight target included

## Bulk import

1. Start the monitor targets.
2. UptimeX → Monitors → Bulk Import.
3. Choose `docker/dev/bulk-import-local-targets.yml`.
4. Import.

## Ignore

Local data dirs (`*-data/`, `uptimex-data/`, `pg-data/`) are gitignored.
Never commit them.
