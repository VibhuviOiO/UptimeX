const { getSessionFromHeaders } = require("./better-auth");
const { normalizeStatusPageVisibility } = require("../src/status-page-access");

/**
 * Whether a status page requires an authenticated session.
 * @param {object|null|undefined} statusPage Status page model
 * @returns {boolean} True for internal status pages
 */
function isInternalStatusPage(statusPage) {
    return normalizeStatusPageVisibility(statusPage?.visibility) === "internal";
}

/**
 * Check whether the request may access a status page.
 * @param {object|null|undefined} statusPage Status page model
 * @param {object} request Express request
 * @returns {Promise<boolean>} True when access is allowed
 */
async function canAccessStatusPage(statusPage, request) {
    if (!statusPage) {
        return false;
    }
    if (!isInternalStatusPage(statusPage)) {
        return true;
    }
    if (!request?.headers?.cookie) {
        return false;
    }
    return Boolean(await getSessionFromHeaders(request.headers.cookie));
}

module.exports = {
    isInternalStatusPage,
    canAccessStatusPage,
};
