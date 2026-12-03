import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { describeProject, remoteLabel } from '../projectLabels';

test('labels the common remote kinds', () => {
    assert.equal(remoteLabel('file', ''), undefined);
    assert.equal(remoteLabel('vscode-remote', 'ssh-remote+build-box'), 'SSH: build-box');
    assert.equal(remoteLabel('vscode-remote', 'wsl+Ubuntu-22.04'), 'WSL: Ubuntu-22.04');
    assert.equal(remoteLabel('vscode-remote', 'dev-container+7b7d'), 'Dev Container');
    assert.equal(remoteLabel('vscode-remote', 'attached-container+abc'), 'Container');
    assert.equal(remoteLabel('vscode-remote', 'tunnel+desk'), 'Tunnel: desk');
    assert.equal(remoteLabel('vscode-vfs', 'github'), 'GitHub');
});

test('reads the host name from a hex-encoded SSH authority', () => {
    const hex = Buffer.from(JSON.stringify({ hostName: 'example.org', user: 'me' })).toString('hex');
    assert.equal(remoteLabel('vscode-remote', `ssh-remote+${hex}`), 'SSH: example.org');
});

test('a remote folder keeps its posix path; a workspace drops its extension', () => {
    const remote = describeProject(
        { scheme: 'vscode-remote', authority: 'wsl+Ubuntu', path: '/home/me/api', fsPath: '\\home\\me\\api' }, 'folder');
    assert.deepEqual(remote, { name: 'api', location: '/home/me', remote: 'WSL: Ubuntu' });

    const workspace = describeProject(
        { scheme: 'vscode-remote', authority: 'ssh-remote+box', path: '/srv/all.code-workspace', fsPath: '' }, 'workspace');
    assert.equal(workspace.name, 'all');
    assert.equal(workspace.location, '/srv');
});
