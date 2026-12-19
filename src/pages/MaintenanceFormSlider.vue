<template>
    <div class="slider-page">
        <ManageMaintenance />
        <FormSlider
            :open="true"
            :title="$t('Schedule Maintenance')"
            width="min(1040px, 100vw)"
            @close="close"
        >
            <EditMaintenance />
        </FormSlider>
    </div>
</template>

<script>
import FormSlider from "../components/FormSlider.vue";
import EditMaintenance from "./EditMaintenance.vue";
import ManageMaintenance from "./ManageMaintenance.vue";

export default {
    name: "MaintenanceFormSlider",
    components: {
        FormSlider,
        EditMaintenance,
        ManageMaintenance,
    },
    methods: {
        /**
         * Close the slider and return to the maintenance list.
         * @returns {void}
         */
        close() {
            this.$router.push("/maintenance");
        },
    },
};
</script>

<style scoped>
.slider-page {
    min-height: 100vh;
}
</style>
