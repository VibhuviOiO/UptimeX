/** Selectable heartbeat windows for a public status page, in days. */
export const STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS = [0, 7, 30, 60, 90, 180, 365] as const;

/** Largest heartbeat window accepted for a status page. */
export const MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS = 365;

/**
 * Coerce a stored heartbeat-bar setting to an integer number of days.
 * Zero keeps the legacy recent-heartbeats behavior.
 * @param value Raw setting value
 * @returns Whole days in the supported range
 */
export function normalizeStatusPageHeartbeatBarDays(value: unknown): number {
    if (value === null || value === undefined || value === "") {
        return 0;
    }

    const parsed = typeof value === "number" ? value : Number.parseInt(String(value), 10);
    if (!Number.isFinite(parsed)) {
        return 0;
    }

    return Math.min(MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS, Math.max(0, Math.floor(parsed)));
}
