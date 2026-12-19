<template>
    <div class="container-fluid">
        <div class="row">
            <div v-if="!$root.isMobile" class="col-12 col-md-5 col-xl-4 ps-0">
                <div class="d-flex align-items-center gap-2 mb-3">
                    <router-link to="/add" class="btn btn-primary">
                        <font-awesome-icon icon="plus" />
                        {{ $t("Add New Monitor") }}
                    </router-link>
                    <router-link
                        to="/honeycomb"
                        class="btn icon-button honeycomb-toggle ms-auto"
                        :title="$t('MonitorsView')"
                        :aria-label="$t('MonitorsView')"
                        data-testid="honeycomb-open-button"
                    >
                        <HoneycombIcon />
                    </router-link>
                </div>
                <MonitorList :scrollbar="true" />
            </div>

            <div ref="container" class="col-12 col-md-7 col-xl-8 mb-3 gx-0">
                <!-- Add :key to disable vue router re-use the same component -->
                <router-view :key="$route.fullPath" :calculatedHeight="height" />
            </div>
        </div>
    </div>
</template>

<script>
import MonitorList from "../components/MonitorList.vue";
import HoneycombIcon from "../components/HoneycombIcon.vue";

export default {
    components: {
        MonitorList,
        HoneycombIcon,
    },
    data() {
        return {
            height: 0,
        };
    },
    mounted() {
        this.height = this.$refs.container.offsetHeight;
    },
};
</script>

<style lang="scss" scoped>
@import "../assets/vars.scss";

.container-fluid {
    width: 98%;
}

.honeycomb-toggle {
    flex: 0 0 46px;
    width: 46px;
    height: 46px;
    margin-right: -7px;
    color: $primary;
    background-color: transparent;
    border: 0;
    border-radius: 12px;
    font-size: 2rem;

    &:hover,
    &:focus-visible {
        color: $primary;
        background-color: rgba($primary, 0.12);
    }
}
</style>
