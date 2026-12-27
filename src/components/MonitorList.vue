<template>
    <div class="shadow-box mb-3 p-0" :style="boxStyle">
        <div v-if="!hideHeader" class="list-header">
            <!-- Line 1: Checkbox + Status + Tags + Search Bar -->
            <div class="filter-row">
                <div class="search-wrapper">
                    <a v-if="searchText != ''" class="search-icon" @click="clearSearchText">
                        <font-awesome-icon icon="times" />
                    </a>
                    <form @submit.prevent>
                        <input
                            v-model="searchText"
                            class="form-control search-input"
                            data-testid="monitor-search"
                            :placeholder="$t('Search...')"
                            :aria-label="$t('Search monitored sites')"
                            autocomplete="off"
                        />
                    </form>
                </div>

                <div class="filters-group">
                    <input
                        v-if="$root.canEditMonitoring && !selectMode"
                        v-model="selectMode"
                        class="form-check-input"
                        data-testid="select-mode-toggle"
                        type="checkbox"
                        :aria-label="$t('selectAllMonitorsAria')"
                        @change="selectAll = selectMode"
                    />
                    <input
                        v-else-if="$root.canEditMonitoring"
                        v-model="selectAll"
                        class="form-check-input"
                        data-testid="select-all-toggle"
                        type="checkbox"
                        :aria-label="selectAll ? $t('deselectAllMonitorsAria') : $t('selectAllMonitorsAria')"
                    />

                    <MonitorListFilter
                        :filterState="filterState"
                        :allCollapsed="allGroupsCollapsed"
                        :hasGroups="groupMonitors.length >= 2"
                        :showGroupFilter="showGroupFilter"
                        :statusCounts="serviceStatusCounts"
                        @update-filter="updateFilter"
                        @toggle-collapse-all="toggleCollapseAll"
                    />
                </div>
            </div>

            <!-- Line 2: Cancel + Actions (shown when selection mode is active) -->
            <div
                v-if="$root.canEditMonitoring && selectMode && selectedMonitorCount > 0"
                class="selection-row"
            >
                <button class="btn btn-outline-normal" @click="cancelSelectMode">
                    {{ $t("Cancel") }}
                </button>
                <div class="actions-wrapper">
                    <div class="dropdown">
                        <button
                            class="btn btn-outline-normal dropdown-toggle"
                            type="button"
                            data-testid="bulk-actions"
                            data-bs-toggle="dropdown"
                            :aria-label="$t('Actions')"
                            :disabled="bulkActionInProgress"
                            aria-expanded="false"
                        >
                            {{ $t("Actions") }}
                        </button>
                        <ul class="dropdown-menu">
                            <li>
                                <a class="dropdown-item" href="#" data-testid="bulk-pause" @click.prevent="pauseDialog">
                                    <font-awesome-icon icon="pause" class="me-2" />
                                    {{ $t("Pause") }}
                                </a>
                            </li>
                            <li>
                                <a
                                    class="dropdown-item"
                                    href="#"
                                    data-testid="bulk-resume"
                                    @click.prevent="resumeSelected"
                                >
                                    <font-awesome-icon icon="play" class="me-2" />
                                    {{ $t("Resume") }}
                                </a>
                            </li>
                            <li>
                                <a
                                    class="dropdown-item text-danger"
                                    data-testid="bulk-delete"
                                    href="#"
                                    @click.prevent="$refs.confirmDelete.show()"
                                >
                                    <font-awesome-icon icon="trash" class="me-2" />
                                    {{ $t("Delete") }}
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>
                <span class="selected-count">
                    {{ $t("selectedMonitorCountMsg", selectedMonitorCount) }}
                </span>
            </div>
        </div>
        <div v-if="hideHeader && !showTable" class="mobile-selection-bar">
            <label v-if="$root.canEditMonitoring" class="monitor-select-field">
                <input
                    class="form-check-input monitor-select-checkbox"
                    type="checkbox"
                    :checked="selectMode"
                    :aria-label="$t('Select')"
                    data-testid="monitor-select-toggle"
                    @change="toggleSelectionMode"
                />
                <span>{{ $t("Select") }}</span>
            </label>
            <button
                v-if="groupMonitors.length >= 2"
                type="button"
                class="btn btn-outline-normal btn-collapse-all"
                data-testid="collapse-all"
                :title="allGroupsCollapsed ? $t('Expand All Groups') : $t('Collapse All Groups')"
                @click="toggleCollapseAll"
            >
                <font-awesome-icon :icon="allGroupsCollapsed ? 'folder' : 'folder-open'" fixed-width />
            </button>
        </div>
        <div
            v-if="$root.canEditMonitoring && hideHeader && selectMode && selectedMonitorCount > 0"
            class="selection-row list-selection-row"
        >
            <button class="btn btn-outline-normal" @click="cancelSelectMode">
                {{ $t("Cancel") }}
            </button>
            <div class="actions-wrapper">
                <div class="dropdown">
                    <button
                        class="btn btn-outline-normal dropdown-toggle"
                        type="button"
                        data-testid="bulk-actions"
                        data-bs-toggle="dropdown"
                        :aria-label="$t('Actions')"
                        :disabled="bulkActionInProgress"
                        aria-expanded="false"
                    >
                        {{ $t("Actions") }}
                    </button>
                    <ul class="dropdown-menu">
                        <li>
                            <a class="dropdown-item" href="#" data-testid="bulk-pause" @click.prevent="pauseDialog">
                                <font-awesome-icon icon="pause" class="me-2" />
                                {{ $t("Pause") }}
                            </a>
                        </li>
                        <li>
                            <a
                                class="dropdown-item"
                                href="#"
                                data-testid="bulk-resume"
                                @click.prevent="resumeSelected"
                            >
                                <font-awesome-icon icon="play" class="me-2" />
                                {{ $t("Resume") }}
                            </a>
                        </li>
                        <li>
                            <a
                                class="dropdown-item text-danger"
                                data-testid="bulk-delete"
                                href="#"
                                @click.prevent="$refs.confirmDelete.show()"
                            >
                                <font-awesome-icon icon="trash" class="me-2" />
                                {{ $t("Delete") }}
                            </a>
                        </li>
                    </ul>
                </div>
            </div>
            <span class="selected-count">
                {{ $t("selectedMonitorCountMsg", selectedMonitorCount) }}
            </span>
        </div>
        <div v-if="showTable" class="monitor-table-header" data-testid="monitor-table-header">
            <div class="monitor-table-name">
                <input
                    v-if="$root.canEditMonitoring"
                    class="form-check-input monitor-select-checkbox"
                    type="checkbox"
                    :checked="selectMode"
                    :aria-label="$t('Select')"
                    :title="selectMode ? $t('Cancel') : $t('Select')"
                    data-testid="monitor-select-toggle"
                    @change="toggleSelectionMode"
                />
                <span>{{ $t("Name") }}</span>
            </div>
            <span>{{ $t("Status") }}</span>
            <span>{{ $t("Uptime") }}</span>
            <span>{{ $t("Avg. Ping") }}</span>
            <span>{{ $t("Heartbeats") }}</span>
        </div>
        <div
            ref="monitorList"
            class="monitor-list px-2"
            :class="{ scrollbar: scrollbar }"
            :style="monitorListStyle"
            data-testid="monitor-list"
            @scroll.passive="onListScroll"
        >
            <div v-if="!$root.monitorListLoaded" class="list-loading" aria-busy="true">
                <div v-for="i in 8" :key="i" class="skeleton-row"></div>
            </div>
            <div v-else-if="Object.keys($root.monitorList).length === 0" class="text-center mt-3">
                {{ $t("No Monitors, please") }}
                <router-link v-if="$root.canEditMonitoring" :to="{ path: '/add', query: { from: $route.path } }">
                    {{ $t("add one") }}
                </router-link>
            </div>

            <div :style="{ height: renderedRows.top + 'px' }"></div>
            <template v-if="showTable">
                <MonitorTableItem
                    v-for="row in renderedRows.items"
                    :key="row.monitor.id"
                    :ref="(el) => setRowRef(el, row.monitor.id)"
                    :monitor="row.monitor"
                    :depth="row.depth"
                    :has-children="row.hasChildren"
                    :is-collapsed="row.isCollapsed"
                    :toggle-collapse="toggleTableGroup"
                    :isSelectMode="selectMode"
                    :isSelected="isSelected"
                    :select="select"
                    :deselect="deselect"
                    :isGroupSelected="isGroupFullySelected"
                    :isGroupIndeterminate="isGroupPartiallySelected"
                    :toggleGroupSelection="toggleGroupSelection"
                    :use-drawer="useDrawer"
                    @monitor-select="$emit('monitor-select', $event)"
                />
            </template>
            <template v-else>
                <MonitorListItem
                    v-for="item in renderedRows.items"
                    :key="`${item.id}-${collapseKey}`"
                    :ref="(el) => setRowRef(el, item.id)"
                    :monitor="item"
                    :children-by-parent="childrenByParent"
                    :isSelectMode="selectMode"
                    :isSelected="isSelected"
                    :select="select"
                    :deselect="deselect"
                    :isGroupSelected="isGroupFullySelected"
                    :isGroupIndeterminate="isGroupPartiallySelected"
                    :toggleGroupSelection="toggleGroupSelection"
                    :serviceGroupSelection="hideHeader"
                    :filter-func="filterFunc"
                    :sort-func="sortFunc"
                    :use-drawer="useDrawer"
                    @monitor-select="$emit('monitor-select', $event)"
                />
            </template>
            <div :style="{ height: renderedRows.bottom + 'px' }"></div>
        </div>
    </div>

    <Confirm ref="confirmPause" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="pauseSelected">
        {{ $t("pauseMonitorMsg") }}
    </Confirm>

    <Confirm ref="confirmDelete" btn-style="btn-danger" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="deleteSelected">
        {{ $t("deleteMonitorsMsg") }}
    </Confirm>
