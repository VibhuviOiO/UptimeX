<template>
    <div class="slider-page">
        <component :is="background" />
        <FormSlider
            :open="true"
            :title="title"
            width="min(1120px, 100vw)"
            @close="close"
        >
            <router-view />
        </FormSlider>
    </div>
</template>

<script>
import FormSlider from "../components/FormSlider.vue";
import Honeycomb from "./Honeycomb.vue";
import List from "./List.vue";

export default {
    name: "MaintenanceFormSlider",
    components: {
        FormSlider,
        Honeycomb,
        List,
    },
    data() {
        return {
            backgroundPath: "/",
        };
    },
    computed: {
        background() {
            return this.backgroundPath === "/list" ? "List" : "Honeycomb";
        },
        title() {
            if (this.$route.path.startsWith("/add-maintenance")) {
                return this.$t("Schedule Maintenance");
            }
            if (this.$route.path.startsWith("/maintenance/edit")) {
                return this.$t("Edit Maintenance");
            }
            if (this.$route.path.startsWith("/maintenance/clone")) {
                return this.$t("Clone Maintenance");
            }
            return this.$t("Maintenance");
        },
    },
    created() {
        const from = this.$route.query.from;
        if (from === "/list" || from === "/monitors") {
            this.backgroundPath = from;
        }
    },
    methods: {
        /**
         * Close the maintenance slider and return to the page it was opened from.
         * @returns {void}
         */
        close() {
            this.$router.push(this.backgroundPath);
        },
    },
};
</script>

<style scoped>
.slider-page {
    min-height: 100vh;
}
</style>
