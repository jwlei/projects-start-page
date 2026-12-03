import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { validateProjectName } from '../projectName';

test('accepts plain names and names inside a group', () => {
    assert.equal(validateProjectName('my-project'), undefined);
    assert.equal(validateProjectName('  spaced name  '), undefined);
    assert.equal(validateProjectName('2_Game_Valheim/NewMod'), undefined);
    assert.equal(validateProjectName('1_Misc\\tool'), undefined);
});

test('rejects names Windows cannot create', () => {
    for (const bad of ['', '   ', 'a:b', 'what?', 'pipe|name', 'trailing.', 'group /inner', 'CON', 'nul.txt', 'COM1']) {
        assert.ok(validateProjectName(bad), `expected "${bad}" to be rejected`);
    }
});

test('rejects anything that escapes the projects folder', () => {
    for (const bad of ['C:\\elsewhere', '/abs/path', '../outside', 'group/../../x', 'a//b', 'a/']) {
        assert.ok(validateProjectName(bad), `expected "${bad}" to be rejected`);
    }
});
