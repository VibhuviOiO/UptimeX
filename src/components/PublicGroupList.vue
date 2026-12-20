<template>
    <!-- Group List -->
    <Draggable v-model="$root.publicGroupList" :disabled="!editMode" item-key="id" :animation="100">
        <template #item="group">
            <div class="mb-5" data-testid="group">
                <!-- Group Title -->
                <h2 class="group-title">
                    <font-awesome-icon v-if="editMode && showGroupDrag" icon="arrows-alt-v" class="action drag me-3" />
                    <font-awesome-icon
                        v-if="editMode"
                        icon="times"
                        class="action remove me-3"
                        @click="removeGroup(group.index)"
                    />
                    <span class="collapse-toggle" @click="toggleGroup(group.element)">
                        <font-awesome-icon
                            icon="chevron-down"
                            class="chevron me-2"
                            :class="{ collapsed: isGroupCollapsed(group.element) }"
                        />
                    </span>
                    <Editable
                        v-model="group.element.name"
                        :contenteditable="editMode"
                        tag="span"
                        :class="{ 'collapse-toggle': !editMode }"
                        data-testid="group-name"
                        @click="!editMode && toggleGroup(group.element)"
                    />
                </h2>

                <div class="shadow-box monitor-list mt-4 position-relative">
                    <div
                        v-if="showHistory || groupStatus(group.element) !== undefined"
                        class="group-summary"
                        data-testid="group-summary"
                    >
                        <div class="group-summary-meta">
                            <Status
                                v-if="groupStatus(group.element) !== undefined"
                                :status="groupStatus(group.element)"
                            />
                            <span class="group-component-count">
                                {{ $t("components", group.element.monitorList.length) }}
                            </span>
                        </div>
                        <div v-if="showHistory" class="group-heartbeat" data-testid="group-heartbeat">
                            <HeartbeatBar
                                size="mid"
                                :monitor-id="group.element.id"
                                :heartbeat-list="groupHeartbeatList(group.element)"
                                :heartbeat-bar-days="heartbeatBarDays"
                            />
                        </div>
                    </div>

                    <transition name="slide-fade-up">
                        <div v-if="!isGroupCollapsed(group.element)">
                        <div v-if="group.element.monitorList.length === 0" class="text-center no-monitor-msg">
                            {{ $t("No Monitors") }}
                        </div>

                        <!-- Monitor List -->
                        <!-- animation is not working, no idea why -->
                        <Draggable
                            v-model="group.element.monitorList"
                            class="monitor-list"
                            group="same-group"
                            :disabled="!editMode"
                            :animation="100"
                            item-key="id"
                        >
                            <template #item="monitor">
                                <div class="item" data-testid="monitor">
                                    <div class="row">
                                        <div class="col-12 small-padding">
                                            <div class="info">
                                                <font-awesome-icon
                                                    v-if="editMode"
                                                    icon="arrows-alt-v"
                                                    class="action drag me-3"
                                                />
                                                <font-awesome-icon
                                                    v-if="editMode"
                                                    icon="times"
                                                    class="action remove me-3"
                                                    @click="removeMonitor(group.index, monitor.index)"
                                                />

                                                <font-awesome-icon
                                                    v-if="editMode"
                                                    icon="cog"
                                                    class="action me-3 ms-0"
                                                    :class="{ 'link-active': true, 'btn-link': true }"
                                                    data-testid="monitor-settings"
                                                    @click="$refs.monitorSettingDialog.show(group, monitor)"
                                                />
                                                <Status
                                                    v-if="showOnlyLastHeartbeat || !showHistory"
                                                    :status="statusOfLastHeartbeat(monitor.element.id)"
                                                />
                                                <Uptime
                                                    v-else
                                                    :monitor="monitor.element"
                                                    :type="String(heartbeatBarDays)"
                                                    :pill="true"
                                                />
                                                <a
                                                    v-if="showLink(monitor)"
                                                    :href="monitor.element.url"
                                                    class="item-name"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    data-testid="monitor-name"
                                                >
                                                    {{ monitor.element.name }}
                                                </a>
                                                <p v-else class="item-name" data-testid="monitor-name">
                                                    {{ monitor.element.name }}
                                                </p>
                                            </div>
                                            <div class="extra-info">
                                                <div
                                                    v-if="
                                                        showCertificateExpiry && monitor.element.certExpiryDaysRemaining
                                                    "
                                                >
                                                    <Tag
                                                        :item="{
                                                            name: $t('Cert Exp.'),
                                                            value: formattedCertExpiryMessage(monitor),
                                                            color: certExpiryColor(monitor),
                                                        }"
                                                        :size="'sm'"
                                                    />
                                                </div>
                                                <div v-if="showTags">
                                                    <Tag
                                                        v-for="tag in monitor.element.tags"
                                                        :key="tag"
                                                        :item="tag"
                                                        :size="'sm'"
                                                        data-testid="monitor-tag"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <div
                                            v-if="showHistory"
                                            :key="$root.userHeartbeatBar"
                                            class="col-12 monitor-heartbeat-row"
                                        >
                                            <HeartbeatBar
                                                size="mid"
                                                :monitor-id="monitor.element.id"
                                                :heartbeat-list="monitorHeartbeatList(monitor.element)"
                                                :heartbeat-bar-days="monitorHeartbeatBarDays(monitor.element)"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </template>
                        </Draggable>
                    </div>
                </transition>
            </div>
            </div>
        </template>
    </Draggable>
    <MonitorSettingDialog ref="monitorSettingDialog" />
