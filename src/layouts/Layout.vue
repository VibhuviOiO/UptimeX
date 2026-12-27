<template>
    <div :class="classes">
        <div v-if="!$root.socket.connected && !$root.socket.firstConnect" class="lost-connection">
            <div class="container-fluid">
                {{ $root.connectionErrorMsg }}
                <div v-if="$root.showReverseProxyGuide">
                    {{ $t("Using a Reverse Proxy?") }}
                    <a :href="brand.productPageUrl" target="_blank" rel="noopener noreferrer">
                        {{ $t("Check how to config it for WebSocket") }}
                    </a>
                </div>
            </div>
        </div>

        <!-- Desktop header -->
        <header v-if="!$root.isMobile" class="d-flex flex-wrap justify-content-center py-3 mb-3 border-bottom">
            <router-link
                to="/"
                class="d-flex align-items-center mb-3 mb-md-0 me-md-auto text-dark text-decoration-none"
            >
                <object class="bi me-2 ms-4" width="40" height="40" data="/icon.svg" />
                <span class="fs-4 title">{{ $root.appName }}</span>
            </router-link>

            <a
                v-if="hasNewVersion"
                target="_blank"
                :href="brand.releasesUrl"
                class="btn btn-primary me-3"
            >
                <font-awesome-icon icon="arrow-alt-circle-up" />
                {{ $t("New Update") }}
            </a>

            <ul class="nav nav-pills">
                <li class="nav-item me-2">
                    <router-link
                        to="/"
                        class="nav-link"
                        :title="$t('Home')"
                        :aria-label="$t('Home')"
                        data-testid="nav-home"
                    >
                        <font-awesome-icon icon="home" />
                    </router-link>
                </li>
                <li v-if="$root.loggedIn" class="nav-item me-2">
                    <NotificationBell />
                </li>
                <li v-if="$root.loggedIn" class="nav-item">
                    <div class="dropdown dropdown-profile-pic">
                        <div class="nav-link" data-bs-toggle="dropdown">
                            <div class="profile-pic">{{ $root.usernameFirstChar }}</div>
                        </div>

                        <!-- Header's Dropdown Menu -->
                        <ul class="dropdown-menu">
                            <!-- Account -->
                            <li class="profile-menu-account">
                                <div class="profile-menu-account-avatar" aria-hidden="true">
                                    <font-awesome-icon icon="user" />
                                </div>
                                <div class="profile-menu-account-copy">
                                <i18n-t
                                    v-if="$root.username != null"
                                    tag="div"
                                    keypath="signedInDisp"
                                    class="profile-menu-account-label"
                                >
                                    <strong>{{ $root.username }}</strong>
                                </i18n-t>
                                    <div v-else class="profile-menu-account-label">
                                        {{ $t("signedInDispDisabled") }}
                                    </div>
                                    <div class="profile-menu-account-meta">{{ $root.appName }}</div>
                                </div>
                            </li>

                            <li><hr class="dropdown-divider" /></li>

                            <!-- Functions -->
                            <li>
                                <router-link
                                    :to="{ path: '/manage-status-page', query: { from: $route.path } }"
                                    class="dropdown-item"
                                    :class="{
                                        active:
                                            $route.path.includes('manage-status-page') ||
                                            $route.path.includes('add-status-page'),
                                    }"
                                >
                                    <font-awesome-icon icon="stream" />
                                    {{ $t("Status Pages") }}
                                </router-link>
                            </li>
                            <li>
                                <router-link
                                    :to="{ path: '/maintenance', query: { from: $route.path } }"
                                    class="dropdown-item"
                                    :class="{ active: $route.path.includes('maintenance') }"
                                >
                                    <font-awesome-icon icon="wrench" />
                                    {{ $t("Maintenance") }}
                                </router-link>
                            </li>
                            <li>
                                <router-link
                                    :to="{ path: '/notification-channels', query: { from: $route.path } }"
                                    class="dropdown-item"
                                    :class="{ active: $route.path.includes('notification-channels') }"
                                >
                                    <font-awesome-icon icon="bell" />
                                    {{ $t("Notifications") }}
                                </router-link>
                            </li>

                            <li v-if="$root.isAdmin">
                                <router-link
                                    :to="{ path: '/settings/general', query: { from: $route.path } }"
                                    class="dropdown-item"
                                    :class="{ active: $route.path.includes('settings') }"
                                >
                                    <font-awesome-icon icon="cog" />
                                    {{ $t("Settings") }}
                                </router-link>
                            </li>

                            <li>
                                <a
                                    :href="brand.productPageUrl"
                                    class="dropdown-item"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <font-awesome-icon icon="info-circle" />
                                    {{ $t("Help") }}
                                </a>
                            </li>

                            <li><hr class="dropdown-divider" /></li>

                            <li v-if="$root.loggedIn">
                                <button class="dropdown-item" @click="$root.logout">
                                    <font-awesome-icon icon="sign-out-alt" />
                                    {{ $t("Logout") }}
                                </button>
                            </li>
                        </ul>
                    </div>
                </li>
            </ul>
        </header>

        <!-- Mobile header -->
        <header v-else class="d-flex align-items-center justify-content-between pt-2 pb-2 mb-3 px-3">
            <router-link to="/" class="d-flex align-items-center text-dark text-decoration-none">
                <object class="bi" width="40" height="40" data="/icon.svg" />
                <span class="fs-4 title ms-2">{{ $root.appName }}</span>
            </router-link>
            <div v-if="$root.loggedIn" class="d-flex align-items-center gap-2">
                <NotificationBell />
            </div>
        </header>

        <main>
            <template v-if="$root.loggedIn">
                <slot v-if="$slots.default" />
                <router-view v-else />
            </template>
            <Login v-if="!$root.loggedIn && $root.allowLoginDialog" />
        </main>

        <!-- Mobile Only -->
        <div v-if="$root.isMobile" style="width: 100%; height: calc(60px + env(safe-area-inset-bottom))" />
        <nav v-if="$root.isMobile && $root.loggedIn" class="bottom-nav">
            <router-link to="/" class="nav-link">
                <div><HoneycombIcon /></div>
                {{ $t("MonitorsView") }}
            </router-link>

            <router-link to="/list" class="nav-link">
                <div><font-awesome-icon icon="list" /></div>
                {{ $t("List") }}
            </router-link>

            <router-link
                v-if="$root.canEditMonitoring"
                :to="{ path: '/add', query: { from: $route.path } }"
                class="nav-link"
            >
                <div><font-awesome-icon icon="plus" /></div>
                {{ $t("Add") }}
            </router-link>

            <router-link
                v-if="!$root.isAdmin"
                to="/notification-channels"
                class="nav-link"
            >
                <div><font-awesome-icon icon="bell" /></div>
                {{ $t("Notifications") }}
            </router-link>

            <router-link
                v-if="$root.isAdmin"
                :to="{ path: '/settings', query: { from: $route.path } }"
                class="nav-link"
            >
                <div><font-awesome-icon icon="cog" /></div>
                {{ $t("Settings") }}
            </router-link>
        </nav>

        <button
            v-if="numActiveToasts != 0"
            type="button"
            class="btn btn-normal clear-all-toast-btn"
            @click="clearToasts"
        >
            <font-awesome-icon icon="times" />
        </button>

        <MonitorEventsDrawer
            :open="eventsDrawerOpen"
            @close="eventsDrawerOpen = false"
            @select-monitor="openMonitorFromEvents"
        />
    </div>
