<template>
    <Teleport to="body">
        <Transition name="events-drawer">
            <div v-if="open" class="events-drawer-layer">
                <div class="events-drawer-backdrop" aria-hidden="true" @click="$emit('close')"></div>
                <aside
                    class="events-drawer"
                    role="dialog"
                    aria-modal="true"
                    :aria-label="$t('Events')"
                    tabindex="-1"
                    data-testid="honeycomb-events-drawer"
                >
                    <header class="events-drawer-header">
                        <div class="events-drawer-heading">
                            <h2 class="events-drawer-title">{{ $t("Events") }}</h2>
                            <span class="events-drawer-total">{{ total }}</span>
                        </div>
                        <button
                            ref="closeButton"
                            type="button"
                            class="events-drawer-close"
                            :aria-label="$t('Close')"
                            @click="$emit('close')"
                        >
                            <font-awesome-icon icon="times" />
                        </button>
                    </header>

                    <div class="events-drawer-body">
                        <div v-if="loading" class="events-drawer-empty">
                            <font-awesome-icon icon="spinner" spin />
                            {{ $t("Loading...") }}
                        </div>
                        <p v-else-if="events.length === 0" class="events-drawer-empty">
                            {{ $t("No important events") }}
                        </p>
                        <template v-else>
                            <div class="events-drawer-list">
                                <article
                                    v-for="(beat, index) in events"
                                    :key="eventKey(beat) + '-' + index"
                                    class="events-drawer-item"
                                >
                                    <div class="events-drawer-item-head">
                                        <button
                                            type="button"
                                            class="events-drawer-host"
                                            @click="$emit('select-monitor', beat.monitorID)"
                                        >
                                            {{ monitorName(beat.monitorID) }}
                                        </button>
                                        <span v-if="groupName(beat.monitorID)" class="events-drawer-group">
                                            {{ groupName(beat.monitorID) }}
                                        </span>
                                        <Status :status="beat.status" />
                                    </div>
                                    <div class="events-drawer-message">{{ beat.msg || "—" }}</div>
                                    <div class="events-drawer-time">
                                        <Datetime :value="beat.time" />
                                    </div>
                                </article>
                            </div>
                            <button
                                v-if="events.length < total"
                                type="button"
                                class="btn btn-normal events-drawer-more"
                                :disabled="loadingMore"
                                @click="loadMore"
                            >
                                <font-awesome-icon v-if="loadingMore" icon="spinner" spin />
                                {{ $t("Load More") }}
                            </button>
                        </template>
                    </div>
                </aside>
            </div>
        </Transition>
    </Teleport>
</template>

<script>
import Status from "./Status.vue";
import Datetime from "./Datetime.vue";

const PER_PAGE = 40;

export default {
    name: "MonitorEventsDrawer",
    components: {
        Status,
        Datetime,
    },
    props: {
        /** Whether the global event drawer is open. */
        open: {
            type: Boolean,
            default: false,
        },
    },
    emits: ["close", "select-monitor"],
    data() {
        return {
            events: [],
            total: 0,
            loading: false,
            loadingMore: false,
        };
    },
    watch: {
        open: {
            immediate: true,
            handler(isOpen) {
                if (!isOpen) {
                    return;
                }
                this.$nextTick(() => this.$refs.closeButton?.focus());
                this.refresh();
            },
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
            if (event.key === "Escape" && this.open) {
                this.$emit("close");
            }
        },
        monitorName(monitorID) {
            return this.$root.monitorList[monitorID]?.name ?? `#${monitorID}`;
        },
        groupName(monitorID) {
            const monitor = this.$root.monitorList[monitorID];
            if (!monitor?.parent) {
                return "";
            }
            return this.$root.monitorList[monitor.parent]?.name ?? "";
        },
        eventKey(beat) {
            return `${beat.monitorID}-${beat.time}-${beat.status}-${beat.msg ?? ""}`;
        },
        onNewImportantHeartbeat(beat) {
            if (!this.open || !beat) {
                return;
            }
            const existing = this.events.findIndex((event) => this.eventKey(event) === this.eventKey(beat));
            if (existing >= 0) {
                this.events.splice(existing, 1);
            } else {
                this.total += 1;
            }
            this.events.unshift(beat);
        },
        refresh() {
            const socket = this.$root.getSocket();
            this.events = [];
            this.total = 0;
            this.loading = true;
            if (!socket) {
                this.loading = false;
                return;
            }
            socket.emit("monitorImportantHeartbeatListCount", null, (res) => {
                if (this.open && res.ok) {
                    this.total = res.count;
                }
            });
            socket.emit("monitorImportantHeartbeatListPaged", null, 0, PER_PAGE, (res) => {
                if (!this.open) {
                    return;
                }
                this.loading = false;
                if (res.ok) {
                    this.events = res.data;
                    if (!this.total) {
                        this.total = res.data.length;
                    }
                }
            });
        },
        loadMore() {
            if (this.loadingMore || this.events.length >= this.total) {
                return;
            }
            const socket = this.$root.getSocket();
            if (!socket) {
                return;
            }
            this.loadingMore = true;
            socket.emit(
                "monitorImportantHeartbeatListPaged",
                null,
                this.events.length,
                PER_PAGE,
                (res) => {
                    this.loadingMore = false;
                    if (!this.open || !res.ok) {
                        return;
                    }
                    const known = new Set(this.events.map((event) => this.eventKey(event)));
                    this.events.push(...res.data.filter((event) => !known.has(this.eventKey(event))));
                }
            );
        },
    },
};
</script>

