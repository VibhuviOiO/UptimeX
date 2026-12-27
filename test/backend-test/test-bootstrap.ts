import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { R } from "redbean-node";
import { auth, checkPassword } from "../../server/better-auth";
import { parseBootstrapConfig, resolveBootstrapUsers } from "../../server/bootstrap-model";
import {
    BOOTSTRAP_STATE_KEY,
    applyBootstrap,
    prepareBootstrap,
} from "../../server/bootstrap-runner";
import { Settings } from "../../server/settings";

// @ts-ignore
import TestDB from "../mock-testdb";

const passwords = {
    admin: "Bootstrap-Admin-9f4Q2xR9p",
    editor: "Bootstrap-Editor-8f4Q2xR9p",
    viewer: "Bootstrap-Viewer-7f4Q2xR9p",
};

const validYaml = `
version: 1
users:
  - username: admin
    role: admin
    password: { env: TEST_BOOTSTRAP_ADMIN_PASSWORD }
  - username: ops
    role: editor
    password: { env: TEST_BOOTSTRAP_OPS_PASSWORD }
  - username: auditor
    role: viewer
    password: { env: TEST_BOOTSTRAP_AUDITOR_PASSWORD }
monitorGroups:
  - name: Production
monitors:
  - name: Public API
    type: http
    group: Production
    url: https://example.com
`;

const bootstrapEnv = {
    TEST_BOOTSTRAP_ADMIN_PASSWORD: passwords.admin,
    TEST_BOOTSTRAP_OPS_PASSWORD: passwords.editor,
    TEST_BOOTSTRAP_AUDITOR_PASSWORD: passwords.viewer,
};

/**
 * Parse and resolve the shared valid bootstrap document.
 * @param yaml YAML text
 * @returns Parse result
 */
function prepare(yaml: string) {
    return prepareBootstrap(yaml, { getEnv: (name) => bootstrapEnv[name] });
}

test("bootstrap YAML accepts users, groups and monitors and resolves secrets", () => {
    const { config, resolvedUsers, preparedGroups, preparedMonitors } = prepare(validYaml);

    assert.deepStrictEqual(
        resolvedUsers.map((user) => [user.username, user.role]),
        [
            ["admin", "admin"],
            ["ops", "editor"],
            ["auditor", "viewer"],
        ]
    );
    assert.strictEqual(resolvedUsers[0].password, passwords.admin);
    assert.deepStrictEqual(
        preparedGroups.map((group) => group.name),
        ["Production"]
    );
    assert.strictEqual(preparedGroups[0].payload.type, "group");
    assert.strictEqual(preparedGroups[0].payload.active, false);
    assert.strictEqual(preparedMonitors[0].name, "Public API");
    assert.strictEqual(preparedMonitors[0].groupName, "Production");
    assert.strictEqual(preparedMonitors[0].payload.parent, null);
    assert.strictEqual(preparedMonitors[0].payload.active, false);
    assert.strictEqual(config.monitors.length, 1);
});

test("bootstrap YAML validation fails closed before any writes", () => {
    const cases: Array<[string, RegExp, string]> = [
        [
            "users without role",
            /users\[0\]\.role/,
            "users:\n  - username: admin\n    password: { env: ADMIN }\n",
        ],
        [
            "unknown role",
            /users\[0\]\.role/,
            "users:\n  - username: admin\n    role: Admin\n    password: { env: ADMIN }\n",
        ],
        [
            "no admin",
            /must include at least one admin/,
            "users:\n  - username: ops\n    role: editor\n    password: { env: OPS }\n",
        ],
        [
            "duplicate usernames",
            /duplicate username/,
            "users:\n  - username: admin\n    role: admin\n    password: { env: ADMIN }\n  - username: ADMIN\n    role: viewer\n    password: { env: VIEWER }\n",
        ],
        [
            "inline password",
            /use a password reference/,
            "users:\n  - username: admin\n    role: admin\n    password: secret\n",
        ],
        [
            "both password sources",
            /exactly one of env or file/,
            "users:\n  - username: admin\n    role: admin\n    password: { env: ADMIN, file: /tmp/password }\n",
        ],
        [
            "unknown top-level key",
            /unknown key/,
            "users:\n  - username: admin\n    role: admin\n    password: { env: ADMIN }\nnotification:\n  - name: nope\n",
        ],
        [
            "undeclared monitor group",
            /not declared in monitorGroups/,
            "users:\n  - username: admin\n    role: admin\n    password: { env: ADMIN }\nmonitors:\n  - name: API\n    type: http\n    group: Missing\n    url: https://example.com\n",
        ],
        [
            "group in monitors",
            /define group monitors under monitorGroups/,
            "users:\n  - username: admin\n    role: admin\n    password: { env: ADMIN }\nmonitors:\n  - name: API\n    type: group\n",
        ],
    ];

    for (const [name, pattern, yaml] of cases) {
        assert.throws(() => prepareBootstrap(yaml, { getEnv: () => "Long-Enough-Password-1" }), pattern, name);
    }
});

test("missing bootstrap secrets fail without mentioning a secret value", () => {
    assert.throws(
        () => prepareBootstrap(validYaml, { getEnv: () => undefined }),
        /users\[0\]\.password\.env: environment variable "TEST_BOOTSTRAP_ADMIN_PASSWORD" is not set or is empty/
    );

    const { config } = prepare(validYaml);
    assert.throws(
        () =>
            resolveBootstrapUsers(config.users, {
                getEnv: () => undefined,
                readFile: () => {
                    throw new Error("no file");
                },
            }),
        /not set or is empty/
    );
});

