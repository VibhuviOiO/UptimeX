import { describe, test } from "node:test";
import assert from "node:assert";
import {
    DEFAULT_STATUS_PAGE_HEARTBEAT_BAR_DAYS,
    MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS,
    normalizeStatusPageHeartbeatBarDays,
    normalizeStatusPageShowHistory,
    STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS,
} from "../../src/status-page-heartbeat";

describe("normalizeStatusPageHeartbeatBarDays()", () => {
    test("offers the history ranges with a one-week default", () => {
        assert.deepStrictEqual([...STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS], [7, 30, 60, 90, 180, 365]);
        assert.strictEqual(DEFAULT_STATUS_PAGE_HEARTBEAT_BAR_DAYS, 7);
        assert.strictEqual(MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS, 365);
    });

    test("clamps invalid and out-of-range values to the default or limit", () => {
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(undefined), 7);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(null), 7);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays("nope"), 7);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(0), 7);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays("30"), 30);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(30.9), 30);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(-5), 7);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(400), 365);
    });
});

describe("normalizeStatusPageShowHistory()", () => {
    test("defaults history to visible and respects an explicit restriction", () => {
        assert.strictEqual(normalizeStatusPageShowHistory(undefined), true);
        assert.strictEqual(normalizeStatusPageShowHistory(null), true);
        assert.strictEqual(normalizeStatusPageShowHistory(1), true);
        assert.strictEqual(normalizeStatusPageShowHistory("true"), true);
        assert.strictEqual(normalizeStatusPageShowHistory(false), false);
        assert.strictEqual(normalizeStatusPageShowHistory(0), false);
        assert.strictEqual(normalizeStatusPageShowHistory("false"), false);
    });
});
