<template>
    <div class="monitor-table-section">
        <component
            :is="useDrawer ? 'a' : 'router-link'"
            :to="useDrawer ? undefined : monitorURL(monitor.id)"
            :href="useDrawer ? monitorURL(monitor.id) : undefined"
            class="table-row"
            :class="{
                'table-row-group': isGroup,
                'table-row-paused': !monitor.active,
                'table-row-collapsed': isGroup && isCollapsed,
            }"
            @click="handleRowClick"
        >
            <div class="table-cell name-cell" :style="depthPadding">
                <input
                    v-if="isSelectMode"
                    class="form-check-input table-select-input"
                    type="checkbox"
                    :data-testid="'monitor-select-' + monitor.id"
                    :aria-label="$t('Check/Uncheck')"
                    :checked="isGroup ? isGroupSelected(monitor) : isSelected(monitor.id)"
                    :indeterminate.prop="isGroup && isGroupIndeterminate(monitor)"
                    @click.stop="toggleRowSelection"
                />
                <span
                    v-if="hasChildren"
                    class="table-collapse"
                    data-testid="monitor-collapse"
                    @click.prevent.stop="changeCollapsed"
                >
                    <font-awesome-icon
                        icon="chevron-down"
                        class="animated"
                        :class="{ collapsed: isCollapsed }"
                    />
                </span>
                <span v-else class="table-collapse-spacer" aria-hidden="true"></span>
                <div class="name-content">
                    <div class="name-line">
                        <span class="monitor-name">{{ monitor.name }}</span>
                        <span class="monitor-type">{{ isGroup ? $t("Group") : monitor.type }}</span>
                    </div>
                    <div v-if="monitor.tags.length > 0" class="tags">
                        <Tag
                            v-for="tag in monitor.tags"
                            :key="tag.tag_id ?? tag.id"
                            :item="tag"
                            :size="'sm'"
                            :title="tag.name"
                        />
                    </div>
                </div>
            </div>

            <div class="table-cell status-cell">
                <span v-if="!monitor.active" class="table-status-paused">
                    <font-awesome-icon icon="pause" />
                    {{ $t("Paused") }}
                </span>
                <Status v-else :status="statusNumber" />
            </div>

            <div class="table-cell uptime-cell">
                <Uptime :monitor="monitor" type="24" :pill="true" />
            </div>

            <div class="table-cell ping-cell">{{ avgPing }}</div>

            <div class="table-cell heartbeat-cell">
                <HeartbeatBar size="small" :monitor-id="monitor.id" />
            </div>
        </component>

        <div v-if="!isCollapsed" class="table-children">
            <MonitorTableItem
                v-for="item in sortedChildMonitorList"
                :key="item.id"
                :monitor="item"
                :children-by-parent="childrenByParent"
                :isSelectMode="isSelectMode"
                :isSelected="isSelected"
                :select="select"
                :deselect="deselect"
                :isGroupSelected="isGroupSelected"
                :isGroupIndeterminate="isGroupIndeterminate"
                :toggleGroupSelection="toggleGroupSelection"
                :depth="depth + 1"
                :filter-func="filterFunc"
                :sort-func="sortFunc"
                :use-drawer="useDrawer"
                @monitor-select="$emit('monitor-select', $event)"
            />
        </div>
    </div>
</template>

<script>
import HeartbeatBar from "../components/HeartbeatBar.vue";
import Status from "../components/Status.vue";
import Tag from "../components/Tag.vue";
import Uptime from "../components/Uptime.vue";
import { formatPing } from "../honeycomb-model";
import { getMonitorRelativeURL } from "../util.ts";

