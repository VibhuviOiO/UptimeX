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
