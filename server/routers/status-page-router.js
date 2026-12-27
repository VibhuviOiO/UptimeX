let express = require("express");
const apicache = require("../utils/response-cache");
const { UptimeXServer } = require("../uptimex-server");
const StatusPage = require("../model/status_page");
const { allowDevOrigin, sendHttpError } = require("../util");
const { R } = require("redbean-node");
const { badgeConstants } = require("../../src/util");
const { makeBadge } = require("badge-maker");
const { UptimeCalculator } = require("../uptime-calculator");
const { quoteIdentifier } = require("../database-sql");
const {
    normalizeStatusPageHeartbeatBarDays,
    normalizeStatusPageShowHistory,
} = require("../../src/status-page-heartbeat");
const { getSessionFromHeaders } = require("../better-auth");
const { can } = require("../../src/permissions-model");
const { canAccessStatusPage, isInternalStatusPage } = require("../status-page-access");
const {
    getStatusPageHeartbeatBeats,
} = require("../utils/status-page-heartbeats");

let router = express.Router();

let cache = apicache.middleware;
const server = UptimeXServer.getInstance();

/**
 * Load the status page and enforce internal-page access before a cached
 * public response can be served.
 * @param {object} request Express request
 * @param {object} response Express response
 * @param {Function} next Express next callback
 * @returns {Promise<void>} Resolves after the middleware continues
 */
async function statusPageAccess(request, response, next) {
    try {
        allowDevOrigin(request, response);
        const slug = (request.params.slug || "default").toLowerCase();
        const statusPage = await R.findOne("status_page", " slug = ? ", [slug]);
        request.statusPageRecord = statusPage;

        if (!statusPage) {
            return next();
        }

        if (!(await canAccessStatusPage(statusPage, request))) {
            response.setHeader("Cache-Control", "private, no-store");
            response.status(404).send("Not Found");
            return;
        }

        if (isInternalStatusPage(statusPage)) {
            response.setHeader("Cache-Control", "private, no-store");
        }

        return next();
    } catch (error) {
        return next(error);
    }
}

/**
 * Cache only public status-page responses. Internal pages bypass the shared
 * cache even when the request is authenticated.
 * @param {string} duration Cache duration
 * @returns {Function} Express middleware
 */
function publicStatusPageCache(duration) {
    const middleware = cache(duration);
    return (request, response, next) => {
        if (isInternalStatusPage(request.statusPageRecord)) {
            return next();
        }
        return middleware(request, response, next);
    };
}

const pageCache = publicStatusPageCache("5 minutes");
const heartbeatCache = publicStatusPageCache("1 minutes");
const manifestCache = publicStatusPageCache("1440 minutes");
const incidentCache = publicStatusPageCache("5 minutes");
const badgeCache = publicStatusPageCache("5 minutes");

router.get("/status/:slug", statusPageAccess, pageCache, async (request, response) => {
    let slug = request.params.slug;
    slug = slug.toLowerCase();
    await StatusPage.handleStatusPageResponse(response, server.indexHTML, slug, request);
});

router.get("/status/:slug/rss", statusPageAccess, pageCache, async (request, response) => {
    let slug = request.params.slug;
    slug = slug.toLowerCase();
    await StatusPage.handleStatusPageRSSResponse(response, slug, request);
});

router.get("/status", statusPageAccess, pageCache, async (request, response) => {
    let slug = "default";
    await StatusPage.handleStatusPageResponse(response, server.indexHTML, slug, request);
});

router.get("/status-page", statusPageAccess, pageCache, async (request, response) => {
    let slug = "default";
    await StatusPage.handleStatusPageResponse(response, server.indexHTML, slug, request);
});

