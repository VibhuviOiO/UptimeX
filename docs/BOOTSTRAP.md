# Bootstrap UptimeX from YAML

`UPTIMEX_BOOTSTRAP_FILE` points at a YAML file that creates the first accounts,
monitor groups and monitors when an installation starts with an empty database.
It is a one-shot bootstrap, not a continuously reconciled configuration file.

```bash
UPTIMEX_BOOTSTRAP_FILE=/etc/uptimex/bootstrap.yml npm start
```

For Docker, mount the file read-only and set the variable:

```bash
docker run \
  --env-file uptimex.env \
  -e UPTIMEX_DB_TYPE=sqlite \
  -e UPTIMEX_BOOTSTRAP_FILE=/app/bootstrap.yml \
  -v "$PWD/bootstrap.yml:/app/bootstrap.yml:ro" \
  -v "$PWD/uptimex-auditor-password:/run/secrets/uptimex_auditor_password:ro" \
  -v "$PWD/uptimex-data:/app/data" \
  -p 3001:3001 \
  vibhuvioio/uptimex:latest
```

`uptimex.env` supplies the variables referenced with `{ env: ... }` in the
example; the auditor password comes from the mounted file.
On a brand-new Docker volume, `UPTIMEX_DB_TYPE=sqlite` is required so startup
goes straight to the bootstrap instead of opening the database setup page.

## Example

```yaml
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
    password: { file: /run/secrets/uptimex_auditor_password }

monitorGroups:
  - name: Production

monitors:
  - name: Public API
    type: http
    group: Production
    url: https://api.example.com/health
    interval: 60
```

- `users` is required and must contain at least one `admin`.
- Every user needs an exact `role` of `admin`, `editor` or `viewer`.
- `password` must be a reference with exactly one of `env` or `file`. Inline
  passwords are rejected. Secret values are never written to logs or errors.
- `monitorGroups` defines group monitors. A monitor places itself under one with
  `group: Production` (or the `parent` alias). A referenced group must be
  declared in the same file. Nested bootstrap groups are not supported yet.
- Monitors accept the monitor-editor fields used by the existing YAML/CSV bulk
  import. `type` defaults to `http`. Group monitors go under `monitorGroups`.
- Duplicate usernames or group names, unknown roles, unresolved group
  references and malformed monitor definitions stop startup before any row is
  written. Errors point at the YAML path.
- `version` is optional and currently only accepts `1`.

Use long, unique passwords. Password hashing goes through the normal Better
Auth account-creation path, including its password policy and breached-password
check when it is enabled. The `UPTIMEX_DISABLE_LEAK_PWD_CHECK` switch applies to
bootstrap too.

## Roles

| Capability | Viewer | Editor | Admin |
| --- | --- | --- | --- |
| Dashboards, monitors, history, status pages | Read | Read | Read |
| Monitors, groups, tags, maintenance, status pages | Read | Create/edit/delete | Create/edit/delete |
| Notification channels | Redacted view | Manage | Manage |
| Users and roles, API keys, authentication, backups, system settings | No | No | Yes |

`editor` and `viewer` are not aliases for `admin`. The capability matrix lives in
`src/permissions-model.ts`; server socket events default to deny unless they have
an explicit classification. Unknown, missing and differently-cased roles grant
nothing. A migration gives accounts that predate the role column the `admin`
role they effectively had before, so existing installations keep working.

Viewers receive monitor data without credential fields, saved response bodies
or URL userinfo. Notification channels arrive as a metadata-only DTO. The UI
hides controls a role cannot use, but the server check is authoritative.

API keys and MCP are administrator-only in this release: keys are listed,
created and revoked by admins, and an API key is accepted only while its owner
still has the `admin` role. API and MCP operations expose read-only monitoring
data. Better Auth's native HTTP API-key management routes are disabled because
they would bypass UptimeX's role checks.

Disable Auth remains an explicit pseudo-administrator mode: it skips
authentication, so role separation is not meaningful while it is enabled.

## Lifetime and failure behavior

- The file is read during startup, after database migrations and authentication
  initialisation, and before the HTTP server listens.
- It applies only when there are no Better Auth users.
- A successful apply records the file checksum in the `bootstrapState` setting.
  Re-running the same file does nothing. Changing the file later logs a warning
  and does nothing; it never resets passwords, changes roles, or deletes data.
- On an existing manual installation the file is ignored with a warning.
- On an empty database, if a file is configured but unreadable or invalid,
  startup stops. It does not fall back to browser setup. On an initialised
  database the file is ignored instead.
- Users, monitor groups and monitors are validated first. A failure while
  writing rolls back the users and monitors created by that attempt and leaves
  the database uninitialised for a corrected retry.
- The state row is claimed with a unique insert before writing, so two startup
  processes cannot both apply the same empty database. If UptimeX is killed
  while applying, the next start refuses with an unfinished-bootstrap error
  instead of silently treating the partial data as complete. Restore a clean
  database (or remove the partial rows), delete the `bootstrapState` row from
  the setting table, and start again.
- Monitors are created inactive, then enabled only after the whole file
  succeeds. Normal server startup starts the enabled monitors.
- `UPTIMEX_BOOTSTRAP_FILE` cannot be combined with the legacy
  `UK_INITIAL_ADMIN_USERNAME` / `UK_INITIAL_ADMIN_PASSWORD` pair; startup stops
  with a conflict error.

This release covers users, monitor groups and monitors. Notifications,
maintenance windows, status pages, tags and per-group access rules are not part
of the bootstrap schema yet. There is also no general user-management screen;
accounts and roles are assigned by this bootstrap or by the existing first-admin
setup. Additional users can be seeded in one bootstrap on a fresh installation.
