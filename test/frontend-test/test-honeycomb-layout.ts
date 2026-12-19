import { describe, test } from "node:test";
import assert from "node:assert";
import {
    computeHoneycombFitLayout,
    computeHoneycombLayout,
    computeHoneycombTreemap,
    getHoneycombRowCount,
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

describe("getHoneycombRowCount()", () => {
    test("counts the staggered rows a column count produces", () => {
        for (const count of [0, 1, 2, 3, 7, 18, 30]) {
            for (const columns of [1, 2, 5, 8]) {
                assert.strictEqual(
                    getHoneycombRowCount(count, columns),
                    splitIntoHoneycombRows(Array.from({ length: count }), columns).length
                );
            }
        }
    });
});

describe("computeHoneycombFitLayout()", () => {
    test("fits tiles inside both dimensions", () => {
        const width = 900;
        const height = 700;
        const count = 30;
        const layout = computeHoneycombFitLayout(width, height, count);
        const rows = getHoneycombRowCount(count, layout.columns);
        const contentWidth = layout.columns * layout.cellWidth + layout.gap * (layout.columns - 1);
        const contentHeight =
            layout.cellHeight * (1 + 0.75 * (rows - 1)) + layout.gap * (rows - 1);

        assert.ok(layout.cellWidth > 0);
        assert.ok(contentWidth <= width + 0.001);
        assert.ok(contentHeight <= height + 0.001);
    });

    test("uses more columns when height instead of width is the limit", () => {
        const widthOnly = computeHoneycombLayout(900, 30);
        const fit = computeHoneycombFitLayout(900, 700, 30);

        assert.ok(fit.columns >= widthOnly.columns);
    });

    test("returns a usable fallback when the card has not been measured", () => {
        const layout = computeHoneycombFitLayout(0, 0, 5);

        assert.ok(layout.columns >= 1);
        assert.ok(layout.cellWidth > 0);
    });
});

describe("computeHoneycombTreemap()", () => {
    test("fills the stage with non-overlapping rectangles", () => {
        const width = 1000;
        const height = 600;
        const rects = computeHoneycombTreemap(
            [
                { key: "a", weight: 5 },
                { key: "b", weight: 4 },
                { key: "c", weight: 2 },
                { key: "d", weight: 1 },
            ],
            width,
            height
        );
        const list = Object.values(rects);

        assert.strictEqual(list.length, 4);
        const area = list.reduce((total, rect) => total + rect.width * rect.height, 0);
        assert.ok(Math.abs(area - width * height) < 0.001);
        for (const rect of list) {
            assert.ok(rect.x >= -0.001 && rect.x + rect.width <= width + 0.001);
            assert.ok(rect.y >= -0.001 && rect.y + rect.height <= height + 0.001);
        }
        for (let first = 0; first < list.length; first++) {
            for (let second = first + 1; second < list.length; second++) {
                const overlapWidth =
                    Math.min(list[first].x + list[first].width, list[second].x + list[second].width) -
                    Math.max(list[first].x, list[second].x);
                const overlapHeight =
                    Math.min(list[first].y + list[first].height, list[second].y + list[second].height) -
                    Math.max(list[first].y, list[second].y);
                assert.ok(overlapWidth <= 0.001 || overlapHeight <= 0.001);
            }
        }
    });

    test("gives heavier groups proportionally larger areas", () => {
        const rects = computeHoneycombTreemap(
            [
                { key: "large", weight: 3 },
                { key: "small", weight: 1 },
            ],
            800,
            400
        );
        const largeArea = rects.large.width * rects.large.height;
        const smallArea = rects.small.width * rects.small.height;

        assert.ok(Math.abs(largeArea / smallArea - 3) < 0.001);
    });

    test("insets cards by the half-gap", () => {
        const rects = computeHoneycombTreemap(
            [
                { key: "left", weight: 1 },
                { key: "right", weight: 1 },
            ],
            400,
            200,
            14
        );

        assert.strictEqual(rects.left.x, 7);
        assert.strictEqual(rects.left.y, 7);
        assert.strictEqual(rects.left.width, 200 - 14);
        assert.strictEqual(rects.right.x, 207);
        assert.strictEqual(rects.right.width, 200 - 14);
    });

    test("returns no rectangles before the stage is measured", () => {
        assert.deepStrictEqual(
            computeHoneycombTreemap([{ key: "a", weight: 1 }], 0, 400),
            {}
        );
    });
});
