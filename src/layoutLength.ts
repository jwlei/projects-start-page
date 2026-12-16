/** A layout size from settings: pixels, or a percentage of the window. */
export interface LayoutLength {
    amount: number;
    unit: 'px' | '%';
}

/**
 * Reads "1280", "1280px" or "90%" (a bare number, as older settings stored it, is pixels).
 * Pixels are kept within [minPx, maxPx], percentages within 10-100; anything else is the fallback.
 */
export function parseLength(raw: unknown, fallback: LayoutLength, minPx: number, maxPx: number): LayoutLength {
    const match = /^\s*(\d+(?:\.\d+)?)\s*(px|%)?\s*$/i.exec(String(raw ?? ''));
    if (!match) {
        return fallback;
    }
    const amount = Number(match[1]);
    return match[2] === '%'
        ? { amount: Math.min(100, Math.max(10, amount)), unit: '%' }
        : { amount: Math.round(Math.min(maxPx, Math.max(minPx, amount))), unit: 'px' };
}

/** Reads a side margin: pixels or a percentage; "auto" and anything unreadable give undefined. The page caps it at 40% of the window. */
export function parseMargin(raw: unknown): LayoutLength | undefined {
    const match = /^\s*(\d+(?:\.\d+)?)\s*(px|%)?\s*$/i.exec(String(raw ?? ''));
    return match ? { amount: Number(match[1]), unit: match[2] === '%' ? '%' : 'px' } : undefined;
}

/** Pixels for a length; percentages are of the given window size. */
export function toPixels(length: LayoutLength, windowSize: number): number {
    return length.unit === '%' ? (windowSize * length.amount) / 100 : length.amount;
}
