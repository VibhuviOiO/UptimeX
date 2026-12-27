<template>
    <Teleport to="body">
        <Transition name="stats-drawer">
            <div v-if="monitor" class="stats-drawer-layer">
                <div class="stats-drawer-backdrop" aria-hidden="true" @click="$emit('close')"></div>
                <aside
                    class="stats-drawer"
                    role="dialog"
                    aria-modal="true"
                    :aria-label="monitor.name"
                    tabindex="-1"
                    data-testid="honeycomb-stats-drawer"
                    :data-monitor-id="monitor.id"
                >
                    <header class="stats-drawer-header">
                        <div class="stats-drawer-identity">
                            <div class="stats-drawer-identity-row">
                                <h2 class="stats-drawer-title">
                                    {{ monitor.name }}
                                    <span class="stats-drawer-id">#{{ monitor.id }}</span>
                                </h2>
                                <span class="stats-drawer-status" :class="'is-' + status">
                                    {{ statusLabel }}
                                </span>
                            </div>
                            <div class="stats-drawer-identity-row stats-drawer-identity-meta">
                                <div class="stats-drawer-identity-source">
                                    <span v-if="groupName" class="stats-drawer-group">
                                        {{ groupName }}
                                    </span>
                                    <span
                                        v-if="groupName && targetText"
                                        class="stats-drawer-separator"
                                        aria-hidden="true"
                                    >
                                        ·
                                    </span>
                                    <span v-if="targetText" class="stats-drawer-target">
                                        <a
                                            v-if="targetHref"
                                            :href="targetHref"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            {{ targetText }}
                                        </a>
                                        <span v-else>{{ targetText }}</span>
                                    </span>
                                </div>
                                <span v-if="monitor.interval" class="stats-drawer-interval">
                                    {{ $t("checkEverySecond", [monitor.interval]) }}
                                </span>
                            </div>
                        </div>
                        <button
                            ref="closeButton"
                            type="button"
                            class="stats-drawer-close"
                            :aria-label="$t('Close')"
                            @click="$emit('close')"
                        >
                            <font-awesome-icon icon="times" />
                        </button>
                    </header>

                    <div class="stats-drawer-body">
                        <section class="stats-drawer-overview">
                            <div v-if="$root.canEditMonitoring" class="stats-drawer-actions">
                                <button
                                    v-if="active"
                                    type="button"
                                    class="btn btn-normal btn-sm"
                                    @click="pauseDialog"
                                >
                                    <font-awesome-icon icon="pause" />
                                    {{ $t("Pause") }}
                                </button>
                                <button
                                    v-else
                                    type="button"
                                    class="btn btn-primary btn-sm"
                                    :disabled="!fullMonitor"
                                    @click="resumeMonitor"
                                >
                                    <font-awesome-icon icon="play" />
                                    {{ $t("Resume") }}
                                </button>
                                <router-link :to="'/edit/' + monitor.id" class="btn btn-normal btn-sm">
                                    <font-awesome-icon icon="edit" />
                                    {{ $t("Edit") }}
                                </router-link>
                                <router-link :to="'/clone/' + monitor.id" class="btn btn-normal btn-sm">
                                    <font-awesome-icon icon="clone" />
                                    {{ $t("Clone") }}
                                </router-link>
                                <button
                                    type="button"
                                    class="btn btn-normal btn-sm text-danger"
                                    @click="deleteDialog"
                                >
                                    <font-awesome-icon icon="trash" />
                                    {{ $t("Delete") }}
                                </button>
                            </div>
                            <p v-if="description" class="stats-drawer-description">{{ description }}</p>
                            <div v-if="tags.length" class="stats-drawer-tags">
                                <Tag
                                    v-for="tag in tags"
                                    :key="tag.id ?? tag.name"
                                    :item="tag"
                                    size="sm"
                                    :scrollable="true"
                                    :constrained="true"
                                />
                            </div>
                        </section>

                        <section class="stats-drawer-grid" data-testid="stats-drawer-kpis">
                            <div class="stats-drawer-stat">
                                <span>{{ $t("Current") }} {{ pingLabel }}</span>
                                <strong>{{ currentPing }}</strong>
                            </div>
                            <div class="stats-drawer-stat">
                                <span>{{ avgPingLabel }} ({{ $t("hours", 24) }})</span>
                                <strong>{{ ping }}</strong>
                            </div>
                            <div class="stats-drawer-stat">
                                <span>{{ $t("Uptime") }} ({{ $t("hours", 24) }})</span>
                                <strong>{{ uptime }}</strong>
                            </div>
                            <div class="stats-drawer-stat">
                                <span>{{ $t("Uptime") }} ({{ $t("days", 30) }})</span>
                                <strong>{{ uptime30d }}</strong>
                            </div>
                            <div class="stats-drawer-stat">
                                <span>{{ $t("Uptime") }} ({{ $t("years", 1) }})</span>
                                <strong>{{ uptime1y }}</strong>
                            </div>
                            <div v-if="tlsInfo" class="stats-drawer-stat">
                                <span>{{ $t("Cert Exp.") }}</span>
                                <strong>{{ $t("days", tlsInfo.certInfo.daysRemaining) }}</strong>
                            </div>
                            <div v-if="domainInfo" class="stats-drawer-stat">
                                <span>{{ $t("labelDomainExpiry") }}</span>
                                <strong>{{ $t("days", domainInfo.daysRemaining) }}</strong>
                            </div>
                        </section>

                        <section class="stats-drawer-history">
                            <div class="stats-drawer-history-head">
                                <div>
                                    <h3 class="stats-drawer-section-title">{{ $t("History") }}</h3>
                                    <p class="stats-drawer-history-caption">
                                        {{ $t("heartbeatRangeDescription") }}
                                    </p>
                                </div>
                                <select
                                    v-model="heartbeatRange"
                                    class="form-select form-select-sm stats-drawer-range-select"
                                    data-testid="stats-drawer-history-range"
                                    :aria-label="$t('History')"
                                >
                                    <option
                                        v-for="option in heartbeatRanges"
                                        :key="option.value"
                                        :value="option.value"
                                    >
                                        {{ option.label }}
                                    </option>
                                </select>
                            </div>

                            <div class="stats-drawer-graphs">
                                <section
                                    class="stats-drawer-graph"
                                    data-testid="stats-drawer-heartbeat-graph"
                                    :data-range="heartbeatRange"
                                >
                                    <div class="stats-drawer-graph-head">
                                        <h4 class="stats-drawer-graph-title">{{ $t("Heartbeats") }}</h4>
                                        <div class="stats-drawer-legend">
                                            <span class="stats-drawer-legend-item">
                                                <i class="stats-drawer-legend-dot is-up"></i>
                                                {{ $t("Up") }}
                                            </span>
                                            <span class="stats-drawer-legend-item">
                                                <i class="stats-drawer-legend-dot is-down"></i>
                                                {{ $t("Down") }}
                                            </span>
                                            <span class="stats-drawer-legend-item">
                                                <i class="stats-drawer-legend-dot is-maintenance"></i>
                                                {{ $t("Maintenance") }}
                                            </span>
                                            <span class="stats-drawer-legend-item">
                                                <i class="stats-drawer-legend-dot is-empty"></i>
                                                {{ $t("No Data") }}
                                            </span>
                                        </div>
                                    </div>
                                    <HeartbeatBar
                                        v-if="heartbeatRange === 'auto'"
                                        :key="monitor.id + '-auto'"
                                        :monitor-id="monitor.id"
                                        density="compact"
                                    />
                                    <HeartbeatBar
                                        v-else-if="!heartbeatRangeLoading"
                                        :key="monitor.id + '-' + heartbeatRange"
                                        :monitor-id="monitor.id"
                                        :heartbeat-list="heartbeatRangeBeats"
                                        :heartbeat-bar-days="heartbeatRangeDays"
                                        density="compact"
                                    />
                                    <div v-else class="stats-drawer-range-loading">
                                        <font-awesome-icon icon="spinner" spin />
                                    </div>
                                </section>

                                <section
                                    class="stats-drawer-graph"
                                    data-testid="stats-drawer-ping-graph"
                                    :data-range="heartbeatRange"
                                >
                                    <div class="stats-drawer-graph-head">
                                        <h4 class="stats-drawer-graph-title">
                                            {{ pingLabel }} {{ $t("History") }}
                                        </h4>
                                        <span class="stats-drawer-range-label">
                                            {{ heartbeatRangeLabel }}
                                        </span>
                                    </div>
                                    <PingChart
                                        :monitor-id="monitor.id"
                                        :period-hours="selectedChartPeriodHours"
                                        :show-period-select="false"
                                    />
                                </section>
                            </div>
                        </section>

                        <section class="stats-drawer-events">
                            <h3 class="stats-drawer-section-title">{{ $t("Events") }}</h3>
                            <div v-if="eventsLoading" class="stats-drawer-event-empty">
                                <font-awesome-icon icon="spinner" spin />
                                {{ $t("Loading...") }}
                            </div>
                            <p v-else-if="recentEvents.length === 0" class="stats-drawer-event-empty">
                                {{ $t("No important events") }}
                            </p>
                            <div v-else class="stats-drawer-event-list">
                                <div
                                    v-for="(beat, index) in recentEvents"
                                    :key="beat.id ?? index"
                                    class="stats-drawer-event"
                                >
                                    <Status :status="beat.status" />
                                    <div class="stats-drawer-event-body">
                                        <div class="stats-drawer-event-message">{{ beat.msg || "—" }}</div>
                                        <Datetime :value="beat.time" />
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                </aside>
            </div>
        </Transition>
    </Teleport>
    <Confirm ref="confirmPause" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="pauseMonitor">
        {{ $t("pauseMonitorMsg") }}
    </Confirm>
    <Confirm
        ref="confirmDelete"
        btn-style="btn-danger"
        :yes-text="$t('Yes')"
        :no-text="$t('No')"
        @yes="deleteMonitor"
    >
        <div v-if="monitor && monitor.type === 'group'">
            <div>{{ $t("deleteGroupMsg") }}</div>
            <div v-if="hasChildren" class="form-check">
                <input
                    id="honeycomb-delete-children-checkbox"
                    v-model="deleteChildrenMonitors"
                    class="form-check-input"
                    type="checkbox"
                />
                <label class="form-check-label" for="honeycomb-delete-children-checkbox">
                    {{ $t("deleteChildrenMonitors", childrenCount) }}
                </label>
            </div>
        </div>
        <div v-else>
            {{ $t("deleteMonitorMsg") }}
        </div>
    </Confirm>
