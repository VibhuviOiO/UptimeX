import { DOWN, MAINTENANCE, PENDING, UP } from "./util";

/** Visual state of a service on the honeycomb board. */
export type HoneycombStatus = "up" | "down" | "pending" | "maintenance" | "paused" | "unknown";

/**
 * Map a heartbeat status code to a honeycomb state.
 * @param status Heartbeat status code.
 * @returns Normalised honeycomb state.
 */
export function getHeartbeatStatus(status: unknown): HoneycombStatus {
    switch (Number(status)) {
        case UP:
            return "up";
        case DOWN:
            return "down";
        case PENDING:
            return "pending";
        case MAINTENANCE:
            return "maintenance";
        default:
            return "unknown";
    }
}

/**
 * Derive the state of a monitor, including its paused flag.
 *
 * A paused monitor stays paused regardless of its last stored heartbeat.
 * @param monitor Monitor object.
 * @param beat Latest heartbeat, if any.
 * @returns Visual state of the monitor.
 */
export function getHoneycombStatus(
    monitor: { active?: boolean; maintenance?: boolean } | null | undefined,
    beat: { status?: unknown } | null | undefined
): HoneycombStatus {
    if (!monitor) {
        return "unknown";
    }
    if (monitor.active === false) {
        return "paused";
    }
    if (monitor.maintenance) {
        return "maintenance";
    }
    if (!beat) {
        return "unknown";
    }
    return getHeartbeatStatus(beat.status);
}

/**
 * Check whether a monitor passes the multi-select group filter.
 *
 * An empty selection means all groups. Ungrouped monitors are only shown when
 * no group is selected, because they belong to no selected group.
 * @param parent Monitor's group id.
 * @param selectedGroupIDs Selected group ids.
 * @returns True when the monitor should be included.
 */
export function matchesGroupFilter(
    parent: unknown,
    selectedGroupIDs: readonly (string | number)[]
): boolean {
    if (selectedGroupIDs.length === 0) {
        return true;
    }
    return selectedGroupIDs.map(String).includes(String(parent ?? ""));
}

/**
 * Format a 0..1 uptime ratio for display.
 *
 * Out-of-range and non-numeric values are handled explicitly. A ratio above 1
 * can happen with dirty historical data; showing 100% is the only sane cap.
 * @param uptime Uptime ratio in the range 0..1.
 * @returns Percentage string, or an em dash when no value is available.
 */
export function formatUptimePercent(uptime: number | null | undefined): string {
    if (typeof uptime !== "number" || !Number.isFinite(uptime)) {
        return "—";
    }

    const percent = Math.min(100, Math.max(0, uptime * 100));
    return `${percent.toFixed(2)}%`;
}

/**
 * Format an average ping value.
 * @param ping Ping value in milliseconds, possibly a numeric string.
 * @returns Rounded millisecond value, or an em dash when unknown.
 */
export function formatPing(ping: unknown): string {
    const value = typeof ping === "string" ? Number(ping) : ping;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        return "—";
    }
    return `${Math.round(value)} ms`;
}
