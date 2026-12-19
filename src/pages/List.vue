<template>
    <div class="monitor-list-page" data-testid="monitor-list-page">
        <div class="monitor-list-page-header">
            <div class="monitor-list-page-heading">
                <router-link
                    to="/honeycomb"
                    class="btn btn-outline-primary icon-button"
                    :title="$t('MonitorsView')"
                    :aria-label="$t('MonitorsView')"
                >
                    <HoneycombIcon />
                </router-link>
                <h1 class="monitor-list-page-title">{{ $t("MonitorList") }}</h1>
            </div>

            <div class="monitor-list-page-controls">
                <button
                    type="button"
                    class="btn btn-normal"
                    data-testid="list-bulk-import-button"
                    @click="openImportDialog"
                >
                    <font-awesome-icon icon="upload" />
                    {{ $t("BulkImport") }}
                </button>
                <router-link to="/add" class="btn btn-primary add-button">
                    {{ $t("Add New Monitor") }}
                </router-link>
            </div>
        </div>

        <MonitorList
            :scrollbar="true"
            use-drawer
            :height-offset="listHeightOffset"
            @monitor-select="openDrawer"
        />

        <MonitorStatsDrawer :monitor="drawerMonitor" @close="drawerMonitor = null" />
        <MonitorImportDialog ref="importDialog" />
    </div>
</template>

<script>
import MonitorList from "../components/MonitorList.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";
import MonitorImportDialog from "../components/MonitorImportDialog.vue";
import HoneycombIcon from "../components/HoneycombIcon.vue";

export default {
    components: {
        MonitorList,
        MonitorStatsDrawer,
        MonitorImportDialog,
        HoneycombIcon,
    },
    data() {
        return {
            drawerMonitor: null,
        };
    },
    computed: {
        listHeightOffset() {
            return this.$root.isMobile ? 108 : 64;
        },
    },
    methods: {
        openDrawer(monitor) {
            this.drawerMonitor = monitor;
        },
        openImportDialog() {
            this.$refs.importDialog?.show();
        },
    },
};
</script>

<style lang="scss" scoped>
.monitor-list-page {
    padding: 0 25px 32px 24px;
}

.monitor-list-page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 14px;
}

.monitor-list-page-heading {
    display: flex;
    align-items: center;
    gap: 10px;
}

.monitor-list-page-title {
    margin: 0;
    font-size: clamp(1.4rem, 2vw, 1.9rem);
    font-weight: 700;
    letter-spacing: -0.02em;
}

.monitor-list-page-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}

.add-button {
    white-space: nowrap;
    font-size: 0.9rem;
}

@media (max-width: 576px) {
    .monitor-list-page {
        padding: 0 12px 32px;
    }

    .monitor-list-page-controls {
        width: 100%;
    }
}
</style>
