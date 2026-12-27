<template>
    <div>
        <div v-if="$root.isMobile" class="shadow-box mb-3">
            <router-link to="/manage-status-page" class="nav-link">
                <font-awesome-icon icon="stream" />
                {{ $t("Status Pages") }}
            </router-link>
            <router-link to="/maintenance" class="nav-link">
                <font-awesome-icon icon="wrench" />
                {{ $t("Maintenance") }}
            </router-link>
        </div>

        <h1 v-show="show" class="mb-3">
            {{ $t("Settings") }}
        </h1>

        <div class="shadow-box shadow-box-settings">
            <div class="row">
                <div v-if="showSubMenu" class="settings-menu col-lg-3 col-md-5">
                    <router-link v-for="(item, key) in subMenus" :key="key" :to="`/settings/${key}`">
                        <div class="menu-item">
                            <font-awesome-icon :icon="item.icon" class="settings-menu-icon" />
                            {{ item.title }}
                        </div>
                    </router-link>

                    <!-- Logout Button -->
                    <a v-if="$root.isMobile && $root.loggedIn" class="logout" @click.prevent="$root.logout">
                        <div class="menu-item">
                            <font-awesome-icon icon="sign-out-alt" />
                            {{ $t("Logout") }}
                        </div>
                    </a>
                </div>
                <div class="settings-content col-lg-9 col-md-7">
                    <div v-if="currentPage" class="settings-content-header">
                        {{ subMenus[currentPage].title }}
                    </div>
                    <div class="mx-3">
                        <router-view v-slot="{ Component }">
                            <transition name="slide-fade" appear>
                                <component :is="Component" />
                            </transition>
                        </router-view>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { useRoute } from "vue-router";

export default {
    data() {
        return {
            show: true,
            settings: {},
            settingsLoaded: false,
        };
    },

    computed: {
        currentPage() {
            let pathSplit = useRoute().path.split("/");
            let pathEnd = pathSplit[pathSplit.length - 1];
            if (!pathEnd || pathEnd === "settings") {
                return null;
            }
            return pathEnd;
        },

        showSubMenu() {
            if (this.$root.isMobile) {
                return !this.currentPage;
            } else {
                return true;
            }
        },

        subMenus() {
            return {
                general: {
                    title: this.$t("General"),
                    icon: "cog",
                },
                appearance: {
                    title: this.$t("Appearance"),
                    icon: "palette",
                },
                notifications: {
                    title: this.$t("Notifications"),
                    icon: "bell",
                },
                "reverse-proxy": {
                    title: this.$t("Reverse Proxy"),
                    icon: "link",
                },
                tags: {
                    title: this.$t("Tags"),
                    icon: "tag",
                },
                "monitor-history": {
                    title: this.$t("Monitor History"),
                    icon: "tachometer-alt",
                },
                "docker-hosts": {
                    title: this.$t("Docker Hosts"),
                    icon: "cube",
                },
                "remote-browsers": {
                    title: this.$t("Remote Browsers"),
                    icon: "external-link-square-alt",
                },
                security: {
                    title: this.$t("Security"),
                    icon: "lock",
                },
                "api-keys": {
                    title: this.$t("API Keys"),
                    icon: "key",
                },
                proxies: {
                    title: this.$t("Proxies"),
                    icon: "network-wired",
                },
                about: {
                    title: this.$t("About"),
                    icon: "info-circle",
                },
            };
        },
    },

    watch: {
        "$root.isMobile"() {
            this.loadGeneralPage();
        },
    },

    mounted() {
        this.loadSettings();
        this.loadGeneralPage();
    },

    methods: {
        /**
         * Load the general settings page
         * For desktop only, on mobile do nothing
         * @returns {void}
         */
        loadGeneralPage() {
            if (!this.currentPage && !this.$root.isMobile) {
                this.$router.push("/settings/general");
            }
        },

        /**
         * Load settings from server
         * @returns {void}
         */
        loadSettings() {
            this.$root.getSocket().emit("getSettings", (res) => {
                if (!res.ok || !res.data) {
                    this.settingsLoaded = false;
                    if (res.msg) {
                        this.$root.toastError(res.msg);
                    }
                    return;
                }

                this.settings = res.data;

                if (this.settings.checkUpdate === undefined) {
                    this.settings.checkUpdate = true;
                }

                if (this.settings.searchEngineIndex === undefined) {
                    this.settings.searchEngineIndex = false;
                }

                if (this.settings.entryPage === undefined) {
                    this.settings.entryPage = "dashboard";
                }

                if (this.settings.nscd === undefined) {
                    this.settings.nscd = true;
                }

                if (this.settings.prometheusApiEnabled === undefined) {
                    this.settings.prometheusApiEnabled = false;
                }

                if (this.settings.keepDataPeriodDays === undefined) {
                    this.settings.keepDataPeriodDays = 365;
                }

                if (this.settings.tlsExpiryNotifyDays === undefined) {
                    this.settings.tlsExpiryNotifyDays = [7, 14, 21];
                }

                if (this.settings.domainExpiryNotifyDays === undefined) {
                    this.settings.domainExpiryNotifyDays = [7, 14, 21];
                }

                if (this.settings.trustProxy === undefined) {
                    this.settings.trustProxy = false;
                }

                if (this.settings.apiEnabled === undefined) {
                    this.settings.apiEnabled = false;
                }

                this.settingsLoaded = true;
            });
        },

        /**
         * Callback for saving settings
         * @callback saveSettingsCB
         * @param {object} res Result of operation
         * @returns {void}
         */

        /**
         * Save Settings
         * @param {saveSettingsCB} callback Callback for socket response
         * @param {string} currentPassword Only need for disableAuth to true
         * @returns {void}
         */
        saveSettings(callback, currentPassword) {
            let valid = this.validateSettings();
            if (valid.success) {
                this.$root.getSocket().emit("setSettings", this.settings, currentPassword, (res) => {
                    this.$root.toastRes(res);
                    this.loadSettings();

                    if (callback) {
                        callback();
                    }
                });
            } else {
                this.$root.toastError(valid.msg);
            }
        },

        /**
         * Ensure settings are valid
         * @returns {object} Contains success state and error msg
         */
        validateSettings() {
            if (this.settings.keepDataPeriodDays < 0) {
                return {
                    success: false,
                    msg: this.$t("dataRetentionTimeError"),
                };
            }
            return {
                success: true,
                msg: "",
            };
        },
    },
};
</script>

