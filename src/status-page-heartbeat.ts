/** Selectable heartbeat windows for a public status page, in days. */
export const STATUS_PAGE_HEARTBEAT_BAR_DAY_OPTIONS = [7, 30, 60, 90, 180, 365] as const;

/** Default public history window in days. */
export const DEFAULT_STATUS_PAGE_HEARTBEAT_BAR_DAYS = 7;

/** Largest heartbeat window accepted for a status page. */
export const MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS = 365;

/**
 * Coerce a stored heartbeat-bar setting to an integer number of days.
 * Missing and legacy values use the default one-week window.
 * @param value Raw setting value
 * @returns Whole days in the supported range
 */
export function normalizeStatusPageHeartbeatBarDays(value: unknown): number {
    if (value === null || value === undefined || value === "") {
        return DEFAULT_STATUS_PAGE_HEARTBEAT_BAR_DAYS;
    }

    const parsed = typeof value === "number" ? value : Number.parseInt(String(value), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return DEFAULT_STATUS_PAGE_HEARTBEAT_BAR_DAYS;
    }

    return Math.min(MAX_STATUS_PAGE_HEARTBEAT_BAR_DAYS, Math.max(1, Math.floor(parsed)));
}

/**
 * Normalize the public history visibility setting.
 * Missing values keep history visible, matching the migration default.
 * @param value Raw setting value
 * @returns Whether visitors may see history
 */
export function normalizeStatusPageShowHistory(value: unknown): boolean {
    return value !== false && value !== 0 && value !== "0" && value !== "false";
}
