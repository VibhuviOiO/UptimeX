import vue from "@vitejs/plugin-vue";
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import visualizer from "rollup-plugin-visualizer";
import viteCompression from "vite-plugin-compression";
import postCssScss from "postcss-scss";
import postcssRTLCSS from "postcss-rtlcss";

const viteCompressionFilter = /\.(js|mjs|json|css|html|svg)$/i;
const packageJson = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// https://vitejs.dev/config/
export default defineConfig({
    server: {
        port: 3000,
    },
    define: {
        FRONTEND_VERSION: JSON.stringify(packageJson.version),
        "process.env": {},
    },
    plugins: [
        vue(),
        visualizer({
            filename: "tmp/dist-stats.html",
        }),
        viteCompression({
            algorithm: "gzip",
            filter: viteCompressionFilter,
        }),
        viteCompression({
            algorithm: "brotliCompress",
            filter: viteCompressionFilter,
        }),
    ],
    css: {
        postcss: {
            parser: postCssScss,
            map: false,
            plugins: [postcssRTLCSS],
        },
        preprocessorOptions: {
            scss: {
                loadPaths: [process.cwd()],
                quietDeps: true,

                // Most of them are coming from boostrap unfortunately
                silenceDeprecations: [
                    "import",
                    "global-builtin",
                    "if-function",
                    "color-functions",
                    "abs-percent",
                    "function-units",
                ],
            },
        },
    },
    build: {
        commonjsOptions: {
            include: [/.js$/],
        },
    },
});
