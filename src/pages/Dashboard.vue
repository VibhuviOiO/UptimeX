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
                        class="btn btn-outline-primary icon-button ms-auto"
                        :title="$t('Honeycomb')"
                        :aria-label="$t('Honeycomb')"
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
.container-fluid {
    width: 98%;
}
</style>