</template>

<script>
import Login from "../components/Login.vue";
import HoneycombIcon from "../components/HoneycombIcon.vue";
import NotificationBell from "../components/NotificationBell.vue";
import MonitorEventsDrawer from "../components/MonitorEventsDrawer.vue";
import compareVersions from "compare-versions";
import { BRAND } from "../brand";
import { useToast } from "vue-toastification";
const toast = useToast();

export default {
    components: {
        Login,
        HoneycombIcon,
        NotificationBell,
        MonitorEventsDrawer,
    },

    data() {
        return {
            brand: BRAND,
            toastContainer: null,
            numActiveToasts: 0,
            toastContainerObserver: null,
            eventsDrawerOpen: false,
        };
    },

    computed: {
        // Theme or Mobile
        classes() {
            const classes = {};
            classes[this.$root.theme] = true;
            classes["mobile"] = this.$root.isMobile;
            return classes;
        },

        hasNewVersion() {
            if (this.$root.info.latestVersion && this.$root.info.version) {
                return compareVersions(this.$root.info.latestVersion, this.$root.info.version) >= 1;
            } else {
                return false;
            }
        },
    },

    watch: {},

    mounted() {
        this.toastContainer = document.querySelector(".bottom-right.toast-container");

        // Watch the number of active toasts
        this.toastContainerObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type === "childList") {
                    this.numActiveToasts = mutation.target.children.length;
                }
            }
        });

        if (this.toastContainer != null) {
            this.toastContainerObserver.observe(this.toastContainer, { childList: true });
        }
        this.$root.emitter?.on("openEventsDrawer", this.openEventsDrawer);
    },

    beforeUnmount() {
        this.toastContainerObserver.disconnect();
        this.$root.emitter?.off("openEventsDrawer", this.openEventsDrawer);
    },

    methods: {
        /**
         * Clear all toast notifications.
         * @returns {void}
         */
        clearToasts() {
            toast.clear();
        },
        openEventsDrawer() {
            this.eventsDrawerOpen = true;
        },
        openMonitorFromEvents(monitorID) {
            this.eventsDrawerOpen = false;
            this.$router.push(`/dashboard/${monitorID}`);
        },
    },
};
</script>

<style lang="scss" scoped>
/* eslint-disable vue-scoped-css/no-unused-selector -- classes come from parents or dynamic bindings */
@import "../assets/vars.scss";

.nav-link {
    &:hover {
        background-color: $primary;
        color: #fff;

        .dark & {
            background-color: $primary;
            color: #000;
        }

        &.active {
            background-color: $highlight;
        }
    }

    &.status-page {
        background-color: rgba(255, 255, 255, 0.1);
    }
}

