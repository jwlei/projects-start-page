import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { parseLength, toPixels } from '../layoutLength';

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

test('percentages are of the window size', () => {
    assert.equal(toPixels({ amount: 50, unit: '%' }, 1300), 650);
    assert.equal(toPixels({ amount: 720, unit: 'px' }, 1300), 720);
});
