import { describe, test } from "node:test";
import assert from "node:assert";
import {
    buildHoneycombClusters,
    HONEYCOMB_GROUP_COLORS,
    HONEYCOMB_UNGROUPED_COLOR,
} from "../../src/honeycomb-groups";

describe("buildHoneycombClusters()", () => {
    const groups = [
        { id: 1, name: "Alpha" },
        { id: 2, name: "Beta" },
    ];

    test("groups monitors in group order and keeps ungrouped last", () => {
        const monitors = [
            { id: 1, name: "beta-one", parent: 2 },
            { id: 2, name: "alpha-one", parent: 1 },
            { id: 3, name: "standalone", parent: null },
            { id: 4, name: "beta-two", parent: 2 },
            { id: 5, name: "missing-parent", parent: 999 },
        ];

        const clusters = buildHoneycombClusters(monitors, groups, "Ungrouped");

        assert.deepStrictEqual(
            clusters.map((cluster) => ({
                key: cluster.key,
                name: cluster.name,
                ids: cluster.monitors.map((monitor) => monitor.id),
            })),
            [
                { key: "group-1", name: "Alpha", ids: [2] },
                { key: "group-2", name: "Beta", ids: [1, 4] },
                { key: "ungrouped", name: "Ungrouped", ids: [3, 5] },
            ]
        );
    });

    test("assigns stable palette colors from the full group order", () => {
        const clusters = buildHoneycombClusters(
            [
                { id: 1, name: "beta", parent: 2 },
                { id: 2, name: "standalone", parent: null },
            ],
            groups,
            "Ungrouped"
        );

        assert.strictEqual(clusters[0].name, "Beta");
        assert.strictEqual(clusters[0].color, HONEYCOMB_GROUP_COLORS[1].color);
        assert.strictEqual(clusters[1].color, HONEYCOMB_UNGROUPED_COLOR.color);
    });

    test("omits empty groups and handles no monitors", () => {
        const onlyBeta = buildHoneycombClusters([{ id: 1, name: "beta", parent: 2 }], groups, "Ungrouped");
        assert.deepStrictEqual(
            onlyBeta.map((cluster) => cluster.name),
            ["Beta"]
        );
        assert.strictEqual(onlyBeta[0].color, HONEYCOMB_GROUP_COLORS[1].color);
        assert.deepStrictEqual(buildHoneycombClusters([], groups, "Ungrouped"), []);
    });
});
