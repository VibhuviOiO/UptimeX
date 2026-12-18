/** A datapoint returned by the monitor chart socket feed. */
export interface PingChartDatapoint {
    up: number;
    down: number;
    maintenance?: number;
    avgPing: number | null;
    minPing: number | null;
    maxPing: number | null;
    /** Number of actual latency samples behind avgPing; absent on legacy rows. */
    pingCount?: number;
    timestamp?: number;
}

/**
 * Number of latency samples represented by a bucket.
 *
 * Older stat rows have no pingCount and were always weighted by the UP count,
 * so fall back to it for compatibility.
 *
 * @param datapoint Chart datapoint
 * @returns Number of latency samples
 */
export function getPingSampleCount(datapoint: PingChartDatapoint): number {
    return datapoint.pingCount ?? datapoint.up;
}

/**
 * Whether a datapoint has latency that should be drawn on the chart.
 *
 * A bucket can have UP beats but no valid latency samples (for example when a
 * monitor reports no ping). Those buckets count toward uptime but must not
 * draw a fake 0 ms line.
 *
 * @param datapoint Chart datapoint
 * @returns True when at least one latency sample exists
 */
export function hasPingSample(datapoint: PingChartDatapoint): boolean {
    return getPingSampleCount(datapoint) > 0 && datapoint.avgPing != null;
}

/**
 * Average latency across buckets, weighted by the number of actual samples.
 *
 * @param datapoints Buckets to aggregate
 * @returns Weighted average in milliseconds, or 0 when there are no samples
 */
export function weightedAveragePing(datapoints: readonly PingChartDatapoint[]): number {
    let totalPing = 0;
    let totalSamples = 0;
    for (const datapoint of datapoints) {
        const samples = getPingSampleCount(datapoint);
        if (samples <= 0 || datapoint.avgPing == null) {
            continue;
        }
        totalPing += datapoint.avgPing * samples;
        totalSamples += samples;
    }
    return totalSamples > 0 ? totalPing / totalSamples : 0;
}
