import { describe, test } from "node:test";
import assert from "node:assert";

const {
    buildStatusPageHeartbeatBeats,
    getStatusPageHeartbeatBeats,
} = require("../../server/utils/status-page-heartbeats");

describe("status-page heartbeat range", () => {
    const now = 1_700_000_000;
    const days = 7;
    const segmentCount = 7;
    const start = now - days * 86400;
    const bucketSeconds = (days * 86400) / segmentCount;

    test("turns range points into truthy and empty status-page bars", () => {
        const beats = buildStatusPageHeartbeatBeats(
            [
                { timestamp: start + 60, up: 2 },
                { timestamp: start + bucketSeconds * 3 + 60, up: 1, down: 1 },
                { timestamp: start + bucketSeconds * 5 + 60, maintenance: 1 },
            ],
            days,
            segmentCount,
            now
        );

        assert.strictEqual(beats.length, 7);
        assert.strictEqual(beats[0].status, 1);
        assert.strictEqual(beats[1], 0);
        assert.strictEqual(beats[3].status, 0);
        assert.strictEqual(beats[5].status, 3);
        assert.strictEqual(beats[0].startTime, new Date(start * 1000).toISOString());
        assert.strictEqual(beats[0].time, new Date((start + bucketSeconds) * 1000).toISOString());
    });

    test("selects the stored data tier from the requested range", () => {
        const calls = [];
        const uptimeCalculator = {
            getCurrentDate: () => ({ unix: () => now }),
            getDataArray: (periods, type) => {
                calls.push([periods, type]);
                return [];
            },
        };

        getStatusPageHeartbeatBeats(uptimeCalculator, 7, 7);
        getStatusPageHeartbeatBeats(uptimeCalculator, 90, 7);

        assert.deepStrictEqual(calls, [
            [168, "hour"],
            [90, "day"],
        ]);
    });
});
