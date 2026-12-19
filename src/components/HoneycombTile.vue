<template>
    <router-link
        :to="monitorURL"
        class="hex-link"
        :class="{ 'is-compact': compact }"
        :style="{ '--hc-group-color': groupColor }"
        :aria-label="ariaLabel"
        data-testid="honeycomb-tile"
        @focus="showTooltip"
        @focusout="handleFocusOut"
        @keydown.esc="hideTooltip"
    >
        <span
            class="hex-frame"
            :class="'is-' + status"
            @mouseenter="showTooltip"
            @mouseleave="scheduleHide"
        >
            <span class="hex-surface">
                <span class="hex-icon" aria-hidden="true">
                    <font-awesome-icon :icon="statusIcon" />
                </span>
                <span class="hex-name">{{ monitor.name }}</span>
                <span class="hex-uptime">{{ uptime }}</span>
                <span class="hex-beats" aria-hidden="true">
                    <span
                        v-for="beat in beatBars"
                        :key="beat.key"
                        class="hex-beat"
                        :class="'beat-' + beat.statusClass"
                    ></span>
                </span>
                <span class="hex-ping">{{ ping }}</span>
            </span>
        </span>
    </router-link>
    <Teleport to="body">
        <div
            v-if="tooltipOpen"
            ref="tooltip"
            class="hex-tooltip"
            :class="['is-' + status, { 'is-below': tooltipBelow }]"
            :style="tooltipStyle"
            role="tooltip"
            data-testid="honeycomb-tooltip"
            @mouseenter="keepTooltip"
            @mouseleave="scheduleHide"
        >
            <div class="hex-tooltip-heading">
                <span class="hex-tooltip-name">{{ monitor.name }}</span>
                <strong class="hex-tooltip-status">{{ statusLabel }}</strong>
            </div>
            <div v-if="groupName" class="hex-tooltip-group">{{ groupName }}</div>
            <div class="hex-tooltip-beats">
                <HeartbeatBar :monitor-id="monitor.id" size="small" />
            </div>
            <div class="hex-tooltip-stats">
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">{{ $t("Current") }} {{ pingLabel }}</span>
                    <strong class="hex-tooltip-value">{{ currentPing }}</strong>
                </div>
                <div class="hex-tooltip-row">
                    <span class="hex-tooltip-label">
                        {{ avgPingLabel }} ({{ $t("hours", 24) }})
                    </span>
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
import { getMonitorRelativeURL } from "../util.ts";
import { shouldRequestHistory, requestHeartbeatHistory } from "../heartbeat-history";
import HeartbeatBar from "./HeartbeatBar.vue";
import {
    formatPing,
    formatUptimePercent,
    getHeartbeatStatus,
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

const STATUS_ICONS = {
    up: "check-circle",
    down: "exclamation-circle",
    pending: "spinner",
    maintenance: "wrench",
    paused: "pause",
    unknown: "question-circle",
};

const MAX_BEATS_IN_TILE = 16;
let activeTooltip = null;

export default {
    name: "HoneycombTile",
    components: {
        HeartbeatBar,
    },
    props: {
        /** Monitor represented by this tile. */
        monitor: {
            type: Object,
            required: true,
        },
        /** Hide secondary detail when the tile is too small for it. */
        compact: {
            type: Boolean,
            default: false,
        },
        /** Group colour used for the tile frame and surface. */
        groupColor: {
            type: String,
            default: "#64748b",
        },
    },
    data() {
        return {
            tooltipOpen: false,
            tooltipBelow: false,
            tooltipStyle: {},
            closeTimer: null,
            anchorRect: null,
        };
    },
    computed: {
        monitorURL() {
            return getMonitorRelativeURL(this.monitor.id);
        },
        lastBeat() {
            return this.$root.lastHeartbeatList[this.monitor.id];
        },
        status() {
            return getHoneycombStatus(this.monitor, this.lastBeat);
        },
        statusLabel() {
            return this.$t(STATUS_LABELS[this.status] ?? STATUS_LABELS.unknown);
        },
        statusIcon() {
            return STATUS_ICONS[this.status] ?? STATUS_ICONS.unknown;
        },
        uptime() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor.id}_24`]);
        },
        uptime30d() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor.id}_720`]);
        },
        uptime1y() {
            return formatUptimePercent(this.$root.uptimeList[`${this.monitor.id}_1y`]);
        },
        ping() {
            return formatPing(this.$root.avgPingList[this.monitor.id]);
        },
        currentPing() {
            return formatPing(this.lastBeat?.ping);
        },
        pingMetric() {
            return ["http", "keyword", "json-query"].includes(this.monitor.type) ? "Response" : "Ping";
        },
        pingLabel() {
            return this.$t(this.pingMetric);
        },
        avgPingLabel() {
            return this.$t(`Avg. ${this.pingMetric}`);
        },
        beatList() {
            return this.$root.heartbeatList[this.monitor.id];
        },
        needsHistory() {
            return shouldRequestHistory(this.beatList);
        },
        beatBars() {
            const beats = Array.isArray(this.beatList) ? this.beatList.slice(-MAX_BEATS_IN_TILE) : [];
            if (beats.length === 0) {
                return [{ key: "empty", statusClass: "unknown" }];
            }
            return beats.map((beat, index) => ({
                key: beat.id ?? index,
                statusClass: getHeartbeatStatus(beat.status),
            }));
        },
        groupName() {
            const group = this.monitor.parent ? this.$root.monitorList[this.monitor.parent] : null;
            return group?.name ?? "";
        },
        ariaLabel() {
            return [
                this.monitor.name,
                this.groupName,
                this.statusLabel,
                `${this.$t("Uptime")} 24h ${this.uptime}`,
                `${this.$t("Avg. Ping")} ${this.ping}`,
            ]
                .filter(Boolean)
                .join(", ");
        },
    },
    watch: {
        needsHistory(shouldRequest) {
            if (shouldRequest) {
                requestHeartbeatHistory(this.$root, this.monitor.id);
            }
        },
    },
    mounted() {
        requestHeartbeatHistory(this.$root, this.monitor.id);
    },
    beforeUnmount() {
        this.clearHideTimer();
        if (activeTooltip === this) {
            activeTooltip = null;
        }
    },
    methods: {
        showTooltip(event) {
            const target = event.currentTarget;
            if (!target) {
                return;
            }
            this.clearHideTimer();
            if (activeTooltip && activeTooltip !== this) {
                activeTooltip.hideTooltip();
            }
            activeTooltip = this;
            this.anchorRect = target.getBoundingClientRect();
            this.tooltipOpen = true;
            this.$nextTick(() => this.positionTooltip());
        },
        keepTooltip() {
            this.clearHideTimer();
        },
        handleFocusOut(event) {
            const next = event.relatedTarget;
            if (next && this.$refs.tooltip?.contains(next)) {
                return;
            }
            this.scheduleHide();
        },
        scheduleHide() {
            this.clearHideTimer();
            this.closeTimer = setTimeout(() => this.hideTooltip(), 220);
        },
        hideTooltip() {
            this.clearHideTimer();
            this.tooltipOpen = false;
            if (activeTooltip === this) {
                activeTooltip = null;
            }
        },
        clearHideTimer() {
            if (this.closeTimer != null) {
                clearTimeout(this.closeTimer);
                this.closeTimer = null;
            }
        },
        positionTooltip() {
            const tooltip = this.$refs.tooltip;
            const anchor = this.anchorRect;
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

            this.tooltipBelow = below;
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
$hex-shape: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);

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
    border-top: 1px solid rgba(15, 23, 42, 0.1);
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

.hex-link {
    flex: 0 0 var(--hex-w);
    width: var(--hex-w);
    height: var(--hex-h);
    display: block;
    color: inherit;
    text-decoration: none;
    pointer-events: none;
}

.hex-link.is-compact {
    .hex-surface {
        gap: 1px;
        padding: 18% 10% 14%;
    }

    .hex-icon {
        width: 16px;
        height: 16px;
        font-size: 8px;
    }

    .hex-name {
        font-size: 9px;
        line-height: 1.15;
    }

    .hex-uptime {
        font-size: 11px;
    }

    .hex-beats,
    .hex-ping {
        display: none;
    }
}

.hex-frame {
    --hc-accent: #94a3b8;
    --hc-accent-soft: rgba(148, 163, 184, 0.16);
    --hc-accent-ink: #475569;

    display: block;
    width: 100%;
    height: 100%;
    position: relative;
    box-sizing: border-box;
    background: var(--hc-group-color, var(--hc-accent));
    clip-path: $hex-shape;
    pointer-events: auto;
    transition:
        transform 160ms ease,
        filter 160ms ease;

    &.is-up {
        --hc-accent: #19a337;
        --hc-accent-soft: rgba(25, 163, 55, 0.16);
        --hc-accent-ink: #15803d;
    }

    &.is-down {
        --hc-accent: #ef4444;
        --hc-accent-soft: rgba(239, 68, 68, 0.14);
        --hc-accent-ink: #b91c1c;
    }

    &.is-pending {
        --hc-accent: #f59e0b;
        --hc-accent-soft: rgba(245, 158, 11, 0.14);
        --hc-accent-ink: #b45309;
    }

    &.is-maintenance {
        --hc-accent: #3b82f6;
        --hc-accent-soft: rgba(59, 130, 246, 0.14);
        --hc-accent-ink: #1d4ed8;
    }

    &.is-paused {
        --hc-accent: #9ca3af;
        --hc-accent-soft: rgba(156, 163, 175, 0.16);
        --hc-accent-ink: #4b5563;
    }
}

.hex-link:hover .hex-frame,
.hex-link:focus-visible .hex-frame {
    transform: translateY(-2px);
    filter: brightness(1.05);
}

.hex-link:focus-visible {
    outline: none;
}

.hex-surface {
    position: absolute;
    inset: 3px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 22% 12% 18%;
    clip-path: $hex-shape;
    background:
        linear-gradient(160deg, rgba(255, 255, 255, 0.93) 0%, rgba(255, 255, 255, 0.8) 100%),
        var(--hc-group-color, #64748b);
    color: #0f172a;
    text-align: center;
    overflow: hidden;
    box-sizing: border-box;

    .dark & {
        background:
            linear-gradient(160deg, rgba(24, 33, 44, 0.9) 0%, rgba(11, 16, 23, 0.8) 100%),
            var(--hc-group-color, #64748b);
        color: #e6edf3;
    }
}

.hex-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--hc-accent-soft);
    color: var(--hc-accent-ink);
    font-size: 11px;

    .dark & {
        color: var(--hc-accent);
    }
}

.hex-name {
    width: 100%;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    /* stylelint-disable-next-line value-no-vendor-prefix */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    /* stylelint-disable-next-line value-no-vendor-prefix */
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
}

.hex-uptime {
    font-size: 15px;
    font-weight: 700;
    line-height: 1.1;
    color: var(--hc-accent-ink);

    .dark & {
        color: var(--hc-accent);
    }
}

.hex-beats {
    display: flex;
    align-items: stretch;
    gap: 2px;
    width: 100%;
    height: 12px;
    flex: 0 0 12px;
}

.hex-beat {
    flex: 1 1 0;
    min-width: 1px;
    border-radius: 2px;
    background: #d5dde7;

    .dark & {
        background: #34404d;
    }

    &.beat-up {
        background: #19a337;
    }

    &.beat-down {
        background: #ef4444;
    }

    &.beat-pending {
        background: #f59e0b;
    }

    &.beat-maintenance {
        background: #3b82f6;
    }
}

.hex-ping {
    font-size: 10px;
    line-height: 1.1;
    color: #64748b;
    white-space: nowrap;

    .dark & {
        color: #8b98a5;
    }
}
</style>
