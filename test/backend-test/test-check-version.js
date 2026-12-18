const { describe, test } = require("node:test");
const assert = require("node:assert");
const { pickLatestVersion } = require("../../server/check-version");

describe("pickLatestVersion()", () => {
    test("picks the newest stable release and normalises the tag", () => {
        const releases = [
            { tag_name: "v3.0.0", draft: false, prerelease: false },
            { tag_name: "3.1.0", draft: false, prerelease: false },
            { tag_name: "2.9.9", draft: false, prerelease: false },
        ];

        assert.strictEqual(pickLatestVersion(releases, false), "3.1.0");
    });

    test("ignores drafts and prereleases unless asked", () => {
        const releases = [
            { tag_name: "3.2.0-beta.1", draft: false, prerelease: true },
            { tag_name: "4.0.0", draft: true, prerelease: false },
            { tag_name: "3.1.0", draft: false, prerelease: false },
        ];

        assert.strictEqual(pickLatestVersion(releases, false), "3.1.0");
        assert.strictEqual(pickLatestVersion(releases, true), "3.2.0-beta.1");
    });

    test("ignores tags that are not semantic versions", () => {
        const releases = [
            { tag_name: "nightly", draft: false, prerelease: false },
            { tag_name: "3.0.0", draft: false, prerelease: false },
        ];

        assert.strictEqual(pickLatestVersion(releases, false), "3.0.0");
    });

    test("returns null when there is no usable release", () => {
        assert.strictEqual(pickLatestVersion([], false), null);
        assert.strictEqual(pickLatestVersion([{ tag_name: "", draft: false }], false), null);
    });
});
