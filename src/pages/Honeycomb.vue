<template>
    <div class="honeycomb-page" data-testid="honeycomb-page">
        <div class="honeycomb-header">
            <div class="honeycomb-heading">
                <router-link
                    to="/list"
                    class="btn btn-outline-primary icon-button"
                    :title="$t('MonitorList')"
                    :aria-label="$t('MonitorList')"
                    data-testid="honeycomb-back-button"
                >
                    <font-awesome-icon icon="list" />
                </router-link>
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

                <button
                    type="button"
                    class="btn btn-normal import-button"
                    data-testid="honeycomb-bulk-import-button"
                    @click="openImportDialog"
                >
                    <font-awesome-icon icon="upload" />
                    {{ $t("BulkImport") }}
                </button>

                <router-link to="/add" class="btn btn-primary add-button">
                    {{ $t("Add New Monitor") }}
                </router-link>
            </div>
        </div>

        <div class="honeycomb-filter-bar">
            <div
                v-if="groups.length > 0"
                ref="groupFilter"
                class="group-filter"
                @keydown.esc="groupMenuOpen = false"
            >
                <div class="group-filter-labels" role="group" :aria-label="$t('Group')">
                    <button
                        type="button"
                        class="status-chip group-filter-chip"
                        :class="{ active: selectedGroups.length === 0 }"
                        :aria-pressed="selectedGroups.length === 0"
                        @click="clearGroups"
                    >
                        <span class="chip-dot" aria-hidden="true"></span>
                        <span>{{ $t("All groups") }}</span>
                        <span class="chip-count">{{ allServiceCount }}</span>
                    </button>
                    <button
                        v-for="group in selectedGroupOptions"
                        :key="group.id"
                        type="button"
                        class="status-chip group-filter-chip group-filter-selected active"
                        :style="{ '--chip-color': group.color }"
                        :aria-label="$t('Remove') + ' ' + group.name"
                        @click="toggleGroupSelection(group.id)"
                    >
                        <span class="chip-dot" aria-hidden="true"></span>
                        <span>{{ group.name }}</span>
                        <span class="chip-count">{{ group.count }}</span>
                        <font-awesome-icon icon="times" />
                    </button>
                </div>
                <button
                    type="button"
                    class="status-chip group-filter-toggle"
                    :class="{ active: groupMenuOpen }"
                    :aria-expanded="groupMenuOpen"
                    :aria-label="$t('Group')"
                    data-testid="honeycomb-group-filter"
                    @click="groupMenuOpen = !groupMenuOpen"
                >
                    <font-awesome-icon icon="filter" />
                    <span>{{ $t("Group") }}</span>
                    <font-awesome-icon icon="angle-down" />
                </button>
                <div v-if="groupMenuOpen" class="group-filter-menu">
                    <label
                        v-for="group in groupOptions"
                        :key="group.id"
                        class="group-filter-option"
                    >
                        <input
                            class="form-check-input"
                            type="checkbox"
                            :checked="isGroupSelected(group.id)"
                            @change="toggleGroupSelection(group.id)"
                        />
                        <span
                            class="group-filter-dot"
                            :style="{ backgroundColor: group.color }"
                            aria-hidden="true"
                        ></span>
                        <span>{{ group.name }}</span>
                        <span class="group-filter-count">{{ group.count }}</span>
                    </label>
                    <button
                        v-if="selectedGroups.length > 0"
                        type="button"
                        class="group-filter-clear"
                        @click="clearGroups"
                    >
                        {{ $t("Clear") }}
                    </button>
                </div>
            </div>

            <MonitorListFilterDropdown
                test-id="honeycomb-tag-filter"
                :filterActive="selectedTags.length > 0"
                @open-menu="loadTags"
            >
                <template #status>
                    <span>
                        {{ $t("Tags") }}
                        <template v-if="selectedTags.length > 0">({{ selectedTags.length }})</template>
                    </span>
                </template>
                <template #dropdown>
                    <li v-for="tag in tagsList" :key="tag.id">
                        <div
                            class="dropdown-item"
                            tabindex="0"
                            :data-testid="'honeycomb-tag-' + tag.id"
                            @click.stop="toggleTagSelection(tag.id)"
                        >
                            <div class="d-flex align-items-center justify-content-between">
                                <Tag :item="tag" :size="'sm'" :scrollable="true" :constrained="true" />
                                <span class="ps-3">
                                    {{ getTaggedMonitorCount(tag) }}
                                    <span v-if="selectedTags.includes(tag.id)" class="px-1 filter-active">
                                        <font-awesome-icon icon="check" />
                                    </span>
                                </span>
                            </div>
                        </div>
                    </li>
                    <li v-if="tagsList.length === 0">
                        <div class="dropdown-item disabled px-3">
                            {{ $t("No tags found.") }}
                        </div>
                    </li>
                </template>
            </MonitorListFilterDropdown>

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
        <MonitorImportDialog ref="importDialog" />
    </div>
