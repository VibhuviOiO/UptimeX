<template>
    <div class="honeycomb-page" data-testid="honeycomb-page">
        <div class="honeycomb-header">
            <div class="honeycomb-heading">
                <h1 class="honeycomb-title">{{ $t("MonitorsView") }}</h1>
            </div>

            <div class="honeycomb-controls">
                <label class="search-box">
                    <font-awesome-icon icon="search" aria-hidden="true" />
                    <input
                        v-model="searchText"
                        type="search"
                        :placeholder="$t('Search...')"
                        :aria-label="$t('Search monitored sites')"
                        autocomplete="off"
                        data-testid="honeycomb-search"
                    />
                </label>

                <select
                    v-if="groups.length > 0"
                    v-model="selectedGroup"
                    class="form-select group-select"
                    :aria-label="$t('Group')"
                    data-testid="honeycomb-group-filter"
                >
                    <option value="all">{{ $t("All groups") }}</option>
                    <option v-for="group in groups" :key="group.id" :value="String(group.id)">
                        {{ group.name }}
                    </option>
                </select>

                <button type="button" class="btn btn-normal events-button" @click="openEventsDrawer">
                    <font-awesome-icon icon="stream" />
                    {{ $t("Events") }}
                </button>

                <router-link to="/add" class="btn btn-primary add-button">
                    <font-awesome-icon icon="plus" />
                    {{ $t("Add New Monitor") }}
                </router-link>

                <router-link
                    to="/dashboard"
                    class="btn btn-outline-primary icon-button"
                    :title="$t('Dashboard')"
                    :aria-label="$t('Dashboard')"
                    data-testid="honeycomb-back-button"
                >
                    <font-awesome-icon icon="list" />
                </router-link>
            </div>
        </div>

        <div class="honeycomb-overview">
            <div class="health-kpis" :aria-label="$t('AllMonitors')">
                <div class="health-kpi-caption">
                    {{ $t("AllMonitors") }}
                    <strong>{{ overallKpiTotal }}</strong>
                </div>
                <div
                    v-for="kpi in overallKpis"
                    :key="kpi.key"
                    class="health-kpi"
                    :class="'kpi-' + kpi.key"
                >
                    <span class="health-kpi-dot" aria-hidden="true"></span>
                    <span class="health-kpi-name">{{ $t(kpi.labelKey) }}</span>
                    <strong class="health-kpi-count">{{ kpi.value }}</strong>
                </div>
            </div>

            <div class="honeycomb-filters">
                <button
                    v-for="chip in statusChips"
                    :key="chip.status"
                    type="button"
                    class="status-chip"
                    :class="[{ active: selectedStatus === chip.status }, 'chip-' + chip.status]"
                    :aria-pressed="selectedStatus === chip.status"
                    :data-testid="'honeycomb-status-' + chip.status"
                    @click="selectedStatus = chip.status"
                >
                    <span class="chip-dot" aria-hidden="true"></span>
                    <span class="chip-label">{{ $t(chip.labelKey) }}</span>
                    <span class="chip-count">{{ chip.count }}</span>
                </button>
            </div>
        </div>

        <div ref="stage" class="honeycomb-canvas" :style="stageStyle">
            <div v-if="!$root.monitorListLoaded" class="honeycomb-state" aria-busy="true">
                <font-awesome-icon icon="spinner" spin />
                {{ $t("Loading...") }}
            </div>

            <div v-else-if="tileMonitors.length === 0" class="honeycomb-state">
                {{ $t("No Monitors, please") }}
                <router-link to="/add">{{ $t("add one") }}</router-link>
            </div>

            <div v-else-if="visibleMonitors.length === 0" class="honeycomb-state">
                {{ $t("No monitors found") }}
            </div>

            <div v-else class="honeycomb-board" :style="boardStyle">
                <div v-for="(row, rowIndex) in rows" :key="rowIndex" class="hex-row">
                    <template
                        v-for="(tile, tileIndex) in row"
                        :key="tile ? tile.monitor.id : 'gap-' + rowIndex + '-' + tileIndex"
                    >
                        <span v-if="!tile" class="hex-slot" aria-hidden="true"></span>
                        <HoneycombTile
                            v-else
                            :monitor="tile.monitor"
                            :group-color="tile.groupColor"
                            :compact="layout.cellWidth < 150"
                            @tile-show="showStatsCard"
                            @tile-select="openStatsDrawer"
                            @tile-request-close="scheduleStatsCardClose"
                            @tile-focusout="handleTileFocusOut"
                            @tile-close="closeStatsCard"
                        />
                    </template>
                </div>
            </div>
        </div>
        <HoneycombStatsCard
            ref="statsCard"
            :tile="statsTile"
            @keep="keepStatsCard"
            @request-close="scheduleStatsCardClose"
            @close="closeStatsCard"
        />
        <MonitorStatsDrawer :monitor="drawerMonitor" @close="closeStatsDrawer" />
        <MonitorEventsDrawer
            :open="eventsDrawerOpen"
            @close="eventsDrawerOpen = false"
            @select-monitor="selectEventMonitor"
        />
    </div>
