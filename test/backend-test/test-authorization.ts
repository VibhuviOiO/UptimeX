import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import {
    SOCKET_PERMISSIONS,
    isSocketEventAllowed,
    redactNotification,
    redactMonitorUrlsForViewer,
} from "../../server/authorization";
import { CAPABILITIES, can } from "../../src/permissions-model";

test("socket authorization is default deny with the approved role capabilities", () => {
    assert.strictEqual(isSocketEventAllowed(null, "monitoring.write"), false);
    assert.strictEqual(isSocketEventAllowed("unknown", "getMonitorList"), false);
    assert.strictEqual(isSocketEventAllowed("viewer", "getMonitorList"), true);
    assert.strictEqual(isSocketEventAllowed("viewer", "getMonitor"), true);
    assert.strictEqual(isSocketEventAllowed("viewer", "add"), false);
    assert.strictEqual(isSocketEventAllowed("viewer", "setSettings"), false);
    assert.strictEqual(isSocketEventAllowed("editor", "add"), true);
    assert.strictEqual(isSocketEventAllowed("editor", "setSettings"), false);
    assert.strictEqual(isSocketEventAllowed("editor", "addAPIKey"), false);
    assert.strictEqual(isSocketEventAllowed("admin", "setSettings"), true);
    assert.strictEqual(isSocketEventAllowed("admin", "thisEventDoesNotExist"), false);
    assert.strictEqual(isSocketEventAllowed("viewer", "thisEventDoesNotExist"), false);
    assert.strictEqual(isSocketEventAllowed(null, "dashboardRendered"), false);
    assert.strictEqual(isSocketEventAllowed("viewer", "dashboardRendered"), true);
});

test("the socket event map covers every server handler", () => {
    const files = [
        "server/server.js",
        ...fs
            .readdirSync("server/socket-handlers")
            .filter((name) => /\.(js|ts)$/.test(name))
            .map((name) => path.join("server/socket-handlers", name)),
    ];
    const events = new Set<string>();

    for (const file of files) {
        const source = fs.readFileSync(file, "utf8");
        for (const match of source.matchAll(/socket\.(?:on|once)\(\s*["']([^"']+)["']/g)) {
            events.add(match[1]);
        }
    }

    for (const event of events) {
        if (event === "needSetup") {
            // Deliberately available before login so the setup UI can open.
            continue;
        }
        assert.ok(
            Object.prototype.hasOwnProperty.call(SOCKET_PERMISSIONS, event),
            `socket event "${event}" has no permission classification`
        );
    }
});

test("notification channels are redacted for viewers but intact for editors", () => {
    const notification = {
        id: 7,
        name: "Ops webhook",
        isDefault: true,
        active: true,
        config: JSON.stringify({
            type: "webhook",
            name: "Ops webhook",
            webhookContentType: "json",
            webhookURL: "https://hooks.example.test/secret-token",
            webhookHeaders: JSON.stringify([{ name: "Authorization", value: "Bearer top-secret" }]),
        }),
        userId: "someone",
    };

    assert.strictEqual(can("viewer", "notifications.read"), true);
    assert.strictEqual(can("viewer", "notifications.write"), false);

    const redacted = redactNotification(notification);
    const serialized = JSON.stringify(redacted);

    assert.strictEqual(redacted.id, 7);
    assert.strictEqual(redacted.name, "Ops webhook");
    assert.strictEqual(redacted.type, "webhook");
    assert.strictEqual(redacted.redacted, true);
    assert.ok(!serialized.includes("secret-token"));
    assert.ok(!serialized.includes("top-secret"));
    assert.ok(!("webhookHeaders" in redacted));
    assert.strictEqual(notification.config.includes("secret-token"), true);
});

test("capability checks do not accept unknown capability names", () => {
    for (const role of ["viewer", "editor", "admin"]) {
        for (const capability of CAPABILITIES) {
            assert.strictEqual(typeof can(role, capability), "boolean");
        }
        // @ts-expect-error unknown capability must still fail closed at runtime
        assert.strictEqual(can(role, "unknown.capability"), false);
    }
});

test("viewer monitor projections drop URL credentials, query strings and fragments", () => {
    const monitor = {
        url: "https://user:password@example.test/health?token=secret#fragment",
        grpcUrl: "https://grpc.example.test:8443/service?key=grpc-secret",
        hostname: "example.test",
        description: "https://example.test/docs?not-a-url-field",
    };

    redactMonitorUrlsForViewer(monitor);

    assert.strictEqual(monitor.url, "https://example.test/health");
    assert.strictEqual(monitor.grpcUrl, "https://grpc.example.test:8443/service");
    assert.strictEqual(monitor.hostname, "example.test");
    assert.strictEqual(monitor.description, "https://example.test/docs?not-a-url-field");
});
