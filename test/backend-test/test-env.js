import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { env } = require("../../server/env");

test("UPTIMEX_* environment variables take precedence with legacy fallback", () => {
    const keys = ["UPTIMEX_TEST_ENV_VALUE", "UPTIME_KUMA_TEST_ENV_VALUE"];
    const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

    try {
        delete process.env.UPTIMEX_TEST_ENV_VALUE;
        delete process.env.UPTIME_KUMA_TEST_ENV_VALUE;

        assert.equal(env("TEST_ENV_VALUE"), undefined);

        process.env.UPTIME_KUMA_TEST_ENV_VALUE = "legacy";
        assert.equal(env("TEST_ENV_VALUE"), "legacy");

        process.env.UPTIMEX_TEST_ENV_VALUE = "current";
        assert.equal(env("TEST_ENV_VALUE"), "current");
    } finally {
        for (const key of keys) {
            if (previous[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = previous[key];
            }
        }
    }
});
