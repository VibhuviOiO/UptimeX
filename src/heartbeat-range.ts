import { DOWN, MAINTENANCE, UP } from "./util.ts";

/** Selectable heartbeat-bar windows. */
export interface HeartbeatRangeOption {
    /** Stable option value. */
    value: string;
    /** Short display label. */
    label: string;
    /** Window length in hours, or 0 for the auto recent-beats view. */
    periodHours: number;
    /** Window length in days for HeartbeatBar's day mode. */
    days: number;
}

/** A single point returned by the aggregated chart API. */
export interface HeartbeatRangePoint {
    /** Bucket timestamp in Unix seconds. */
    timestamp: number;
    /** Up-check count in the bucket. */
    up?: number;
    /** Down-check count in the bucket. */
    down?: number;
    /** Maintenance-check count in the bucket. */
    maintenance?: number;
}

/** One bar in the aggregated heartbeat window. */
export interface HeartbeatRangeBucket {
    /** ISO timestamp for the start of the bucket. */
    time: string;
    /** Status constant, or null when the bucket has no checks. */
    status: number | null;
    /** Up-check count. */
    up: number;
    /** Down-check count. */
    down: number;
    /** Maintenance-check count. */
    maintenance: number;
}

/** Available heartbeat windows, from recent beats to one year. */
export const HEARTBEAT_RANGES: HeartbeatRangeOption[] = [
    { value: "auto", label: "Auto", periodHours: 0, days: 0 },
    { value: "24h", label: "24h", periodHours: 24, days: 1 },
    { value: "7d", label: "7d", periodHours: 168, days: 7 },
    { value: "30d", label: "30d", periodHours: 720, days: 30 },
    { value: "90d", label: "90d", periodHours: 2160, days: 90 },
    { value: "1y", label: "1y", periodHours: 8760, days: 365 },
];

/**
 * Pick a heartbeat window option by value.
 * @param value Stored or selected option value
 * @returns Matching option, or the auto option
 */
export function getHeartbeatRange(value: string): HeartbeatRangeOption {
    return HEARTBEAT_RANGES.find((option) => option.value === value) ?? HEARTBEAT_RANGES[0];
}

/**
 * Aggregate stat-chart points into a fixed number of heartbeat bars.
 *
 * Missing time spans become null buckets, and a bucket with any down checks
 * is shown as down even if it also contains up checks. Maintenance only wins
 * when there are no down checks.
 * @param points Chart data points returned by the server
 * @param periodHours Window length in hours
 * @param segmentCount Number of bars to render
 * @param nowSeconds Current time in Unix seconds
 * @returns Buckets covering the requested window
 */
export function buildHeartbeatRangeBuckets(
    points: HeartbeatRangePoint[],
    periodHours: number,
    segmentCount: number,
    nowSeconds: number
): HeartbeatRangeBucket[] {
    const count = Math.max(1, Math.floor(segmentCount));
    const periodSeconds = Math.max(1, periodHours * 3600);
    const start = nowSeconds - periodSeconds;
    const segmentSeconds = periodSeconds / count;
    const buckets = Array.from({ length: count }, (_, index) => ({
        time: new Date((start + index * segmentSeconds) * 1000).toISOString(),
        up: 0,
        down: 0,
        maintenance: 0,
        status: null as number | null,
    }));

    for (const point of points) {
        const timestamp = Number(point.timestamp);
        if (!Number.isFinite(timestamp) || timestamp < start || timestamp > nowSeconds) {
            continue;
        }
        const index = Math.min(count - 1, Math.max(0, Math.floor((timestamp - start) / segmentSeconds)));
        buckets[index].up += Number(point.up) || 0;
        buckets[index].down += Number(point.down) || 0;
        buckets[index].maintenance += Number(point.maintenance) || 0;
    }

    for (const bucket of buckets) {
        if (bucket.up + bucket.down + bucket.maintenance === 0) {
            continue;
        }
        if (bucket.down > 0) {
            bucket.status = DOWN;
        } else if (bucket.maintenance > 0) {
            bucket.status = MAINTENANCE;
        } else {
            bucket.status = UP;
        }
    }

    return buckets;
}
