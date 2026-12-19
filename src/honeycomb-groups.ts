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

/** Distinct pastel colors for groups; group order stays stable while filters change. */
export const HONEYCOMB_GROUP_COLORS: readonly HoneycombGroupColor[] = [
    { color: "#A7E3C1", soft: "rgba(167, 227, 193, 0.22)" },
    { color: "#A9D8F5", soft: "rgba(169, 216, 245, 0.22)" },
    { color: "#D3C4F3", soft: "rgba(211, 196, 243, 0.22)" },
    { color: "#F7D1A6", soft: "rgba(247, 209, 166, 0.22)" },
    { color: "#F7C1D6", soft: "rgba(247, 193, 214, 0.22)" },
    { color: "#A6E5E0", soft: "rgba(166, 229, 224, 0.22)" },
    { color: "#D6E7A3", soft: "rgba(214, 231, 163, 0.22)" },
    { color: "#F5B7A5", soft: "rgba(245, 183, 165, 0.22)" },
    { color: "#BFC8F4", soft: "rgba(191, 200, 244, 0.22)" },
    { color: "#F3E2A2", soft: "rgba(243, 226, 162, 0.22)" },
];

/** Neutral color for monitors that do not belong to a group. */
export const HONEYCOMB_UNGROUPED_COLOR: HoneycombGroupColor = {
    color: "#CBD5E1",
    soft: "rgba(203, 213, 225, 0.22)",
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
