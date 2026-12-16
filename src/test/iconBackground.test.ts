import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { contrast, DEFAULT_ICON_BACKGROUND, parseIconBackground } from '../iconBackground';

test('icon background: short and long hex, with a readable foreground', () => {
    assert.deepEqual(parseIconBackground('#FFF'), { background: '#ffffff', foreground: '#333333' });
    assert.deepEqual(parseIconBackground(' #1e1e1e '), { background: '#1e1e1e', foreground: '#f3f3f3' });
});

test('icon background: every grey and primary mix gets a contrast of at least 4.5:1', () => {
    assert.equal(contrast('#000000', '#ffffff'), 21);
    assert.equal(parseIconBackground('#808080')?.foreground, '#000000');
    const levels = Array.from({ length: 18 }, (_, i) => (i * 15).toString(16).padStart(2, '0'));
    for (const r of levels) {
        for (const g of levels) {
            for (const b of levels) {
                const colors = parseIconBackground(`#${r}${g}${b}`)!;
                assert.ok(contrast(colors.background, colors.foreground) >= 4.5, colors.background);
            }
        }
    }
});

test('icon background: auto keeps the theme colours, nonsense gives the default', () => {
    assert.equal(parseIconBackground('auto'), undefined);
    for (const bad of ['', 'white', '#12', '#12345', undefined, null]) {
        assert.equal(parseIconBackground(bad)?.background, DEFAULT_ICON_BACKGROUND, String(bad));
    }
});

test('icon background: the setting in package.json has the same default and accepts the same values', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));
    const setting = manifest.contributes.configuration.properties['projectsStartPage.iconBackground'];
    assert.equal(setting.default, DEFAULT_ICON_BACKGROUND);
    const pattern = new RegExp(setting.pattern);
    for (const good of [setting.default, 'auto', '#FFF', '#1e1e1e']) {
        assert.match(good, pattern);
    }
    for (const bad of ['', 'white', '#12', '#12345']) {
        assert.doesNotMatch(bad, pattern);
    }
});
