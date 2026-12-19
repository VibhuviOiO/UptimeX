<template>
    <div class="slider-page">
        <component :is="background" />
        <FormSlider
            :open="true"
            :title="$t('Add New Monitor')"
            width="min(1120px, 100vw)"
            @close="close"
        >
            <EditMonitor />
        </FormSlider>
    </div>
</template>

<script>
import FormSlider from "../components/FormSlider.vue";
import EditMonitor from "./EditMonitor.vue";
import Honeycomb from "./Honeycomb.vue";
import List from "./List.vue";

export default {
    name: "MonitorFormSlider",
    components: {
        FormSlider,
        EditMonitor,
        Honeycomb,
        List,
    },
    computed: {
        background() {
            return this.$route.query.from === "/list" ? "List" : "Honeycomb";
        },
        backgroundPath() {
            const from = this.$route.query.from;
            return from === "/list" || from === "/monitors" ? from : "/";
        },
    },
    methods: {
        /**
         * Close the slider and return to the page it was opened from.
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