</template>

<script>
import MonitorSettingDialog from "./MonitorSettingDialog.vue";
import Draggable from "vuedraggable";
import HeartbeatBar from "./HeartbeatBar.vue";
import Uptime from "./Uptime.vue";
import Tag from "./Tag.vue";
import Status from "./Status.vue";
import { aggregateGroupStatus, combineGroupHeartbeatBars } from "../status-page-group";

export default {
    components: {
        MonitorSettingDialog,
        Draggable,
        HeartbeatBar,
        Uptime,
        Tag,
        Status,
    },
    props: {
        /** Are we in edit mode? */
        editMode: {
            type: Boolean,
            required: true,
        },
        /** Should tags be shown? */
        showTags: {
            type: Boolean,
        },
        /** Should expiry be shown? */
        showCertificateExpiry: {
            type: Boolean,
        },
        /** Should only the last heartbeat be shown? */
        showOnlyLastHeartbeat: {
            type: Boolean,
        },
        /** Heartbeat bar range in days */
        heartbeatBarDays: {
            type: Number,
            default: 7,
        },
        /** Whether visitors may see the history */
        showHistory: {
            type: Boolean,
            default: true,
        },
        /** Aggregated heartbeat bars keyed by monitor ID */
        heartbeatBarList: {
            type: Object,
            default: null,
        },
    },
    data() {
        return {};
    },
    computed: {
        showGroupDrag() {
            return this.$root.publicGroupList.length >= 2;
        },
    },
    methods: {
        /**
         * Get a group history bar by combining its component bars.
         * @param {object} group Group
         * @returns {Array|null} Combined history bars, or null when history is hidden
         */
        groupHeartbeatList(group) {
            if (!this.showHistory) {
                return null;
            }
            return combineGroupHeartbeatBars(
                group.monitorList.map((monitor) => monitor.id),
                this.heartbeatBarList
            );
        },

        /**
         * Get the current group status from the latest component heartbeats.
         * @param {object} group Group
         * @returns {number|undefined} Worst component status
         */
        groupStatus(group) {
            return aggregateGroupStatus(
                group.monitorList.map((monitor) => this.statusOfLastHeartbeat(monitor.id))
            );
        },

        /**
         * Get the configured heartbeat range for a monitor. A monitor that
         * exists only in the editor has no aggregated list yet; show its raw
         * beats until the page is saved and reloaded.
         * @param {object} monitor Monitor
         * @returns {number} Days for the heartbeat bar
         */
        monitorHeartbeatBarDays(monitor) {
            if (
                !this.showHistory ||
                (this.heartbeatBarDays > 0 && this.heartbeatBarList && !(monitor.id in this.heartbeatBarList))
            ) {
                return 0;
            }
            return this.heartbeatBarDays;
        },

        /**
         * Get the aggregated heartbeat bars for a monitor.
         * @param {object} monitor Monitor
         * @returns {Array|null} Buckets, or null to use the raw beats
         */
        monitorHeartbeatList(monitor) {
            if (this.showHistory && Number(this.monitorHeartbeatBarDays(monitor)) > 0) {
                return this.heartbeatBarList?.[monitor.id] ?? null;
            }
            return null;
        },

        /**
         * Toggle collapsed state for a group
         * @param {object} group Group to toggle
         * @returns {void}
         */
        toggleGroup(group) {
            if (!this.$router) {
                return;
            }

            const groupId = this.getGroupIdentifier(group);
            const collapsed = this.getCollapsedList();
            const index = collapsed.indexOf(groupId);

            if (index >= 0) {
                collapsed.splice(index, 1);
            } else {
                collapsed.push(groupId);
            }

            const query = { ...this.$route.query };
            if (collapsed.length > 0) {
                query.collapse = collapsed;
            } else {
                delete query.collapse;
            }

            this.$router.push({ query }).catch(() => {});
        },

        /**
         * Check if a group is collapsed
         * @param {object} group Group to check
         * @returns {boolean} Whether the group is collapsed
         */
        isGroupCollapsed(group) {
            return this.getCollapsedList().includes(this.getGroupIdentifier(group));
        },

        /**
         * Get list of collapsed group identifiers from the query param.
         * Vue Router normalises repeated params (?collapse=1&collapse=2) into an array.
         * @returns {string[]} Collapsed group identifiers
         */
        getCollapsedList() {
            const raw = this.$route.query.collapse;
            if (!raw) {
                return [];
            }
            // Normalise to array: a single query param is a string, repeated params are already an array
            return [].concat(raw);
        },

        /**
         * Remove the specified group
         * @param {number} index Index of group to remove
         * @returns {void}
         */
        removeGroup(index) {
            this.$root.publicGroupList.splice(index, 1);
        },

        /**
         * Remove a monitor from a group
         * @param {number} groupIndex Index of group to remove monitor from
         * @param {number} index Index of monitor to remove
         * @returns {void}
         */
        removeMonitor(groupIndex, index) {
            this.$root.publicGroupList[groupIndex].monitorList.splice(index, 1);
        },

        /**
         * Should a link to the monitor be shown?
         * Attempts to guess if a link should be shown based upon if
         * sendUrl is set and if the URL is default or not.
         * @param {object} monitor Monitor to check
         * @param {boolean} ignoreSendUrl Should the presence of the sendUrl
         * property be ignored. This will only work in edit mode.
         * @returns {boolean} Should the link be shown
         */
        showLink(monitor, ignoreSendUrl = false) {
            // We must check if there are any elements in monitorList to
            // prevent undefined errors if it hasn't been loaded yet
            if (this.$parent.editMode && ignoreSendUrl && Object.keys(this.$root.monitorList).length) {
                return (
                    this.$root.monitorList[monitor.element.id].type === "http" ||
                    this.$root.monitorList[monitor.element.id].type === "keyword" ||
                    this.$root.monitorList[monitor.element.id].type === "json-query"
                );
            }
            return monitor.element.sendUrl && monitor.element.url && monitor.element.url !== "https://";
        },

        /**
         * Returns formatted certificate expiry or Bad cert message
         * @param {object} monitor Monitor to show expiry for
         * @returns {string} Certificate expiry message
         */
        formattedCertExpiryMessage(monitor) {
            if (monitor?.element?.validCert && monitor?.element?.certExpiryDaysRemaining) {
                return this.$t("days", monitor.element.certExpiryDaysRemaining);
            } else if (monitor?.element?.validCert === false) {
                return this.$t("noOrBadCertificate");
            } else {
                return this.$t("unknownDays");
            }
        },

        /**
         * Returns the status of the last heartbeat
         * @param {number} monitorId Id of the monitor to get status for
         * @returns {number} Status of the last heartbeat
         */
        statusOfLastHeartbeat(monitorId) {
            let heartbeats = this.$root.heartbeatList[monitorId] ?? [];
            let lastHeartbeat = heartbeats[heartbeats.length - 1];
            return lastHeartbeat?.status;
        },

        /**
         * Returns certificate expiry color based on days remaining
         * @param {object} monitor Monitor to show expiry for
         * @returns {string} Color for certificate expiry
         */
        certExpiryColor(monitor) {
            if (monitor?.element?.validCert && monitor.element.certExpiryDaysRemaining > 7) {
                return "#059669";
            }
            return "#DC2626";
        },

        /**
         * Get unique identifier for a group
         * @param {object} group object
         * @returns {string} group identifier
         */
        getGroupIdentifier(group) {
            if (group.id !== undefined && group.id !== null) {
                return group.id.toString();
            }
            return `group${this.$root.publicGroupList.indexOf(group)}`;
        },
    },
};
</script>