</template>

<script>
import HoneycombTile from "../components/HoneycombTile.vue";
import HoneycombStatsCard from "../components/HoneycombStatsCard.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";
import MonitorEventsDrawer from "../components/MonitorEventsDrawer.vue";
import {
    computeHoneycombFitLayout,
    padHoneycombRows,
    splitIntoHoneycombRows,
} from "../honeycomb-layout";
import { buildHoneycombClusters } from "../honeycomb-groups";
import { getHoneycombStatus } from "../honeycomb-model";

const STATUS_FILTERS = [
    { status: "all", labelKey: "All" },
    { status: "up", labelKey: "Up" },
    { status: "down", labelKey: "Down" },
    { status: "pending", labelKey: "Pending" },
    { status: "maintenance", labelKey: "Maintenance" },
    { status: "paused", labelKey: "Paused" },
    { status: "unknown", labelKey: "Unknown" },
];

export default {
    name: "Honeycomb",
    components: {
        HoneycombTile,
        HoneycombStatsCard,
        MonitorStatsDrawer,
        MonitorEventsDrawer,
    },
    data() {
        return {
            searchText: "",
            selectedGroup: "all",
            selectedStatus: "all",
            stageWidth: 0,
            stageHeight: null,
            measureFrame: null,
            statsTile: null,
            statsCloseTimer: null,
            drawerMonitor: null,
            eventsDrawerOpen: false,
        };
    },
    computed: {
        /**
         * All services; group nodes are containers, not services.
         * @returns {Array} Service monitors sorted by name.
         */
        tileMonitors() {
            return Object.values(this.$root.monitorList)
                .filter((monitor) => monitor.type !== "group")
                .sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? "")));
        },
        groups() {
            return Object.values(this.$root.monitorList)
                .filter((monitor) => monitor.type === "group")
                .sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? "")));
        },
        /**
         * Search and group filters; status is applied afterwards.
         * @returns {Array} Monitors matching the text and group filters.
         */
        baseMonitors() {
            const query = this.searchText.trim().toLowerCase();
            return this.tileMonitors.filter((monitor) => {
                if (this.selectedGroup !== "all") {
                    if (String(monitor.parent ?? "") !== this.selectedGroup) {
                        return false;
                    }
                }
                if (!query) {
                    return true;
                }
                const group = monitor.parent ? this.$root.monitorList[monitor.parent] : null;
                return [monitor.name, monitor.url, monitor.hostname, monitor.type, group?.name]
                    .filter(Boolean)
                    .some((value) => String(value).toLowerCase().includes(query));
            });
        },
        statusCounts() {
            // lastBeatRaw is deliberately non-reactive. heartbeatVersion is the
            // throttled trigger, so counts do not scan every beat of every monitor.
            this.$root.heartbeatVersion;
            const raw = this.$root.lastBeatRaw;
            const counts = {
                all: 0,
                up: 0,
                down: 0,
                pending: 0,
                maintenance: 0,
                paused: 0,
                unknown: 0,
            };
            for (const monitor of this.baseMonitors) {
                counts[getHoneycombStatus(monitor, raw[monitor.id])]++;
                counts.all++;
            }
            return counts;
        },
        statusChips() {
            return STATUS_FILTERS.map((filter) => ({
                ...filter,
                count: this.statusCounts[filter.status],
            }));
        },
        overallKpis() {
            const stats = this.$root.stats ?? {};
            return [
                { key: "up", labelKey: "Up", value: stats.up ?? 0 },
                { key: "down", labelKey: "Down", value: stats.down ?? 0 },
                { key: "maintenance", labelKey: "Maintenance", value: stats.maintenance ?? 0 },
                { key: "unknown", labelKey: "Unknown", value: stats.unknown ?? 0 },
                { key: "pause", labelKey: "pauseDashboardHome", value: stats.pause ?? 0 },
            ];
        },
        overallKpiTotal() {
            return this.overallKpis.reduce((total, kpi) => total + kpi.value, 0);
        },
        visibleMonitors() {
            if (this.selectedStatus === "all") {
                return this.baseMonitors;
            }
            // Same throttled trigger as statusCounts: the filter only needs to
            // react once per second, not on every individual heartbeat.
            this.$root.heartbeatVersion;
            const raw = this.$root.lastBeatRaw;
            return this.baseMonitors.filter(
                (monitor) => getHoneycombStatus(monitor, raw[monitor.id]) === this.selectedStatus
            );
        },
        clusters() {
            return buildHoneycombClusters(this.visibleMonitors, this.groups, this.$t("Ungrouped"));
        },
        tiles() {
            return this.clusters.flatMap((cluster) =>
                cluster.monitors.map((monitor) => ({
                    monitor,
                    groupColor: cluster.color,
                }))
            );
        },
        groupCount() {
            return this.groups.length;
        },
        stageStyle() {
            return {
                height: this.stageHeight ? `${this.stageHeight}px` : undefined,
            };
        },
        layout() {
            return computeHoneycombFitLayout(
                this.stageWidth,
                this.stageHeight ?? 0,
                this.tiles.length
            );
        },
        rows() {
            return padHoneycombRows(
                splitIntoHoneycombRows(this.tiles, this.layout.columns),
                this.layout.columns
            );
        },
        boardStyle() {
            return {
                "--hex-w": `${this.layout.cellWidth}px`,
                "--hex-h": `${this.layout.cellHeight}px`,
                "--hex-gap": `${this.layout.gap}px`,
            };
        },
    },
    watch: {
        groupCount() {
            this.scheduleMeasure();
        },
        overallKpiTotal() {
            this.scheduleMeasure();
        },
    },
    mounted() {
        window.addEventListener("resize", this.handleResize);
        this.$nextTick(() => this.scheduleMeasure());
    },
    beforeUnmount() {
        window.removeEventListener("resize", this.handleResize);
        if (this.measureFrame != null) {
            cancelAnimationFrame(this.measureFrame);
        }
        this.clearStatsCloseTimer();
    },
    methods: {
        handleResize() {
            this.scheduleMeasure();
        },
        scheduleMeasure() {
            if (this.measureFrame != null) {
                return;
            }
            this.measureFrame = requestAnimationFrame(() => {
                this.measureFrame = null;
                this.measureStage();
            });
        },
        measureStage() {
            const stage = this.$refs.stage;
            if (!stage) {
                return;
            }

            const stageTop = stage.getBoundingClientRect().top;
            const bottomInset = this.$root.isMobile ? 104 : 40;
            this.stageWidth = stage.clientWidth;
            this.stageHeight = Math.max(220, Math.floor(window.innerHeight - stageTop - bottomInset));
        },
        showStatsCard({ monitor, anchor }) {
            this.clearStatsCloseTimer();
            this.statsTile = { monitor, anchor };
        },
        openStatsDrawer({ monitor }) {
            this.closeStatsCard();
            this.drawerMonitor = monitor;
        },
        closeStatsDrawer() {
            this.drawerMonitor = null;
        },
        openEventsDrawer() {
            this.closeStatsCard();
            this.eventsDrawerOpen = true;
        },
        selectEventMonitor(monitorID) {
            const monitor = this.$root.monitorList[monitorID];
            if (!monitor) {
                return;
            }
            this.eventsDrawerOpen = false;
            this.openStatsDrawer({ monitor });
        },
        keepStatsCard() {
            this.clearStatsCloseTimer();
        },
        scheduleStatsCardClose() {
            this.clearStatsCloseTimer();
            this.statsCloseTimer = setTimeout(() => this.closeStatsCard(), 220);
        },
        closeStatsCard() {
            this.clearStatsCloseTimer();
            this.statsTile = null;
        },
        clearStatsCloseTimer() {
            if (this.statsCloseTimer != null) {
                clearTimeout(this.statsCloseTimer);
                this.statsCloseTimer = null;
            }
        },
        handleTileFocusOut(event) {
            const next = event.relatedTarget;
            if (next && this.$refs.statsCard?.contains(next)) {
                return;
            }
            this.scheduleStatsCardClose();
        },
    },
};
</script>