</template>

<script>
import Confirm from "../components/Confirm.vue";
import MonitorListItem from "../components/MonitorListItem.vue";
import MonitorTableItem from "../components/MonitorTableItem.vue";
import MonitorListFilter from "./MonitorListFilter.vue";
import { getMonitorRelativeURL } from "../util.ts";
import { computeListWindow, computeRowMetrics } from "../monitor-list-window";
import { getHoneycombStatus } from "../honeycomb-model";

export default {
    components: {
        Confirm,
        MonitorListItem,
        MonitorTableItem,
        MonitorListFilter,
    },
    props: {
        /** Should the scrollbar be shown */
        scrollbar: {
            type: Boolean,
        },
        /** Open a monitor in the page-owned stats drawer instead of navigating */
        useDrawer: {
            type: Boolean,
            default: false,
        },
        /** Show group rows that have no child services while page filters are owned outside the list */
        showEmptyGroups: {
            type: Boolean,
            default: false,
        },
        /** Show the multi-select group filter */
        showGroupFilter: {
            type: Boolean,
            default: false,
        },
        /** Hide the built-in filter row, for pages that own a shared header */
        hideHeader: {
            type: Boolean,
            default: false,
        },
        /** Extra vertical space consumed by a page-level header */
        heightOffset: {
            type: Number,
            default: 0,
        },
        /** Optional service ids that survive the shared page filters */
        allowedMonitorIds: {
            type: Object,
            default: null,
        },
        /** Render the desktop list as a compact table instead of cards */
        tableView: {
            type: Boolean,
            default: false,
        },
    },
    emits: ["monitor-select"],
    data() {
        return {
            searchText: "",
            selectMode: false,
            selectAll: false,
            disableSelectAllWatcher: false,
            selectedMonitors: {},
            windowTop: 0,
            bulkActionInProgress: false,
            filterState: {
                status: null,
                active: null,
                tags: null,
                groups: null,
            },
            collapseKey: 0,
            scrollTop: 0,
            viewportHeight: 0,
            rowHeights: {},
        };
    },
    computed: {
        /**
         * Groups all monitors by parent id in a single pass so rows never scan the full list.
         * @returns {Map<number|null, Array>} Parent id -> direct children
         */
        childrenByParent() {
            const map = new Map();
            for (const monitor of Object.values(this.$root.monitorList)) {
                const key = monitor.parent ?? null;
                let children = map.get(key);
                if (!children) {
                    children = [];
                    map.set(key, children);
                }
                children.push(monitor);
            }
            return map;
        },

        /**
         * Row offsets and heights for the windowed list.
         * @returns {{heights: number[], offsets: number[], total: number}} Layout data
         */
        rowMetrics() {
            const ids = this.rowList.map((item) => (this.showTable ? item.monitor.id : item.id));
            return computeRowMetrics(ids, this.rowHeights);
        },

        /**
         * Only the rows inside (and slightly around) the viewport, plus spacer sizes.
         * This keeps the DOM at ~50 rows no matter how many monitors exist.
         * @returns {{items: Array, top: number, bottom: number}} Visible slice and spacers
         */
        renderedRows() {
            const list = this.rowList;
            const { heights, offsets, total } = this.rowMetrics;
            const window = computeListWindow(offsets, heights, total, this.scrollTop, this.viewportHeight);

            return {
                items: list.slice(window.start, window.end),
                top: window.top,
                bottom: window.bottom,
            };
        },

        /**
         * Improve the sticky appearance of the list by increasing its
         * height as user scrolls down.
         * Not used on mobile.
         * @returns {object} Style for monitor list
         */
        boxStyle() {
            const offset = this.heightOffset;
            if (window.innerWidth > 550) {
                return {
                    height: `calc(100vh - 160px + ${this.windowTop}px - ${offset}px)`,
                };
            } else {
                return {
                    height: `calc(100vh - 160px - ${offset}px)`,
                };
            }
        },
        showTable() {
            return this.tableView && !this.$root.isMobile;
        },
        /**
         * The flat, windowed table rows matching the current filters and
         * collapse state. The card view keeps its recursive row tree.
         * @returns {Array} Flat rows or monitors
         */
        rowList() {
            return this.showTable ? this.tableRows : this.sortedMonitorList;
        },
        /**
         * Flatten visible groups and services for the table.
         * @returns {Array<object>} Table row descriptors
         */
        tableRows() {
            this.collapseKey;
            const rows = [];
            const visit = (monitor, depth) => {
                const isGroup = monitor.type === "group";
                const children = isGroup
                    ? (this.childrenByParent.get(monitor.id) ?? [])
                          .filter(this.filterFunc)
                          .sort(this.sortFunc)
                    : [];
                const collapsed = isGroup && this.isTableGroupCollapsed(monitor.id);
                rows.push({
                    monitor,
                    depth,
                    isGroup,
                    hasChildren: children.length > 0,
                    isCollapsed: collapsed,
                });
                if (isGroup && !collapsed) {
                    children.forEach((child) => visit(child, depth + 1));
                }
            };
            this.sortedMonitorList.forEach((monitor) => visit(monitor, 0));
            return rows;
        },

        /**
         * Returns a sorted list of monitors based on the applied filters and search text.
         * @returns {Array} The sorted list of monitors.
         */
        sortedMonitorList() {
            let result = this.childrenByParent.get(null) ?? [];

            result = result.filter(this.filterFunc);

            result.sort(this.sortFunc);

            return result;
        },

        isDarkTheme() {
            return document.body.classList.contains("dark");
        },

        monitorListStyle() {
            // The header height has to be changed in case it is modified in the future.
            // +10px is the margin-bottom of the header
            let listHeaderHeight = this.hideHeader ? 0 : 58 + 10;

            // Only add extra height when selection row is visible
            if (this.selectMode && this.selectedMonitorCount > 0) {
                listHeaderHeight += 42;
            }
            if (this.showTable) {
                listHeaderHeight += 34;
            }
            if (this.hideHeader && !this.showTable) {
                listHeaderHeight += 42;
            }

            return {
                height: `calc(100% - ${listHeaderHeight}px)`,
            };
        },

        selectedMonitorCount() {
            return Object.keys(this.selectedMonitors).length;
        },

        /**
         * Determines if any filters are active.
         * @returns {boolean} True if any filter is active, false otherwise.
         */
        filtersActive() {
            return (
                this.filterState.status != null ||
                this.filterState.active != null ||
                this.filterState.tags != null ||
                this.filterState.groups != null ||
                this.searchText !== ""
            );
        },
        /**
         * Service-only status counts, matching the Monitors board filters.
         * @returns {object} Filter counts keyed by state
         */
        serviceStatusCounts() {
            this.$root.heartbeatVersion;
            const raw = this.$root.lastBeatRaw;
            const counts = {
                all: 0,
                up: 0,
                down: 0,
                pending: 0,
                maintenance: 0,
                unknown: 0,
                running: 0,
                paused: 0,
            };
            for (const monitor of Object.values(this.$root.monitorList)) {
                if (monitor.type === "group") {
                    continue;
                }
                counts[getHoneycombStatus(monitor, raw[monitor.id])]++;
                counts.all++;
                if (monitor.active === true) {
                    counts.running++;
                }
            }
            return counts;
        },

        /**
         * Gets all group monitors that have children at any nesting level
         * @returns {Array} Array of group monitors with children
         */
        groupMonitors() {
            return (this.childrenByParent.get(null) ?? []).filter(
                (m) => m.type === "group" && (this.childrenByParent.get(m.id)?.length ?? 0) > 0
            );
        },

        /**
         * Determines if all groups are collapsed.
         * Note: collapseKey is included to force re-computation when toggleCollapseAll()
         * updates localStorage, since Vue cannot detect localStorage changes.
         * @returns {boolean} True if all groups are collapsed
         */
        allGroupsCollapsed() {
            // collapseKey forces this computed to re-evaluate after localStorage updates
            if (this.collapseKey < 0 || this.groupMonitors.length === 0) {
                return true;
            }

            const storage = window.localStorage.getItem("monitorCollapsed");
            if (storage === null) {
                return true; // Default is collapsed
            }

            const storageObject = JSON.parse(storage);
            return this.groupMonitors.every((group) => storageObject[`monitor_${group.id}`] !== false);
        },
    },
    watch: {
        searchText() {
            for (let monitor of this.sortedMonitorList) {
                if (!this.selectedMonitors[monitor.id]) {
                    if (this.selectAll) {
                        this.disableSelectAllWatcher = true;
                        this.selectAll = false;
                    }
                    break;
                }
            }
        },
        selectAll() {
            if (!this.disableSelectAllWatcher) {
                this.selectedMonitors = {};

                if (this.selectAll) {
                    if (this.hideHeader) {
                        // The page-level list header selects services, not the
                        // group containers around them.
                        for (const monitor of Object.values(this.$root.monitorList)) {
                            if (monitor.type !== "group" && this.filterFunc(monitor)) {
                                this.selectedMonitors[monitor.id] = true;
                            }
                        }
                    } else {
                        this.sortedMonitorList.forEach((item) => {
                            this.selectedMonitors[item.id] = true;
                        });
                    }
                } else {
                    // Exit select mode when unchecking "select all"
                    this.selectMode = false;
                }
            } else {
                this.disableSelectAllWatcher = false;
            }
        },
        selectMode() {
            if (!this.selectMode) {
                this.selectAll = false;
                this.selectedMonitors = {};
            }
        },
    },
    created() {
        this.rowRefs = new Map();
    },
    mounted() {
        window.addEventListener("scroll", this.onScroll);
        window.addEventListener("resize", this.onListScroll);
        this.onListScroll();
    },
    updated() {
        this.measureRows();
    },
    beforeUnmount() {
        window.removeEventListener("scroll", this.onScroll);
        window.removeEventListener("resize", this.onListScroll);
    },
    methods: {
        /**
         * Keep the reference to each mounted row so its real height can be measured
         * @param {object} el Row component instance
         * @param {number} id Monitor id
         * @returns {void}
         */
        setRowRef(el, id) {
            if (el) {
                this.rowRefs.set(id, el);
            } else {
                this.rowRefs.delete(id);
            }
        },
        /**
         * Read the real height of mounted rows (tags and the bottom bar change it)
         * @returns {void}
         */
        measureRows() {
            let changed = false;
            for (const [id, row] of this.rowRefs) {
                const el = row?.$el;
                if (!el) {
                    continue;
                }
                const height = el.offsetHeight;
                if (height > 0 && Math.abs((this.rowHeights[id] ?? 0) - height) > 1) {
                    this.rowHeights[id] = height;
                    changed = true;
                }
            }
            if (changed) {
                this.$nextTick(this.onListScroll);
            }
        },
        /**
         * Track the list container's scroll position for windowing
         * @returns {void}
         */
        onListScroll() {
            const el = this.$refs.monitorList;
            if (!el) {
                return;
            }
            this.scrollTop = el.scrollTop;
            this.viewportHeight = el.clientHeight;
        },
        /**
         * Handle user scroll
         * @returns {void}
         */
        onScroll() {
            if (window.top.scrollY <= 133) {
                this.windowTop = window.top.scrollY;
            } else {
                this.windowTop = 133;
            }
        },
        /**
         * Get URL of monitor
         * @param {number} id ID of monitor
         * @returns {string} Relative URL of monitor
         */
        monitorURL(id) {
            return getMonitorRelativeURL(id);
        },
        /**
         * Clear the search bar
         * @returns {void}
         */
        clearSearchText() {
            this.searchText = "";
        },
        /**
         * Update the MonitorList Filter
         * @param {object} newFilter Object with new filter
         * @returns {void}
         */
        updateFilter(newFilter) {
            this.filterState = newFilter;
        },
        /**
         * Read a group's collapse state from the shared localStorage map.
         * @param {number} groupID Group id
         * @returns {boolean} True when the group is collapsed
         */
        isTableGroupCollapsed(groupID) {
            const storage = window.localStorage.getItem("monitorCollapsed");
            if (storage === null) {
                return true;
            }
            try {
                const storageObject = JSON.parse(storage);
                return storageObject[`monitor_${groupID}`] !== false;
            } catch {
                return true;
            }
        },
        /**
         * Toggle a group's children in the flat table and persist the state.
         * @param {number} groupID Group id
         * @returns {void}
         */
        toggleTableGroup(groupID) {
            let storageObject = {};
            const storage = window.localStorage.getItem("monitorCollapsed");
            if (storage !== null) {
                try {
                    storageObject = JSON.parse(storage);
                } catch {
                    storageObject = {};
                }
            }
            const collapsed = storageObject[`monitor_${groupID}`] !== false;
            storageObject[`monitor_${groupID}`] = !collapsed;
            window.localStorage.setItem("monitorCollapsed", JSON.stringify(storageObject));
            this.collapseKey++;
        },
        /**
         * Toggle collapse state for all group monitors
         * If collapsing all groups while viewing a nested group, navigate to its root parent
         * @returns {void}
         */
        toggleCollapseAll() {
            const shouldCollapse = !this.allGroupsCollapsed;

            let storageObject = {};
            const storage = window.localStorage.getItem("monitorCollapsed");
            if (storage !== null) {
                storageObject = JSON.parse(storage);
            }

            this.groupMonitors.forEach((group) => {
                storageObject[`monitor_${group.id}`] = shouldCollapse;
            });

            window.localStorage.setItem("monitorCollapsed", JSON.stringify(storageObject));

            // If collapsing all and currently viewing a nested group, navigate to root parent
            if (shouldCollapse) {
                const currentMonitorId = parseInt(this.$route.params.id);
                const currentMonitor = this.$root.monitorList[currentMonitorId];

                if (currentMonitor && currentMonitor.parent !== null) {
                    // Find the root parent by traversing up the hierarchy
                    let rootParentId = currentMonitor.parent;
                    let rootParent = this.$root.monitorList[rootParentId];

                    while (rootParent && rootParent.parent !== null) {
                        rootParentId = rootParent.parent;
                        rootParent = this.$root.monitorList[rootParentId];
                    }

                    // Navigate to the root parent, then increment collapseKey to force re-render
                    this.$router.push(getMonitorRelativeURL(rootParentId)).finally(() => {
                        this.collapseKey++;
                    });
                    return;
                }
            }

            this.collapseKey++;
        },
        /**
         * Deselect a monitor
         * @param {number} id ID of monitor
         * @returns {void}
         */
        deselect(id) {
            delete this.selectedMonitors[id];
        },
        /**
         * Select a monitor
         * @param {number} id ID of monitor
         * @returns {void}
         */
        select(id) {
            this.selectedMonitors[id] = true;
        },
        /**
         * Determine if monitor is selected
         * @param {number} id ID of monitor
         * @returns {bool} Is the monitor selected?
         */
        isSelected(id) {
            return id in this.selectedMonitors;
        },
        /**
         * Get the matching service monitors below a group.
         * @param {object} monitor Group monitor
         * @returns {Array} Descendant service monitors
         */
        selectableGroupServices(monitor) {
            const result = [];
            const visit = (groupID) => {
                for (const child of this.childrenByParent.get(groupID) ?? []) {
                    if (child.type === "group") {
                        visit(child.id);
                    } else if (this.filterFunc(child)) {
                        result.push(child);
                    }
                }
            };
            visit(monitor.id);
            return result;
        },
        /**
         * Whether every visible service below a group is selected.
         * @param {object} monitor Group monitor
         * @returns {boolean} All services selected
         */
        isGroupFullySelected(monitor) {
            const services = this.selectableGroupServices(monitor);
            return services.length > 0 && services.every((service) => this.isSelected(service.id));
        },
        /**
         * Whether some but not all visible services below a group are selected.
         * @param {object} monitor Group monitor
         * @returns {boolean} Partially selected
         */
        isGroupPartiallySelected(monitor) {
            const services = this.selectableGroupServices(monitor);
            return (
                services.some((service) => this.isSelected(service.id)) &&
                !services.every((service) => this.isSelected(service.id))
            );
        },
        /**
         * Select or deselect all visible services below a group.
         * @param {object} monitor Group monitor
         * @returns {void}
         */
        toggleGroupSelection(monitor) {
            const services = this.selectableGroupServices(monitor);
            const allSelected = services.length > 0 && services.every((service) => this.isSelected(service.id));
            services.forEach((service) => {
                if (allSelected) {
                    this.deselect(service.id);
                } else {
                    this.select(service.id);
                }
            });
        },
        /**
         * Disable select mode and reset selection
         * @returns {void}
         */
        cancelSelectMode() {
            this.selectMode = false;
            this.selectedMonitors = {};
        },
        /**
         * Enter bulk selection, or leave it from the table-header check button.
         * Entering selects all services that survive the shared page filters.
         * @returns {void}
         */
        toggleSelectionMode() {
            if (this.selectMode) {
                this.cancelSelectMode();
                return;
            }
            this.selectMode = true;
            this.selectAll = true;
        },
        /**
         * Show dialog to confirm pause
         * @returns {void}
         */
        pauseDialog() {
            this.$refs.confirmPause.show();
        },
        /**
         * Pause each selected monitor
         * @returns {void}
         */
        pauseSelected() {
            if (this.bulkActionInProgress) {
                return;
            }

            const activeMonitors = Object.keys(this.selectedMonitors).filter((id) => this.$root.monitorList[id].active);

            if (activeMonitors.length === 0) {
                this.$root.toastError(this.$t("noMonitorsPausedMsg"));
                return;
            }

            this.bulkActionInProgress = true;
            activeMonitors.forEach((id) => this.$root.getSocket().emit("pauseMonitor", id, () => {}));
            this.$root.toastSuccess(this.$t("pausedMonitorsMsg", activeMonitors.length));
            this.bulkActionInProgress = false;
            this.cancelSelectMode();
        },
        /**
         * Resume each selected monitor
         * @returns {void}
         */
        resumeSelected() {
            if (this.bulkActionInProgress) {
                return;
            }

            const inactiveMonitors = Object.keys(this.selectedMonitors).filter(
                (id) => !this.$root.monitorList[id].active
            );

            if (inactiveMonitors.length === 0) {
                this.$root.toastError(this.$t("noMonitorsResumedMsg"));
                return;
            }

            this.bulkActionInProgress = true;
            inactiveMonitors.forEach((id) => this.$root.getSocket().emit("resumeMonitor", id, () => {}));
            this.$root.toastSuccess(this.$t("resumedMonitorsMsg", inactiveMonitors.length));
            this.bulkActionInProgress = false;
            this.cancelSelectMode();
        },
        /**
         * Delete each selected monitor
         * @returns {Promise<void>}
         */
        async deleteSelected() {
            if (this.bulkActionInProgress) {
                return;
            }

            const monitorIds = Object.keys(this.selectedMonitors);

            this.bulkActionInProgress = true;
            let successCount = 0;
            let errorCount = 0;

            for (const id of monitorIds) {
                try {
                    await new Promise((resolve, reject) => {
                        this.$root.getSocket().emit("deleteMonitor", id, false, (res) => {
                            if (res.ok) {
                                successCount++;
                                resolve();
                            } else {
                                errorCount++;
                                reject();
                            }
                        });
                    });
                } catch (error) {
                    // Error already counted
                }
            }

            this.bulkActionInProgress = false;

            if (successCount > 0) {
                this.$root.toastSuccess(this.$t("deletedMonitorsMsg", successCount));
            }
            if (errorCount > 0) {
                this.$root.toastError(this.$t("bulkDeleteErrorMsg", errorCount));
            }

            this.cancelSelectMode();
        },
        /**
         * Whether a monitor should be displayed based on the filters
         * @param {object} monitor Monitor to check
         * @returns {boolean} Should the monitor be displayed
         */
        filterFunc(monitor) {
            if (this.allowedMonitorIds) {
                if (monitor.type === "group") {
                    const children = this.childrenByParent.get(monitor.id) ?? [];
                    if (children.length === 0) {
                        return this.showEmptyGroups;
                    }
                    return children.some((child) => this.filterFunc(child));
                }
                if (!this.allowedMonitorIds.has(monitor.id)) {
                    return false;
                }
            }

            if (this.filterState.groups?.length && !this.matchesGroupSelection(monitor)) {
                return false;
            }

            // Group monitors bypass filter if at least 1 of children matched
            if (monitor.type === "group") {
                const children = this.childrenByParent.get(monitor.id) ?? [];
                if (children.some((child) => this.filterFunc(child))) {
                    return true;
                }
            }

            // filter by search text
            // finds monitor name, tag name or tag value
            let searchTextMatch = true;
            if (this.searchText !== "") {
                const loweredSearchText = this.searchText.toLowerCase();
                searchTextMatch =
                    monitor.name.toLowerCase().includes(loweredSearchText) ||
                    monitor.tags.find(
                        (tag) =>
                            tag.name.toLowerCase().includes(loweredSearchText) ||
                            tag.value?.toLowerCase().includes(loweredSearchText)
                    );
            }

            // filter by status
            let statusMatch = true;
            if (this.filterState.status != null && this.filterState.status.length > 0) {
                if (!monitor.active) {
                    monitor.status = null;
                } else {
                    monitor.status = this.$root.lastHeartbeatList[monitor.id]?.status ?? -1;
                }
                statusMatch = this.filterState.status.includes(monitor.status);
            }

            // filter by active
            let activeMatch = true;
            if (this.filterState.active != null && this.filterState.active.length > 0) {
                activeMatch = this.filterState.active.includes(monitor.active);
            }

            // filter by tags
            let tagsMatch = true;
            if (this.filterState.tags != null && this.filterState.tags.length > 0) {
                tagsMatch =
                    monitor.tags
                        .map((tag) => tag.tag_id) // convert to array of tag IDs
                        .filter((monitorTagId) => this.filterState.tags.includes(monitorTagId)).length > 0; // perform Array Intersaction between filter and monitor's tags
            }

            return searchTextMatch && statusMatch && activeMatch && tagsMatch;
        },
        /**
         * Check whether a monitor is under, above, or below a selected group.
         * @param {object} monitor Monitor row
         * @returns {boolean} True when the monitor matches the group selection
         */
        matchesGroupSelection(monitor) {
            const groups = this.filterState.groups;
            if (!groups || groups.length === 0) {
                return true;
            }
            const selected = new Set(groups.map(String));
            if (monitor.type === "group" && selected.has(String(monitor.id))) {
                return true;
            }
            let parent = monitor.parent;
            while (parent != null) {
                if (selected.has(String(parent))) {
                    return true;
                }
                parent = this.$root.monitorList[parent]?.parent ?? null;
            }
            return monitor.type === "group" && this.groupHasSelectedDescendant(monitor.id, selected);
        },
        /**
         * Check whether any descendant group is selected.
         * @param {number} groupID Parent group id
         * @param {Set<string>} selected Selected group ids
         * @returns {boolean} True when a descendant group is selected
         */
        groupHasSelectedDescendant(groupID, selected) {
            const children = this.childrenByParent.get(groupID) ?? [];
            return children.some(
                (child) =>
                    (child.type === "group" &&
                        (selected.has(String(child.id)) ||
                            this.groupHasSelectedDescendant(child.id, selected))) ||
                    (child.type !== "group" && selected.has(String(child.parent)))
            );
        },
        /**
         * Function used in Array.sort to order monitors in a list.
         * @param {*} m1 monitor 1
         * @param {*} m2 monitor 2
         * @returns {number} -1, 0 or 1
         */
        sortFunc(m1, m2) {
            if (!m1 || !m2) {
                return 0;
            }
            // A monitor may be added before its name arrives (e.g. optimistic update)
            const name1 = typeof m1.name === "string" ? m1.name : "";
            const name2 = typeof m2.name === "string" ? m2.name : "";
            if (m1.active !== m2.active) {
                if (m1.active === false) {
                    return 1;
                }

                if (m2.active === false) {
                    return -1;
                }
            }

            if (m1.weight !== m2.weight) {
                if (m1.weight > m2.weight) {
                    return -1;
                }

                if (m1.weight < m2.weight) {
                    return 1;
                }
            }

            return name1.localeCompare(name2);
        },
    },
};
</script>

