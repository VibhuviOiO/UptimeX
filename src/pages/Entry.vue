<template>
    <div>
        <StatusPage v-if="statusPageSlug" :override-slug="statusPageSlug" />
        <Layout v-else-if="showHome">
            <Honeycomb />
        </Layout>
    </div>
</template>

<script>
import axios from "axios";
import Layout from "../layouts/Layout.vue";
import Honeycomb from "./Honeycomb.vue";
import StatusPage from "./StatusPage.vue";

export default {
    components: {
        Layout,
        Honeycomb,
        StatusPage,
    },
    data() {
        return {
            statusPageSlug: null,
            showHome: false,
        };
    },
    async mounted() {
        // There are only 3 cases that could come in here.
        // 1. Matched status Page domain name
        // 2. Vue Frontend Dev
        // 3. Vue Frontend Dev (not setup database yet)
        let res;
        try {
            res = (await axios.get("/api/entry-page")).data;

            if (res.type === "statusPageMatchedDomain") {
                this.statusPageSlug = res.statusPageSlug;
                this.$root.forceStatusPageTheme = true;
            } else if (res.type === "entryPage") {
                // Dev only. For production, the logic is in the server side
                const entryPage = res.entryPage;
                if (entryPage?.startsWith("statusPage-")) {
                    this.$router.push("/status/" + entryPage.replace("statusPage-", ""));
                } else {
                    this.showHome = true;
                }
            } else if (res.type === "setup-database") {
                this.$router.push("/setup-database");
            } else {
                this.showHome = true;
            }
        } catch (e) {
            alert("Cannot connect to the backend server. Did you start the backend server? (npm run start-server-dev)");
        }
    },
};
</script>
