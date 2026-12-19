import { describe, test } from "node:test";
import assert from "node:assert";
import {
    buildHeartbeatRangeBuckets,
    getHeartbeatRange,
    HEARTBEAT_RANGES,
} from "../../src/heartbeat-range";
import { DOWN, MAINTENANCE, UP } from "../../src/util.ts";

describe("getHeartbeatRange()", () => {
    test("returns the selected range and falls back to auto", () => {
        assert.strictEqual(getHeartbeatRange("30d").periodHours, 720);
        assert.strictEqual(getHeartbeatRange("not-a-range").value, "auto");
        assert.strictEqual(HEARTBEAT_RANGES[0].value, "auto");
    });
});

describe("buildHeartbeatRangeBuckets()", () => {
    const now = 1_700_000_000;
    const periodHours = 4;
    const segmentCount = 4;

    test("maps aggregated points into time buckets", () => {
        const buckets = buildHeartbeatRangeBuckets(
            [
                { timestamp: now - 3 * 3600 + 60, up: 2, down: 0 },
                { timestamp: now - 2 * 3600 + 60, up: 1, down: 1 },
                { timestamp: now - 3600 + 60, up: 0, down: 0, maintenance: 3 },
            ],
            periodHours,
            segmentCount,
            now
        );

        assert.strictEqual(buckets.length, 4);
        assert.strictEqual(buckets[1].status, UP);
        assert.strictEqual(buckets[1].up, 2);
        assert.strictEqual(buckets[2].status, DOWN);
        assert.strictEqual(buckets[2].down, 1);
        assert.strictEqual(buckets[3].status, MAINTENANCE);
        assert.strictEqual(buckets[3].maintenance, 3);
    });

    test("leaves empty and out-of-range buckets as no data", () => {
        const buckets = buildHeartbeatRangeBuckets(
            [
                { timestamp: now - 5 * 3600, up: 99, down: 0 },
                { timestamp: now + 60, up: 99, down: 0 },
            ],
            periodHours,
            segmentCount,
            now
        );

        assert.ok(buckets.every((bucket) => bucket.status === null));
        assert.ok(buckets.every((bucket) => bucket.up === 0));
    });

    test("always returns at least one bucket", () => {
        const buckets = buildHeartbeatRangeBuckets([], 24, 0, now);

        assert.strictEqual(buckets.length, 1);
        assert.strictEqual(buckets[0].status, null);
    });
});
