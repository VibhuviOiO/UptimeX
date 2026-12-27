import { test } from "node:test";
import assert from "node:assert";
import { Settings } from "../../server/settings";
import { getSocketRole, type AuthSocket } from "../../server/authorization";

test("a Disable Auth socket loses its synthetic admin role when auth is re-enabled", async () => {
    const originalGet = Settings.get;
    const socket = {
        authDisabled: true,
        userID: "synthetic-first-user",
    } as unknown as AuthSocket;

    try {
        Settings.get = async (key: string) => (key === "disableAuth" ? true : originalGet.call(Settings, key));
        assert.strictEqual(await getSocketRole(socket), "admin");

        Settings.get = async (key: string) => (key === "disableAuth" ? false : originalGet.call(Settings, key));
        assert.strictEqual(await getSocketRole(socket), null);

        Settings.get = async (key: string) => (key === "disableAuth" ? true : originalGet.call(Settings, key));
        assert.strictEqual(await getSocketRole(socket), "admin");
    } finally {
        Settings.get = originalGet;
    }
});
