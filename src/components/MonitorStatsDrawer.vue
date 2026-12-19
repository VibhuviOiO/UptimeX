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
                >
                    <header class="stats-drawer-header">
                        <div class="stats-drawer-heading">
                            <div v-if="groupName" class="stats-drawer-group">{{ groupName }}</div>
                            <h2 class="stats-drawer-title">{{ monitor.name }}</h2>
                            <div class="stats-drawer-meta">
                                <span class="stats-drawer-status" :class="'is-' + status">
                                    {{ statusLabel }}
                                </span>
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
                        <section class="stats-drawer-heartbeat">
                            <h3 class="stats-drawer-section-title">{{ $t("Heartbeats") }}</h3>
                            <HeartbeatBar :key="monitor.id" :monitor-id="monitor.id" />
                        </section>

                        <section class="stats-drawer-grid">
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

                        <section class="stats-drawer-chart">
                            <PingChart :monitor-id="monitor.id" />
                        </section>
                    </div>
                </aside>
            </div>
        </Transition>
    </Teleport>
</template>

<script>
import { defineAsyncComponent } from "vue";
import HeartbeatBar from "./HeartbeatBar.vue";
import {
    formatPing,
    formatUptimePercent,
    getHoneycombStatus,
} from "../honeycomb-model";

const PingChart = defineAsyncComponent(() => import("./PingChart.vue"));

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
    },
    props: {
        /** Monitor whose stats should be shown. */
        monitor: {
            type: Object,
            default: null,
        },
    },
    emits: ["close"],
    computed: {
        lastBeat() {
            return this.monitor ? this.$root.lastHeartbeatList[this.monitor.id] : undefined;
        },
        status() {
            return getHoneycombStatus(this.monitor, this.lastBeat);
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
    },
    watch: {
        monitor: {
            immediate: true,
            handler(monitor) {
                if (monitor) {
                    this.$nextTick(() => this.$refs.closeButton?.focus());
                }
            },
        },
    },
    mounted() {
        window.addEventListener("keydown", this.handleKeydown);
    },
    beforeUnmount() {
        window.removeEventListener("keydown", this.handleKeydown);
    },
    methods: {
        handleKeydown(event) {
            if (event.key === "Escape" && this.monitor) {
                this.$emit("close");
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
    z-index: 1100;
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
    padding: 22px 24px 16px;
    border-bottom: 1px solid var(--sd-border);
    background: var(--sd-background);
}

.stats-drawer-heading {
    min-width: 0;
}

.stats-drawer-group {
    margin-bottom: 4px;
    color: var(--sd-muted);
    font-size: 0.78rem;
}

.stats-drawer-title {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1.25;
}

.stats-drawer-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
}

.stats-drawer-status {
    font-size: 0.78rem;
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
    color: var(--sd-muted);
    font-size: 0.78rem;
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

.stats-drawer-heartbeat,
.stats-drawer-chart {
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

.stats-drawer-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
}

.stats-drawer-stat {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border: 1px solid var(--sd-border);
    border-radius: 12px;
    background: var(--sd-panel);

    span {
        color: var(--sd-muted);
        font-size: 0.75rem;
    }

    strong {
        font-size: 0.95rem;
        font-variant-numeric: tabular-nums;
    }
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
