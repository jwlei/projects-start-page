import * as fs from 'fs';
import * as path from 'path';

export type ResolvedIcon =
    | { kind: 'image'; src: string }
    | { kind: 'text'; text: string }
    | { kind: 'none' };

const IMAGE_MIME: Record<string, string> = {
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon'
};

export const IMAGE_EXTENSIONS = Object.keys(IMAGE_MIME).map(ext => ext.slice(1));

/** Files picked up automatically when no icon is configured, first match wins. */
export const AUTO_ICON_FILES = [
    '.vscode/icon.svg', '.vscode/icon.png',
    'icon.svg', 'icon.png', 'logo.svg', 'logo.png',
    'favicon.svg', 'favicon.png', 'favicon.ico',
    'public/favicon.svg', 'public/favicon.png', 'public/favicon.ico',
    'assets/icon.svg', 'assets/icon.png', 'assets/logo.svg', 'assets/logo.png'
];

const MAX_ICON_BYTES = 512 * 1024;

/** Paths compare case-insensitively on Windows, so settings keys must too. */
export function pathKey(p: string): string {
    const normalized = path.normalize(p).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

export function buildIconLookup(configured: Record<string, string>): Map<string, string> {
    const lookup = new Map<string, string>();
    for (const [folder, icon] of Object.entries(configured)) {
        if (typeof icon === 'string' && icon.trim()) {
            lookup.set(pathKey(folder), icon.trim());
        }
    }
    return lookup;
}

export function isImagePath(value: string): boolean {
    return path.extname(value).toLowerCase() in IMAGE_MIME;
}

/**
 * Configured icon first (emoji/text, or an image path absolute or relative to the project),
 * then a well-known icon file inside the project, else none.
 */
export function resolveIcon(projectPath: string, lookup: Map<string, string>): ResolvedIcon {
    const configured = lookup.get(pathKey(projectPath));
    if (configured) {
        if (!isImagePath(configured)) {
            return { kind: 'text', text: configured };
        }
        const src = toDataUri(path.resolve(projectPath, configured));
        if (src) {
            return { kind: 'image', src };
        }
    }

    for (const relative of AUTO_ICON_FILES) {
        const src = toDataUri(path.join(projectPath, relative));
        if (src) {
            return { kind: 'image', src };
        }
    }
    return { kind: 'none' };
}

/** Inline the image so the webview needs no access to arbitrary folders on disk. */
function toDataUri(file: string): string | undefined {
    const mime = IMAGE_MIME[path.extname(file).toLowerCase()];
    if (!mime) {
        return undefined;
    }
    try {
        const stat = fs.statSync(file);
        if (!stat.isFile() || stat.size > MAX_ICON_BYTES) {
            return undefined;
        }
        return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
    } catch {
        return undefined;
    }
}
