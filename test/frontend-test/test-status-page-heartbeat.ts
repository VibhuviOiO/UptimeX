import { describe, test } from "node:test";
import assert from "node:assert";
import {
    MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS,
    normalizeStatusPageHeartbeatBarDays,
    STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS,
} from "../../src/status-page-heartbeat";

describe("normalizeStatusPageHeartbeatBarDays()", () => {
    test("offers the issue ranges plus the legacy recent view", () => {
        assert.deepStrictEqual([...STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS], [0, 7, 30, 60, 90, 180, 365]);
        assert.strictEqual(MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS, 365);
    });

    test("clamps invalid and out-of-range values", () => {
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(undefined), 0);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(null), 0);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays("nope"), 0);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays("30"), 30);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(30.9), 30);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(-5), 0);
        assert.strictEqual(normalizeStatusPageHeartbeatBarDays(400), 365);
    });
});
