<template>
    <div class="slider-page">
        <component :is="background" />
        <FormSlider
            :open="true"
            :title="title"
            :width="sliderWidth"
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
    name: "StatusPagesFormSlider",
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
            if (this.$route.path.startsWith("/manage-status-page/edit/")) {
                return this.$t("Edit Status Page");
            }
            return this.$route.path.startsWith("/add-status-page")
                ? this.$t("Add New Status Page")
                : this.$t("Status Pages");
        },
        sliderWidth() {
            return this.$route.path.startsWith("/manage-status-page/edit/")
                ? "min(1500px, 100vw)"
                : "min(1120px, 100vw)";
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
         * Close the status-page slider and return to the page it was opened from.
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