export default {
    name: "MonitorTableItem",
    components: {
        HeartbeatBar,
        Status,
        Tag,
        Uptime,
    },
    props: {
        /** Parent id -> children index, shared by the whole list */
        childrenByParent: {
            type: Map,
            default: () => new Map(),
        },
        /** Monitor this row represents */
        monitor: {
            type: Object,
            default: null,
        },
        /** How many ancestor groups are above this row */
        depth: {
            type: Number,
            default: 0,
        },
        /** Function to filter child monitors */
        filterFunc: {
            type: Function,
            default: () => {},
        },
        /** Function to sort child monitors */
        sortFunc: {
            type: Function,
            default: () => {},
        },
        /** Open this monitor in the page-owned drawer instead of the details page */
        useDrawer: {
            type: Boolean,
            default: false,
        },
        /** If the user is in select mode */
        isSelectMode: {
            type: Boolean,
            default: false,
        },
        /** Callback to determine if monitor is selected */
        isSelected: {
            type: Function,
            default: () => {},
        },
        /** Callback fired when monitor is selected */
        select: {
            type: Function,
            default: () => {},
        },
        /** Callback fired when monitor is deselected */
        deselect: {
            type: Function,
            default: () => {},
        },
        /** Callback to determine if all services below a group are selected */
        isGroupSelected: {
            type: Function,
            default: () => false,
        },
        /** Callback to determine if some services below a group are selected */
        isGroupIndeterminate: {
            type: Function,
            default: () => false,
        },
        /** Callback to toggle all services below a group */
        toggleGroupSelection: {
            type: Function,
            default: () => {},
        },
    },
    emits: ["monitor-select"],
    data() {
        return {
            isCollapsed: true,
        };
    },
    computed: {
        sortedChildMonitorList() {
            let result = this.childrenByParent.get(this.monitor.id) ?? [];
            result = result.filter(this.filterFunc);
            result.sort(this.sortFunc);
            return result;
        },
        hasChildren() {
            return this.sortedChildMonitorList.length > 0;
        },
        isGroup() {
            return this.monitor.type === "group";
        },
        depthPadding() {
            return {
                paddingLeft: `${this.depth * 20}px`,
            };
        },
        statusNumber() {
            return this.$root.lastHeartbeatList[this.monitor.id]?.status ?? -1;
        },
        avgPing() {
            return formatPing(this.$root.avgPingList[this.monitor.id]);
        },
    },
    beforeMount() {
        // Always unfold if monitor is accessed directly.
        if (this.monitor.childrenIDs.includes(parseInt(this.$route.params.id))) {
            this.isCollapsed = false;
            return;
        }

        // Share the group collapse state with the card view.
        const storage = window.localStorage.getItem("monitorCollapsed");
        if (storage === null) {
            return;
        }
        const storageObject = JSON.parse(storage);
        if (storageObject[`monitor_${this.monitor.id}`] != null) {
            this.isCollapsed = storageObject[`monitor_${this.monitor.id}`];
        }
    },
    methods: {
        /**
         * Open the monitor drawer, or follow the link for modified clicks.
         * @param {MouseEvent} event Row click event
         * @returns {void}
         */
        handleRowClick(event) {
            if (!this.useDrawer) {
                return;
            }
            if (
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            ) {
                return;
            }
            event.preventDefault();
            this.$emit("monitor-select", this.monitor);
        },
        /**
         * Toggle this row's children and persist the shared collapse state.
         * @returns {void}
         */
        changeCollapsed() {
            this.isCollapsed = !this.isCollapsed;

            let storageObject = {};
            const storage = window.localStorage.getItem("monitorCollapsed");
            if (storage !== null) {
                storageObject = JSON.parse(storage);
            }
            storageObject[`monitor_${this.monitor.id}`] = this.isCollapsed;
            window.localStorage.setItem("monitorCollapsed", JSON.stringify(storageObject));
        },
        /**
         * Get URL of monitor.
         * @param {number} id Monitor id
         * @returns {string} Relative URL of monitor
         */
        monitorURL(id) {
            return getMonitorRelativeURL(id);
        },
        /**
         * Toggle selection for this monitor.
         * @returns {void}
         */
        toggleSelection() {
            if (this.isSelected(this.monitor.id)) {
                this.deselect(this.monitor.id);
            } else {
                this.select(this.monitor.id);
            }
        },
        /**
         * Toggle this row: services select themselves; groups cascade to services.
         * @returns {void}
         */
        toggleRowSelection() {
            if (this.isGroup) {
                this.toggleGroupSelection(this.monitor);
            } else {
                this.toggleSelection();
            }
        },
    },
};
</script>

