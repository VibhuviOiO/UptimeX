import { describe, test } from "node:test";
import assert from "node:assert";
import { aggregateGroupStatus, combineGroupHeartbeatBars } from "../../src/status-page-group";
import { DOWN, MAINTENANCE, PENDING, UP } from "../../src/util.ts";

describe("aggregateGroupStatus()", () => {
    test("uses the worst known status", () => {
        assert.strictEqual(aggregateGroupStatus([UP, UP]), UP);
        assert.strictEqual(aggregateGroupStatus([UP, MAINTENANCE]), MAINTENANCE);
        assert.strictEqual(aggregateGroupStatus([MAINTENANCE, PENDING]), PENDING);
        assert.strictEqual(aggregateGroupStatus([PENDING, DOWN]), DOWN);
        assert.strictEqual(aggregateGroupStatus([]), undefined);
        assert.strictEqual(aggregateGroupStatus([undefined, null]), undefined);
    });
});

describe("combineGroupHeartbeatBars()", () => {
    test("combines aligned monitor bars with worst-status precedence", () => {
        const bars = {
            1: [
                { status: UP, startTime: "start-0", time: "end-0" },
                { status: MAINTENANCE, startTime: "start-1", time: "end-1" },
                { status: UP, startTime: "start-2", time: "end-2" },
                0,
            ],
            2: [
                { status: DOWN, startTime: "start-0", time: "end-0" },
                { status: UP, startTime: "start-1", time: "end-1" },
                0,
                { status: UP, startTime: "start-3", time: "end-3" },
            ],
        };

        const combined = combineGroupHeartbeatBars([1, 2], bars);
        assert.strictEqual(combined.length, 4);
        assert.strictEqual(combined[0].status, DOWN);
        assert.deepStrictEqual(combined[0].components, [UP, DOWN]);
        assert.strictEqual(combined[0].startTime, "start-0");
        assert.strictEqual(combined[0].time, "end-0");
        assert.strictEqual(combined[1].status, MAINTENANCE);
        assert.deepStrictEqual(combined[1].components, [MAINTENANCE, UP]);
        assert.strictEqual(combined[2].status, UP);
        assert.deepStrictEqual(combined[2].components, [UP, null]);
        assert.strictEqual(combined[3].status, UP);
        assert.deepStrictEqual(combined[3].components, [null, UP]);
    });

    test("leaves fully empty buckets empty and handles missing monitors", () => {
        const combined = combineGroupHeartbeatBars(
            [1, 2],
            {
                1: [0, { status: UP, time: "end-1" }],
            }
        );

        assert.strictEqual(combined[0], 0);
        assert.strictEqual(combined[1].status, UP);
        assert.deepStrictEqual(combineGroupHeartbeatBars([], { 1: [] }), []);
        assert.deepStrictEqual(combineGroupHeartbeatBars([1], null), []);
    });
});