<style lang="scss" scoped>
@import "../assets/vars.scss";

.shadow-box-settings {
    padding: 0;
    min-height: 0;
    overflow: hidden;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    background: #ffffff;
    box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);

    .dark & {
        border-color: $dark-border-color;
        background: $dark-bg;
        box-shadow: 0 18px 50px rgba(0, 0, 0, 0.25);
    }

    > .row {
        display: flex;
        flex-wrap: nowrap;
        width: 100%;
        margin: 0;
    }
}

footer {
    color: $secondary-text;
    font-size: 13px;
    margin-top: 20px;
    padding-bottom: 30px;
    text-align: center;
}

.settings-menu {
    flex: 0 0 240px;
    width: 240px;
    max-width: 240px;
    padding: 14px 10px;
    border-right: 1px solid #e2e8f0;
    background: #f8fafc;

    .dark & {
        border-right-color: $dark-border-color;
        background: $dark-bg2;
    }

    a {
        text-decoration: none !important;
        color: #475569;

        .dark & {
            color: $dark-font-color;
        }
    }

    .menu-item {
        display: flex;
        align-items: center;
        gap: 10px;
        border-radius: 10px;
        margin: 0;
        padding: 10px 12px;
        cursor: pointer;
        transition: all ease-in-out 0.1s;
        font-size: 14px;
        font-weight: 500;
        line-height: 1.25;
    }

    .menu-item:hover {
        background: $highlight-white;
        color: $primary;

        .dark & {
            background: rgba(25, 163, 55, 0.12);
            color: #7ee2a0;
        }
    }

    .active .menu-item {
        background: rgba(25, 163, 55, 0.12);
        color: $primary;

        .dark & {
            background: rgba(25, 163, 55, 0.18);
            color: #7ee2a0;
        }
    }

    .settings-menu-icon {
        flex: 0 0 16px;
        width: 16px;
        opacity: 0.7;
    }
}

.settings-content {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    padding: 0 28px 28px;

    .settings-content-header {
        width: auto;
        border-bottom: 1px solid #dee2e6;
        border-radius: 0;
        margin: 0;
        padding: 22px 0 16px;
        font-size: 22px;
        font-weight: 700;

        .dark & {
            background: transparent;
            border-bottom-color: $dark-border-color;
        }

        .mobile & {
            padding: 15px 0 0 0;

            .dark & {
                background-color: transparent;
            }
        }
    }
}

@media (max-width: 767.98px) {
    .shadow-box-settings > .row {
        flex-direction: column;
    }

    .settings-menu {
        flex: 0 0 auto;
        width: 100%;
        max-width: none;
        border-right: 0;
        border-bottom: 1px solid #e2e8f0;

        .dark & {
            border-bottom-color: $dark-border-color;
        }
    }

    .settings-content {
        width: 100%;
        padding: 0 18px 20px;
    }
}

.logout {
    color: $danger !important;
}
</style>
