import * as vscode from 'vscode';

export type SortMode = 'recent' | 'name-asc' | 'name-desc' | 'location';
export const SORT_MODES: SortMode[] = ['recent', 'name-asc', 'name-desc', 'location'];

export type ProjectKind = 'folder' | 'workspace';

/**
 * What we remember about a project ourselves. uri/kind are kept so a pinned project can be
 * shown even after VS Code drops it from its own recent list.
 */
export interface ProjectMeta {
    uri: string;
    kind: ProjectKind;
    pinned?: boolean;
    pinOrder?: number;
    note?: string;
    color?: string;
}

const META_KEY = 'startPage.projects';
const SORT_KEY = 'startPage.sort';

export class ProjectStore {
    constructor(private readonly state: vscode.Memento & { setKeysForSync?(keys: readonly string[]): void }) {
        // Pins, notes and sort follow the user across machines with Settings Sync
        state.setKeysForSync?.([META_KEY, SORT_KEY]);
    }

    all(): Record<string, ProjectMeta> {
        return this.state.get<Record<string, ProjectMeta>>(META_KEY, {});
    }

    get(uri: string): ProjectMeta | undefined {
        return this.all()[uri];
    }

    /** Merges a change; drops the entry once it no longer carries anything worth keeping. */
    async update(uri: string, kind: ProjectKind, change: Partial<Omit<ProjectMeta, 'uri' | 'kind'>>): Promise<void> {
        const all = { ...this.all() };
        const next: ProjectMeta = { ...all[uri], ...change, uri, kind };
        if (!next.pinned) {
            delete next.pinOrder;
        }
        if (!next.pinned && !next.note && !next.color) {
            delete all[uri];
        } else {
            all[uri] = next;
        }
        await this.state.update(META_KEY, all);
    }

    /** Saves the order of all pins; `added` is pinned along the way if it was not yet. */
    async reorderPins(uris: string[], added?: { uri: string; kind: ProjectKind }): Promise<void> {
        const all = { ...this.all() };
        if (added) {
            all[added.uri] = { ...all[added.uri], ...added, pinned: true };
        }
        const pinned = Object.values(all).filter(meta => meta.pinned);
        if (uris.length !== pinned.length || new Set(uris).size !== uris.length ||
            uris.some(uri => !all[uri]?.pinned)) {
            throw new Error('Pinned projects changed while reordering');
        }
        uris.forEach((uri, index) => {
            all[uri] = { ...all[uri], pinOrder: index };
        });
        await this.state.update(META_KEY, all);
    }

    async forget(uri: string): Promise<void> {
        const all = { ...this.all() };
        delete all[uri];
        await this.state.update(META_KEY, all);
    }

    getSort(): SortMode {
        const sort = this.state.get<SortMode>(SORT_KEY, 'recent');
        return SORT_MODES.includes(sort) ? sort : 'recent';
    }

    async setSort(sort: SortMode): Promise<void> {
        if (SORT_MODES.includes(sort)) {
            await this.state.update(SORT_KEY, sort);
        }
    }
}
