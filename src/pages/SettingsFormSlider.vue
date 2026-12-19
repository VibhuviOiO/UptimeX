<template>
    <div class="slider-page">
        <component :is="background" />
        <FormSlider
            :open="true"
            :title="$t('Settings')"
            width="min(1240px, 100vw)"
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
    name: "SettingsFormSlider",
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
    },
    created() {
        const from = this.$route.query.from;
        if (from === "/list" || from === "/monitors") {
            this.backgroundPath = from;
        }
    },
    methods: {
        /**
         * Close Settings and return to the page it was opened from.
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
