import { describe, test } from "node:test";
import assert from "node:assert";
import { UptimeDataResult } from "../../server/uptime-data-result";

describe("UptimeDataResult", () => {
    test("derives uptime and defaults the legacy ping count to UP", () => {
        const result = UptimeDataResult.fromTotals(3, 1, 400);
        assert.strictEqual(result.uptime, 0.75);
        assert.strictEqual(result.avgPing, 400 / 3);
    });

    test("weights latency by actual ping samples", () => {
        const result = UptimeDataResult.fromTotals(3, 1, 200, 2);
        assert.strictEqual(result.uptime, 0.75);
        assert.strictEqual(result.avgPing, 100);
    });

    test("uses a null average when there are no ping samples", () => {
        const result = UptimeDataResult.fromTotals(2, 0, 0, 0);
        assert.strictEqual(result.uptime, 1);
        assert.strictEqual(result.avgPing, null);
    });

    test("has no uptime or latency for an empty period", () => {
        const result = UptimeDataResult.fromTotals(0, 0);
        assert.strictEqual(result.uptime, 0);
        assert.strictEqual(result.avgPing, null);
    });
});
