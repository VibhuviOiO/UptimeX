<template>
    <Teleport to="body">
        <div
            v-if="tile"
            ref="tooltip"
            class="hex-tooltip"
            :class="['is-' + status, { 'is-below': below }]"
            :style="tooltipStyle"
            role="tooltip"
            data-testid="honeycomb-tooltip"
            @mouseenter="$emit('keep')"
            @mouseleave="$emit('request-close')"
            @keydown.esc="$emit('close')"
        >
            <div class="hex-tooltip-heading">
                <span class="hex-tooltip-name">{{ monitor.name }}</span>
                <strong class="hex-tooltip-status">{{ statusLabel }}</strong>
            </div>
            <div v-if="groupName" class="hex-tooltip-group">{{ groupName }}</div>
            <div class="hex-tooltip-beats">
                <HeartbeatBar :key="monitor.id" :monitor-id="monitor.id" size="small" />
            </div>
            <div class="hex-tooltip-stats">
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ $t("Current") }} {{ pingLabel }}</span>
                    <strong class="hex-tooltip-value">{{ currentPing }}</strong>
                </div>
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ avgPingLabel }} ({{ $t("hours", 24) }})</span>
                    <strong class="hex-tooltip-value">{{ ping }}</strong>
                </div>
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ $t("Uptime") }} ({{ $t("hours", 24) }})</span>
                    <strong class="hex-tooltip-value">{{ uptime }}</strong>
                </div>
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ $t("Uptime") }} ({{ $t("days", 30) }})</span>
                    <strong class="hex-tooltip-value">{{ uptime30d }}</strong>
                </div>
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ $t("Uptime") }} ({{ $t("years", 1) }})</span>
                    <strong class="hex-tooltip-value">{{ uptime1y }}</strong>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<script>
import HeartbeatBar from "./HeartbeatBar.vue";
import {
    formatPing,
    formatUptimePercent,
    getHoneycombStatus,
} from "../honeycomb-model";

const STATUS_LABELS = {
    up: "Up",
    down: "Down",
    pending: "Pending",
    maintenance: "Maintenance",
    paused: "Paused",
    unknown: "Unknown",
};

export default {
    name: "HoneycombStatsCard",
    components: {
        HeartbeatBar,
    },
    props: {
        /** Active tile: { monitor, anchor } */
        tile: {
            type: Object,
            default: null,
        },
    },
    emits: ["keep", "request-close", "close"],
    data() {
        return {
            below: false,
            tooltipStyle: {},
        };
    },
    computed: {
        monitor() {
            return this.tile?.monitor ?? null;
        },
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
    },
    watch: {
        tile() {
            this.$nextTick(() => this.positionTooltip());
        },
    },
    mounted() {
        if (this.tile) {
            this.$nextTick(() => this.positionTooltip());
        }
    },
    methods: {
        contains(element) {
            return Boolean(element && this.$refs.tooltip?.contains(element));
        },
        positionTooltip() {
            const tooltip = this.$refs.tooltip;
            const anchor = this.tile?.anchor;
            if (!tooltip || !anchor) {
                return;
            }
            const rect = tooltip.getBoundingClientRect();
            const gap = 12;
            const spaceAbove = anchor.top;
            const spaceBelow = window.innerHeight - anchor.bottom;
            const fitsAbove = spaceAbove >= rect.height + gap;
            const fitsBelow = spaceBelow >= rect.height + gap;
            let below;
            if (fitsAbove && fitsBelow) {
                below = spaceBelow >= spaceAbove;
            } else if (fitsAbove) {
                below = false;
            } else if (fitsBelow) {
                below = true;
            } else {
                below = spaceBelow >= spaceAbove;
            }

            const halfWidth = rect.width / 2;
            const minLeft = Math.min(halfWidth + 8, window.innerWidth - 8);
            const maxLeft = Math.max(minLeft, window.innerWidth - halfWidth - 8);
            const tileCenter = anchor.left + anchor.width / 2;
            const left = Math.min(Math.max(tileCenter, minLeft), maxLeft);
            const arrowLeft = Math.min(Math.max(tileCenter - left + halfWidth, 18), rect.width - 18);

            this.below = below;
            this.tooltipStyle = {
                left: `${left}px`,
                top: below ? `${anchor.bottom + gap}px` : `${anchor.top - gap}px`,
                transform: below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
                "--hex-tooltip-arrow-left": `${arrowLeft}px`,
            };
        },
    },
};
</script>