</template>

<script>
import HoneycombTile from "../components/HoneycombTile.vue";
import HoneycombStatsCard from "../components/HoneycombStatsCard.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";
import MonitorImportDialog from "../components/MonitorImportDialog.vue";
import MonitorListFilterDropdown from "../components/MonitorListFilterDropdown.vue";
import Tag from "../components/Tag.vue";
import {
    computeHoneycombFitLayout,
    padHoneycombRows,
    splitIntoHoneycombRows,
} from "../honeycomb-layout";
import { buildHoneycombClusters, HONEYCOMB_GROUP_COLORS } from "../honeycomb-groups";
import { getHoneycombStatus, matchesGroupFilter } from "../honeycomb-model";

const STATUS_FILTERS = [
    { status: "all", labelKey: "All" },
    { status: "up", labelKey: "Up" },
    { status: "down", labelKey: "Down" },
    { status: "pending", labelKey: "Pending" },
    { status: "maintenance", labelKey: "Maintenance" },
    { status: "unknown", labelKey: "Unknown" },
    { status: "running", labelKey: "Running" },
    { status: "paused", labelKey: "Paused" },
];

export default {
    name: "Honeycomb",
    components: {
        HoneycombTile,
        HoneycombStatsCard,
        MonitorStatsDrawer,
        MonitorImportDialog,
        MonitorListFilterDropdown,
        Tag,
    },
    data() {
        return {
            searchText: "",
            selectedGroups: [],
            groupMenuOpen: false,
            selectedStatus: "all",
            tagsList: [],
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
        groupOptions() {
            return this.groups.map((group, index) => ({
                ...group,
                color: HONEYCOMB_GROUP_COLORS[index % HONEYCOMB_GROUP_COLORS.length].color,
                count: this.tileMonitors.filter(
                    (monitor) => String(monitor.parent ?? "") === String(group.id)
                ).length,
            }));
        },
        allServiceCount() {
            return this.tileMonitors.length;
        },
        selectedGroupOptions() {
            return this.groupOptions.filter((group) =>
                this.selectedGroups.includes(String(group.id))
            );
        },
        /**
         * Search and group filters; status is applied afterwards.
         * @returns {Array} Monitors matching the text and group filters.
         */
        baseMonitors() {
            const query = this.searchText.trim().toLowerCase();
            return this.tileMonitors.filter((monitor) => {
                if (!matchesGroupFilter(monitor.parent, this.selectedGroups)) {
                    return false;
                }
                if (
                    this.selectedTags.length > 0 &&
                    !(monitor.tags ?? []).some((tag) => this.selectedTags.includes(tag.tag_id))
                ) {
                    return false;
                }
                if (!query) {
                    return true;
                }
                const group = monitor.parent ? this.$root.monitorList[monitor.parent] : null;
                return [
                    monitor.name,
                    monitor.url,
                    monitor.hostname,
                    monitor.type,
                    group?.name,
                    ...(monitor.tags ?? []).flatMap((tag) => [tag.name, tag.value]),
                ]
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
                running: 0,
                paused: 0,
                unknown: 0,
            };
            for (const monitor of this.baseMonitors) {
                counts[getHoneycombStatus(monitor, raw[monitor.id])]++;
                counts.all++;
            }
            counts.running = this.baseMonitors.filter((monitor) => monitor.active === true).length;
            return counts;
        },
        statusChips() {
            return STATUS_FILTERS.map((filter) => ({
                ...filter,
                count: this.statusCounts[filter.status],
            }));
        },
        visibleMonitors() {
            if (this.selectedStatus === "all") {
                return this.baseMonitors;
            }
            if (this.selectedStatus === "running") {
                return this.baseMonitors.filter((monitor) => monitor.active === true);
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
        selectedGroupOptions() {
            this.scheduleMeasure();
        },
    },
    mounted() {
        window.addEventListener("resize", this.handleResize);
        document.addEventListener("click", this.handleDocumentClick);
        this.$nextTick(() => this.scheduleMeasure());
        this.loadTags();
    },
    beforeUnmount() {
        window.removeEventListener("resize", this.handleResize);
        document.removeEventListener("click", this.handleDocumentClick);
        if (this.measureFrame != null) {
            cancelAnimationFrame(this.measureFrame);
        }
        this.clearStatsCloseTimer();
    },
    methods: {
        handleResize() {
            this.scheduleMeasure();
        },
        handleDocumentClick(event) {
            if (
                this.groupMenuOpen &&
                this.$refs.groupFilter &&
                !this.$refs.groupFilter.contains(event.target)
            ) {
                this.groupMenuOpen = false;
            }
        },
        isGroupSelected(groupID) {
            return this.selectedGroups.includes(String(groupID));
        },
        toggleGroupSelection(groupID) {
            const value = String(groupID);
            const index = this.selectedGroups.indexOf(value);
            if (index >= 0) {
                this.selectedGroups.splice(index, 1);
            } else {
                this.selectedGroups.push(value);
            }
        },
        clearGroups() {
            this.selectedGroups = [];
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
        openImportDialog() {
            this.$refs.importDialog?.show();
        },
        loadTags() {
            const socket = this.$root.getSocket();
            if (!socket) {
                return;
            }
            socket.emit("getTags", (res) => {
                if (res.ok) {
                    this.tagsList = res.tags;
                }
            });
        },
        toggleTagSelection(tagID) {
            const index = this.selectedTags.indexOf(tagID);
            if (index >= 0) {
                this.selectedTags.splice(index, 1);
            } else {
                this.selectedTags.push(tagID);
            }
        },
        getTaggedMonitorCount(tag) {
            return this.tileMonitors.filter((monitor) =>
                (monitor.tags ?? []).some((monitorTag) => monitorTag.tag_id === tag.id)
            ).length;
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

.honeycomb-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 14px;
}

.honeycomb-heading {
    display: flex;
    align-items: center;
    gap: 10px;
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

.add-button {
    white-space: nowrap;
    font-size: 0.9rem;
}

.honeycomb-filter-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
    margin-bottom: 18px;
}

.honeycomb-filters {
    display: flex;
    flex-wrap: wrap;
    flex: 1 1 auto;
    justify-content: flex-end;
    gap: 8px;
}

.group-filter {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.group-filter-labels {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.group-filter-chip {
    gap: 6px;
}

.group-filter-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 30;
    min-width: 220px;
    max-height: 280px;
    overflow-y: auto;
    padding: 8px;
    border: 1px solid var(--hc-page-border);
    border-radius: 14px;
    background: var(--hc-page-surface);
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.16);
}

.group-filter-option {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    color: var(--hc-page-text);
    cursor: pointer;
    font-size: 0.82rem;

    &:hover {
        background: var(--hc-page-chip);
    }

    .form-check-input {
        flex: 0 0 auto;
        margin: 0;
    }
}

.group-filter-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
}

.group-filter-count {
    margin-left: auto;
    color: var(--hc-page-muted);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
}

.group-filter-clear {
    display: block;
    width: 100%;
    margin-top: 6px;
    padding: 7px 8px 2px;
    border: 0;
    border-top: 1px solid var(--hc-page-border);
    background: transparent;
    color: var(--hc-page-muted);
    cursor: pointer;
    font-size: 0.75rem;
    text-align: left;

    &:hover {
        color: var(--hc-page-text);
    }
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

    &.chip-running {
        --chip-color: #0ea5e9;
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
