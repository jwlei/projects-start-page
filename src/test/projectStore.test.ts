import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import type * as vscode from 'vscode';
import { ProjectStore } from '../projectStore';

class Memory implements vscode.Memento {
    private values = new Map<string, unknown>();
    keys(): readonly string[] { return [...this.values.keys()]; }
    get<T>(key: string): T | undefined;
    get<T>(key: string, defaultValue: T): T;
    get<T>(key: string, defaultValue?: T): T | undefined {
        return this.values.has(key) ? this.values.get(key) as T : defaultValue;
    }
    async update(key: string, value: unknown): Promise<void> {
        this.values.set(key, value);
    }
}

test('pin order persists, preserves metadata and is cleared on unpin', async () => {
    const state = new Memory();
    const store = new ProjectStore(state);
    await store.update('a', 'folder', { pinned: true, note: 'note' });
    await store.update('b', 'workspace', { pinned: true });
    await store.reorderPins(['b', 'a']);

    const restored = new ProjectStore(state);
    assert.equal(restored.get('b')?.pinOrder, 0);
    assert.equal(restored.get('a')?.pinOrder, 1);
    assert.equal(restored.get('a')?.note, 'note');
    await restored.update('a', 'folder', { pinned: false });
    await restored.update('a', 'folder', { pinned: true });
    assert.equal(restored.get('a')?.pinOrder, undefined);
});

test('a project given a position is pinned there and keeps its note', async () => {
    const store = new ProjectStore(new Memory());
    await store.update('a', 'folder', { pinned: true });
    await store.update('b', 'workspace', { note: 'note' });
    await store.reorderPins(['b', 'a'], { uri: 'b', kind: 'workspace' });
    assert.deepEqual(store.get('b'), { uri: 'b', kind: 'workspace', note: 'note', pinned: true, pinOrder: 0 });
    assert.equal(store.get('a')?.pinOrder, 1);
});

test('rejects stale or invalid pin orders without changing metadata', async () => {
    const store = new ProjectStore(new Memory());
    await store.update('a', 'folder', { pinned: true });
    await store.update('b', 'folder', { pinned: true });
    for (const order of [['a'], ['a', 'a'], ['a', 'missing']]) {
        await assert.rejects(store.reorderPins(order));
        assert.equal(store.get('a')?.pinOrder, undefined);
        assert.equal(store.get('b')?.pinOrder, undefined);
    }
});
