/** Supported public status-page audiences. */
export const STATUS_PAGE_VISIBILITIES = ["public", "internal"] as const;

export type StatusPageVisibility = (typeof STATUS_PAGE_VISIBILITIES)[number];

/**
 * Normalize a stored visibility value. Unknown or missing values stay public.
 * @param value Raw visibility value
 * @returns Normalized visibility
 */
export function normalizeStatusPageVisibility(value: unknown): StatusPageVisibility {
    return value === "internal" ? "internal" : "public";
}