<style lang="scss" scoped>
/* eslint-disable vue-scoped-css/no-unused-selector -- classes come from parents or dynamic bindings */
@import "../assets/vars";

.extra-info {
    display: flex;
    margin-bottom: 0.5rem;
}

.extra-info > div > div:first-child {
    margin-left: 0 !important;
}

.no-monitor-msg {
    padding: 20px;
}

.monitor-list {
    min-height: 46px;
}

.item-name {
    padding-left: 5px;
    padding-right: 5px;
    margin: 0;
    display: inline-block;
}

.btn-link {
    color: #bbbbbb;
    margin-left: 5px;
}

.link-active {
    color: $primary;
}

.flip-list-move {
    transition: transform 0.5s;
}

.no-move {
    transition: transform 0s;
}

.drag {
    color: #bbb;
    cursor: grab;
}

.remove {
    color: $danger;
}

.group-title {
    span {
        display: inline-block;
        min-width: 15px;
    }
}

.group-summary {
    padding: 13px 15px 10px;
}

.group-summary-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
}

.group-component-count {
    color: $secondary-text;
    font-size: 12px;
}

.group-heartbeat {
    width: 100%;
}

.monitor-heartbeat-row {
    margin-top: 6px;
}

.collapse-toggle {
    cursor: pointer;
    padding: 2px;
}

.chevron {
    font-size: 0.8em;
    color: #bbb;
    transition: all 0.2s $easing-in;

    &.collapsed {
        transform: rotate(-90deg);
    }
}

.mobile {
    .item {
        padding: 13px 0 10px;
    }
}

.bg-maintenance {
    background-color: $maintenance;
}
</style>
