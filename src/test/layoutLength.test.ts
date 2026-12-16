import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseLength, parseMargin, toPixels } from '../layoutLength';

const fallback = { amount: 720, unit: 'px' } as const;

test('reads pixels with or without a unit, and percentages', () => {
    assert.deepEqual(parseLength('900px', fallback, 240, 3000), { amount: 900, unit: 'px' });
    assert.deepEqual(parseLength('900', fallback, 240, 3000), { amount: 900, unit: 'px' });
    assert.deepEqual(parseLength(900, fallback, 240, 3000), { amount: 900, unit: 'px' }); // older number setting
    assert.deepEqual(parseLength(' 85.5 % ', fallback, 240, 3000), { amount: 85.5, unit: '%' });
});

test('keeps values within bounds and falls back on nonsense', () => {
    assert.deepEqual(parseLength('5px', fallback, 240, 3000), { amount: 240, unit: 'px' });
    assert.deepEqual(parseLength('150%', fallback, 240, 3000), { amount: 100, unit: '%' });
    assert.deepEqual(parseLength('2%', fallback, 240, 3000), { amount: 10, unit: '%' });
    for (const bad of ['', 'big', '-5px', '12em', undefined, null]) {
        assert.deepEqual(parseLength(bad, fallback, 240, 3000), fallback, String(bad));
    }
});

test('the settings patterns in package.json accept valid sizes, defaults included', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));
    for (const name of ['maxWidth', 'maxHeight']) {
        const setting = manifest.contributes.configuration.properties[`projectsStartPage.layout.${name}`];
        const pattern = new RegExp(setting.pattern);
        for (const good of [setting.default, '900', '900px', '90%', ' 85.5 % ']) {
            assert.match(good, pattern, name);
        }
        for (const bad of ['', 'big', '-5px', '12em', 'd']) {
            assert.doesNotMatch(bad, pattern, name);
        }
    }
});

test('margins: pixels, percentages, zero; auto and nonsense leave the page centred', () => {
    assert.deepEqual(parseMargin('70px'), { amount: 70, unit: 'px' });
    assert.deepEqual(parseMargin(' 5 % '), { amount: 5, unit: '%' });
    assert.deepEqual(parseMargin('0'), { amount: 0, unit: 'px' });
    for (const none of ['auto', '', 'big', '-5px', undefined]) {
        assert.equal(parseMargin(none), undefined, String(none));
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));
    for (const name of ['marginLeft', 'marginRight']) {
        const setting = manifest.contributes.configuration.properties[`projectsStartPage.layout.${name}`];
        const pattern = new RegExp(setting.pattern);
        for (const good of [setting.default, '0', '70px', ' 5 % ']) {
            assert.match(good, pattern, name);
        }
        for (const bad of ['', 'big', '-5px', '12em']) {
            assert.doesNotMatch(bad, pattern, name);
        }
    }
});

test('percentages are of the window size', () => {
    assert.equal(toPixels({ amount: 50, unit: '%' }, 1300), 650);
    assert.equal(toPixels({ amount: 720, unit: 'px' }, 1300), 720);
});
