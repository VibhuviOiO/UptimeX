import { describe, test } from "node:test";
import assert from "node:assert";
import { computeHoneycombLayout, splitIntoHoneycombRows } from "../../src/honeycomb-layout";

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
