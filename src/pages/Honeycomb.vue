<template>
    <div class="honeycomb-page" data-testid="honeycomb-page">
        <MonitorsHeader
            :search-text="searchText"
            :selected-groups="selectedGroups"
            :selected-tags="selectedTags"
            :selected-status="selectedStatus"
            :status-counts="statusCounts"
            switch-icon="list"
            switch-to="/list"
            :switch-label="$t('MonitorList')"
            switch-test-id="honeycomb-back-button"
            @update:search-text="searchText = $event"
            @update:selected-groups="selectedGroups = $event"
            @update:selected-tags="selectedTags = $event"
            @update:selected-status="selectedStatus = $event"
            @open-import="openImportDialog"
        />

        <div ref="stage" class="honeycomb-canvas" :style="stageStyle">
            <div v-if="!$root.monitorListLoaded" class="honeycomb-state" aria-busy="true">
                <font-awesome-icon icon="spinner" spin />
                {{ $t("Loading...") }}
            </div>

            <div v-else-if="tileMonitors.length === 0" class="honeycomb-state">
                {{ $t("No Monitors, please") }}
                <router-link v-if="$root.canEditMonitoring" :to="{ path: '/add', query: { from: $route.path } }">
                    {{ $t("add one") }}
                </router-link>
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
        <MonitorImportDialog ref="importDialog" />
    </div>
</template>

<script>
import HoneycombTile from "../components/HoneycombTile.vue";
import HoneycombStatsCard from "../components/HoneycombStatsCard.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";
import MonitorImportDialog from "../components/MonitorImportDialog.vue";
import MonitorsHeader from "../components/MonitorsHeader.vue";
import {
    computeHoneycombFitLayout,
    padHoneycombRows,
    splitIntoHoneycombRows,
} from "../honeycomb-layout";
import { buildHoneycombClusters } from "../honeycomb-groups";
import {
    filterServiceMonitors,
    filterServiceMonitorsByStatus,
    getServiceStatusCounts,
} from "../monitor-page-filters";

export default {
    name: "Honeycomb",
    components: {
        HoneycombTile,
        HoneycombStatsCard,
        MonitorStatsDrawer,
        MonitorImportDialog,
        MonitorsHeader,
    },
    data() {
        return {
            searchText: "",
            selectedGroups: [],
            selectedStatus: "all",
            selectedTags: [],
            stageWidth: 0,
            stageHeight: null,
            measureFrame: null,
            statsTile: null,
            statsCloseTimer: null,
            drawerMonitor: null,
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
            return filterServiceMonitors(this.tileMonitors, this.$root.monitorList, {
                query: this.searchText,
                groupIDs: this.selectedGroups,
                tagIDs: this.selectedTags,
            });
        },
        statusCounts() {
            this.$root.heartbeatVersion;
            return getServiceStatusCounts(this.baseMonitors, this.$root.lastBeatRaw);
        },
        visibleMonitors() {
            this.$root.heartbeatVersion;
            return filterServiceMonitorsByStatus(
                this.baseMonitors,
                this.$root.lastBeatRaw,
                this.selectedStatus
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
        selectedGroups: {
            handler() {
                this.scheduleMeasure();
            },
            deep: true,
        },
    },
    mounted() {
        window.addEventListener("resize", this.handleResize);
        this.$nextTick(() => this.scheduleMeasure());
        this.openMonitorFromQuery();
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
        /**
         * Open the stats drawer requested by a just-created monitor.
         * The query is removed after opening so closing the drawer leaves the
         * canonical application URL.
         * @returns {void}
         */
        openMonitorFromQuery() {
            const monitorID = this.$route.query.monitor;

            if (typeof monitorID !== "string" || !monitorID) {
                return;
            }

            const monitor = this.$root.monitorList[monitorID];

            if (!monitor) {
                return;
            }

            this.openStatsDrawer({ monitor });
            const query = { ...this.$route.query };
            delete query.monitor;
            this.$router.replace({ path: this.$route.path, query });
        },
        openImportDialog() {
            this.$refs.importDialog?.show();
        },
        closeStatsDrawer() {
            this.drawerMonitor = null;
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
}
</style>
