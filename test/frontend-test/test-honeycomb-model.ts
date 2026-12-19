import { describe, test } from "node:test";
import assert from "node:assert";
import {
    formatPing,
    formatUptimePercent,
    getHeartbeatStatus,
    getHoneycombStatus,
    matchesGroupFilter,
} from "../../src/honeycomb-model";

describe("getHeartbeatStatus()", () => {
    test("maps each known heartbeat code", () => {
        assert.strictEqual(getHeartbeatStatus(1), "up");
        assert.strictEqual(getHeartbeatStatus(0), "down");
        assert.strictEqual(getHeartbeatStatus(2), "pending");
        assert.strictEqual(getHeartbeatStatus(3), "maintenance");
    });

    test("treats unknown and missing codes as unknown", () => {
        assert.strictEqual(getHeartbeatStatus(-1), "unknown");
        assert.strictEqual(getHeartbeatStatus(undefined), "unknown");
        assert.strictEqual(getHeartbeatStatus("not-a-number"), "unknown");
    });

    test("accepts numeric strings from the socket payload", () => {
        assert.strictEqual(getHeartbeatStatus("1"), "up");
    });
});

describe("getHoneycombStatus()", () => {
    test("reports paused monitors as paused even with an up heartbeat", () => {
        assert.strictEqual(getHoneycombStatus({ active: false }, { status: 1 }), "paused");
    });

    test("reports a missing beat as unknown", () => {
        assert.strictEqual(getHoneycombStatus({ active: true }, undefined), "unknown");
    });

    test("uses the beat status for active monitors", () => {
        assert.strictEqual(getHoneycombStatus({ active: true }, { status: 0 }), "down");
        assert.strictEqual(getHoneycombStatus({}, { status: 3 }), "maintenance");
    });

    test("reports a monitor maintenance window as maintenance", () => {
        assert.strictEqual(getHoneycombStatus({ active: true, maintenance: true }, { status: 1 }), "maintenance");
        assert.strictEqual(getHoneycombStatus({ active: true, maintenance: true }, undefined), "maintenance");
    });

    test("reports a missing monitor as unknown", () => {
        assert.strictEqual(getHoneycombStatus(null, { status: 1 }), "unknown");
    });
});

describe("matchesGroupFilter()", () => {
    test("includes everything when no groups are selected", () => {
        assert.strictEqual(matchesGroupFilter(4, []), true);
        assert.strictEqual(matchesGroupFilter(null, []), true);
    });

    test("matches any selected group and compares ids as strings", () => {
        assert.strictEqual(matchesGroupFilter(4, ["4"]), true);
        assert.strictEqual(matchesGroupFilter(4, ["4", "7"]), true);
        assert.strictEqual(matchesGroupFilter(4, ["7"]), false);
    });

    test("excludes ungrouped monitors when a group is selected", () => {
        assert.strictEqual(matchesGroupFilter(undefined, ["4"]), false);
        assert.strictEqual(matchesGroupFilter(null, ["4"]), false);
    });
});

describe("formatUptimePercent()", () => {
    test("formats a ratio as a two-decimal percentage", () => {
        assert.strictEqual(formatUptimePercent(1), "100.00%");
        assert.strictEqual(formatUptimePercent(0.9998), "99.98%");
        assert.strictEqual(formatUptimePercent(0.98765), "98.77%");
    });

    test("clamps dirty data to the valid percentage range", () => {
        assert.strictEqual(formatUptimePercent(1.2), "100.00%");
        assert.strictEqual(formatUptimePercent(-0.5), "0.00%");
    });

    test("uses an em dash when no value is available", () => {
        assert.strictEqual(formatUptimePercent(undefined), "—");
        assert.strictEqual(formatUptimePercent(null), "—");
        assert.strictEqual(formatUptimePercent(NaN), "—");
    });
});

describe("formatPing()", () => {
    test("rounds milliseconds to the nearest whole number", () => {
        assert.strictEqual(formatPing(12.4), "12 ms");
        assert.strictEqual(formatPing(12.6), "13 ms");
        assert.strictEqual(formatPing("12"), "12 ms");
        assert.strictEqual(formatPing(0), "0 ms");
    });

    test("uses an em dash for missing or invalid values", () => {
        assert.strictEqual(formatPing(undefined), "—");
        assert.strictEqual(formatPing(-1), "—");
        assert.strictEqual(formatPing("not-a-number"), "—");
    });
});
