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

/** A weighted item entered into the cluster treemap. */
export interface HoneycombTreemapItem {
    /** Stable cluster key. */
    key: string;
    /** Relative area weight. */
    weight: number;
}

/** A rectangle inside the cluster stage. */
export interface HoneycombRect {
    /** Left edge in CSS pixels. */
    x: number;
    /** Top edge in CSS pixels. */
    y: number;
    /** Width in CSS pixels. */
    width: number;
    /** Height in CSS pixels. */
    height: number;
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
 * Pack weighted clusters into rectangles that fill the stage.
 *
 * The split always runs along the longer side so larger groups get wide
 * cards without leaving a strip of unused space. Returned rectangles are
 * inset by half the gap on every side, which creates a full gap between
 * neighbouring cards and a half-gap margin at the stage edge.
 * @param items Clusters with relative weights
 * @param width Stage width in CSS pixels
 * @param height Stage height in CSS pixels
 * @param gap Gap between cards in CSS pixels
 * @returns Rectangle keyed by cluster key
 */
export function computeHoneycombTreemap(
    items: HoneycombTreemapItem[],
    width: number,
    height: number,
    gap = 0
): Record<string, HoneycombRect> {
    const sorted = items
        .filter((item) => Number.isFinite(item.weight) && item.weight > 0)
        .sort((a, b) => b.weight - a.weight);
    const totalWeight = sorted.reduce((total, item) => total + item.weight, 0);
    const rects: Record<string, HoneycombRect> = {};
    if (
        sorted.length === 0 ||
        totalWeight <= 0 ||
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0
    ) {
        return rects;
    }

    const place = (group: HoneycombTreemapItem[], x: number, y: number, w: number, h: number) => {
        if (group.length === 1) {
            rects[group[0].key] = { x, y, width: w, height: h };
            return;
        }

        const groupWeight = group.reduce((total, item) => total + item.weight, 0);
        let prefixWeight = 0;
        let splitIndex = 1;
        let bestDifference = Number.POSITIVE_INFINITY;
        for (let index = 1; index < group.length; index++) {
            prefixWeight += group[index - 1].weight;
            const difference = Math.abs(prefixWeight - groupWeight / 2);
            if (difference < bestDifference) {
                bestDifference = difference;
                splitIndex = index;
            }
        }

        const first = group.slice(0, splitIndex);
        const second = group.slice(splitIndex);
        const firstWeight = first.reduce((total, item) => total + item.weight, 0);
        if (w >= h) {
            const firstWidth = w * (firstWeight / groupWeight);
            place(first, x, y, firstWidth, h);
            place(second, x + firstWidth, y, w - firstWidth, h);
        } else {
            const firstHeight = h * (firstWeight / groupWeight);
            place(first, x, y, w, firstHeight);
            place(second, x, y + firstHeight, w, h - firstHeight);
        }
    };

    place(sorted, 0, 0, width, height);

    const inset = Math.max(0, gap) / 2;
    if (inset > 0) {
        for (const rect of Object.values(rects)) {
            rect.x += inset;
            rect.y += inset;
            rect.width = Math.max(0, rect.width - inset * 2);
            rect.height = Math.max(0, rect.height - inset * 2);
        }
    }

    return rects;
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
