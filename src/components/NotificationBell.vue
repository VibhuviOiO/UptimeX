<template>
    <div ref="bellRoot" class="notification-bell">
        <button
            type="button"
            class="notification-trigger"
            :class="{ active: open }"
            :aria-label="$t('Alerts')"
            :aria-expanded="open"
            :title="$t('Alerts')"
            @click="toggle"
        >
            <font-awesome-icon icon="bell" />
            <span v-if="unread > 0" class="notification-badge">
                {{ unread > 99 ? "99+" : unread }}
            </span>
        </button>

        <Transition name="notification-card">
            <div v-if="open" class="notification-card" role="dialog" :aria-label="$t('Alerts')">
                <header class="notification-card-header">
                    <div class="notification-card-title">
                        <strong>{{ $t("Alerts") }}</strong>
                        <span class="notification-total">{{ total }}</span>
                    </div>
                    <button
                        type="button"
                        class="notification-close"
                        :aria-label="$t('Close')"
                        @click="close"
                    >
                        <font-awesome-icon icon="times" />
                    </button>
                </header>

                <div class="notification-card-body">
                    <div v-if="loading" class="notification-empty">
                        <font-awesome-icon icon="spinner" spin />
                        {{ $t("Loading...") }}
                    </div>
                    <p v-else-if="alerts.length === 0" class="notification-empty">
                        {{ $t("No important events") }}
                    </p>
                    <div v-else class="notification-list">
                        <router-link
                            v-for="(beat, index) in alerts"
                            :key="alertKey(beat) + '-' + index"
                            :to="'/dashboard/' + beat.monitorID"
                            class="notification-item"
                            @click="close"
                        >
                            <div class="notification-item-head">
                                <Status :status="beat.status" />
                                <span class="notification-monitor">
                                    {{ monitorName(beat.monitorID) }}
                                </span>
                            </div>
                            <div class="notification-message">{{ beat.msg || "—" }}</div>
                            <div class="notification-time">
                                <Datetime :value="beat.time" />
                            </div>
                        </router-link>
                    </div>
                </div>

                <footer class="notification-card-footer">
                    <button type="button" class="notification-view-all" @click="openAllEvents">
                        {{ $t("View all events") }}
                    </button>
                </footer>
            </div>
        </Transition>
    </div>
</template>

<script>
import Status from "./Status.vue";
import Datetime from "./Datetime.vue";

const UNREAD_STORAGE_KEY = "uptimex.alertBellUnread";
const RECENT_ALERT_LIMIT = 10;

/**
 * Read the saved unread alert count.
 * @returns {number} Non-negative unread count
 */