<style lang="scss" scoped>
.events-drawer-layer {
    --ed-background: #ffffff;
    --ed-panel: #f8fafc;
    --ed-text: #0f172a;
    --ed-muted: #64748b;
    --ed-border: rgba(15, 23, 42, 0.1);

    position: fixed;
    inset: 0;
    z-index: 1100;
    display: flex;
    justify-content: flex-end;

    .dark & {
        --ed-background: #111821;
        --ed-panel: #0b1017;
        --ed-text: #e6edf3;
        --ed-muted: #8b98a5;
        --ed-border: rgba(148, 163, 184, 0.16);
    }
}

.events-drawer-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(15, 23, 42, 0.42);
}

.events-drawer {
    position: relative;
    display: flex;
    flex-direction: column;
    width: min(620px, 100vw);
    height: 100%;
    overflow-y: auto;
    border-left: 1px solid var(--ed-border);
    background: var(--ed-background);
    box-shadow: -20px 0 60px rgba(15, 23, 42, 0.24);
    color: var(--ed-text);
}

.events-drawer-header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 24px;
    border-bottom: 1px solid var(--ed-border);
    background: var(--ed-background);
}

.events-drawer-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.events-drawer-title {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
}

.events-drawer-total {
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--ed-panel);
    color: var(--ed-muted);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
}

.events-drawer-close {
    flex: 0 0 auto;
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;

    &:hover,
    &:focus-visible {
        background: var(--ed-panel);
    }
}

.events-drawer-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px 24px 32px;
}

.events-drawer-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 160px;
    margin: 0;
    color: var(--ed-muted);
}

.events-drawer-list {
    display: flex;
    flex-direction: column;
}

.events-drawer-item {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 14px 0;
    border-bottom: 1px solid var(--ed-border);
}

.events-drawer-item:first-child {
    padding-top: 0;
}

.events-drawer-item-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.events-drawer-host {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ed-text);
    cursor: pointer;
    font-weight: 700;
    text-align: left;

    &:hover,
    &:focus-visible {
        text-decoration: underline;
    }
}

.events-drawer-group {
    color: var(--ed-muted);
    font-size: 0.75rem;
}

.events-drawer-message {
    overflow-wrap: anywhere;
    font-size: 0.82rem;
}

.events-drawer-time {
    color: var(--ed-muted);
    font-size: 0.75rem;
}

.events-drawer-more {
    align-self: center;
    margin-top: 18px;
}

.events-drawer-enter-active,
.events-drawer-leave-active {
    transition: opacity 180ms ease;
}

.events-drawer-enter-from,
.events-drawer-leave-to {
    opacity: 0;
}

.events-drawer-enter-active .events-drawer,
.events-drawer-leave-active .events-drawer {
    transition: transform 220ms ease;
}

.events-drawer-enter-from .events-drawer,
.events-drawer-leave-to .events-drawer {
    transform: translateX(100%);
}
</style>
