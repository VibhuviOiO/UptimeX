import { describe, test } from "node:test";
import assert from "node:assert";
import {
    aggregatePingChartDatapoints,
    getPingChartBucket,
    getPingChartBucketSeconds,
    getPingChartGapThresholdMs,
    getPingSampleCount,
    hasPingSample,
    weightedAveragePing,
} from "../../src/ping-chart-model";

describe("ping chart model", () => {
    test("matches the server's chart buckets and gap thresholds", () => {
        assert.strictEqual(getPingChartBucket(24), "minute");
        assert.strictEqual(getPingChartBucket(168), "hour");
        assert.strictEqual(getPingChartBucket(2160), "day");
        assert.strictEqual(getPingChartBucketSeconds(24), 60);
        assert.strictEqual(getPingChartBucketSeconds(168), 3600);
        assert.strictEqual(getPingChartBucketSeconds(8760), 86400);
        assert.strictEqual(getPingChartGapThresholdMs(168, 60), 10 * 3600 * 1000);
        assert.strictEqual(getPingChartGapThresholdMs(2160, 60), 48 * 3600 * 1000);
        assert.strictEqual(getPingChartGapThresholdMs(2160, 86400), 10 * 86400 * 1000);
    });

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

    test("aggregates counts and latency while ignoring buckets without samples", () => {
        const aggregate = aggregatePingChartDatapoints([
            {
                timestamp: 100,
                up: 2,
                down: 1,
                maintenance: 1,
                avgPing: 100,
                minPing: 80,
                maxPing: 120,
                pingCount: 1,
            },
            {
                timestamp: 200,
                up: 3,
                down: 0,
                avgPing: 0,
                minPing: 0,
                maxPing: 0,
                pingCount: 0,
            },
            {
                timestamp: 300,
                up: 1,
                down: 0,
                avgPing: 200,
                minPing: 200,
                maxPing: 200,
                pingCount: 1,
            },
        ]);

        assert.strictEqual(aggregate.timestamp, 200);
        assert.strictEqual(aggregate.up, 6);
        assert.strictEqual(aggregate.down, 1);
        assert.strictEqual(aggregate.maintenance, 1);
        assert.strictEqual(aggregate.avgPing, 150);
        assert.strictEqual(aggregate.minPing, 80);
        assert.strictEqual(aggregate.maxPing, 200);
    });

    test("returns zero counts and no latency for an empty aggregation", () => {
        assert.deepStrictEqual(aggregatePingChartDatapoints([]), {
            timestamp: undefined,
            up: 0,
            down: 0,
            avgPing: 0,
            minPing: null,
            maxPing: null,
        });
    });
});
