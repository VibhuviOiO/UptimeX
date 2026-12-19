import { getHoneycombStatus, matchesGroupFilter } from "./honeycomb-model";

/** Tag shape carried by a compact monitor. */
export interface MonitorFilterTag {
    tag_id?: number | string;
    name?: string;
    value?: string;
}

/** Minimal monitor shape needed by the shared Monitors filters. */
export interface MonitorFilterMonitor {
    id: number;
    name?: string;
    type?: string;
    url?: string;
    hostname?: string;
    parent?: number | null;
    active?: boolean;
    maintenance?: boolean;
    tags?: MonitorFilterTag[];
}

/** Search, group, and tag criteria shared by the list and board views. */
export interface MonitorFilterCriteria {
    query?: string;
    groupIDs?: readonly (string | number)[];
    tagIDs?: readonly (string | number)[];
}

/** Service-only status counts used by both page filter bars. */
export interface MonitorServiceStatusCounts {
    all: number;
    up: number;
    down: number;
    pending: number;
    maintenance: number;
    unknown: number;
    running: number;
    paused: number;
}

/**
 * Apply search, group, and tag filters to service monitors.
 * @param monitors Service monitors
 * @param allMonitors All monitors keyed by id, used for group names
 * @param criteria Search/group/tag criteria
 * @returns Matching service monitors
 */
export function filterServiceMonitors<T extends MonitorFilterMonitor>(
    monitors: readonly T[],
    allMonitors: Record<string | number, { name?: string } | undefined>,
    criteria: MonitorFilterCriteria
): T[] {
    const query = (criteria.query ?? "").trim().toLowerCase();
    const groupIDs = criteria.groupIDs ?? [];
    const tagIDs = (criteria.tagIDs ?? []).map(String);
    const selectedTags = new Set(tagIDs);

    return monitors.filter((monitor) => {
        if (!matchesGroupFilter(monitor.parent, groupIDs)) {
            return false;
        }
        if (selectedTags.size > 0) {
            const hasTag = (monitor.tags ?? []).some(
                (tag) => tag.tag_id != null && selectedTags.has(String(tag.tag_id))
            );
            if (!hasTag) {
                return false;
            }
        }
        if (!query) {
            return true;
        }
        const groupName = monitor.parent ? allMonitors[monitor.parent]?.name : "";
        const searchable = [
            monitor.name,
            monitor.url,
            monitor.hostname,
            monitor.type,
            groupName,
            ...(monitor.tags ?? []).flatMap((tag) => [tag.name, tag.value]),
        ];
        return searchable
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(query));
    });
}

/**
 * Count service states for the shared filter bar.
 * @param monitors Service monitors
 * @param rawBeats Latest heartbeat per monitor id
 * @returns Service status counts
 */
export function getServiceStatusCounts(
    monitors: readonly MonitorFilterMonitor[],
    rawBeats: Record<string | number, { status?: unknown } | undefined>
): MonitorServiceStatusCounts {
    const counts: MonitorServiceStatusCounts = {
        all: 0,
        up: 0,
        down: 0,
        pending: 0,
        maintenance: 0,
        unknown: 0,
        running: 0,
        paused: 0,
    };
    for (const monitor of monitors) {
        const status = getHoneycombStatus(monitor, rawBeats[monitor.id]);
        counts[status]++;
        counts.all++;
        if (monitor.active === true) {
            counts.running++;
        }
    }
    return counts;
}

/**
 * Apply one status chip to service monitors.
 * @param monitors Service monitors
 * @param rawBeats Latest heartbeat per monitor id
 * @param selectedStatus Selected chip value
 * @returns Matching service monitors
 */
export function filterServiceMonitorsByStatus<T extends MonitorFilterMonitor>(
    monitors: readonly T[],
    rawBeats: Record<string | number, { status?: unknown } | undefined>,
    selectedStatus: string
): T[] {
    if (!selectedStatus || selectedStatus === "all") {
        return [...monitors];
    }
    if (selectedStatus === "running") {
        return monitors.filter((monitor) => monitor.active === true);
    }
    return monitors.filter(
        (monitor) => getHoneycombStatus(monitor, rawBeats[monitor.id]) === selectedStatus
    );
}