<style lang="scss" scoped>
.honeycomb-page {
    --hc-page-surface: #ffffff;
    --hc-page-border: rgba(15, 23, 42, 0.08);
    --hc-page-text: #0f172a;
    --hc-page-muted: #64748b;
    --hc-page-chip: rgba(15, 23, 42, 0.045);

    max-width: none;
    margin: 0;
    padding: 0 25px 40px 24px;
    color: var(--hc-page-text);

    .dark & {
        --hc-page-surface: #111821;
        --hc-page-border: rgba(148, 163, 184, 0.13);
        --hc-page-text: #e6edf3;
        --hc-page-muted: #8b98a5;
        --hc-page-chip: rgba(148, 163, 184, 0.1);
    }
}

.honeycomb-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 14px;
}

.honeycomb-title {
    margin: 0;
    font-size: clamp(1.4rem, 2vw, 1.9rem);
    font-weight: 700;
    letter-spacing: -0.02em;
}

.honeycomb-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}

.search-box {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 220px;
    flex: 1 1 220px;
    padding: 0 12px;
    background: var(--hc-page-surface);
    border: 1px solid var(--hc-page-border);
    border-radius: 999px;
    color: var(--hc-page-muted);

    input {
        width: 100%;
        padding: 8px 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--hc-page-text);
        font-size: 0.9rem;
    }
}

