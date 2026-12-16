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

test('custom pin order overrides the selected sort, while new pins follow it', () => {
    const some = [
        project('first', 3, { pinned: true, pinOrder: 1 }),
        project('second', 2, { pinned: true, pinOrder: 0 }),
        project('new-b', 1, { pinned: true }),
        project('new-a', 0, { pinned: true }),
        project('unpinned', 4)
    ];
    assert.deepEqual(names(list.arrange(some, { sort: 'name-asc' })), ['second', 'first', 'new-a', 'new-b', 'unpinned']);
    assert.deepEqual(names(list.arrange(some, { sort: 'name-desc', query: 'first' })), ['first']);
    assert.deepEqual(names(list.arrange(some, { sort: 'recent' })), ['second', 'first', 'new-a', 'new-b', 'unpinned']);
});

test('moving pins uses the full order, including missing pins and other pages', () => {
    const some = Array.from({ length: 15 }, (_, i) =>
        project(`p${i}`, i, { uri: `p${i}`, pinned: true, missing: i === 9 }));
    const moved = list.movePin(some, 'recent', 'p10', -1);
    assert.deepEqual(moved.slice(8, 12), ['p8', 'p10', 'p9', 'p11']);
    assert.equal(moved.length, 15);
    assert.equal(list.movePin(some, 'recent', 'p0', -1), undefined);
    assert.equal(list.movePin(some, 'recent', 'p14', 1), undefined);
    assert.equal(list.movePin(some, 'recent', 'missing', 1), undefined);
    assert.equal(some[9].name, 'p9');
});

test('a pin typed to a position shifts the others, and out-of-range means first or last', () => {
    const some = ['a', 'b', 'c', 'd', 'e'].map((name, i) => project(name, i, { uri: name, pinned: true }));
    some.push(project('loose', 9, { uri: 'loose' }));
    const move = (uri: string, position: number) => list.movePinTo(some, 'recent', uri, position)?.join('');
    assert.equal(move('e', 2), 'aebcd');
    assert.equal(move('a', 4), 'bcdae');
    assert.equal(move('c', 0), 'cabde');
    assert.equal(move('c', 999), 'abdec');
    assert.equal(move('c', 3), undefined);
    assert.equal(move('c', NaN), undefined);
    assert.equal(move('unknown', 1), undefined);
    // Not pinned yet: joins the pins
    assert.equal(list.movePinTo(some, 'recent', 'loose', 2).join(' '), 'a loose b c d e');
    assert.equal(list.movePinTo(some, 'recent', 'loose', 20).join(' '), 'a b c d e loose');
    assert.deepEqual(list.movePinTo([project('x', 0, { uri: 'x' })], 'recent', 'x', 3), ['x']);
});

test('a typed position counts missing pins too, as they stay on screen', () => {
    const some = ['a', 'b', 'c', 'd'].map((name, i) => project(name, i, { uri: name, pinned: true, missing: name === 'b' }));
    const move = (uri: string, position: number) => list.movePinTo(some, 'recent', uri, position)?.join('');
    assert.equal(move('d', 2), 'adbc');
    assert.equal(move('a', 3), 'bcad');
    assert.equal(move('b', 2), undefined);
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

test('filters hide missing projects (never pinned ones) and keep only pinned ones, alone or with a search', () => {
    const some = [
        project('here', 0),
        project('gone', 1, { missing: true }),
        project('kept', 2, { pinned: true }),
        project('kept-gone', 3, { pinned: true, missing: true })
    ];
    assert.deepEqual(names(list.arrange(some, {})), ['kept', 'kept-gone', 'here', 'gone']);
    assert.deepEqual(names(list.arrange(some, { hideMissing: true })), ['kept', 'kept-gone', 'here']);
    assert.deepEqual(names(list.arrange(some, { pinnedOnly: true })), ['kept', 'kept-gone']);
    assert.deepEqual(names(list.arrange(some, { hideMissing: true, pinnedOnly: true })), ['kept', 'kept-gone']);
    assert.deepEqual(names(list.arrange(some, { pinnedOnly: true, query: 'gone' })), ['kept-gone']);
});

test('search covers every project, not only the first page', () => {
    const many = Array.from({ length: 30 }, (_, i) => project(`p${i}`, i));
    assert.deepEqual(names(list.arrange(many, { query: 'p29' })), ['p29']);
});

test('default pages hold twelve projects (3x4) and out-of-range pages clamp', () => {
    const many = Array.from({ length: 20 }, (_, i) => project(`p${i}`, i));
    assert.equal(list.pageCount(20), 2);
    assert.equal(list.pageCount(0), 1);
    assert.equal(list.pageOf(many, 0).length, 12);
    assert.equal(list.pageOf(many, 1).length, 8);
    assert.deepEqual(names(list.pageOf(many, 99)).slice(-2), ['p18', 'p19']);
    assert.equal(list.clampPage(-3, 20), 0);
});

test('page size follows the grid: a 4x4 grid pages by sixteen', () => {
    const many = Array.from({ length: 20 }, (_, i) => project(`p${i}`, i));
    assert.equal(list.pageCount(20, 16), 2);
    assert.equal(list.pageOf(many, 0, 16).length, 16);
    assert.deepEqual(names(list.pageOf(many, 1, 16)), ['p16', 'p17', 'p18', 'p19']);
    assert.equal(list.clampPage(5, 20, 16), 1);
});

test('grid size parses "columns x rows" and falls back to 3x4', () => {
    assert.deepEqual(list.parseGridSize('3x6'), { columns: 3, rows: 6, auto: false });
    assert.deepEqual(list.parseGridSize(' 4 X 4 '), { columns: 4, rows: 4, auto: false });
    for (const bad of ['', 'big', '0x3', '3x0', '20x2', 'autox3', undefined]) {
        assert.deepEqual(list.parseGridSize(bad), { columns: 3, rows: 4, auto: false }, String(bad));
    }
});

test('"Nxauto" keeps the columns and marks the rows to be fitted', () => {
    assert.deepEqual(list.parseGridSize('4xAuto'), { columns: 4, rows: 4, auto: true });
});

test('rows that fit: whole rows only, gaps between rows, kept within 1-12', () => {
    assert.equal(list.rowsThatFit(720, 112, 12), 5);  // 5*112 + 4*12 = 608; a 6th needs 732
    assert.equal(list.rowsThatFit(732, 112, 12), 6);  // exactly fits six
    assert.equal(list.rowsThatFit(50, 112, 12), 1);
    assert.equal(list.rowsThatFit(99999, 112, 12), 12);
});

test('after a page-size change the first card of the old page stays in view', () => {
    assert.equal(list.pageAfterResize(2, 9, 12), 1);  // card 18 was first; page 1 (12-23) shows it
    assert.equal(list.pageAfterResize(1, 12, 6), 2);  // card 12 -> page 2 (12-17)
    assert.equal(list.pageAfterResize(0, 12, 3), 0);
});
