/**
 * Geometry for the pointy-top hexagonal service board.
 *
 * Rows alternate between `columns` and `columns - 1` tiles. Because every row
 * is centred, the shorter rows are automatically offset by half a tile and the
 * cells tessellate like a honeycomb.
 */

/** Layout options for {@link computeHoneycombLayout}. */
export interface HoneycombLayoutOptions {
    /** Narrowest tile width in CSS pixels. */
    minCellWidth?: number;
    /** Widest tile width in CSS pixels. */
    maxCellWidth?: number;
    /** Gap between tiles in CSS pixels. */
    gap?: number;
    /** Hard upper bound for the number of tiles in a long row. */
    maxColumns?: number;
}

/** Computed tile geometry. */
export interface HoneycombLayout {
    /** Number of tiles in a wide row. */
    columns: number;
    /** Width of one tile in CSS pixels. */
    cellWidth: number;
    /** Height of one pointy-top tile in CSS pixels. */
    cellHeight: number;
    /** Gap between tiles in CSS pixels. */
    gap: number;
}

/** Layout options for the group-cluster grid. */
export interface HoneycombClusterGridOptions {
    /** Narrowest cluster card width in CSS pixels. */
    minCardWidth?: number;
    /** Gap between cluster cards in CSS pixels. */
    gap?: number;
}

const HEX_HEIGHT_RATIO = 2 / Math.sqrt(3);

/**
 * Pick tile size and column count for a container.
 * @param containerWidth Width of the board in CSS pixels.
 * @param itemCount Number of tiles to display.
 * @param options Layout options.
 * @returns Tile geometry for the board.
 */
export function computeHoneycombLayout(
    containerWidth: number,
    itemCount: number,
    options: HoneycombLayoutOptions = {}
): HoneycombLayout {
    const minCellWidth = options.minCellWidth ?? 140;
    const maxCellWidth = options.maxCellWidth ?? 230;
    const gap = options.gap ?? 12;
    const maxColumns = options.maxColumns ?? 8;
    const width = Math.max(0, containerWidth);
    const count = Math.max(1, itemCount);

    // A small number of tiles should not be spread across one very long row.
    const fitColumns = Math.max(1, Math.floor((width + gap) / (minCellWidth + gap)));
    const idealColumns = Math.max(1, Math.round(Math.sqrt(count * 1.5)));
    const columns = Math.max(1, Math.min(maxColumns, fitColumns, idealColumns));

    const usableWidth = Math.max(0, width - gap * (columns - 1));
    const rawCellWidth = usableWidth > 0 ? usableWidth / columns : minCellWidth;
    const cellWidth = Math.min(maxCellWidth, rawCellWidth);

    return {
        columns,
        cellWidth,
        cellHeight: cellWidth * HEX_HEIGHT_RATIO,
        gap,
    };
}

/**
 * Choose how many cluster cards fit in a row.
 * @param containerWidth Width of the cluster area in CSS pixels
 * @param clusterCount Number of visible clusters
 * @param options Card sizing options
 * @returns Number of columns to use (at least one)
 */
export function computeHoneycombClusterColumns(
    containerWidth: number,
    clusterCount: number,
    options: HoneycombClusterGridOptions = {}
): number {
    const minCardWidth = options.minCardWidth ?? 300;
    const gap = options.gap ?? 14;
    const count = Math.max(1, clusterCount);
    if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
        return 1;
    }
    const fittingColumns = Math.floor((containerWidth + gap) / (minCardWidth + gap));
    return Math.max(1, Math.min(count, fittingColumns));
}

/**
 * Scale cluster content down just enough to fit the available stage.
 *
 * The result never exceeds 1, so small boards are not stretched. Zero or
 * unmeasured dimensions are treated as "not ready" and return 1.
 * @param containerWidth Available stage width in CSS pixels
 * @param containerHeight Available stage height in CSS pixels
 * @param contentWidth Natural content width in CSS pixels
 * @param contentHeight Natural content height in CSS pixels
 * @returns Scale factor in the range (0, 1]
 */
export function computeHoneycombFitScale(
    containerWidth: number,
    containerHeight: number,
    contentWidth: number,
    contentHeight: number
): number {
    if (
        !Number.isFinite(containerWidth) ||
        !Number.isFinite(containerHeight) ||
        !Number.isFinite(contentWidth) ||
        !Number.isFinite(contentHeight) ||
        containerWidth <= 0 ||
        containerHeight <= 0 ||
        contentWidth <= 0 ||
        contentHeight <= 0
    ) {
        return 1;
    }
    return Math.min(1, containerWidth / contentWidth, containerHeight / contentHeight);
}

/**
 * Split tiles into staggered honeycomb rows.
 * @param items Items to place, in display order.
 * @param columns Number of tiles in a wide row.
 * @returns Rows of tiles; no item is dropped.
 */
export function splitIntoHoneycombRows<T>(items: T[], columns: number): T[][] {
    const wideRowCapacity = Math.max(1, Math.floor(columns));
    const narrowRowCapacity = Math.max(1, wideRowCapacity - 1);
    const rows: T[][] = [];

    let index = 0;
    let rowIndex = 0;
    while (index < items.length) {
        const capacity = rowIndex % 2 === 0 ? wideRowCapacity : narrowRowCapacity;
        rows.push(items.slice(index, index + capacity));
        index += capacity;
        rowIndex++;
    }

    return rows;
}
