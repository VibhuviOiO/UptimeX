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

/** Aggregated bucket used when several chart datapoints are combined. */
export interface PingChartAggregate {
    timestamp: number | undefined;
    up: number;
    down: number;
    maintenance?: number;
    avgPing: number;
    minPing: number | null;
    maxPing: number | null;
}

/** Aggregation bucket used by the chart API for a period. */
export type PingChartBucket = "minute" | "hour" | "day";

/**
 * Match the server's chart aggregation bucket for a period.
 * @param periodHours Chart period in hours
 * @returns Bucket size used by the chart API
 */
export function getPingChartBucket(periodHours: number): PingChartBucket {
    if (periodHours <= 24) {
        return "minute";
    }
    if (periodHours <= 720) {
        return "hour";
    }
    return "day";
}

/**
 * Length of one chart bucket in seconds.
 * @param periodHours Chart period in hours
 * @returns Bucket length in seconds
 */
export function getPingChartBucketSeconds(periodHours: number): number {
    switch (getPingChartBucket(periodHours)) {
        case "day":
            return 86400;
        case "hour":
            return 3600;
        default:
            return 60;
    }
}

/**
 * Distance between two chart points that should be treated as a data gap.
 *
 * Daily windows need at least two days; shorter windows use the historical
 * ten-bucket rule. A monitor interval longer than that raises the threshold
 * so normal collection gaps are not drawn as outages.
 * @param periodHours Chart period in hours
 * @param intervalSeconds Monitor check interval in seconds
 * @returns Gap threshold in milliseconds
 */
export function getPingChartGapThresholdMs(periodHours: number, intervalSeconds: number): number {
    const bucketSeconds = getPingChartBucketSeconds(periodHours);
    const minimumSeconds = getPingChartBucket(periodHours) === "day" ? 2 * 86400 : 10 * bucketSeconds;
    const normalCollectionGap = Math.max(0, Number(intervalSeconds) || 0) * 10;
    return Math.max(minimumSeconds, normalCollectionGap) * 1000;
}

/**
 * Number of latency samples represented by a bucket.
 *
 * Older stat rows have no pingCount and were always weighted by the UP count,
 * so fall back to it for compatibility.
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
 * @param datapoint Chart datapoint
 * @returns True when at least one latency sample exists
 */
export function hasPingSample(datapoint: PingChartDatapoint): boolean {
    return getPingSampleCount(datapoint) > 0 && datapoint.avgPing != null;
}

/**
 * Average latency across buckets, weighted by the number of actual samples.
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

/**
 * Aggregate chart buckets into one point.
 *
 * Counts are summed, latency is weighted by actual ping samples, and min/max
 * latency ignores buckets with no latency samples. The timestamp is the
 * middle bucket's timestamp, matching the chart's existing positioning.
 * @param datapoints Buckets to aggregate
 * @returns Aggregated datapoint
 */
export function aggregatePingChartDatapoints(
    datapoints: readonly PingChartDatapoint[]
): PingChartAggregate {
    if (datapoints.length === 0) {
        return {
            timestamp: undefined,
            up: 0,
            down: 0,
            avgPing: 0,
            minPing: null,
            maxPing: null,
        };
    }

    let totalUp = 0;
    let totalDown = 0;
    let totalMaintenance = 0;
    let minPing: number | null = null;
    let maxPing: number | null = null;

    for (const datapoint of datapoints) {
        totalUp += datapoint.up;
        totalDown += datapoint.down;
        totalMaintenance += datapoint.maintenance || 0;

        if (!hasPingSample(datapoint)) {
            continue;
        }
        if (datapoint.minPing != null) {
            minPing = minPing == null ? datapoint.minPing : Math.min(minPing, datapoint.minPing);
        }
        if (datapoint.maxPing != null) {
            maxPing = maxPing == null ? datapoint.maxPing : Math.max(maxPing, datapoint.maxPing);
        }
    }

    return {
        timestamp: datapoints[Math.floor(datapoints.length / 2)].timestamp,
        up: totalUp,
        down: totalDown,
        maintenance: totalMaintenance > 0 ? totalMaintenance : undefined,
        avgPing: weightedAveragePing(datapoints),
        minPing,
        maxPing,
    };
}
