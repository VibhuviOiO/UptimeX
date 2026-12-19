<template>
    <div class="honeycomb-page" data-testid="honeycomb-page">
        <div class="honeycomb-header">
            <div class="honeycomb-heading">
                <h1 class="honeycomb-title">{{ $t("Honeycomb") }}</h1>
                <p class="honeycomb-subtitle">{{ $t("HoneycombSubtitle") }}</p>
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

                <router-link
                    to="/dashboard"
                    class="btn btn-outline-primary icon-button"
                    :title="$t('Dashboard')"
                    :aria-label="$t('Dashboard')"
                    data-testid="honeycomb-back-button"
                >
                    <font-awesome-icon icon="list" />
                </router-link>

                <router-link to="/add" class="btn btn-primary add-button">
                    <font-awesome-icon icon="plus" />
                    {{ $t("Add New Monitor") }}
                </router-link>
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

        <div ref="board" class="honeycomb-canvas" :style="boardStyle">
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

            <template v-else>
                <div v-for="(row, rowIndex) in rows" :key="rowIndex" class="hex-row">
                    <HoneycombTile v-for="monitor in row" :key="monitor.id" :monitor="monitor" />
                </div>
            </template>
        </div>
    </div>
</template>

<script>
import HoneycombTile from "../components/HoneycombTile.vue";
import { computeHoneycombLayout, splitIntoHoneycombRows } from "../honeycomb-layout";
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
    },
    data() {
        return {
            searchText: "",
            selectedGroup: "all",
            selectedStatus: "all",
            boardWidth: 0,
            resizeObserver: null,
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
        layout() {
            return computeHoneycombLayout(this.boardWidth, this.visibleMonitors.length);
        },
        rows() {
            return splitIntoHoneycombRows(this.visibleMonitors, this.layout.columns);
        },
        boardStyle() {
            return {
                "--hex-w": `${this.layout.cellWidth}px`,
                "--hex-h": `${this.layout.cellHeight}px`,
                "--hex-gap": `${this.layout.gap}px`,
            };
        },
    },
    mounted() {
        this.observeBoard();
    },
    beforeUnmount() {
        this.resizeObserver?.disconnect();
    },
    methods: {
        observeBoard() {
            const board = this.$refs.board;
            if (!board) {
                return;
            }
            this.boardWidth = board.clientWidth;
            if (typeof ResizeObserver !== "undefined") {
                this.resizeObserver = new ResizeObserver((entries) => {
                    const entry = entries[0];
                    if (entry) {
                        this.boardWidth = entry.contentRect.width;
                    }
                });
                this.resizeObserver.observe(board);
            }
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

    max-width: 1520px;
    margin: 0 auto;
    padding: 0 20px 40px;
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
    margin: 0 0 4px;
    font-size: clamp(1.4rem, 2vw, 1.9rem);
    font-weight: 700;
    letter-spacing: -0.02em;
}

.honeycomb-subtitle {
    margin: 0;
    max-width: 62ch;
    color: var(--hc-page-muted);
    font-size: 0.92rem;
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
    margin-bottom: 18px;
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
    min-height: 220px;
}

.honeycomb-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 220px;
    padding: 32px;
    border: 1px dashed var(--hc-page-border);
    border-radius: 18px;
    color: var(--hc-page-muted);
    text-align: center;
}

.hex-row {
    display: flex;
    justify-content: center;
    gap: var(--hex-gap);
}

.hex-row + .hex-row {
    margin-top: calc(var(--hex-h) * -0.25 + var(--hex-gap));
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
