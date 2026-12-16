import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { OpenWindows, uriKey } from '../openWindows';

const tempDir = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'start-page-')), 'open-windows');

test('lists what live windows have open, and forgets a window that closes', () => {
    const dir = tempDir();
    const mine = new OpenWindows(dir);
    const other = new OpenWindows(dir, process.ppid); // another process that is certainly running
    mine.announce(['file:///c%3A/Code/api']);
    other.announce(['vscode-remote://wsl%2Bubuntu/home/dev', 'file:///c%3A/Code/notes']);
    assert.equal(mine.openKeys().size, 3);
    assert.ok(mine.openKeys().has(uriKey('file:///c%3A/Code/notes')));

    other.dispose();
    assert.deepEqual([...mine.openKeys()], [uriKey('file:///c%3A/Code/api')]);
    mine.announce([]);
    assert.equal(mine.openKeys().size, 0);
});

test('drops files of crashed windows and expired ones, survives unreadable ones', () => {
    const dir = tempDir();
    const windows = new OpenWindows(dir);
    assert.equal(windows.openKeys().size, 0); // folder not there yet

    fs.mkdirSync(dir, { recursive: true });
    const dead = path.join(dir, '2147483646.json');
    fs.writeFileSync(dead, '["file:///gone"]');
    const old = path.join(dir, `${process.ppid}.json`);
    fs.writeFileSync(old, '["file:///old"]');
    fs.utimesSync(old, 1, 1);
    fs.writeFileSync(path.join(dir, `${process.pid}.json`), '["file:///half');
    assert.equal(windows.openKeys().size, 0);
    assert.ok(!fs.existsSync(dead) && !fs.existsSync(old));
});

test('a window renews its file, and reports only real changes', t => {
    const dir = tempDir();
    const mine = new OpenWindows(dir);
    const other = path.join(dir, `${process.ppid}.json`); // running, so only its age can tell
    mine.announce(['file:///mine']);
    fs.writeFileSync(other, '["file:///other"]');
    let changes = 0;
    mine.watch(() => changes++);
    t.after(() => mine.dispose());

    const own = path.join(dir, `${process.pid}.json`);
    const aMinuteAgo = new Date(Date.now() - 60_000);
    fs.utimesSync(own, aMinuteAgo, aMinuteAgo);
    mine.renew();
    assert.ok(fs.statSync(own).mtimeMs > Date.now() - 10_000);
    assert.equal(changes, 0);

    const expired = new Date(Date.now() - 10 * 60_000);
    fs.utimesSync(other, expired, expired);
    mine.renew();
    assert.equal(changes, 1);
    assert.deepEqual([...mine.openKeys()], ['file:///mine']);

    fs.rmSync(own); // as another window does after a long sleep
    mine.renew();
    assert.ok(fs.existsSync(own));
    assert.equal(changes, 1);
});

test('local paths ignore case except on Linux; remote ones never do', () => {
    assert.equal(uriKey('file:///c%3A/Code/API/', 'win32'), 'file:///c%3a/code/api');
    assert.equal(uriKey('file:///home/API', 'linux'), 'file:///home/API');
    assert.equal(uriKey('vscode-remote://wsl%2Bubuntu/home/API', 'win32'), 'vscode-remote://wsl%2Bubuntu/home/API');
});
