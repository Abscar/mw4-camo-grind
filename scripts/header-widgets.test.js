// The header widgets' layout shape and placement maths (2026-11-29): `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanLayout, cleanPos, fitScale, leftOf, shareOf, fromRect, S_MIN, S_MAX } from '../src/lib/headerWidgets.ts';

test('cleanLayout: keeps known parts, clamps numbers, drops junk', () => {
	assert.equal(cleanLayout(null), null);
	assert.equal(cleanLayout({ v: 2, items: {} }), null);
	assert.equal(cleanLayout({ v: 1, items: {} }), null);
	const l = cleanLayout({
		v: 1,
		items: { tv: { x: 3, y: -5, s: 9 }, squad: { x: 0.2, y: 40, s: 1, w: 663.4 }, ghost: { x: 0, y: 0, s: 1 }, buddy: { x: 'a', y: 0, s: 1 } }
	});
	assert.deepEqual(l, { v: 1, items: { tv: { x: 1, y: -5, s: S_MAX }, squad: { x: 0.2, y: 40, s: 1, w: 663 } } });
	assert.equal(cleanPos({ x: 0.5, y: 10, s: 0.1 }).s, S_MIN);
});

test('placement: share of the free room keeps a part inside at any width', () => {
	assert.equal(leftOf(0, 300, 1200), 0);
	assert.equal(leftOf(1, 300, 1200), 900);
	assert.equal(leftOf(0.5, 300, 1200), 450);
	assert.equal(leftOf(1, 1300, 1200), 0); // wider than the room: flush left
	assert.equal(shareOf(450, 300, 1200), 0.5);
	assert.equal(shareOf(-50, 300, 1200), 0);
	assert.equal(shareOf(5000, 300, 1200), 1);
	assert.equal(shareOf(10, 1300, 1200), 0);
	// round trip
	assert.equal(leftOf(shareOf(333, 400, 1500), 400, 1500), 333);
});

test('fitScale never lets a part grow wider than the header', () => {
	assert.equal(fitScale(2, 400, 1200), 2);
	assert.equal(fitScale(2, 800, 1200), 1.5);
	assert.equal(fitScale(1, 0, 1200), 1);
});

test('fromRect: grid place → widget position, widths only for the squad and the billboard', () => {
	assert.deepEqual(fromRect(0, 12.4, 663, 1200, 'squad'), { x: 0, y: 12, s: 1, w: 663 });
	assert.deepEqual(fromRect(900, -8, 300, 1200, 'tv'), { x: 1, y: -8, s: 1 });
	assert.equal(fromRect(100, 0, 380, 1200, 'board').w, 380);
});

import { streakOf, EXTRA_WIDGETS } from '../src/lib/headerWidgets.ts';

test('extra widgets survive cleaning, unknown ones go', () => {
	const l = cleanLayout({ v: 1, items: { note: { x: 0.5, y: 30, s: 1 }, radar: { x: 0, y: 0, s: 1.2 }, bogus: { x: 0, y: 0, s: 1 } } });
	assert.deepEqual(Object.keys(l.items).sort(), ['note', 'radar']);
	assert.equal(EXTRA_WIDGETS.length, 15);
	assert.equal(new Set(EXTRA_WIDGETS).size, 15);
});

test('streakOf: days in a row, today or yesterday, and the best run', () => {
	const day = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
	const now = day(2026, 11, 29, 18);
	assert.deepEqual(streakOf([], now), { current: 0, best: 0, today: false });
	assert.deepEqual(streakOf([day(2026, 11, 29), day(2026, 11, 28), day(2026, 11, 27, 23)], now), { current: 3, best: 3, today: true });
	// nothing today yet: the run up to yesterday still counts
	assert.deepEqual(streakOf([day(2026, 11, 28), day(2026, 11, 27)], now), { current: 2, best: 2, today: false });
	// a gap breaks it; an older longer run is the best
	assert.deepEqual(streakOf([day(2026, 11, 29), day(2026, 11, 20), day(2026, 11, 19), day(2026, 11, 18), day(2026, 11, 18, 20)], now), { current: 1, best: 3, today: true });
});
