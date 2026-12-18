const { setSetting, setting } = require("./util");
const axios = require("axios");
const compareVersions = require("compare-versions");
const { log } = require("../src/util");

exports.version = require("../package.json").version;
exports.latestVersion = null;

// How much time in ms to wait between update checks
const UPDATE_CHECKER_INTERVAL_MS = 1000 * 60 * 60 * 48;
const UPDATE_CHECKER_RELEASES_URL =
    process.env.UPTIMEX_RELEASES_URL ||
    "https://api.github.com/repos/VibhuviOiO/UptimeX/releases?per_page=10";

let interval;

/**
 * Pick the newest semver tag from a GitHub releases payload.
 * @param {Array<object>} releases GitHub release objects
 * @param {boolean} includePrerelease Whether prerelease tags are eligible
 * @returns {string|null} Newest version, or null when there is no valid release
 */
function pickLatestVersion(releases, includePrerelease) {
    let latest = null;
    for (const release of releases) {
        if (!release || release.draft) {
            continue;
        }
        const version = String(release.tag_name || "")
            .trim()
            .replace(/^v/i, "");
        if (!version) {
            continue;
        }
        if (!includePrerelease && (release.prerelease || version.includes("-"))) {
            continue;
        }
        if (!compareVersions.validate(version)) {
            continue;
        }
        if (!latest || compareVersions.compare(version, latest, ">") > 0) {
            latest = version;
        }
    }
    return latest;
}

exports.pickLatestVersion = pickLatestVersion;

exports.startInterval = () => {
    let check = async () => {
        if ((await setting("checkUpdate")) === false) {
            return;
        }

        log.debug("update-checker", "Retrieving latest versions");

        try {
            const res = await axios.get(UPDATE_CHECKER_RELEASES_URL, {
                headers: {
                    Accept: "application/vnd.github+json",
                },
                timeout: 15000,
            });
            const releases = Array.isArray(res.data) ? res.data : [];
            exports.latestVersion = pickLatestVersion(releases, Boolean(await setting("checkBeta")));
        } catch (_) {
            log.info("update-checker", "Failed to check for new versions");
        }
    };

    check();
    interval = setInterval(check, UPDATE_CHECKER_INTERVAL_MS);
};

/**
 * Enable the check update feature
 * @param {boolean} value Should the check update feature be enabled?
 * @returns {Promise<void>}
 */
exports.enableCheckUpdate = async (value) => {
    await setSetting("checkUpdate", value);

    clearInterval(interval);

    if (value) {
        exports.startInterval();
    }
};

exports.socket = null;