<style lang="scss" scoped>
/* eslint-disable vue-scoped-css/no-unused-selector -- classes come from parents or dynamic bindings */
@import "../assets/vars.scss";

.shadow-box {
    --monitor-table-columns: minmax(200px, 2.4fr) 82px 80px 76px minmax(140px, 1.6fr);

    height: calc(100vh - 150px);
    position: sticky;
    top: 10px;
}

.monitor-table-header {
    display: grid;
    grid-template-columns: var(--monitor-table-columns);
    align-items: center;
    gap: 12px;
    height: 34px;
    margin: 0 8px;
    padding: 0 16px;
    border-bottom: 1px solid #dee2e6;
    color: #64748b;
    font-size: 0.67rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;

    .monitor-table-name {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .dark & {
        border-bottom-color: $dark-border-color;
        color: #94a3b8;
    }
}

.monitor-select-checkbox {
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    margin: 0;
    cursor: pointer;

    &:not(:checked) {
        border-color: #94a3b8;
        border-width: 1.5px;
    }

    .dark &:not(:checked) {
        border-color: #64748b;
    }
}

.monitor-select-field {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--hc-page-text, #0f172a);
    cursor: pointer;
    font-size: 0.82rem;
    font-weight: 600;

    .dark & {
        color: #e6edf3;
    }
}

.mobile-selection-bar {
    display: flex;
    align-items: center;
    height: 42px;
    padding: 0 24px;
    border-bottom: 1px solid #dee2e6;

    .dark & {
        border-bottom-color: $dark-border-color;
    }

    .btn-collapse-all {
        margin-left: auto;
        transition: none !important;
    }
}

.small-padding {
    padding-left: 5px !important;
    padding-right: 5px !important;
}

.list-header {
    border-bottom: 1px solid #dee2e6;
    border-radius: 10px 10px 0 0;
    margin-bottom: 10px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;

    .dark & {
        background-color: $dark-header-bg;
        border-bottom: 0;
    }
}

.filter-row {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 8px;
    flex-wrap: nowrap;
    width: 100%;

    .form-check-input {
        cursor: pointer;
        margin: 0;
        margin-left: 6px;
        flex-shrink: 0;
    }
}

.filters-group {
    display: flex;
    align-items: center;
    gap: 8px;
}

.actions-wrapper {
    display: flex;
    align-items: center;

    .dropdown-toggle {
        white-space: nowrap;

        &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    }

    .dropdown-menu {
        min-width: 140px;
        padding: 4px 0;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);

        .dark & {
            background-color: $dark-bg;
            border-color: $dark-border-color;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        }
    }

    .dropdown-item {
        cursor: pointer;
        padding: 6px 12px;
        font-size: 0.9em;

        .dark & {
            color: $dark-font-color;

            &:hover {
                background-color: $dark-bg2;
                color: $dark-font-color;
            }
        }

        &.text-danger {
            color: #dc3545;

            .dark & {
                color: #dc3545;
            }

            &:hover {
                background-color: #dc3545 !important;
                color: white !important;

                .dark & {
                    background-color: #dc3545 !important;
                    color: white !important;
                }

                svg {
                    color: white !important;
                }
            }
        }
    }
}

