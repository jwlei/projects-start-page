import { test } from 'node:test';
import * as assert from 'node:assert/strict';

// Plain JS that also runs in the webview; loaded from media/ relative to out/test/
// eslint-disable-next-line @typescript-eslint/no-var-requires
const list = require('../../media/recentList.js');

const project = (name: string, recency: number, extra: Record<string, unknown> = {}) =>
    ({ name, location: `C:\\Projects\\${name}`, recency, pinned: false, ...extra });

const projects = [
    project('zeta', 0),
    project('Alpha', 1, { note: 'client billing api' }),
    project('mod2', 2, { location: 'C:\\Projects\\2_Game_Valheim' }),
    project('mod10', 3, { location: 'C:\\Projects\\2_Game_Valheim' }),
    project('kept', 50, { pinned: true }),
    project('api', 4, { remote: 'SSH: build-box', location: '/srv' })
];

const names = (items: { name: string }[]) => items.map(p => p.name);

test('pinned projects come first in every sort', () => {
    for (const sort of ['recent', 'name-asc', 'name-desc', 'location']) {
        assert.equal(list.arrange(projects, { sort })[0].name, 'kept', sort);
    }
});

test('sorts by recency, by name with natural numbers, and by location', () => {
    assert.deepEqual(names(list.arrange(projects, { sort: 'recent' })), ['kept', 'zeta', 'Alpha', 'mod2', 'mod10', 'api']);
    assert.deepEqual(names(list.arrange(projects, { sort: 'name-asc' })), ['kept', 'Alpha', 'api', 'mod2', 'mod10', 'zeta']);
    assert.deepEqual(names(list.arrange(projects, { sort: 'name-desc' })), ['kept', 'zeta', 'mod10', 'mod2', 'api', 'Alpha']);
    // Same location: grouped together, then by name
    const byLocation = names(list.arrange(projects, { sort: 'location' }));
    assert.equal(byLocation.indexOf('mod10'), byLocation.indexOf('mod2') + 1);
});

test('search matches name, location, note and remote label; every word must match', () => {
    assert.deepEqual(names(list.arrange(projects, { query: 'billing' })), ['Alpha']);
    assert.deepEqual(names(list.arrange(projects, { query: 'valheim 10' })), ['mod10']);
    assert.deepEqual(names(list.arrange(projects, { query: 'build-box' })), ['api']);
    assert.deepEqual(names(list.arrange(projects, { query: 'ALPHA' })), ['Alpha']);
});

test('search covers every project, not only the first page', () => {
    const many = Array.from({ length: 30 }, (_, i) => project(`p${i}`, i));
    assert.deepEqual(names(list.arrange(many, { query: 'p29' })), ['p29']);
});

test('pages hold nine projects and out-of-range pages clamp', () => {
    const many = Array.from({ length: 20 }, (_, i) => project(`p${i}`, i));
    assert.equal(list.pageCount(20), 3);
    assert.equal(list.pageCount(0), 1);
    assert.equal(list.pageOf(many, 0).length, 9);
    assert.equal(list.pageOf(many, 2).length, 2);
    assert.deepEqual(names(list.pageOf(many, 99)), ['p18', 'p19']);
    assert.equal(list.clampPage(-3, 20), 0);
});

test('page size follows the grid: a 4x4 grid pages by sixteen', () => {
    const many = Array.from({ length: 20 }, (_, i) => project(`p${i}`, i));
    assert.equal(list.pageCount(20, 16), 2);
    assert.equal(list.pageOf(many, 0, 16).length, 16);
    assert.deepEqual(names(list.pageOf(many, 1, 16)), ['p16', 'p17', 'p18', 'p19']);
    assert.equal(list.clampPage(5, 20, 16), 1);
});

test('grid size parses "columns x rows" and falls back to 3x3', () => {
    assert.deepEqual(list.parseGridSize('3x6'), { columns: 3, rows: 6 });
    assert.deepEqual(list.parseGridSize(' 4 X 4 '), { columns: 4, rows: 4 });
    for (const bad of ['', 'big', '0x3', '3x0', '20x2', undefined]) {
        assert.deepEqual(list.parseGridSize(bad), { columns: 3, rows: 3 }, String(bad));
    }
});
