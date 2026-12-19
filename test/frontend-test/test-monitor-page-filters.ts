import { describe, test } from "node:test";
import assert from "node:assert";
import {
    filterServiceMonitors,
    filterServiceMonitorsByStatus,
    getServiceStatusCounts,
} from "../../src/monitor-page-filters";
import { DOWN, UP } from "../../src/util.ts";

describe("shared Monitors filters", () => {
    const monitors = [
        {
            id: 1,
            name: "Alpha",
            type: "http",
            url: "https://alpha.example",
            parent: 10,
            active: true,
            tags: [{ tag_id: 5, name: "prod" }],
        },
        {
            id: 2,
            name: "Beta",
            type: "ping",
            hostname: "beta.example",
            parent: 20,
            active: false,
            tags: [],
        },
    ];
    const allMonitors = {
        10: { name: "Group A" },
        20: { name: "Group B" },
    };

    test("filters by search, group, and tag together", () => {
        assert.deepStrictEqual(
            filterServiceMonitors(monitors, allMonitors, {
                query: "alpha",
                groupIDs: ["10"],
                tagIDs: ["5"],
            }).map((monitor) => monitor.id),
            [1]
        );
        assert.deepStrictEqual(
            filterServiceMonitors(monitors, allMonitors, { groupIDs: ["20"] }).map(
                (monitor) => monitor.id
            ),
            [2]
        );
        assert.deepStrictEqual(
            filterServiceMonitors(monitors, allMonitors, { query: "group b" }).map(
                (monitor) => monitor.id
            ),
            [2]
        );
    });

    test("counts and filters service states including active states", () => {
        const rawBeats = {
            1: { status: UP },
            2: { status: DOWN },
        };
        const counts = getServiceStatusCounts(monitors, rawBeats);
        assert.strictEqual(counts.all, 2);
        assert.strictEqual(counts.up, 1);
        assert.strictEqual(counts.paused, 1);
        assert.strictEqual(counts.running, 1);
        assert.deepStrictEqual(
            filterServiceMonitorsByStatus(monitors, rawBeats, "paused").map((monitor) => monitor.id),
            [2]
        );
        assert.deepStrictEqual(
            filterServiceMonitorsByStatus(monitors, rawBeats, "running").map((monitor) => monitor.id),
            [1]
        );
    });
});