.group-select {
    width: auto;
    min-width: 150px;
    border-radius: 999px;
    font-size: 0.9rem;
}

.add-button {
    white-space: nowrap;
    font-size: 0.9rem;
}

.honeycomb-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.honeycomb-overview {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
}

.health-kpis {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.health-kpi-caption {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    margin-right: 2px;
    color: var(--hc-page-muted);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;

    strong {
        color: var(--hc-page-text);
        font-size: 0.92rem;
        letter-spacing: 0;
    }
}

.health-kpi {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border: 1px solid var(--hc-page-border);
    border-radius: 999px;
    background: var(--hc-page-surface);
}

.health-kpi-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #94a3b8;
}

.health-kpi.kpi-up .health-kpi-dot {
    background: #19a337;
}

.health-kpi.kpi-down .health-kpi-dot {
    background: #ef4444;
}

.health-kpi.kpi-maintenance .health-kpi-dot {
    background: #3b82f6;
}

.health-kpi.kpi-unknown .health-kpi-dot {
    background: #94a3b8;
}

.health-kpi.kpi-pause .health-kpi-dot {
    background: #9ca3af;
}

.health-kpi-name {
    color: var(--hc-page-muted);
    font-size: 0.72rem;
}

.health-kpi-count {
    color: var(--hc-page-text);
    font-size: 0.9rem;
    font-variant-numeric: tabular-nums;
}

.status-chip {
    --chip-color: #94a3b8;

    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    border: 1px solid var(--hc-page-border);
    border-radius: 999px;
    background: var(--hc-page-chip);
    color: var(--hc-page-text);
    font-size: 0.82rem;
    line-height: 1.2;
    cursor: pointer;
    transition:
        background 140ms ease,
        border-color 140ms ease;

    &:hover {
        border-color: var(--chip-color);
    }

    &.active {
        border-color: var(--chip-color);
        background: color-mix(in srgb, var(--chip-color) 16%, transparent);
    }

    &.chip-up {
        --chip-color: #19a337;
    }

    &.chip-down {
        --chip-color: #ef4444;
    }

    &.chip-pending {
        --chip-color: #f59e0b;
    }

    &.chip-maintenance {
        --chip-color: #3b82f6;
    }

    &.chip-paused {
        --chip-color: #9ca3af;
    }

    &.chip-unknown {
        --chip-color: #94a3b8;
    }
}

.chip-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--chip-color);
}

.chip-count {
    color: var(--hc-page-muted);
    font-variant-numeric: tabular-nums;
}

.honeycomb-canvas {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 220px;
    overflow: hidden;
}

.honeycomb-board {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    max-width: 100%;
    max-height: 100%;
}

.hex-row {
    display: flex;
    justify-content: center;
    gap: var(--hex-gap);
}

.hex-row + .hex-row {
    margin-top: calc(var(--hex-h) * -0.25 + var(--hex-gap));
}

.hex-slot {
    flex: 0 0 var(--hex-w);
    width: var(--hex-w);
    height: var(--hex-h);
    pointer-events: none;
}

.honeycomb-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    min-height: 220px;
    padding: 32px;
    border: 1px dashed var(--hc-page-border);
    border-radius: 18px;
    color: var(--hc-page-muted);
    text-align: center;
}

@media (max-width: 600px) {
    .honeycomb-page {
        padding: 0 12px 32px;
    }

    .honeycomb-controls {
        width: 100%;
    }

    .search-box {
        min-width: 0;
    }
}
</style>
