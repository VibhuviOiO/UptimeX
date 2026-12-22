<template>
    <div class="monitor-list-page" data-testid="monitor-list-page">
        <MonitorsHeader
            ref="header"
            :search-text="searchText"
            :selected-groups="selectedGroups"
            :selected-tags="selectedTags"
            :selected-status="selectedStatus"
            :status-counts="statusCounts"
            switch-icon="honeycomb"
            switch-to="/"
            :switch-label="$t('MonitorsView')"
            @update:search-text="searchText = $event"
            @update:selected-groups="selectedGroups = $event"
            @update:selected-tags="selectedTags = $event"
            @update:selected-status="selectedStatus = $event"
            @open-import="openImportDialog"
        />

        <MonitorList
            :scrollbar="true"
            use-drawer
            hide-header
            :show-empty-groups="!hasActiveFilters"
            :height-offset="headerHeight"
            :allowed-monitor-ids="allowedMonitorIds"
            class="mb-3"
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
        hasActiveFilters() {
            return (
                this.searchText.trim().length > 0 ||
                this.selectedGroups.length > 0 ||
                this.selectedTags.length > 0 ||
                this.selectedStatus !== "all"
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