test("applyBootstrap is atomic, creates multiple users and applies only once", async (t) => {
    const testDb = new TestDB("./data/test-bootstrap-runner");
    const originalLeakCheck = process.env.UPTIMEX_DISABLE_LEAK_PWD_CHECK;
    const added: Array<{ payload: Record<string, unknown>; ownerId: string }> = [];
    let failOnCall = 0;
    let callCount = 0;

    t.before(async () => {
        fs.rmSync("./data/test-bootstrap-runner", { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        await testDb.create();
        process.env.UPTIMEX_DISABLE_LEAK_PWD_CHECK = "1";
        await auth(true);
    });

    t.after(async () => {
        if (originalLeakCheck === undefined) {
            delete process.env.UPTIMEX_DISABLE_LEAK_PWD_CHECK;
        } else {
            process.env.UPTIMEX_DISABLE_LEAK_PWD_CHECK = originalLeakCheck;
        }
        await testDb.destroy();
    });

    const addMonitor = async (payload: Record<string, any>, ownerId: string) => {
        if (++callCount === failOnCall) {
            throw new Error("simulated monitor failure");
        }
        added.push({ payload: { ...payload }, ownerId });
        const bean = R.dispense("monitor");
        bean.name = payload.name;
        bean.type = payload.type;
        bean.url = payload.url ?? null;
        bean.interval = payload.interval ?? 60;
        bean.active = 0;
        bean.weight = payload.weight ?? 2000;
        if (payload.parent != null) {
            bean.parent = payload.parent;
        }
        await R.store(bean);
        return bean;
    };

    await t.test("missing secrets fail before any user or monitor is written", async () => {
        await assert.rejects(
            applyBootstrap(validYaml, {
                getEnv: () => undefined,
                addMonitor,
            }),
            /not set or is empty/
        );
        assert.strictEqual(Number((await R.knex("better_auth_user").count("id as count").first()).count), 0);
        assert.strictEqual(Number((await R.knex("monitor").count("id as count").first()).count), 0);
    });

    await t.test("a failure after the first monitor rolls back every created row", async () => {
        failOnCall = 2;
        await assert.rejects(
            applyBootstrap(validYaml, {
                getEnv: (name: string) => bootstrapEnv[name],
                addMonitor,
            }),
            /simulated monitor failure/
        );
        assert.strictEqual(Number((await R.knex("better_auth_user").count("id as count").first()).count), 0);
        assert.strictEqual(Number((await R.knex("monitor").count("id as count").first()).count), 0);
        assert.strictEqual(await Settings.get(BOOTSTRAP_STATE_KEY), null);
        failOnCall = 0;
        callCount = 0;
        added.length = 0;
    });

    const options = {
        getEnv: (name: string) => bootstrapEnv[name],
        addMonitor,
    };

    const first = await applyBootstrap(validYaml, options);
    assert.strictEqual(first.applied, true);
    assert.strictEqual(first.users, 3);
    assert.strictEqual(first.monitorGroups, 1);
    assert.strictEqual(first.monitors, 1);

    for (const [username, password] of [
        ["admin", passwords.admin],
        ["ops", passwords.editor],
        ["auditor", passwords.viewer],
    ] as const) {
        assert.strictEqual(await checkPassword(username, password), true, username);
    }

    const users = await R.knex("better_auth_user").select("username", "role").orderBy("username");
    assert.deepStrictEqual(
        users.map((user) => [user.username, user.role]),
        [
            ["admin", "admin"],
            ["auditor", "viewer"],
            ["ops", "editor"],
        ]
    );

    assert.strictEqual(added.length, 2);
    assert.strictEqual(added[0].payload.type, "group");
    assert.strictEqual(added[0].payload.active, false);
    const groupID = (await R.knex("monitor").where({ name: "Production" }).first("id")).id;
    assert.strictEqual(added[1].payload.parent, groupID);
    const adminUser = await R.knex("better_auth_user").where({ username: "admin" }).first("id");
    assert.strictEqual(added[0].ownerId, adminUser.id);
    assert.strictEqual(added[1].ownerId, adminUser.id);

    const monitorRows = await R.knex("monitor").select("id", "name", "type", "active", "parent").orderBy("id");
    assert.deepStrictEqual(
        monitorRows.map((row) => [row.name, row.type, Number(row.active), row.parent]),
        [
            ["Production", "group", 1, null],
            ["Public API", "http", 1, monitorRows[0].id],
        ]
    );

    const state = await Settings.get(BOOTSTRAP_STATE_KEY);
    assert.strictEqual(state.users, 3);
    assert.strictEqual(state.monitorGroups, 1);
    assert.strictEqual(state.monitors, 1);

    const second = await applyBootstrap(validYaml, options);
    assert.strictEqual(second.applied, false);
    assert.strictEqual(second.reason, "already-initialized");
    assert.strictEqual(added.length, 2);
    assert.strictEqual(Number((await R.knex("better_auth_user").count("id as count").first()).count), 3);

    const changed = validYaml.replace("Public API", "Renamed API");
    const changedResult = await applyBootstrap(changed, options);
    assert.strictEqual(changedResult.applied, false);
    assert.strictEqual(changedResult.reason, "changed-file");
    assert.strictEqual(added.length, 2);

    await t.test("an interrupted apply is never treated as complete", async () => {
        await Settings.set(
            BOOTSTRAP_STATE_KEY,
            { ...(await Settings.get(BOOTSTRAP_STATE_KEY)), status: "applying" },
            "bootstrap"
        );
        await assert.rejects(applyBootstrap(validYaml, options), /previous bootstrap attempt did not complete/);
    });
});
