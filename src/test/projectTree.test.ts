import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { isInside, listSubfolders, scanProjectsRoot } from '../projectTree';

let root: string;

function make(relative: string, file?: string) {
    const dir = path.join(root, relative);
    fs.mkdirSync(dir, { recursive: true });
    if (file) {
        fs.writeFileSync(path.join(dir, file), '');
    }
}

before(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'startpage-tree-'));
    make('2_Games/ModA', 'mod.cs');          // group: only subfolders
    make('2_Games/ModB/.git');               // project via marker, no files
    make('app', 'package.json');             // project: has a file
    make('app/src', 'index.ts');
    make('empty');                           // empty folder: openable project
    make('withIni/sub', 'x.txt');
    fs.writeFileSync(path.join(root, 'withIni', 'desktop.ini'), ''); // Windows clutter does not make a project
    make('.cache/stuff', 'a');               // hidden: skipped
    make('node_modules/pkg', 'a');           // skipped
});

after(() => fs.rmSync(root, { recursive: true, force: true }));

test('folders holding only subfolders are groups, everything else is a project', () => {
    const nodes = scanProjectsRoot(root);
    const byName = Object.fromEntries(nodes.map(n => [n.name, n]));

    assert.deepEqual(nodes.map(n => n.name), ['2_Games', 'app', 'empty', 'withIni']);
    assert.equal(byName['2_Games'].kind, 'group');
    assert.deepEqual(byName['2_Games'].children.map(c => [c.name, c.kind]), [['ModA', 'project'], ['ModB', 'project']]);
    assert.equal(byName['app'].kind, 'project');
    assert.deepEqual(byName['app'].children, [], 'projects are not descended into');
    assert.equal(byName['empty'].kind, 'project');
    assert.equal(byName['withIni'].kind, 'group');
});

test('projects are flagged expandable only when they have visible subfolders', () => {
    const byName = Object.fromEntries(scanProjectsRoot(root).map(n => [n.name, n]));
    assert.equal(byName['app'].hasSubfolders, true);
    assert.equal(byName['empty'].hasSubfolders, false);
    const modB = byName['2_Games'].children.find(c => c.name === 'ModB');
    assert.equal(modB?.hasSubfolders, false, '.git alone does not count');
});

test('listSubfolders loads one level inside a project, as openable folders', () => {
    const children = scanProjectsRoot(root).find(n => n.name === 'app')!;
    assert.deepEqual(
        listSubfolders(children.path).map(c => [c.name, c.kind, c.hasSubfolders, c.children.length]),
        [['src', 'folder', false, 0]]
    );
});

test('isInside accepts the root and anything below it only', () => {
    assert.equal(isInside(root, root), true);
    assert.equal(isInside(root, path.join(root, 'app', 'src')), true);
    assert.equal(isInside(root, path.dirname(root)), false);
    assert.equal(isInside(root, root + '-sibling'), false);
});

test('stops descending at maxDepth', () => {
    const nodes = scanProjectsRoot(root, 1);
    assert.equal(nodes.find(n => n.name === '2_Games')?.kind, 'project');
});

test('a missing root gives an empty list instead of throwing', () => {
    assert.deepEqual(scanProjectsRoot(path.join(root, 'does-not-exist')), []);
});