// Status page config, incident, monitor list
router.get("/api/status-page/:slug", statusPageAccess, pageCache, async (request, response) => {
    let slug = request.params.slug;
    slug = slug.toLowerCase();

    try {
        // Get Status Page
        let statusPage = await R.findOne("status_page", " slug = ? ", [slug]);

        if (!statusPage) {
            sendHttpError(response, "Status Page Not Found");
            return null;
        }

        let statusPageData = await StatusPage.getStatusPageData(statusPage);

        // Response
        response.json(statusPageData);
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

// Status Page Polling Data
// Can fetch only if published
router.get(
    "/api/status-page/heartbeat/:slug",
    statusPageAccess,
    (request, response, next) => {
        // Range selection must not reuse another range's cached payload. The
        // default (no days) response can still use the short public cache.
        if (request.query.days !== undefined) {
            return next();
        }
        return heartbeatCache(request, response, next);
    },
    async (request, response) => {

    try {
        let heartbeatList = {};
        let heartbeatBarList = {};
        let uptimeList = {};

        let slug = request.params.slug;
        slug = slug.toLowerCase();
        let statusPageID = await StatusPage.slugToID(slug);
        const statusPage = await R.findOne("status_page", " id = ? ", [statusPageID]);
        const showHistory = normalizeStatusPageShowHistory(statusPage?.show_history);
        const previewRequested = request.query.days !== undefined;
        let allowHistory = showHistory;

        // The editor may preview an unsaved range even while history is
        // currently hidden. Only an authenticated session may do that.
        if (!showHistory && previewRequested) {
            const session = await getSessionFromHeaders(request.headers.cookie);
            allowHistory = can(session?.user?.role, "monitoring.write");
        }

        const heartbeatBarDays = allowHistory
            ? previewRequested
                ? normalizeStatusPageHeartbeatBarDays(request.query.days)
                : normalizeStatusPageHeartbeatBarDays(statusPage?.heartbeat_bar_days)
            : 0;
        const maxBeats = Math.min(Math.max(parseInt(request.query.maxBeats, 10) || 100, 1), 100);
        const rawHeartbeatLimit = allowHistory ? 100 : 1;

        let monitorIDList = await R.getCol(
            `
            SELECT monitor_group.monitor_id FROM monitor_group, ${quoteIdentifier("group")} g
            WHERE monitor_group.group_id = g.id
            AND g.public = true
            AND g.status_page_id = ?
        `,
            [statusPageID]
        );

        for (let monitorID of monitorIDList) {
            let list = await R.getAll(
                `
                    SELECT * FROM heartbeat
                    WHERE monitor_id = ?
                    ORDER BY time DESC
                    LIMIT ${rawHeartbeatLimit}
            `,
                [monitorID]
            );

            list = R.convertToBeans("heartbeat", list);
            heartbeatList[monitorID] = list.reverse().map((row) => row.toPublicJSON());

            if (allowHistory) {
                const uptimeCalculator = await UptimeCalculator.getUptimeCalculator(monitorID);
                await uptimeCalculator.ensureHistoryLoaded();
                uptimeList[`${monitorID}_${heartbeatBarDays}`] = uptimeCalculator.getData(
                    heartbeatBarDays,
                    "day"
                ).uptime;
                if (heartbeatBarDays !== 24) {
                    uptimeList[`${monitorID}_24`] = uptimeCalculator.get24Hour().uptime;
                }

                if (heartbeatBarDays > 0) {
                    heartbeatBarList[monitorID] = getStatusPageHeartbeatBeats(
                        uptimeCalculator,
                        heartbeatBarDays,
                        maxBeats
                    );
                }
            }
        }

        response.json({
            heartbeatList,
            heartbeatBarList,
            uptimeList,
        });
    } catch (error) {
        sendHttpError(response, error.message);
    }
    }
);

// Status page's manifest.json
router.get("/api/status-page/:slug/manifest.json", statusPageAccess, manifestCache, async (request, response) => {
    let slug = request.params.slug;
    slug = slug.toLowerCase();

    try {
        // Get Status Page
        let statusPage = await R.findOne("status_page", " slug = ? ", [slug]);

        if (!statusPage) {
            sendHttpError(response, "Not Found");
            return;
        }

        // Response
        response.json({
            name: statusPage.title,
            start_url: "/status/" + statusPage.slug,
            display: "standalone",
            icons: [
                {
                    src: statusPage.icon,
                    sizes: "128x128",
                    type: "image/png",
                },
            ],
        });
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

router.get("/api/status-page/:slug/incident-history", statusPageAccess, incidentCache, async (request, response) => {

    try {
        let slug = request.params.slug;
        slug = slug.toLowerCase();
        let statusPageID = await StatusPage.slugToID(slug);

        if (!statusPageID) {
            sendHttpError(response, "Status Page Not Found");
            return;
        }

        const cursor = request.query.cursor || null;
        const result = await StatusPage.getIncidentHistory(statusPageID, cursor, true);
        response.json({
            ok: true,
            ...result,
        });
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

// overall status-page status badge
router.get("/api/status-page/:slug/badge", statusPageAccess, badgeCache, async (request, response) => {
    let slug = request.params.slug;
    slug = slug.toLowerCase();
    const statusPageID = await StatusPage.slugToID(slug);
    const {
        label,
        upColor = badgeConstants.defaultUpColor,
        downColor = badgeConstants.defaultDownColor,
        partialColor = "#F6BE00",
        maintenanceColor = "#808080",
        style = badgeConstants.defaultStyle,
    } = request.query;

    try {
        let monitorIDList = await R.getCol(
            `
            SELECT monitor_group.monitor_id FROM monitor_group, ${quoteIdentifier("group")} g
            WHERE monitor_group.group_id = g.id
            AND g.public = true
            AND g.status_page_id = ?
        `,
            [statusPageID]
        );

        let hasUp = false;
        let hasDown = false;
        let hasMaintenance = false;

        for (let monitorID of monitorIDList) {
            // retrieve the latest heartbeat
            let beat = await R.getAll(
                `
                    SELECT * FROM heartbeat
                    WHERE monitor_id = ?
                    ORDER BY time DESC
                    LIMIT 1
            `,
                [monitorID]
            );

            // to be sure, when corresponding monitor not found
            if (beat.length === 0) {
                continue;
            }
            // handle status of beat
            if (beat[0].status === 3) {
                hasMaintenance = true;
            } else if (beat[0].status === 2) {
                // ignored
            } else if (beat[0].status === 1) {
                hasUp = true;
            } else {
                hasDown = true;
            }
        }

        const badgeValues = { style };

        if (!hasUp && !hasDown && !hasMaintenance) {
            // return a "N/A" badge in naColor (grey), if monitor is not public / not available / non exsitant

            badgeValues.message = "N/A";
            badgeValues.color = badgeConstants.naColor;
        } else {
            if (hasMaintenance) {
                badgeValues.label = label ? label : "";
                badgeValues.color = maintenanceColor;
                badgeValues.message = "Maintenance";
            } else if (hasUp && !hasDown) {
                badgeValues.label = label ? label : "";
                badgeValues.color = upColor;
                badgeValues.message = "Up";
            } else if (hasUp && hasDown) {
                badgeValues.label = label ? label : "";
                badgeValues.color = partialColor;
                badgeValues.message = "Degraded";
            } else {
                badgeValues.label = label ? label : "";
                badgeValues.color = downColor;
                badgeValues.message = "Down";
            }
        }

        // build the svg based on given values
        const svg = makeBadge(badgeValues);

        response.type("image/svg+xml");
        response.send(svg);
    } catch (error) {
        sendHttpError(response, error.message);
    }
});

module.exports = router;
