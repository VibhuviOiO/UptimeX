<template>
    <div class="monitor-list-page" data-testid="monitor-list-page">
        <MonitorsHeader
            ref="header"
            :search-text="searchText"
            :selected-groups="selectedGroups"
            :selected-tags="selectedTags"
            :selected-status="selectedStatus"
            :status-counts="statusCounts"
            show-select
            :select-mode="selectionMode"
            switch-icon="honeycomb"
            switch-to="/honeycomb"
            :switch-label="$t('MonitorsView')"
            @update:search-text="searchText = $event"
            @update:selected-groups="selectedGroups = $event"
            @update:selected-tags="selectedTags = $event"
            @update:selected-status="selectedStatus = $event"
            @open-import="openImportDialog"
            @toggle-select="toggleSelectionMode"
        />

        <MonitorList
            :scrollbar="true"
            use-drawer
            hide-header
            table-view
            :height-offset="headerHeight"
            :allowed-monitor-ids="allowedMonitorIds"
            :external-select-mode="selectionMode"
            @monitor-select="openDrawer"
            @selection-mode-change="selectionMode = $event"
        />

        <MonitorStatsDrawer :monitor="drawerMonitor" @close="drawerMonitor = null" />
        <MonitorImportDialog ref="importDialog" />
    </div>
</template>

<script>
import MonitorList from "../components/MonitorList.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";
import MonitorImportDialog from "../components/MonitorImportDialog.vue";
import MonitorsHeader from "../components/MonitorsHeader.vue";
import {
    filterServiceMonitors,
    filterServiceMonitorsByStatus,
    getServiceStatusCounts,
} from "../monitor-page-filters";

export default {
    components: {
        MonitorList,
        MonitorStatsDrawer,
        MonitorImportDialog,
        MonitorsHeader,
    },
    data() {
        return {
            searchText: "",
            selectedGroups: [],
            selectedTags: [],
            selectedStatus: "all",
            drawerMonitor: null,
            headerHeight: 126,
            headerResizeObserver: null,
            selectionMode: false,
        };
    },
    computed: {
        serviceMonitors() {
            return Object.values(this.$root.monitorList)
                .filter((monitor) => monitor.type !== "group")
                .sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? "")));
        },
        baseMonitors() {
            return filterServiceMonitors(this.serviceMonitors, this.$root.monitorList, {
                query: this.searchText,
                groupIDs: this.selectedGroups,
                tagIDs: this.selectedTags,
            });
        },
        statusCounts() {
            this.$root.heartbeatVersion;
            return getServiceStatusCounts(this.baseMonitors, this.$root.lastBeatRaw);
        },
        allowedMonitorIds() {
            this.$root.heartbeatVersion;
            return new Set(
                filterServiceMonitorsByStatus(
                    this.baseMonitors,
                    this.$root.lastBeatRaw,
                    this.selectedStatus
                ).map((monitor) => monitor.id)
            );
        },
    },
    mounted() {
        this.$nextTick(() => {
            const header = this.$refs.header?.$el;
            if (!header) {
                return;
            }
            this.headerHeight = header.getBoundingClientRect().height;
            this.headerResizeObserver = new ResizeObserver(() => {
                this.headerHeight = header.getBoundingClientRect().height;
            });
            this.headerResizeObserver.observe(header);
        });
    },
    beforeUnmount() {
        this.headerResizeObserver?.disconnect();
    },
    methods: {
        openDrawer(monitor) {
            this.drawerMonitor = monitor;
        },
        openImportDialog() {
            this.$refs.importDialog?.show();
        },
        toggleSelectionMode() {
            this.selectionMode = !this.selectionMode;
        },
    },
};
</script>

<style lang="scss" scoped>
.monitor-list-page {
    padding: 0 25px 31px 24px;
}

@media (max-width: 576px) {
    .monitor-list-page {
        padding: 0 12px 31px;
    }
}
</style>
