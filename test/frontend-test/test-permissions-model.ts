import { describe, test } from "node:test";
import assert from "node:assert";
import {
    CAPABILITIES,
    ROLE_PERMISSIONS,
    ROLES,
    can,
    canEditMonitoring,
    isAdminRole,
    normalizeRole,
} from "../../src/permissions-model";

describe("role normalization", () => {
    test("accepts only the configured role names", () => {
        for (const role of ROLES) {
            assert.strictEqual(normalizeRole(role), role);
        }

        for (const value of [
            null,
            undefined,
            "",
            " viewer ",
            "user",
            "Admin",
            "owner",
            "admin,user",
            "viewer,admin",
            ["viewer", "admin"],
            { role: "admin" },
            1,
            "__proto__",
            "constructor",
            "toString",
        ]) {
            assert.strictEqual(normalizeRole(value), null);
        }
    });

    test("missing and unknown roles have no access", () => {
        for (const role of [null, undefined, "", "owner"]) {
            for (const permission of CAPABILITIES) {
                assert.strictEqual(can(role, permission), false);
            }
        }
    });
});

describe("the capability matrix", () => {
    test("matches the complete approved role sets", () => {
        assert.deepStrictEqual([...ROLE_PERMISSIONS.viewer].sort(), ["monitoring.read", "notifications.read"]);
        assert.deepStrictEqual([...ROLE_PERMISSIONS.editor].sort(), [
            "monitoring.read",
            "monitoring.write",
            "notifications.read",
            "notifications.write",
        ]);
        assert.deepStrictEqual([...ROLE_PERMISSIONS.admin].sort(), [...CAPABILITIES].sort());
    });

    test("capability sets are nested, as a consequence of their explicit contents", () => {
        for (const capability of CAPABILITIES) {
            if (can("viewer", capability)) {
                assert.strictEqual(can("editor", capability), true, capability);
            }
            if (can("editor", capability)) {
                assert.strictEqual(can("admin", capability), true, capability);
            }
        }
    });

    test("viewers can read but cannot write", () => {
        assert.strictEqual(can("viewer", "monitoring.read"), true);
        assert.strictEqual(can("viewer", "notifications.read"), true);
        assert.strictEqual(can("viewer", "monitoring.write"), false);
        assert.strictEqual(can("viewer", "notifications.write"), false);
        assert.strictEqual(can("viewer", "settings.manage"), false);
    });

    test("editors can write monitoring configuration but not administer", () => {
        assert.strictEqual(can("editor", "monitoring.read"), true);
        assert.strictEqual(can("editor", "monitoring.write"), true);
        assert.strictEqual(can("editor", "notifications.write"), true);

        for (const permission of [
            "users.manage",
            "apiKeys.manage",
            "settings.manage",
            "authentication.manage",
            "backup.manage",
            "system.manage",
        ] as const) {
            assert.strictEqual(can("editor", permission), false, permission);
            assert.strictEqual(can("viewer", permission), false, permission);
        }
    });

    test("admins can do everything", () => {
        for (const permission of CAPABILITIES) {
            assert.strictEqual(can("admin", permission), true, permission);
        }
    });

    test("role helpers agree with the matrix", () => {
        assert.strictEqual(isAdminRole("admin"), true);
        assert.strictEqual(isAdminRole("editor"), false);
        assert.strictEqual(canEditMonitoring("viewer"), false);
        assert.strictEqual(canEditMonitoring("editor"), true);
        assert.strictEqual(canEditMonitoring("admin"), true);
    });
});
