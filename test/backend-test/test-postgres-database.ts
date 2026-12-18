import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { R } from "redbean-node";
import { auth } from "../../server/better-auth";
import Database from "../../server/database.js";
import { Settings } from "../../server/settings.js";

const dataDir = "./data/test-postgres-database";

test(
    "PostgreSQL can bootstrap, migrate, store settings and create a Better Auth user",
    {
        skip:
            (!!process.env.CI && (process.platform !== "linux" || process.arch !== "x64")) ||
            !!process.env.SKIP_TESTCONTAINER,
        timeout: 300000,
    },
    async () => {
        process.env.UPTIME_KUMA_DISABLE_LEAK_PWD_CHECK = "1";

        const postgres = await new PostgreSqlContainer("postgres:17")
            .withDatabase("kuma")
            .withUsername("postgres")
            .withPassword("postgres")
            .withStartupTimeout(120000)
            .start();

        try {
            fs.rmSync(dataDir, { recursive: true, force: true });
            Database.initDataDir({ "data-dir": dataDir });
            Database.dbConfig = {
                type: "postgres",
                hostname: postgres.getHost(),
                port: String(postgres.getMappedPort(5432)),
                dbName: "kuma",
                username: "postgres",
                password: "postgres",
            };
            Database.writeDBConfig(Database.dbConfig);

            await Database.connect(true);
            await Database.patch();

            const tables = await R.getAll(
                "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
            );
            const tableNames = new Set(tables.map((row) => row.tablename));
            assert.ok(tableNames.has("monitor"));
            assert.ok(tableNames.has("heartbeat"));
            assert.ok(tableNames.has("better_auth_user"));

            await Settings.set("postgres-test-key", "postgres-test-value", "general");
            Settings.deleteCache(["postgres-test-key"]);
            assert.strictEqual(await Settings.get("postgres-test-key"), "postgres-test-value");

            const count = await R.getRow("SELECT COUNT(*) AS count FROM monitor");
            assert.strictEqual(count.count, 0);

            const hourAgo = await R.getCell("SELECT " + Database.sqlHourOffset(), [-24]);
            assert.ok(hourAgo);

            const monitorBean = R.dispense("monitor");
            monitorBean.name = "postgres-model";
            monitorBean.type = "http";
            monitorBean.url = "https://example.com";
            monitorBean.active = true;
            const monitorID = await R.store(monitorBean);
            assert.ok(Number.isInteger(Number(monitorID)), "redbean must return the new monitor id");
            assert.strictEqual(Number(monitorBean.id), Number(monitorID));

            const monitor = await R.findOne("monitor", " name = ? ", ["postgres-model"]);
            assert.ok(monitor);
            assert.strictEqual(monitor.active, 1);

            await auth().api.createUser({
                body: {
                    name: "postgres-admin",
                    email: "postgres-admin@noreply.uptime-kuma.internal",
                    password: "Kuma-Test-8f4Q2xR9p",
                    role: "admin",
                    data: {
                        username: "postgres-admin",
                    },
                },
            });
            const authUser = await R.getRow(
                "SELECT id FROM better_auth_user WHERE email = ?",
                ["postgres-admin@noreply.uptime-kuma.internal"]
            );
            assert.ok(authUser?.id);
        } finally {
            try {
                await Database.close();
            } catch {
                // Ignore cleanup errors so the container is still stopped.
            }
            Settings.stopCacheCleaner();
            await postgres.stop();
            fs.rmSync(dataDir, { recursive: true, force: true });
        }
    }
);
