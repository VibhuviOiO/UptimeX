<template>
    <a
        :href="monitorURL"
        class="hex-link"
        :class="{ 'is-compact': compact }"
        :style="{ '--hc-group-color': groupColor }"
        :aria-label="ariaLabel"
        data-testid="honeycomb-tile"
        @click="handleClick"
        @focus="emitShow"
        @focusout="$emit('tile-focusout', $event)"
        @keydown.esc="$emit('tile-close')"
    >
        <span
            class="hex-frame"
            :class="'is-' + status"
            @mouseenter="emitShow"
            @mouseleave="$emit('tile-request-close')"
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
    </a>
</template>

<script>
import { getMonitorRelativeURL } from "../util.ts";
import { shouldRequestHistory, requestHeartbeatHistory } from "../heartbeat-history";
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

export default {
    name: "HoneycombTile",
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
    emits: ["tile-show", "tile-select", "tile-request-close", "tile-focusout", "tile-close"],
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
        ping() {
            return formatPing(this.$root.avgPingList[this.monitor.id]);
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
    methods: {
        emitShow() {
            this.$emit("tile-show", {
                monitor: this.monitor,
                anchor: this.$el.getBoundingClientRect(),
            });
        },
        handleClick(event) {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            event.preventDefault();
            this.$emit("tile-select", { monitor: this.monitor });
        },
    },
};
</script>

<style lang="scss" scoped>
$hex-shape: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);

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
        width: 26px;
        height: 26px;
        font-size: 15px;
    }

    .hex-name {
        font-size: 9px;
        line-height: 1.15;
    }

    .hex-uptime {
        font-size: 11px;
    }

    .hex-beats {
        display: flex;
        height: 8px;
        flex-basis: 8px;
        gap: 1px;
    }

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
        --hc-group-color: #94a3b8;
        filter: grayscale(1);
        opacity: 0.65;
    }
}

.hex-link:hover .hex-frame,
.hex-link:focus-visible .hex-frame {
    transform: translateY(-2px);
    filter: brightness(1.05);
}

.hex-link:hover .hex-frame.is-paused,
.hex-link:focus-visible .hex-frame.is-paused {
    filter: grayscale(1) brightness(1.05);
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
        linear-gradient(160deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.68) 100%),
        var(--hc-group-color, #64748b);
    color: #0f172a;
    text-align: center;
    overflow: hidden;
    box-sizing: border-box;

    .dark & {
        background:
            linear-gradient(160deg, rgba(24, 33, 44, 0.82) 0%, rgba(11, 16, 23, 0.68) 100%),
            var(--hc-group-color, #64748b);
        color: #e6edf3;
    }
}

.hex-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--hc-accent-soft);
    color: var(--hc-accent-ink);
    font-size: 18px;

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
