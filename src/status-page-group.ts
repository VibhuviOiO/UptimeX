import { DOWN, MAINTENANCE, PENDING, UP } from "./util.ts";

/** One heartbeat bar entry returned for a public status page. */
export interface StatusPageHistoryBeat {
    /** Current status for this bar, or null when the bar is empty. */
    status?: number | null;
    /** Start of the bucket. */
    startTime?: string;
    /** End of the bucket. */
    time?: string;
    /** Optional tooltip text. */
    msg?: string;
    /** Response time, if present. */
    ping?: number | null;
    /** Per-component statuses for a group bar bucket. */
    components?: Array<number | null>;
}

/** A history bar can contain a beat, zero, or no data. */
export type StatusPageHistoryEntry = StatusPageHistoryBeat | 0 | null | undefined;

const STATUS_PRIORITY = [DOWN, PENDING, MAINTENANCE, UP];

/**
 * Aggregate monitor statuses into the worst status for a group.
 * @param statuses Monitor statuses
 * @returns Worst known status, or undefined when no status exists
 */
export function aggregateGroupStatus(statuses: unknown[]): number | undefined {
    const known = statuses
        .map((status) => (status === null || status === undefined || status === "" ? NaN : Number(status)))
        .filter((status) => STATUS_PRIORITY.includes(status));

    for (const status of STATUS_PRIORITY) {
        if (known.includes(status)) {
            return status;
        }
    }

    return undefined;
}

/**
 * Combine monitor history bars into a group history bar.
 *
 * Buckets are aligned by index because the server builds every monitor's bar
 * for the same range and bucket count. A bucket with any down monitor is down;
 * otherwise pending, maintenance and up win in that order. Empty buckets stay
 * empty.
 * @param monitorIDs Monitors in the group
 * @param barsByMonitor History bars keyed by monitor ID
 * @returns Combined group history bars
 */
export function combineGroupHeartbeatBars(
    monitorIDs: Array<number | string>,
    barsByMonitor: Record<string | number, StatusPageHistoryEntry[]> | null | undefined
): Array<StatusPageHistoryBeat | 0> {
    if (!barsByMonitor || monitorIDs.length === 0) {
        return [];
    }

    const series = monitorIDs.map((monitorID) => barsByMonitor[monitorID] ?? []);
    const length = Math.max(0, ...series.map((bars) => bars.length));
    if (length === 0) {
        return [];
    }

    return Array.from({ length }, (_, index) => {
        const entriesByMonitor = series.map((bars) => bars[index]);
        const entries = entriesByMonitor.filter(
            (entry): entry is StatusPageHistoryBeat => Boolean(entry) && entry !== 0
        );

        if (entries.length === 0) {
            return 0;
        }

        const components = entriesByMonitor.map((entry) =>
            entry && entry !== 0 ? (entry.status ?? null) : null
        );
        const status = aggregateGroupStatus(components);
        if (status === undefined) {
            return 0;
        }

        return {
            startTime: entries[0].startTime,
            time: entries[entries.length - 1].time,
            status,
            components,
            msg: "",
            ping: null,
        };
    });
}