.selection-row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
}

.list-selection-row {
    height: 42px;
    padding: 0 24px;
    border-bottom: 1px solid #dee2e6;

    .dark & {
        border-bottom-color: $dark-border-color;
    }
}

.selected-count {
    white-space: nowrap;
    font-size: 0.9em;
    color: $primary;

    .dark & {
        color: $dark-font-color;
    }
}

.selection-controls {
    margin-top: 5px;
    display: flex;
    align-items: center;

    .d-flex {
        width: 100%;
    }

    .gap-2 {
        gap: 0.5rem;
    }

    .selected-count {
        margin-left: auto;
    }
}

@media (max-width: 975px) {
    .filter-row {
        flex-direction: column-reverse;
        align-items: stretch;
        gap: 8px;
    }

    .search-wrapper {
        width: 100% !important;
        max-width: 100% !important;
        margin-left: 0 !important;
        flex: 1 1 100%;
    }

    .filters-group {
        width: 100%;
    }
}

@media (max-width: 770px) {
    .list-header {
        margin-bottom: 10px;
        padding: 20px;
    }
}

.search-wrapper {
    display: flex;
    align-items: center;
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    max-width: 300px;
    margin-left: auto;
    order: 1;

    form {
        width: 100%;
    }
}

.search-icon {
    position: absolute;
    right: 10px;
    color: #c0c0c0;
    cursor: pointer;
    transition: all ease-in-out 0.1s;
    z-index: 1;

    &:hover {
        opacity: 0.5;
    }
}

.search-input {
    width: 100%;
    padding-right: 30px;
    transition: none !important;
}

.list-loading {
    padding: 10px 4px;
}

.skeleton-row {
    height: 48px;
    margin-bottom: 8px;
    border-radius: 8px;
    background: linear-gradient(90deg, rgba(128, 128, 128, 0.08), rgba(128, 128, 128, 0.18), rgba(128, 128, 128, 0.08));
    background-size: 200% 100%;
    animation: skeleton-shimmer 1.2s ease-in-out infinite;
}

@keyframes skeleton-shimmer {
    0% {
        background-position: 200% 0;
    }

    100% {
        background-position: -200% 0;
    }
}

.tags {
    margin-top: 4px;
    padding-left: 67px;
    display: flex;
    flex-wrap: wrap;
    gap: 0;
}

@media (max-width: 549px), (min-width: 770px) and (max-width: 1149px), (min-width: 1200px) and (max-width: 1499px) {
    .selection-controls {
        .selected-count {
            margin-left: 0;
            width: 100%;
            margin-top: 0.25rem;
        }
    }
}
</style>
