import { describe, test } from "node:test";
import assert from "node:assert";
import {
    getPingSampleCount,
    hasPingSample,
    weightedAveragePing,
} from "../../src/ping-chart-model";

describe("ping chart model", () => {
    test("falls back to the UP count for legacy buckets", () => {
        assert.strictEqual(getPingSampleCount({ up: 3, down: 1, avgPing: 100, minPing: 50, maxPing: 150 }), 3);
        assert.strictEqual(hasPingSample({ up: 3, down: 1, avgPing: 100, minPing: 50, maxPing: 150 }), true);
    });

    test("hides buckets with no latency samples", () => {
        const datapoint = { up: 3, down: 0, avgPing: 0, minPing: 0, maxPing: 0, pingCount: 0 };
        assert.strictEqual(hasPingSample(datapoint), false);
    });

    test("weights the average by actual ping samples", () => {
        const datapoints = [
            { up: 3, down: 0, avgPing: 100, minPing: 90, maxPing: 110, pingCount: 2 },
            { up: 1, down: 0, avgPing: 200, minPing: 200, maxPing: 200, pingCount: 1 },
        ];
        assert.strictEqual(weightedAveragePing(datapoints), (100 * 2 + 200) / 3);
    });

    test("ignores UP beats without latency and returns 0 when there are no samples", () => {
        assert.strictEqual(
            weightedAveragePing([
                { up: 3, down: 0, avgPing: 100, minPing: 100, maxPing: 100, pingCount: 1 },
                { up: 2, down: 0, avgPing: 0, minPing: 0, maxPing: 0, pingCount: 0 },
            ]),
            100
        );
        assert.strictEqual(
            weightedAveragePing([{ up: 2, down: 0, avgPing: 0, minPing: 0, maxPing: 0, pingCount: 0 }]),
            0
        );
    });
});