</template>

<script>
import { defineAsyncComponent } from "vue";
import HeartbeatBar from "./HeartbeatBar.vue";
import Status from "./Status.vue";
import Datetime from "./Datetime.vue";
import Confirm from "./Confirm.vue";
import Tag from "./Tag.vue";
import {
    buildHeartbeatRangeBuckets,
    getHeartbeatRange,
    HEARTBEAT_RANGES,
} from "../heartbeat-range";
import {
    formatPing,
    formatUptimePercent,
    getHoneycombStatus,
} from "../honeycomb-model";

const PingChart = defineAsyncComponent(() => import("./PingChart.vue"));
const HEARTBEAT_RANGE_STORAGE_KEY = "honeycomb.heartbeatRange";
const STATS_CHART_RANGES = HEARTBEAT_RANGES;
const DEFAULT_STATS_CHART_RANGE = "auto";

/**
 * Read the saved heartbeat range from browser-local storage.
 * @returns {string} Saved range option, or auto when nothing valid is stored
 */
function readStoredHeartbeatRange() {
    try {
        const stored = localStorage.getItem(HEARTBEAT_RANGE_STORAGE_KEY);
        if (stored && STATS_CHART_RANGES.some((option) => option.value === stored)) {
            return stored;
        }
    } catch {
        // Storage may be unavailable in private browsing.
    }
    return DEFAULT_STATS_CHART_RANGE;
}

