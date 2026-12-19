import { describe, test } from "node:test";
import assert from "node:assert";
import {
    computeHoneycombClusterColumns,
    computeHoneycombFitScale,
    computeHoneycombLayout,
    splitIntoHoneycombRows,
} from "../../src/honeycomb-layout";

describe("computeHoneycombLayout()", () => {
    test("fits the requested number of tiles into the container", () => {
        const layout = computeHoneycombLayout(1000, 100);

        assert.strictEqual(layout.columns, 6);
        assert.ok(Math.abs(layout.cellWidth - 940 / 6) < 0.0001);
        assert.ok(layout.columns * layout.cellWidth + (layout.columns - 1) * layout.gap <= 1000);
    });

    test("uses a pointy-top height of 2/sqrt(3) times the width", () => {
        const layout = computeHoneycombLayout(800, 20);

        assert.ok(Math.abs(layout.cellHeight - layout.cellWidth * (2 / Math.sqrt(3))) < 0.0001);
    });

    test("keeps two columns on a phone-sized board when two tiles fit", () => {
        const layout = computeHoneycombLayout(320, 10);

        assert.strictEqual(layout.columns, 2);
        assert.strictEqual(layout.cellWidth, 154);
    });

    test("does not stretch a single tile past the configured maximum", () => {
        const layout = computeHoneycombLayout(1200, 1);

        assert.strictEqual(layout.columns, 1);
        assert.strictEqual(layout.cellWidth, 230);
    });

    test("uses a long row for a large board but respects the column cap", () => {
        const layout = computeHoneycombLayout(5000, 1000);

        assert.strictEqual(layout.columns, 8);
        assert.strictEqual(layout.cellWidth, 230);
    });

    test("falls back to a minimum tile before the board has been measured", () => {
        const layout = computeHoneycombLayout(0, 5);

        assert.strictEqual(layout.columns, 1);
        assert.strictEqual(layout.cellWidth, 140);
        assert.strictEqual(layout.cellHeight, 140 * (2 / Math.sqrt(3)));
    });

    test("never returns a zero or negative width", () => {
        const layout = computeHoneycombLayout(-200, 5);

        assert.ok(layout.columns >= 1);
        assert.ok(layout.cellWidth > 0);
    });
});

describe("splitIntoHoneycombRows()", () => {
    test("alternates wide and narrow rows", () => {
        const rows = splitIntoHoneycombRows([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4);

        assert.deepStrictEqual(rows, [
            [1, 2, 3, 4],
            [5, 6, 7],
            [8, 9, 10],
        ]);
    });

    test("keeps every item exactly once", () => {
        const items = Array.from({ length: 97 }, (_, index) => index);
        const rows = splitIntoHoneycombRows(items, 7);

        assert.deepStrictEqual(rows.flat(), items);
    });

    test("creates one tile per row when only one column fits", () => {
        const rows = splitIntoHoneycombRows(["a", "b", "c"], 1);

        assert.deepStrictEqual(rows, [["a"], ["b"], ["c"]]);
    });

    test("returns no rows for no items", () => {
        assert.deepStrictEqual(splitIntoHoneycombRows([], 5), []);
    });
});

describe("computeHoneycombClusterColumns()", () => {
    test("fits as many cards as the width allows without exceeding the cluster count", () => {
        assert.strictEqual(computeHoneycombClusterColumns(1400, 6), 4);
        assert.strictEqual(computeHoneycombClusterColumns(1400, 2), 2);
    });

    test("uses one column on narrow screens and before measurement", () => {
        assert.strictEqual(computeHoneycombClusterColumns(320, 4), 1);
        assert.strictEqual(computeHoneycombClusterColumns(0, 4), 1);
    });

    test("keeps at least one column for a positive width", () => {
        assert.strictEqual(computeHoneycombClusterColumns(100, 4), 1);
        assert.strictEqual(computeHoneycombClusterColumns(1400, 0), 1);
    });
});

describe("computeHoneycombFitScale()", () => {
    test("returns 1 when the content already fits", () => {
        assert.strictEqual(computeHoneycombFitScale(1400, 800, 1000, 500), 1);
    });

    test("shrinks by height and width independently", () => {
        assert.strictEqual(computeHoneycombFitScale(1400, 800, 1400, 1600), 0.5);
        assert.strictEqual(computeHoneycombFitScale(1000, 800, 2000, 400), 0.5);
        assert.strictEqual(computeHoneycombFitScale(1000, 800, 2000, 1600), 0.5);
    });

    test("does not try to scale unmeasured or hidden content", () => {
        assert.strictEqual(computeHoneycombFitScale(1400, 800, 0, 0), 1);
        assert.strictEqual(computeHoneycombFitScale(0, 800, 1000, 1000), 1);
    });
});
