const { buildHeartbeatRangeBuckets } = require("../../src/heartbeat-range");

/**
 * Read the sparse UptimeCalculator history that covers a status-page range.
 * @param {object} uptimeCalculator UptimeCalculator instance
 * @param {number} days Number of days to cover
 * @returns {Array<{timestamp: number, up: number, down: number, maintenance: number}>} Range points
 */
function getStatusPageRangePoints(uptimeCalculator, days) {
    let tier;
    if (days <= 1) {
        tier = { type: "minute", periods: days * 24 * 60 };
    } else if (days <= 30) {
        tier = { type: "hour", periods: days * 24 };
    } else {
        tier = { type: "day", periods: days };
    }

    const points = uptimeCalculator.getDataArray(Math.max(1, Math.floor(tier.periods)), tier.type);
    return points.map((point) => ({
        timestamp: point.timestamp,
        up: Number(point.up) || 0,
        down: Number(point.down) || 0,
        maintenance: Number(point.maintenance) || 0,
    }));
}

/**
 * Turn range points into public heartbeat-bar entries.
 *
 * Empty buckets become 0 so the canvas renders them as no-data gaps. A
 * non-empty bucket uses the same status precedence as the monitor stats
 * drawer: down wins over maintenance, which wins over up.
 * @param {Array} points Range points from getStatusPageRangePoints
 * @param {number} days Number of days covered
 * @param {number} segmentCount Number of buckets to render
 * @param {number} nowSeconds Current time in Unix seconds
 * @returns {Array<object|number>} Heartbeat-bar entries
 */
function buildStatusPageHeartbeatBeats(points, days, segmentCount, nowSeconds) {
    const count = Math.max(1, Math.floor(segmentCount));
    const periodSeconds = days * 86400;
    const buckets = buildHeartbeatRangeBuckets(points, days * 24, count, nowSeconds);
    const bucketSeconds = periodSeconds / count;

    return buckets.map((bucket) => {
        if (bucket.status === null) {
            return 0;
        }

        const startSeconds = daySeconds(bucket.time);
        const endSeconds = Math.min(nowSeconds, startSeconds + bucketSeconds);

        return {
            startTime: new Date(startSeconds * 1000).toISOString(),
            time: new Date(endSeconds * 1000).toISOString(),
            status: bucket.status,
            msg: "",
            ping: null,
        };
    });
}

/**
 * Build the heartbeat-bar entries for one status-page monitor.
 * @param {object} uptimeCalculator UptimeCalculator instance
 * @param {number} days Number of days to cover
 * @param {number} segmentCount Number of buckets to render
 * @param {number} nowSeconds Optional current time override
 * @returns {Array<object|number>} Heartbeat-bar entries
 */
function getStatusPageHeartbeatBeats(uptimeCalculator, days, segmentCount, nowSeconds) {
    const now = nowSeconds ?? uptimeCalculator.getCurrentDate().unix();
    const points = getStatusPageRangePoints(uptimeCalculator, days);
    return buildStatusPageHeartbeatBeats(points, days, segmentCount, now);
}

/**
 * Convert an ISO timestamp into Unix seconds.
 * @param {string} iso ISO timestamp
 * @returns {number} Unix seconds
 */
function daySeconds(iso) {
    return Math.floor(new Date(iso).getTime() / 1000);
}

module.exports = {
    buildStatusPageHeartbeatBeats,
    getStatusPageHeartbeatBeats,
    getStatusPageRangePoints,
};
