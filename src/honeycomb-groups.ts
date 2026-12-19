/** A group color used by the honeycomb clusters. */
export interface HoneycombGroupColor {
    color: string;
    soft: string;
}

/** A monitor shape needed for grouping. */
export interface HoneycombGroupedMonitor {
    id: number;
    name?: string;
    parent?: number | null;
}

/** A group node shape needed for grouping. */
export interface HoneycombGroupNode {
    id: number;
    name?: string;
}

/** Monitors grouped into one honeycomb cluster. */
export interface HoneycombCluster<T extends HoneycombGroupedMonitor = HoneycombGroupedMonitor> {
    key: string;
    groupId: number | null;
    name: string;
    color: string;
    soft: string;
    monitors: T[];
}

/** Distinct colors for groups; group order stays stable while filters change. */
export const HONEYCOMB_GROUP_COLORS: readonly HoneycombGroupColor[] = [
    { color: "#19a337", soft: "rgba(25, 163, 55, 0.14)" },
    { color: "#2563eb", soft: "rgba(37, 99, 235, 0.12)" },
    { color: "#7c3aed", soft: "rgba(124, 58, 237, 0.12)" },
    { color: "#d97706", soft: "rgba(217, 119, 6, 0.12)" },
    { color: "#db2777", soft: "rgba(219, 39, 119, 0.12)" },
    { color: "#0891b2", soft: "rgba(8, 145, 178, 0.12)" },
    { color: "#65a30d", soft: "rgba(101, 163, 13, 0.12)" },
    { color: "#ea580c", soft: "rgba(234, 88, 12, 0.12)" },
    { color: "#4f46e5", soft: "rgba(79, 70, 229, 0.12)" },
    { color: "#0d9488", soft: "rgba(13, 148, 136, 0.12)" },
];

/** Neutral color for monitors that do not belong to a group. */
export const HONEYCOMB_UNGROUPED_COLOR: HoneycombGroupColor = {
    color: "#64748b",
    soft: "rgba(100, 116, 139, 0.12)",
};

/**
 * Split monitors into one cluster per group, plus an ungrouped cluster.
 *
 * The group color is assigned from the full group list, not from the visible
 * subset, so filtering does not make the remaining groups change color.
 * @param monitors Monitors to group, in display order
 * @param groups All known groups, in display order
 * @param ungroupedName Label for monitors without a known parent group
 * @returns Clusters in group order with ungrouped monitors last
 */
export function buildHoneycombClusters<T extends HoneycombGroupedMonitor>(
    monitors: readonly T[],
    groups: readonly HoneycombGroupNode[],
    ungroupedName: string
): HoneycombCluster<T>[] {
    const groupIndex = new Map<number, number>();
    groups.forEach((group, index) => groupIndex.set(group.id, index));

    const monitorsByGroup = new Map<number, T[]>();
    const ungrouped: T[] = [];

    for (const monitor of monitors) {
        if (monitor.parent != null && groupIndex.has(monitor.parent)) {
            const list = monitorsByGroup.get(monitor.parent);
            if (list) {
                list.push(monitor);
            } else {
                monitorsByGroup.set(monitor.parent, [monitor]);
            }
        } else {
            ungrouped.push(monitor);
        }
    }

    const clusters: HoneycombCluster<T>[] = [];
    groups.forEach((group, index) => {
        const groupMonitors = monitorsByGroup.get(group.id);
        if (!groupMonitors || groupMonitors.length === 0) {
            return;
        }
        const color = HONEYCOMB_GROUP_COLORS[index % HONEYCOMB_GROUP_COLORS.length];
        clusters.push({
            key: `group-${group.id}`,
            groupId: group.id,
            name: group.name ?? `Group ${group.id}`,
            color: color.color,
            soft: color.soft,
            monitors: groupMonitors,
        });
    });

    if (ungrouped.length > 0) {
        clusters.push({
            key: "ungrouped",
            groupId: null,
            name: ungroupedName,
            color: HONEYCOMB_UNGROUPED_COLOR.color,
            soft: HONEYCOMB_UNGROUPED_COLOR.soft,
            monitors: ungrouped,
        });
    }

    return clusters;
}
