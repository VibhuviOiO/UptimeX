/**
 * Result of an uptime/latency calculation over a set of stat buckets.
 *
 * Kept separate from UptimeCalculator so callers that only need the shape
 * (for example the live stats cache) do not depend on the calculator's
 * database load path.
 */
class UptimeDataResult {
    /**
     * @type {number} Uptime
     */
    uptime = 0;

    /**
     * @type {number|null} Average ping
     */
    avgPing = null;

    /**
     * Build a result from raw up/down/ping sums.
     * @param {number} up Up count
     * @param {number} down Down count
     * @param {number} pingSum Sum of ping * pingCount, defaults to 0
     * @param {number} pingCount Number of actual ping samples, defaults to the UP count
     * @returns {UptimeDataResult} Result
     */
    static fromTotals(up, down, pingSum = 0, pingCount = up) {
        const result = new UptimeDataResult();
        result.uptime = up + down === 0 ? 0 : up / (up + down);
        result.avgPing = pingCount === 0 ? null : pingSum / pingCount;
        return result;
    }
}

module.exports = {
    UptimeDataResult,
};
