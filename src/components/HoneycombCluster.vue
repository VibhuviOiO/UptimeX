<template>
    <section
        class="honeycomb-cluster"
        role="group"
        :aria-label="cluster.name"
        :style="cardStyle"
        data-testid="honeycomb-cluster"
    >
        <header class="cluster-header">
            <span class="cluster-dot" aria-hidden="true"></span>
            <span class="cluster-name">{{ cluster.name }}</span>
            <span class="cluster-count">{{ cluster.monitors.length }}</span>
        </header>

        <div ref="board" class="cluster-board" :style="boardStyle">
            <div v-for="(row, rowIndex) in rows" :key="rowIndex" class="hex-row">
                <HoneycombTile
                    v-for="monitor in row"
                    :key="monitor.id"
                    :monitor="monitor"
                    :compact="layout.cellWidth < 150"
                />
            </div>
        </div>
    </section>
</template>

<script>
import HoneycombTile from "./HoneycombTile.vue";
import { computeHoneycombFitLayout, splitIntoHoneycombRows } from "../honeycomb-layout";

export default {
    name: "HoneycombCluster",
    components: {
        HoneycombTile,
    },
    props: {
        /** Grouped monitors and their color. */
        cluster: {
            type: Object,
            required: true,
        },
        /** Packed rectangle supplied by the stage treemap. */
        rect: {
            type: Object,
            default: () => ({ x: 0, y: 0, width: 0, height: 0 }),
        },
    },
    data() {
        return {
            boardWidth: 0,
            boardHeight: 0,
            resizeObserver: null,
        };
    },
    computed: {
        layout() {
            return computeHoneycombFitLayout(
                this.boardWidth,
                this.boardHeight,
                this.cluster.monitors.length
            );
        },
        rows() {
            return splitIntoHoneycombRows(this.cluster.monitors, this.layout.columns);
        },
        boardStyle() {
            return {
                "--hex-w": `${this.layout.cellWidth}px`,
                "--hex-h": `${this.layout.cellHeight}px`,
                "--hex-gap": `${this.layout.gap}px`,
            };
        },
        cardStyle() {
            return {
                "--hc-group-color": this.cluster.color,
                "--hc-group-soft": this.cluster.soft,
                left: `${this.rect.x}px`,
                top: `${this.rect.y}px`,
                width: `${this.rect.width}px`,
                height: `${this.rect.height}px`,
            };
        },
    },
    mounted() {
        this.observeBoard();
    },
    beforeUnmount() {
        this.resizeObserver?.disconnect();
    },
    methods: {
        observeBoard() {
            const board = this.$refs.board;
            if (!board) {
                return;
            }

            this.boardWidth = board.clientWidth;
            this.boardHeight = board.clientHeight;
            if (typeof ResizeObserver !== "undefined") {
                this.resizeObserver = new ResizeObserver((entries) => {
                    const entry = entries[0];
                    if (entry) {
                        this.boardWidth = entry.contentRect.width;
                        this.boardHeight = entry.contentRect.height;
                    }
                });
                this.resizeObserver.observe(board);
            }
        },
    },
};
</script>

<style lang="scss" scoped>
.honeycomb-cluster {
    position: absolute;
    display: flex;
    flex-direction: column;
    min-width: 0;
    box-sizing: border-box;
    overflow: hidden;
    padding: 14px 14px 18px;
    border: 1px solid var(--hc-page-border);
    border-top: 3px solid var(--hc-group-color);
    border-radius: 22px;
    background:
        radial-gradient(circle at 15% 0%, var(--hc-group-soft), transparent 45%),
        var(--hc-page-surface);
    box-shadow: 0 16px 40px rgba(15, 23, 42, 0.06);
    color: var(--hc-page-text);

    .dark & {
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.22);
    }
}

.cluster-header {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 8px;
    min-width: 0;
    margin: 0 4px 10px;
}

.cluster-dot {
    flex: 0 0 auto;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--hc-group-color);
    box-shadow: 0 0 0 3px var(--hc-group-soft);
}

.cluster-name {
    min-width: 0;
    overflow: hidden;
    color: var(--hc-page-text);
    font-size: 0.84rem;
    font-weight: 700;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.cluster-count {
    flex: 0 0 auto;
    margin-left: auto;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--hc-page-chip);
    color: var(--hc-page-muted);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
    line-height: 1.4;
}

.cluster-board {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 0;
    overflow: hidden;
    width: 100%;
}

.hex-row {
    display: flex;
    justify-content: center;
    gap: var(--hex-gap);
}

.hex-row + .hex-row {
    margin-top: calc(var(--hex-h) * -0.25 + var(--hex-gap));
}
</style>
