<template>
    <span class="heartbeat-strip" role="img" :aria-label="$t('Heartbeats')">
        <span
            v-for="beat in beatBars"
            :key="beat.key"
            class="heartbeat-strip-beat"
            :class="'beat-' + beat.statusClass"
        ></span>
    </span>
</template>

<script>
import { shouldRequestHistory, requestHeartbeatHistory } from "../heartbeat-history";
import { getHeartbeatStatus } from "../honeycomb-model";

const DEFAULT_MAX_BEATS = 24;

export default {
    name: "HeartbeatStrip",
    props: {
        /** Monitor whose recent heartbeats should be shown */
        monitorId: {
            type: Number,
            required: true,
        },
        /** Maximum number of bars to render */
        maxBeats: {
            type: Number,
            default: DEFAULT_MAX_BEATS,
        },
    },
    computed: {
        beatList() {
            return this.$root.heartbeatList[this.monitorId];
        },
        needsHistory() {
            return shouldRequestHistory(this.beatList);
        },
        beatBars() {
            const beats = Array.isArray(this.beatList)
                ? this.beatList.slice(-this.maxBeats)
                : [];
            if (beats.length === 0) {
                return [{ key: "empty", statusClass: "unknown" }];
            }
            return beats.map((beat, index) => ({
                key: beat.id ?? index,
                statusClass: getHeartbeatStatus(beat.status),
            }));
        },
    },
    watch: {
        needsHistory(shouldRequest) {
            if (shouldRequest) {
                requestHeartbeatHistory(this.$root, this.monitorId);
            }
        },
    },
    mounted() {
        requestHeartbeatHistory(this.$root, this.monitorId);
    },
};
</script>

<style lang="scss" scoped>
.heartbeat-strip {
    display: flex;
    align-items: stretch;
    gap: 2px;
    width: 100%;
    height: 14px;
    overflow: hidden;
}

.heartbeat-strip-beat {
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
</style>