const STATUS_LABELS = {
    up: "Up",
    down: "Down",
    pending: "Pending",
    maintenance: "Maintenance",
    paused: "Paused",
    unknown: "Unknown",
};

export default {
    name: "MonitorStatsDrawer",
    components: {
        HeartbeatBar,
        PingChart,
        Status,
        Datetime,
        Confirm,
        Tag,
    },
    props: {
        /** Monitor whose stats should be shown. */
        monitor: {
            type: Object,
            default: null,
        },
    },
    emits: ["close"],
    data() {
        return {
            fullMonitor: null,
            recentEvents: [],
            eventsLoading: false,
            heartbeatRange: readStoredHeartbeatRange(),
            heartbeatRangeBeats: [],
            heartbeatRangeLoading: false,
            heartbeatRangeRequest: 0,
            deleteChildrenMonitors: false,
            activeOverride: null,
        };
    },
    computed: {
        lastBeat() {
            return this.monitor ? this.$root.lastHeartbeatList[this.monitor.id] : undefined;
        },
        status() {
            const base = this.fullMonitor ?? this.monitor;
            if (!base) {
                return "unknown";
            }
            return getHoneycombStatus(
                {
                    ...base,
                    active: this.activeOverride ?? base.active,
                },
                this.lastBeat
            );
        },
        statusLabel() {
            return this.$t(STATUS_LABELS[this.status] ?? STATUS_LABELS.unknown);
        },
        uptime() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor?.id}_24`]);
        },
        uptime30d() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor?.id}_720`]);
        },
        uptime1y() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor?.id}_1y`]);
        },
        ping() {
            return formatPing(this.$root.avgPingList[this.monitor?.id]);
        },
        currentPing() {
            return formatPing(this.lastBeat?.ping);
        },
        pingMetric() {
            return ["http", "keyword", "json-query"].includes(this.monitor?.type) ? "Response" : "Ping";
        },
        pingLabel() {
            return this.$t(this.pingMetric);
        },
        avgPingLabel() {
            return this.$t(`Avg. ${this.pingMetric}`);
        },
        groupName() {
            if (!this.monitor?.parent) {
                return "";
            }
            return this.$root.monitorList[this.monitor.parent]?.name ?? "";
        },
        tlsInfo() {
            const info = this.monitor ? this.$root.tlsInfoList[this.monitor.id] : null;
            return info?.certInfo ? info : null;
        },
        domainInfo() {
            return this.monitor ? this.$root.domainInfoList[this.monitor.id] ?? null : null;
        },
        targetText() {
            const monitor = this.fullMonitor;
            if (!monitor) {
                return "";
            }
            if (
                monitor.url &&
                ["http", "keyword", "json-query", "real-browser", "websocket-upgrade"].includes(monitor.type)
            ) {
                return this.filterPassword(monitor.url);
            }
            if (monitor.type === "port") {
                return `TCP ${monitor.hostname}:${monitor.port}`;
            }
            if (monitor.type === "ping") {
                return `Ping ${monitor.hostname}`;
            }
            if (monitor.type === "dns") {
                return `[${monitor.dns_resolve_type}] ${monitor.hostname}`;
            }
            if (monitor.type === "globalping") {
                return monitor.url || monitor.hostname || "";
            }
            return monitor.hostname || monitor.url || monitor.type;
        },
        targetHref() {
            const monitor = this.fullMonitor;
            if (
                monitor?.url &&
                ["http", "keyword", "json-query", "real-browser", "websocket-upgrade"].includes(
                    monitor.type
                )
            ) {
                return monitor.url;
            }
            return "";
        },
        heartbeatRanges() {
            return STATS_CHART_RANGES;
        },
        selectedHeartbeatRange() {
            return getHeartbeatRange(this.heartbeatRange);
        },
        heartbeatRangeLabel() {
            return this.selectedHeartbeatRange.label;
        },
        selectedChartPeriodHours() {
            return this.selectedHeartbeatRange.periodHours;
        },
        heartbeatRangeDays() {
            return this.selectedHeartbeatRange.days;
        },
        active() {
            return this.activeOverride ?? this.fullMonitor?.active ?? this.monitor?.active ?? true;
        },
        description() {
            return this.fullMonitor?.description ?? this.monitor?.description ?? "";
        },
        tags() {
            return this.fullMonitor?.tags ?? this.monitor?.tags ?? [];
        },
        childrenCount() {
            if (!this.monitor || this.monitor.type !== "group") {
                return 0;
            }
            return Object.values(this.$root.monitorList).filter(
                (child) => child.parent === this.monitor.id
            ).length;
        },
        hasChildren() {
            return this.childrenCount > 0;
        },
    },
    watch: {
        monitor: {
            immediate: true,
            handler(monitor) {
                this.fullMonitor = null;
                this.recentEvents = [];
                this.eventsLoading = false;
                this.activeOverride = null;
                this.heartbeatRangeBeats = [];
                this.heartbeatRangeLoading = false;
                this.heartbeatRangeRequest++;
                if (monitor) {
                    this.$nextTick(() => this.$refs.closeButton?.focus());
                    this.loadMonitor(monitor.id);
                    this.loadHeartbeatRange(monitor.id);
                }
            },
        },
        heartbeatRange(value) {
            try {
                localStorage.setItem(HEARTBEAT_RANGE_STORAGE_KEY, value);
            } catch {
                // Storage may be unavailable in private browsing.
            }
            if (this.monitor) {
                this.loadHeartbeatRange(this.monitor.id);
            }
        },
    },
    mounted() {
        window.addEventListener("keydown", this.handleKeydown);
        this.$root.emitter.on("newImportantHeartbeat", this.onNewImportantHeartbeat);
    },
    beforeUnmount() {
        window.removeEventListener("keydown", this.handleKeydown);
        this.$root.emitter.off("newImportantHeartbeat", this.onNewImportantHeartbeat);
    },
    methods: {
        handleKeydown(event) {
            if (event.key === "Escape" && this.monitor) {
                this.$emit("close");
            }
        },
        setActive(active) {
            if (this.fullMonitor) {
                this.fullMonitor.active = active;
            }
            this.activeOverride = active;
        },
        pauseDialog() {
            this.$refs.confirmPause?.show();
        },
        pauseMonitor() {
            this.$root.getSocket().emit("pauseMonitor", this.monitor.id, (res) => {
                if (res.ok) {
                    this.setActive(false);
                }
                this.$root.toastRes(res);
            });
        },
        resumeMonitor() {
            this.$root.getSocket().emit("resumeMonitor", this.monitor.id, (res) => {
                if (res.ok) {
                    this.setActive(true);
                }
                this.$root.toastRes(res);
            });
        },
        deleteDialog() {
            this.$refs.confirmDelete?.show();
        },
        deleteMonitor() {
            this.$root.deleteMonitor(this.monitor.id, this.deleteChildrenMonitors, (res) => {
                this.$root.toastRes(res);
                if (res.ok) {
                    this.$emit("close");
                }
            });
        },
        loadMonitor(id) {
            const socket = this.$root.getSocket();
            if (!socket) {
                return;
            }
            this.eventsLoading = true;
            socket.emit("getMonitor", id, (res) => {
                if (res.ok && this.monitor?.id === id) {
                    this.fullMonitor = res.monitor;
                }
            });
            socket.emit("monitorImportantHeartbeatListPaged", id, 0, 6, (res) => {
                if (this.monitor?.id === id) {
                    this.eventsLoading = false;
                    this.recentEvents = res.ok ? res.data : [];
                }
            });
        },
        onNewImportantHeartbeat(beat) {
            if (!this.monitor || beat.monitorID !== this.monitor.id) {
                return;
            }
            this.recentEvents = [
                beat,
                ...this.recentEvents.filter(
                    (event) =>
                        `${event.monitorID}-${event.time}-${event.status}-${event.msg ?? ""}` !==
                        `${beat.monitorID}-${beat.time}-${beat.status}-${beat.msg ?? ""}`
                ),
            ].slice(0, 6);
        },
        heartbeatSegmentCount() {
            const drawerWidth = Math.min(760, window.innerWidth);
            const contentWidth = Math.max(120, drawerWidth - 76);
            // Each compact beat is 6px wide with 1px of hover padding per side.
            return Math.max(6, Math.min(96, Math.floor(contentWidth / 8)));
        },
        loadHeartbeatRange(monitorID) {
            const option = getHeartbeatRange(this.heartbeatRange);
            const request = ++this.heartbeatRangeRequest;
            this.heartbeatRangeBeats = [];
            if (option.value === "auto") {
                this.heartbeatRangeLoading = false;
                return;
            }
            this.heartbeatRangeLoading = true;
            this.$root.getMonitorChartData(monitorID, option.periodHours, (res) => {
                if (request !== this.heartbeatRangeRequest || this.monitor?.id !== monitorID) {
                    return;
                }
                this.heartbeatRangeLoading = false;
                this.heartbeatRangeBeats = res.ok
                    ? buildHeartbeatRangeBuckets(
                          res.data,
                          option.periodHours,
                          this.heartbeatSegmentCount(),
                          Math.floor(Date.now() / 1000)
                      ).map((bucket) => {
                          if (bucket.status === null) {
                              return 0;
                          }
                          return {
                              time: bucket.time,
                              status: bucket.status,
                              msg: `${bucket.up} ${this.$t("Up")}, ${bucket.down} ${this.$t("Down")}`,
                          };
                      })
                    : [];
            });
        },
        filterPassword(urlString) {
            try {
                const parsedUrl = new URL(urlString);
                if (parsedUrl.password !== "") {
                    parsedUrl.password = "******";
                }
                return parsedUrl.toString();
            } catch {
                return urlString.replaceAll(/Password=(.+);/gi, "Password=******;");
            }
        },
    },
};
</script>

<style lang="scss" scoped>
.stats-drawer-layer {
    --sd-background: #ffffff;
    --sd-panel: #f8fafc;
    --sd-text: #0f172a;
    --sd-muted: #64748b;
    --sd-border: rgba(15, 23, 42, 0.1);

    position: fixed;
    inset: 0;
    z-index: 1040;
    display: flex;
    justify-content: flex-end;

    .dark & {
        --sd-background: #111821;
        --sd-panel: #0b1017;
        --sd-text: #e6edf3;
        --sd-muted: #8b98a5;
        --sd-border: rgba(148, 163, 184, 0.16);
    }
}

.stats-drawer-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 23, 42, 0.42);
}

.stats-drawer {
    position: relative;
    display: flex;
    flex-direction: column;
    width: min(760px, 100vw);
    height: 100%;
    overflow-y: auto;
    border-left: 1px solid var(--sd-border);
    background: var(--sd-background);
    box-shadow: -20px 0 60px rgba(15, 23, 42, 0.24);
    color: var(--sd-text);
}

.stats-drawer-header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 24px 14px;
    border-bottom: 1px solid var(--sd-border);
    background: var(--sd-background);
}

.stats-drawer-identity {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
}

.stats-drawer-identity-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
}

.stats-drawer-identity-meta {
    align-items: center;
}

.stats-drawer-identity-source {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
}

.stats-drawer-group {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--sd-muted);
    font-size: 0.82rem;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.stats-drawer-separator {
    flex: 0 0 auto;
    color: var(--sd-muted);
    font-size: 0.82rem;
}

.stats-drawer-title {
    flex: 1 1 auto;
    margin: 0;
    min-width: 0;
    overflow: hidden;
    font-size: 1.6rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.stats-drawer-id {
    color: var(--sd-muted);
    font-size: 0.72rem;
    font-weight: 500;
}

.stats-drawer-target {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--sd-muted);
    font-size: 0.82rem;
    text-overflow: ellipsis;
    white-space: nowrap;

    a {
        color: inherit;
    }
}

.stats-drawer-status {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    padding: 3px 11px;
    border: 1px solid var(--sd-border);
    border-radius: 999px;
    background: var(--sd-panel);
    font-size: 0.86rem;
    font-weight: 700;
    text-transform: capitalize;

    &.is-up {
        color: #15803d;
    }

    &.is-down {
        color: #b91c1c;
    }

    &.is-pending {
        color: #b45309;
    }

    &.is-maintenance {
        color: #1d4ed8;
    }

    &.is-paused {
        color: #4b5563;
    }

    &.is-unknown {
        color: #475569;
    }

    .dark & {
        &.is-up {
            color: #4ade80;
        }

        &.is-down {
            color: #f87171;
        }

        &.is-pending {
            color: #fbbf24;
        }

        &.is-maintenance {
            color: #60a5fa;
        }

        &.is-paused,
        &.is-unknown {
            color: #cbd5e1;
        }
    }
}

.stats-drawer-interval {
    flex: 0 0 auto;
    margin-left: auto;
    color: var(--sd-muted);
    font-size: 0.82rem;
    white-space: nowrap;
}

.stats-drawer-close {
    flex: 0 0 auto;
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-size: 1rem;

    &:hover,
    &:focus-visible {
        background: var(--sd-panel);
    }
}

.stats-drawer-body {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 20px 24px 32px;
}

.stats-drawer-overview {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.stats-drawer-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    .btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }
}

.stats-drawer-description {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}

.stats-drawer-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.stats-drawer-history,
.stats-drawer-events {
    padding: 14px;
    border: 1px solid var(--sd-border);
    border-radius: 14px;
    background: var(--sd-panel);
}

.stats-drawer-section-title {
    margin: 0 0 10px;
    color: var(--sd-muted);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

.stats-drawer-history-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 10px;

    .stats-drawer-section-title {
        margin: 0;
    }
}

.stats-drawer-history-caption {
    margin: 3px 0 0;
    color: var(--sd-muted);
    font-size: 0.72rem;
}

.stats-drawer-graphs {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.stats-drawer-graph {
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--sd-border);
    border-radius: 12px;
    background: var(--sd-background);
}

.stats-drawer-graph-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 8px;
}

.stats-drawer-graph-title {
    margin: 0;
    color: var(--sd-text);
    font-size: 0.78rem;
    font-weight: 700;
}

.stats-drawer-range-label {
    color: var(--sd-muted);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
}

.stats-drawer-legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 10px;
    color: var(--sd-muted);
    font-size: 0.68rem;
}

.stats-drawer-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
}

.stats-drawer-legend-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--sd-muted);

    &.is-up {
        background: #4abf74;
    }

    &.is-down {
        background: #e05b66;
    }

    &.is-maintenance {
        background: #5b7cfa;
    }

    &.is-empty {
        background: #94a3b8;
    }
}

.stats-drawer-range-select {
    width: auto;
    min-width: 72px;
    padding: 2px 26px 2px 8px;
    border-color: var(--sd-border);
    background-color: var(--sd-background);
    color: var(--sd-text);
    font-size: 0.75rem;
}

.stats-drawer-range-loading {
    margin-top: 8px;
    color: var(--sd-muted);
    text-align: center;
}

.stats-drawer-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
    gap: 8px;
}

.stats-drawer-stat {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding: 8px 9px;
    border: 1px solid var(--sd-border);
    border-radius: 10px;
    background: var(--sd-panel);

    span {
        color: var(--sd-muted);
        font-size: 0.66rem;
        line-height: 1.25;
    }

    strong {
        font-size: 0.88rem;
        font-variant-numeric: tabular-nums;
    }
}

.stats-drawer-event-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.stats-drawer-event {
    display: flex;
    align-items: flex-start;
    gap: 10px;
}

.stats-drawer-event + .stats-drawer-event {
    padding-top: 10px;
    border-top: 1px solid var(--sd-border);
}

.stats-drawer-event-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.stats-drawer-event-message {
    overflow-wrap: anywhere;
    font-size: 0.8rem;
}

.stats-drawer-event-empty {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.8rem;
}

.stats-drawer-enter-active,
.stats-drawer-leave-active {
    transition: opacity 180ms ease;
}

.stats-drawer-enter-from,
.stats-drawer-leave-to {
    opacity: 0;
}

.stats-drawer-enter-active .stats-drawer,
.stats-drawer-leave-active .stats-drawer {
    transition: transform 220ms ease;
}

.stats-drawer-enter-from .stats-drawer,
.stats-drawer-leave-to .stats-drawer {
    transform: translateX(100%);
}
</style>