function readUnreadCount() {
    try {
        const value = Number(localStorage.getItem(UNREAD_STORAGE_KEY));
        return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch {
        return 0;
    }
}

export default {
    name: "NotificationBell",
    components: {
        Status,
        Datetime,
    },
    data() {
        return {
            open: false,
            loading: false,
            alerts: [],
            total: 0,
            unread: readUnreadCount(),
        };
    },
    watch: {
        "$route.fullPath"() {
            this.close();
        },
    },
    mounted() {
        document.addEventListener("click", this.handleDocumentClick);
        window.addEventListener("keydown", this.handleKeydown);
        this.$root.emitter.on("newImportantHeartbeat", this.onAlert);
        this.$root.emitter.on("openEventsDrawer", this.markRead);
    },
    beforeUnmount() {
        document.removeEventListener("click", this.handleDocumentClick);
        window.removeEventListener("keydown", this.handleKeydown);
        this.$root.emitter.off("newImportantHeartbeat", this.onAlert);
        this.$root.emitter.off("openEventsDrawer", this.markRead);
    },
    methods: {
        toggle() {
            if (this.open) {
                this.close();
                return;
            }
            this.open = true;
            if (this.unread > 0) {
                this.unread = 0;
                this.persistUnread();
            }
            this.refresh();
        },
        markRead() {
            if (this.unread > 0) {
                this.unread = 0;
                this.persistUnread();
            }
        },
        close() {
            this.open = false;
        },
        handleDocumentClick(event) {
            if (this.open && this.$refs.bellRoot && !this.$refs.bellRoot.contains(event.target)) {
                this.close();
            }
        },
        handleKeydown(event) {
            if (event.key === "Escape" && this.open) {
                this.close();
            }
        },
        persistUnread() {
            try {
                localStorage.setItem(UNREAD_STORAGE_KEY, String(this.unread));
            } catch {
                // Storage may be unavailable in private browsing.
            }
        },
        monitorName(monitorID) {
            return this.$root.monitorList[monitorID]?.name ?? `#${monitorID}`;
        },
        alertKey(beat) {
            return `${beat.monitorID}-${beat.time}-${beat.status}-${beat.msg ?? ""}`;
        },
        onAlert(beat) {
            if (!beat) {
                return;
            }
            if (this.open) {
                if (this.alerts.some((alert) => this.alertKey(alert) === this.alertKey(beat))) {
                    return;
                }
                this.alerts = [beat, ...this.alerts].slice(0, RECENT_ALERT_LIMIT);
                this.total += 1;
            } else {
                this.unread += 1;
                this.persistUnread();
            }
        },
        refresh() {
            const socket = this.$root.getSocket();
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
            socket.emit(
                "monitorImportantHeartbeatListPaged",
                null,
                0,
                RECENT_ALERT_LIMIT,
                (res) => {
                    if (!this.open) {
                        return;
                    }
                    this.loading = false;
                    if (res.ok) {
                        this.alerts = res.data;
                        if (!this.total) {
                            this.total = res.data.length;
                        }
                    }
                }
            );
        },
        openAllEvents() {
            this.close();
            this.$root.emitter.emit("openEventsDrawer");
        },
    },
};
</script>

<style lang="scss" scoped>
.notification-bell {
    position: relative;
    display: inline-flex;
    align-items: center;
}

.notification-trigger {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: rgba(200, 200, 200, 0.2);
    color: inherit;
    cursor: pointer;
    font-size: 1.05rem;
    transition: background 140ms ease;

    &:hover,
    &.active {
        background: rgba(25, 163, 55, 0.14);
        color: #19a337;
    }

    .dark & {
        &:hover,
        &.active {
            color: #4ade80;
        }
    }
}

.notification-badge {
    position: absolute;
    top: 0;
    right: -2px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: #dc3545;
    color: #fff;
    font-size: 0.63rem;
    font-weight: 700;
    line-height: 1;
}

.notification-card {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    z-index: 1030;
    display: flex;
    flex-direction: column;
    width: min(360px, calc(100vw - 24px));
    max-height: min(480px, 70vh);
    overflow: hidden;
    border: 1px solid rgba(15, 23, 42, 0.1);
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 18px 45px rgba(15, 23, 42, 0.2);
    color: #0f172a;

    .dark & {
        border-color: rgba(148, 163, 184, 0.18);
        background: #111821;
        color: #e6edf3;
    }
}

.notification-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-bottom: 1px solid rgba(15, 23, 42, 0.08);

    .dark & {
        border-bottom-color: rgba(148, 163, 184, 0.16);
    }
}

.notification-card-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.9rem;
}

.notification-total {
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(100, 116, 139, 0.12);
    color: #64748b;
    font-size: 0.7rem;
    font-variant-numeric: tabular-nums;

    .dark & {
        background: rgba(148, 163, 184, 0.14);
        color: #94a3b8;
    }
}

.notification-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;

    &:hover {
        background: rgba(100, 116, 139, 0.12);
    }
}

.notification-card-body {
    min-height: 0;
    overflow-y: auto;
}

.notification-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 120px;
    margin: 0;
    color: #64748b;
    font-size: 0.8rem;

    .dark & {
        color: #94a3b8;
    }
}

.notification-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 14px;
    border-bottom: 1px solid rgba(15, 23, 42, 0.08);
    color: inherit;
    text-decoration: none;

    &:hover {
        background: rgba(100, 116, 139, 0.08);
        color: inherit;
    }

    .dark & {
        border-bottom-color: rgba(148, 163, 184, 0.14);

        &:hover {
            background: rgba(148, 163, 184, 0.1);
        }
    }
}

.notification-item-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.notification-monitor {
    overflow: hidden;
    font-size: 0.8rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.notification-message {
    overflow-wrap: anywhere;
    font-size: 0.78rem;
}

.notification-time {
    color: #64748b;
    font-size: 0.7rem;

    .dark & {
        color: #94a3b8;
    }
}

.notification-card-footer {
    border-top: 1px solid rgba(15, 23, 42, 0.08);

    .dark & {
        border-top-color: rgba(148, 163, 184, 0.16);
    }
}

.notification-view-all {
    display: block;
    width: 100%;
    padding: 11px 14px;
    border: 0;
    background: transparent;
    color: #19a337;
    cursor: pointer;
    font-size: 0.8rem;
    font-weight: 700;
    text-align: center;

    &:hover {
        background: rgba(25, 163, 55, 0.08);
    }

    .dark & {
        color: #4ade80;
    }
}

.notification-card-enter-active,
.notification-card-leave-active {
    transition:
        opacity 140ms ease,
        transform 140ms ease;
}

.notification-card-enter-from,
.notification-card-leave-to {
    opacity: 0;
    transform: translateY(-6px);
}
</style>