<style lang="scss" scoped>
@import "../assets/vars.scss";

.monitor-table-section {
    min-width: 0;
}

.table-row {
    display: grid;
    grid-template-columns: var(
        --monitor-table-columns,
        minmax(200px, 2.4fr) 82px 80px 76px minmax(140px, 1.6fr)
    );
    align-items: center;
    gap: 12px;
    min-height: 50px;
    padding: 0 16px;
    border-bottom: 1px solid rgba(15, 23, 42, 0.06);
    color: inherit;
    text-decoration: none;
    cursor: pointer;
    transition: background 120ms ease;

    &:hover {
        background: rgba(15, 23, 42, 0.035);
        color: inherit;
    }

    &:focus-visible {
        outline: 2px solid $primary;
        outline-offset: -2px;
        background: rgba(15, 23, 42, 0.035);
    }

    .dark & {
        border-bottom-color: rgba(148, 163, 184, 0.1);

        &:hover {
            background: rgba(148, 163, 184, 0.08);
        }
    }
}

.table-row-group {
    min-height: 46px;
    background: rgba(15, 23, 42, 0.022);
    border-bottom-color: rgba(15, 23, 42, 0.08);

    &:hover {
        background: rgba(15, 23, 42, 0.055);
    }

    .monitor-name {
        font-weight: 600;
    }

    .dark & {
        background: rgba(148, 163, 184, 0.055);
        border-bottom-color: rgba(148, 163, 184, 0.12);

        &:hover {
            background: rgba(148, 163, 184, 0.1);
        }
    }
}

.table-row-paused {
    .name-cell,
    .uptime-cell,
    .ping-cell,
    .heartbeat-cell {
        opacity: 0.72;
    }
}

.table-cell {
    min-width: 0;
}

.name-cell {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-right: 12px;
}

.table-select-input {
    flex: 0 0 auto;
    margin: 0;
    cursor: pointer;
}

.name-content {
    min-width: 0;
    flex: 1 1 auto;
}

.name-line {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.monitor-name {
    overflow: hidden;
    color: inherit;
    font-size: 0.88rem;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.monitor-type {
    flex: 0 0 auto;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(100, 116, 139, 0.12);
    color: #64748b;
    font-size: 0.64rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;

    .dark & {
        background: rgba(148, 163, 184, 0.14);
        color: #94a3b8;
    }
}

.tags {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 3px;
}

.table-collapse,
.table-collapse-spacer {
    display: inline-flex;
    flex: 0 0 24px;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
}

.table-collapse {
    border-radius: 50%;
    color: #64748b;
    cursor: pointer;
    transition:
        background 120ms ease,
        color 120ms ease;

    &:hover {
        background: rgba(100, 116, 139, 0.12);
        color: #0f172a;
    }

    .dark & {
        color: #94a3b8;

        &:hover {
            background: rgba(148, 163, 184, 0.14);
            color: #e6edf3;
        }
    }
}

.collapsed {
    transform: rotate(-90deg);
}

.animated {
    transition: all 0.2s $easing-in;
}

.status-cell {
    display: flex;
    align-items: center;
    justify-content: flex-start;
}

.table-status-paused {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0.25rem 0.5rem;
    border-radius: 999px;
    background: #e2e8f0;
    color: #475569;
    font-size: 0.75rem;
    font-weight: 600;

    .dark & {
        background: #334155;
        color: #cbd5e1;
    }
}

.uptime-cell {
    display: flex;
    align-items: center;
}

.ping-cell {
    color: #64748b;
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    .dark & {
        color: #94a3b8;
    }
}

.heartbeat-cell {
    overflow: hidden;
}
</style>
