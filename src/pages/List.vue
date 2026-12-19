<template>
    <div class="monitor-list-page" data-testid="monitor-list-page">
        <MonitorList
            :scrollbar="true"
            use-drawer
            show-group-filter
            @monitor-select="openDrawer"
        />

        <MonitorStatsDrawer :monitor="drawerMonitor" @close="drawerMonitor = null" />
    </div>
</template>

<script>
import MonitorList from "../components/MonitorList.vue";
import MonitorStatsDrawer from "../components/MonitorStatsDrawer.vue";

export default {
    components: {
        MonitorList,
        MonitorStatsDrawer,
    },
    data() {
        return {
            drawerMonitor: null,
        };
    },
    methods: {
        openDrawer(monitor) {
            this.drawerMonitor = monitor;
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
