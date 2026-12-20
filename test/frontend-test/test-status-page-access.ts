import { describe, test } from "node:test";
import assert from "node:assert";
import { normalizeStatusPageVisibility, STATUS_PAGE_VISIBILITIES } from "../../src/status-page-access";

describe("normalizeStatusPageVisibility()", () => {
    test("keeps only supported status-page audiences", () => {
        assert.deepStrictEqual([...STATUS_PAGE_VISIBILITIES], ["public", "internal"]);
        assert.strictEqual(normalizeStatusPageVisibility("internal"), "internal");
        assert.strictEqual(normalizeStatusPageVisibility("public"), "public");
        assert.strictEqual(normalizeStatusPageVisibility("private"), "public");
        assert.strictEqual(normalizeStatusPageVisibility(undefined), "public");
    });
});
