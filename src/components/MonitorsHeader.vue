<template>
    <div class="monitors-shared-header">
        <div class="honeycomb-header">
            <div class="honeycomb-heading">
                <router-link
                    :to="switchTo"
                    class="btn btn-outline-primary icon-button"
                    :title="switchTitle"
                    :aria-label="switchTitle"
                    :data-testid="switchTestId || undefined"
                >
                    <HoneycombIcon v-if="switchIcon === 'honeycomb'" />
                    <font-awesome-icon v-else :icon="switchIcon" />
                </router-link>
                <h1 class="honeycomb-title">{{ $t("MonitorsView") }}</h1>
            </div>

            <div class="honeycomb-controls">
                <label class="search-box">
                    <font-awesome-icon icon="search" aria-hidden="true" />
                    <input
                        :value="searchText"
                        type="search"
                        :placeholder="$t('Search...')"
                        :aria-label="$t('Search monitored sites')"
                        autocomplete="off"
                        data-testid="honeycomb-search"
                        @input="updateSearch"
                    />
                </label>

                <button
                    v-if="showSelect"
                    type="button"
                    class="btn btn-normal select-button"
                    :class="{ active: selectMode }"
                    :aria-pressed="selectMode"
                    data-testid="monitors-select-button"
                    @click="$emit('toggle-select')"
                >
                    {{ selectMode ? $t("Cancel") : $t("Select") }}
                </button>

                <button
                    type="button"
                    class="btn btn-normal import-button"
                    data-testid="honeycomb-bulk-import-button"
                    @click="$emit('open-import')"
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
                v-if="groupOptions.length > 0"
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
                class="monitors-tags-filter"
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
                    @click="$emit('update:selected-status', chip.status)"
                >
                    <span class="chip-dot" aria-hidden="true"></span>
                    <span class="chip-label">{{ $t(chip.labelKey) }}</span>
                    <span class="chip-count">{{ chip.count }}</span>
                </button>
            </div>
        </div>
    </div>
</template>

<script>
import HoneycombIcon from "./HoneycombIcon.vue";
import MonitorListFilterDropdown from "./MonitorListFilterDropdown.vue";
import Tag from "./Tag.vue";
import { HONEYCOMB_GROUP_COLORS } from "../honeycomb-groups";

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
    name: "MonitorsHeader",
    components: {
        HoneycombIcon,
        MonitorListFilterDropdown,
        Tag,
    },
    props: {
        searchText: {
            type: String,
            default: "",
        },
        selectedGroups: {
            type: Array,
            default: () => [],
        },
        selectedTags: {
            type: Array,
            default: () => [],
        },
        selectedStatus: {
            type: String,
            default: "all",
        },
        statusCounts: {
            type: Object,
            default: () => ({}),
        },
        switchIcon: {
            type: String,
            default: "list",
        },
        switchTo: {
            type: String,
            default: "/list",
        },
        switchLabel: {
            type: String,
            default: "",
        },
        switchTestId: {
            type: String,
            default: "",
        },
        /** Show the list selection toggle */
        showSelect: {
            type: Boolean,
            default: false,
        },
        /** Current list selection mode */
        selectMode: {
            type: Boolean,
            default: false,
        },
    },
    emits: [
        "update:search-text",
        "update:selected-groups",
        "update:selected-tags",
        "update:selected-status",
        "open-import",
        "toggle-select",
    ],
    data() {
        return {
            groupMenuOpen: false,
            tagsList: [],
        };
    },
    computed: {
        switchTitle() {
            return this.switchLabel || this.$t(this.switchIcon === "honeycomb" ? "MonitorsView" : "MonitorList");
        },
        serviceMonitors() {
            return Object.values(this.$root.monitorList).filter((monitor) => monitor.type !== "group");
        },
        allServiceCount() {
            return this.serviceMonitors.length;
        },
        groupOptions() {
            return Object.values(this.$root.monitorList)
                .filter((monitor) => monitor.type === "group")
                .sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? "")))
                .map((group, index) => ({
                    ...group,
                    color: HONEYCOMB_GROUP_COLORS[index % HONEYCOMB_GROUP_COLORS.length].color,
                    count: this.serviceMonitors.filter(
                        (monitor) => String(monitor.parent ?? "") === String(group.id)
                    ).length,
                }));
        },
        selectedGroupOptions() {
            return this.groupOptions.filter((group) =>
                this.selectedGroups.includes(String(group.id))
            );
        },
        statusChips() {
            return STATUS_FILTERS.map((filter) => ({
                ...filter,
                count: this.statusCounts[filter.status] ?? 0,
            }));
        },
    },
    mounted() {
        document.addEventListener("click", this.handleDocumentClick);
        this.loadTags();
    },
    beforeUnmount() {
        document.removeEventListener("click", this.handleDocumentClick);
    },
    methods: {
        updateSearch(event) {
            this.$emit("update:search-text", event.target.value);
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
            const next = [...this.selectedGroups];
            const index = next.indexOf(value);
            if (index >= 0) {
                next.splice(index, 1);
            } else {
                next.push(value);
            }
            this.$emit("update:selected-groups", next);
        },
        clearGroups() {
            this.$emit("update:selected-groups", []);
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
            const next = [...this.selectedTags];
            const index = next.indexOf(tagID);
            if (index >= 0) {
                next.splice(index, 1);
            } else {
                next.push(tagID);
            }
            this.$emit("update:selected-tags", next);
        },
        getTaggedMonitorCount(tag) {
            return this.serviceMonitors.filter((monitor) =>
                (monitor.tags ?? []).some((monitorTag) => String(monitorTag.tag_id) === String(tag.id))
            ).length;
        },
    },
};
</script>

<style lang="scss" scoped>
.monitors-shared-header {
    --hc-page-surface: #ffffff;
    --hc-page-border: rgba(15, 23, 42, 0.08);
    --hc-page-text: #0f172a;
    --hc-page-muted: #64748b;
    --hc-page-chip: rgba(15, 23, 42, 0.045);

    display: flow-root;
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

.select-button.active {
    border-color: #60a5fa;
    background: rgba(96, 165, 250, 0.12);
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

@media (max-width: 576px) {
    .honeycomb-controls {
        width: 100%;
    }

    .search-box {
        min-width: 0;
    }
}
</style>
