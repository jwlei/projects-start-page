import * as fs from 'fs';
import * as path from 'path';

/**
 * A folder under the projects root.
 *  - 'group':   only holds other folders (e.g. "2_Game_Valheim"). Clicking it expands it.
 *  - 'project': has files or a repo marker. Clicking it opens it; its arrow expands it.
 *  - 'folder':  a subfolder inside a project. Behaves like a project.
 * Group children are scanned up front; project and folder children load when expanded.
 */
export interface FolderNode {
    name: string;
    path: string;
    kind: 'project' | 'group' | 'folder';
    hasSubfolders: boolean;
    children: FolderNode[];
}

const SKIPPED_FOLDERS = new Set(['node_modules', '__pycache__']);
const PROJECT_MARKERS = new Set(['.git', '.vscode', '.idea', '.vs']);
const IGNORED_FILES = new Set(['desktop.ini', 'thumbs.db']);

export function scanProjectsRoot(root: string, maxDepth = 3): FolderNode[] {
    return scan(root, 1, maxDepth);
}

/** One level of subfolders inside a project, for expanding it on demand. */
export function listSubfolders(dir: string): FolderNode[] {
    return visibleSubfolders(readEntries(dir)).map(name => {
        const folderPath = path.join(dir, name);
        return {
            name,
            path: folderPath,
            kind: 'folder',
            hasSubfolders: visibleSubfolders(readEntries(folderPath)).length > 0,
            children: []
        };
    });
}

function scan(dir: string, depth: number, maxDepth: number): FolderNode[] {
    return visibleSubfolders(readEntries(dir)).map(name => {
        const folderPath = path.join(dir, name);
        const entries = readEntries(folderPath);
        const isGroup = depth < maxDepth && isGroupFolder(entries);
        return {
            name,
            path: folderPath,
            kind: isGroup ? 'group' : 'project',
            hasSubfolders: visibleSubfolders(entries).length > 0,
            children: isGroup ? scan(folderPath, depth + 1, maxDepth) : []
        };
    });
}

/** True when target is root itself or somewhere below it. */
export function isInside(root: string, target: string): boolean {
    const relative = path.relative(root, target);
    return !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** A group has subfolders, but no files and no repo/editor marker of its own. */
export function isGroupFolder(entries: fs.Dirent[]): boolean {
    const hasMarker = entries.some(e => PROJECT_MARKERS.has(e.name));
    const hasFile = entries.some(e => e.isFile() && !e.name.startsWith('.') && !IGNORED_FILES.has(e.name.toLowerCase()));
    return !hasMarker && !hasFile && visibleSubfolders(entries).length > 0;
}

function visibleSubfolders(entries: fs.Dirent[]): string[] {
    return entries
        .filter(e => e.isDirectory() && !e.name.startsWith('.') && !SKIPPED_FOLDERS.has(e.name))
        .map(e => e.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function readEntries(dir: string): fs.Dirent[] {
    try {
        return fs.readdirSync(dir, { withFileTypes: true });
    } catch {
        return []; // unreadable folder: treat as an empty project rather than failing the page
    }
}