.bottom-nav {
    z-index: 1000;
    position: fixed;
    bottom: 0;
    height: calc(60px + env(safe-area-inset-bottom));
    width: 100%;
    left: 0;
    background-color: #fff;
    box-shadow:
        0 15px 47px 0 rgba(0, 0, 0, 0.05),
        0 5px 14px 0 rgba(0, 0, 0, 0.05);
    text-align: center;
    white-space: nowrap;
    padding: 0 10px env(safe-area-inset-bottom);

    a {
        text-align: center;
        width: 25%;
        display: inline-block;
        height: 100%;
        padding: 8px 10px 0;
        font-size: 13px;
        color: #c1c1c1;
        overflow: hidden;
        text-decoration: none;

        &.router-link-exact-active,
        &.active {
            color: $primary;
            font-weight: bold;
        }

        div {
            font-size: 20px;
        }
    }
}

main {
    min-height: calc(100vh - 160px);
}

.title {
    font-weight: bold;
}

.nav {
    margin-right: 25px;
}

.lost-connection {
    padding: 5px;
    background-color: crimson;
    color: white;
    position: fixed;
    width: 100%;
    z-index: 99999;
}

// Profile Pic Button with Dropdown
.dropdown-profile-pic {
    user-select: none;

    .nav-link {
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: rgba(200, 200, 200, 0.2);
        padding: 4px;
        border-radius: 50rem;

        &:hover {
            background-color: rgba(200, 200, 200, 0.35);
        }
    }

    .dropdown-menu {
        right: 0;
        left: auto;
        width: 360px;
        max-width: calc(100vw - 24px);
        padding: 8px 0;
        margin-top: 10px !important;
        border: 1px solid rgba(15, 23, 42, 0.08);
        border-radius: 20px;
        box-shadow: 0 14px 40px rgba(15, 23, 42, 0.16);
        overflow: hidden;

        .profile-menu-account {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 18px 12px;
        }

        .profile-menu-account-avatar {
            display: flex;
            flex: 0 0 40px;
            align-items: center;
            justify-content: center;
            width: 40px;
            height: 40px;
            border-radius: 50%;
            color: $primary;
            background: rgba(25, 163, 55, 0.12);
            font-size: 16px;
        }

        .profile-menu-account-copy {
            min-width: 0;
        }

        .profile-menu-account-label {
            color: #64748b;
            font-size: 13px;
            line-height: 1.35;

            strong {
                color: #0f172a;
                font-size: 14px;
                font-weight: 700;
            }
        }

        .profile-menu-account-meta {
            margin-top: 2px;
            color: #94a3b8;
            font-size: 12px;
        }

        .dropdown-divider {
            margin: 6px 0;
            border-top: 1px solid rgba(15, 23, 42, 0.08);
            background-color: transparent;
        }

        .dropdown-item {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 11px 18px;
            border-radius: 0;
            color: #334155;
            background: transparent;
            font-size: 14px;
            font-weight: 500;
            text-align: left;

            svg {
                flex: 0 0 18px;
                width: 18px;
                opacity: 0.65;
            }

            &:hover {
                color: #0f172a;
                background: #f1f5f9;
            }

            &.active {
                color: $primary;
                background: rgba(25, 163, 55, 0.1);
            }
        }

        button.dropdown-item {
            width: 100%;
            border: 0;
            cursor: pointer;
        }

        .dark & {
            background-color: $dark-bg;
            color: $dark-font-color;
            border-color: $dark-border-color;
            box-shadow: 0 14px 40px rgba(0, 0, 0, 0.4);

            .profile-menu-account-avatar {
                color: #7ee2a0;
                background: rgba(25, 163, 55, 0.18);
            }

            .profile-menu-account-label {
                color: $dark-font-color;

                strong {
                    color: #f0f6fc;
                }
            }

            .profile-menu-account-meta {
                color: #64748b;
            }

            .dropdown-divider {
                border-top-color: $dark-border-color;
            }

            .dropdown-item {
                color: $dark-font-color;

                &.active {
                    color: $dark-font-color2;
                    background-color: $highlight !important;
                }

                &:hover {
                    background-color: $dark-bg2;
                }
            }
        }
    }

    .profile-pic {
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        background-color: $primary;
        width: 32px;
        height: 32px;
        border-radius: 50rem;
        font-weight: bold;
        font-size: 12px;
    }
}

.dark {
    header {
        background-color: $dark-header-bg;
        border-bottom-color: $dark-header-bg !important;

        span {
            color: #f0f6fc;
        }
    }

    .bottom-nav {
        background-color: $dark-bg;
    }
}

.clear-all-toast-btn {
    position: fixed;
    right: 1em;
    bottom: 1em;
    font-size: 1.2em;
    padding: 9px 15px;
    width: 48px;
    box-shadow: 2px 2px 30px rgba(0, 0, 0, 0.2);
    z-index: 100;

    .dark & {
        box-shadow: 2px 2px 30px rgba(0, 0, 0, 0.5);
    }
}

@media (max-width: 770px) {
    .clear-all-toast-btn {
        bottom: 72px;
    }
}
</style>
