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

/** Layout options for fitting a board into a finite rectangle. */
export interface HoneycombFitLayoutOptions {
    /** Gap between tiles in CSS pixels. */
    gap?: number;
    /** Widest tile width in CSS pixels. */
    maxCellWidth?: number;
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
 * Count the staggered rows a tile count needs.
 * @param itemCount Number of tiles
 * @param columns Number of tiles in a wide row
 * @returns Number of rows
 */
export function getHoneycombRowCount(itemCount: number, columns: number): number {
    const count = Math.max(0, Math.floor(itemCount));
    if (count === 0) {
        return 0;
    }
    const wide = Math.max(1, Math.floor(columns));
    const narrow = Math.max(1, wide - 1);
    const pairCapacity = wide + narrow;
    const pairs = Math.floor(count / pairCapacity);
    const remainder = count % pairCapacity;
    return pairs * 2 + (remainder === 0 ? 0 : remainder > wide ? 2 : 1);
}

/**
 * Pick tile size and column count that fit both dimensions of a card.
 *
 * Unlike a width-only board, this searches every column count so a large
 * group can use more columns instead of forcing the whole cluster grid to
 * shrink. The cell width is capped for legibility and the most compact
 * content among equally sized cells wins.
 * @param containerWidth Available board width in CSS pixels
 * @param containerHeight Available board height in CSS pixels
 * @param itemCount Number of tiles
 * @param options Sizing options
 * @returns Tile geometry that fits the container when one is possible
 */
export function computeHoneycombFitLayout(
    containerWidth: number,
    containerHeight: number,
    itemCount: number,
    options: HoneycombFitLayoutOptions = {}
): HoneycombLayout {
    const gap = options.gap ?? 12;
    const maxCellWidth = options.maxCellWidth ?? 230;
    const width = Math.max(0, containerWidth);
    const height = Math.max(0, containerHeight);
    const count = Math.max(1, Math.floor(itemCount));
    let best: HoneycombLayout | null = null;
    let bestCellWidth = 0;
    let bestArea = 0;

    if (width > 0 && height > 0) {
        for (let columns = 1; columns <= count; columns++) {
            const rows = getHoneycombRowCount(count, columns);
            const availableWidth = width - gap * (columns - 1);
            const availableHeight = height - gap * (rows - 1);
            if (availableWidth <= 0 || availableHeight <= 0) {
                continue;
            }
            const widthLimit = availableWidth / columns;
            const heightLimit = availableHeight / (HEX_HEIGHT_RATIO * (1 + 0.75 * (rows - 1)));
            const cellWidth = Math.min(maxCellWidth, widthLimit, heightLimit);
            if (!Number.isFinite(cellWidth) || cellWidth <= 0) {
                continue;
            }
            const cellHeight = cellWidth * HEX_HEIGHT_RATIO;
            const contentWidth = columns * cellWidth + gap * (columns - 1);
            const contentHeight = cellHeight * (1 + 0.75 * (rows - 1)) + gap * (rows - 1);
            const contentArea = contentWidth * contentHeight;
            if (
                cellWidth > bestCellWidth + 1e-9 ||
                (Math.abs(cellWidth - bestCellWidth) <= 1e-9 && contentArea > bestArea)
            ) {
                best = {
                    columns,
                    cellWidth,
                    cellHeight,
                    gap,
                };
                bestCellWidth = cellWidth;
                bestArea = contentArea;
            }
        }
    }

    if (!best) {
        return computeHoneycombLayout(width, count, { gap, maxCellWidth });
    }
    return best;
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

/**
 * Pad partial rows with empty slots so every row keeps its honeycomb offset.
 *
 * Centering a short final row by its visible tile count can align it with the
 * row above instead of half a tile across. Padding the row symmetrically to
 * its nominal wide/narrow capacity keeps the hexagonal tessellation intact
 * while the empty slots stay invisible.
 * @param rows Rows produced by {@link splitIntoHoneycombRows}
 * @param columns Number of tiles in a wide row
 * @returns Rows padded with null slots
 */
export function padHoneycombRows<T>(rows: T[][], columns: number): Array<Array<T | null>> {
    const wide = Math.max(1, Math.floor(columns));
    const narrow = Math.max(1, wide - 1);
    return rows.map((row, index) => {
        const capacity = index % 2 === 0 ? wide : narrow;
        const missing = Math.max(0, capacity - row.length);
        if (missing === 0) {
            return row;
        }
        const left = Math.floor(missing / 2);
        return [
            ...Array.from({ length: left }, () => null),
            ...row,
            ...Array.from({ length: missing - left }, () => null),
        ];
    });
}
