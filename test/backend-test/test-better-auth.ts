import { test } from "node:test";
import fs from "node:fs";
import { auth, checkPassword, getSessionFromHeaders } from "../../server/better-auth";
import { getAuthTables } from "better-auth/db";
import { R } from "redbean-node";
import assert from "node:assert";

// @ts-ignore
import TestDB from "../mock-testdb";

const testDb = new TestDB();

test("Better Auth schema", async (t) => {
    const schemaDb = new TestDB("./data/test-better-auth-schema");

    t.before(async () => {
        fs.rmSync("./data/test-better-auth-schema", { recursive: true, force: true });
        await schemaDb.create();
    });

    t.after(async () => {
        await schemaDb.destroy();
    });

    await t.test("[Schema] the database has every table and column better-auth expects", async () => {
        const tables = getAuthTables(auth().options);

        for (const table of Object.values(tables)) {
            assert.ok(await R.knex.schema.hasTable(table.modelName), `missing table ${table.modelName}`);

            const columns = await R.knex(table.modelName).columnInfo();

            for (const [key, field] of Object.entries(table.fields)) {
                const column = field.fieldName || key;
                assert.ok(column in columns, `missing column ${table.modelName}.${column}`);
            }
        }
    });
});

test("Basic Auth", async (t) => {
    t.before(async () => {
        await testDb.create();
        await auth().api.createUser({
            body: {
                name: "admin",
                email: "admin@noreply.uptimex.internal",
                password: "UptimeX-Test-8f4Q2xR9p",
                role: "admin",
                data: {
                    username: "admin",
                },
            },
        });
    });

    t.after(async () => {
        console.log("Cleaning up test database...");
        await testDb.destroy();
    });

    await t.test("[Basic Auth] returns true for valid credentials", async () => {
        const result = await checkPassword("admin", "UptimeX-Test-8f4Q2xR9p");
        assert.strictEqual(result, true);
    });

    await t.test("returns false for wrong password", async () => {
        const result = await checkPassword("admin", "wrongpassword");
        assert.strictEqual(result, false);
    });

    await t.test("returns false for non-existent user", async () => {
        const result = await checkPassword("nonexistent", "UptimeX-Test-8f4Q2xR9p");
        assert.strictEqual(result, false);
    });
});

test("API Keys", async (t) => {
    const apiKeyDb = new TestDB("./data/test-apikey");
    let userID;

    t.before(async () => {
        // A previous failed run may have left the database behind (Windows may still lock it)
        try {
            fs.rmSync("./data/test-apikey", { recursive: true, force: true });
        } catch (e) {
            console.warn("Unable to remove the old test database, reusing it.");
        }

        await apiKeyDb.create();
        await auth(true);

        // Make sure leftovers from a previous run do not break this one
        await R.knex("better_auth_apikey").del();
        await R.knex("better_auth_user").del();

        userID = "test-admin-user";
        await R.knex("better_auth_user").insert({
            id: userID,
            name: "admin",
            email: "admin@noreply.uptimex.internal",
            emailVerified: 1,
            username: "admin",
            displayUsername: "admin",
            role: "admin",
            createdAt: new Date(),
            updatedAt: new Date(),
        });
    });

    t.after(async () => {
        console.log("Cleaning up test database...");
        await apiKeyDb.destroy();
    });

    await t.test("[API Key] a better-auth key resolves a session for the API", async () => {
        const created = await auth().api.createApiKey({
            body: {
                name: "http session key",
                userId: userID,
            },
        });

        const session = await getSessionFromHeaders(undefined, created.key);

        assert.ok(session);
        assert.strictEqual(session.user.id, userID);
    });

    await t.test("[API Key] an invalid key gets no session", async () => {
        assert.strictEqual(await getSessionFromHeaders(undefined, "uk1_invalid"), null);
    });
});
