/** Colours of the tile behind a card's icon: the configured background, and what stays readable on it. */
export interface IconColors {
    background: string;
    /** For text icons and the default folder, which would otherwise use a theme colour. */
    foreground: string;
}

export const DEFAULT_ICON_BACKGROUND = '#ffffff';

/** Reads "#rgb" or "#rrggbb"; "auto" gives undefined (theme colours), anything unreadable the default. */
export function parseIconBackground(raw: unknown): IconColors | undefined {
    const text = String(raw ?? '').trim().toLowerCase();
    if (text === 'auto') {
        return undefined;
    }
    let background = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(text) ? text : DEFAULT_ICON_BACKGROUND;
    if (background.length === 4) {
        background = '#' + [...background.slice(1)].map(digit => digit + digit).join('');
    }
    return { background, foreground: readableOn(background) };
}

/** Soft dark or light grey; on mid-tones, where neither reaches WCAG AA, black or white (one always does). */
function readableOn(background: string): string {
    const best = (a: string, b: string) => contrast(a, background) >= contrast(b, background) ? a : b;
    const soft = best('#333333', '#f3f3f3');
    return contrast(soft, background) >= 4.5 ? soft : best('#000000', '#ffffff');
}

/** WCAG contrast ratio of two "#rrggbb" colours, 1 to 21. */
export function contrast(a: string, b: string): number {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + 0.05) / (dark + 0.05);
}

/** WCAG relative luminance, 0 to 1. */
function luminance(color: string): number {
    const [r, g, b] = [1, 3, 5].map(i => {
        const channel = parseInt(color.slice(i, i + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