<style lang="scss" scoped>
.hex-tooltip {
    position: fixed;
    z-index: 1090;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 320px;
    max-width: calc(100vw - 24px);
    padding: 12px 14px;
    border: 1px solid rgba(15, 23, 42, 0.1);
    border-radius: 14px;
    background: #ffffff;
    box-shadow: 0 18px 44px rgba(15, 23, 42, 0.2);
    color: #0f172a;
    font-size: 0.78rem;
    line-height: 1.35;
    pointer-events: auto;
    transform: translate(-50%, calc(-100% - 14px));
    white-space: normal;

    &::after {
        position: absolute;
        bottom: -7px;
        left: var(--hex-tooltip-arrow-left, 50%);
        width: 12px;
        height: 12px;
        border-right: 1px solid rgba(15, 23, 42, 0.1);
        border-bottom: 1px solid rgba(15, 23, 42, 0.1);
        background: #ffffff;
        content: "";
        transform: translateX(-50%) rotate(45deg);
    }

    &.is-below::after {
        top: -7px;
        bottom: auto;
        transform: translateX(-50%) rotate(225deg);
    }

    .hex-tooltip-heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
    }

    .hex-tooltip-name {
        flex: 1 1 auto;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 0.86rem;
        font-weight: 700;
        line-height: 1.25;
    }

    .hex-tooltip-group {
        margin-top: -4px;
        color: #64748b;
        font-size: 0.72rem;
        overflow-wrap: anywhere;
    }

    .hex-tooltip-beats {
        width: 100%;
    }

    .hex-tooltip-stats {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .hex-tooltip-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 16px;
    }

    .hex-tooltip-label {
        color: #64748b;
    }

    .hex-tooltip-value {
        font-size: 0.82rem;
        font-variant-numeric: tabular-nums;
    }

    .hex-tooltip-status {
        flex: 0 0 auto;
        margin-left: 4px;
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: capitalize;
        white-space: nowrap;
    }

    &.is-up .hex-tooltip-status {
        color: #15803d;
    }

    &.is-down .hex-tooltip-status {
        color: #b91c1c;
    }

    &.is-pending .hex-tooltip-status {
        color: #b45309;
    }

    &.is-maintenance .hex-tooltip-status {
        color: #1d4ed8;
    }

    &.is-paused .hex-tooltip-status {
        color: #4b5563;
    }

    &.is-unknown .hex-tooltip-status {
        color: #475569;
    }

    .dark & {
        border-color: rgba(148, 163, 184, 0.16);
        background: #111821;
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.45);
        color: #e6edf3;

        &::after {
            border-color: rgba(148, 163, 184, 0.16);
            background: #111821;
        }

        .hex-tooltip-group,
        .hex-tooltip-label {
            color: #8b98a5;
        }

        &.is-up .hex-tooltip-status {
            color: #4ade80;
        }

        &.is-down .hex-tooltip-status {
            color: #f87171;
        }

        &.is-pending .hex-tooltip-status {
            color: #fbbf24;
        }

        &.is-maintenance .hex-tooltip-status {
            color: #60a5fa;
        }

        &.is-paused .hex-tooltip-status {
            color: #cbd5e1;
        }

        &.is-unknown .hex-tooltip-status {
            color: #cbd5e1;
        }
    }
}
</style>
