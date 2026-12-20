const fs = require("fs");

const PREFIX = "UPTIMEX_";
const LEGACY_PREFIX = "UPTIME_KUMA_";

/**
 * Read an UptimeX environment variable, falling back to the legacy
 * Uptime Kuma name for existing deployments.
 * @param {string} name Environment key without the prefix
 * @returns {string|undefined} Environment value
 */
function env(name) {
    const current = process.env[PREFIX + name];
    if (current !== undefined) {
        return current;
    }
    return process.env[LEGACY_PREFIX + name];
}

/**
 * Read an environment variable or its Docker secret file. Both the UptimeX
 * and legacy Uptime Kuma prefixes are accepted.
 * @param {string} name Environment key without the prefix
 * @returns {string|undefined} Environment value or file contents
 * @throws {Error} If both the direct variable and its _FILE variant are set, or the file cannot be read
 */
function envOrFile(name) {
    const directValue = env(name);
    const fileValue = env(name + "_FILE");

    if (directValue && fileValue) {
        throw new Error(`Both ${PREFIX}${name} and ${PREFIX}${name}_FILE are set. Please use only one.`);
    }

    if (fileValue) {
        try {
            return fs.readFileSync(fileValue, "utf8").trim();
        } catch (err) {
            throw new Error(`Failed to read ${PREFIX}${name}_FILE at ${fileValue}: ${err.message}`);
        }
    }

    return directValue;
}

module.exports = {
    env,
    envOrFile,
};
