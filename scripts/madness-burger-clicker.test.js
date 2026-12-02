// Abscars Madness: the Burger Clicker under the Helipad (mayhem/burgerClicker.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAY_CAP, CLICKER_ITEMS, MAX_BURGERS, MAX_OWNED, MAX_TAP_LV, TAP_ID, buy, cleanClicker, costOf, countAt, newClicker, rateOf, settle, shortNum, tap, tapOf } from '#lib/mayhem/burgerClicker.ts';

const T0 = 1_800_000_000_000;

test('the item list: stable ids, prices and rates climb, one picture each', () => {
	const ids = CLICKER_ITEMS.map((i) => i.id);
	// stored ids: never rename or reuse (add new ones at the end)
	assert.deepEqual(ids, ['bc-spatula', 'bc-pan', 'bc-grill', 'bc-truck', 'bc-drive', 'bc-factory', 'bc-drone', 'bc-chopper', 'bc-moon']);
	assert.equal(new Set(CLICKER_ITEMS.map((i) => i.pic)).size, CLICKER_ITEMS.length);
	const makers = CLICKER_ITEMS.filter((i) => i.rate > 0);
	for (let i = 1; i < makers.length; i++) {
		assert.ok(makers[i].cost > makers[i - 1].cost, makers[i].id);
		assert.ok(makers[i].rate > makers[i - 1].rate, makers[i].id);
		// a dearer kitchen pays back slower, so the cheap ones stay worth buying
		assert.ok(makers[i].cost / makers[i].rate > makers[i - 1].cost / makers[i - 1].rate, makers[i].id);
	}
	for (const i of CLICKER_ITEMS) assert.ok(i.name.length <= 22 && i.what.length <= 60, i.id);
});

test('a new clicker has nothing; a tap gives one burger', () => {
	let c = newClicker();
	assert.equal(countAt(c, T0), 0);
	assert.equal(rateOf(c), 0);
	assert.equal(tapOf(c), 1);
	const r = tap(c, T0);
	c = r.c;
	assert.equal(r.gain, 1);
	assert.deepEqual([c.n, c.total, c.taps, c.at], [1, 1, 1, T0]);
});

test('buying: costs burgers, the next one is dearer, broke buys nothing', () => {
	let c = { ...newClicker(), n: 40, total: 40, at: T0 };
	assert.equal(costOf(c, 'bc-pan'), 15);
	let r = buy(c, 'bc-pan', T0);
	assert.equal(r.result, 'ok');
	c = r.c;
	assert.equal(c.n, 25);
	assert.equal(c.own['bc-pan'], 1);
	assert.equal(costOf(c, 'bc-pan'), 18); // ceil(15 × 1.15)
	r = buy(c, 'bc-pan', T0);
	assert.equal(r.result, 'ok');
	c = r.c;
	r = buy(c, 'bc-pan', T0);
	assert.equal(r.result, 'broke');
	assert.equal(r.c.n, c.n);
	assert.equal(r.c.own['bc-pan'], 2);
	assert.equal(buy(c, 'bc-nope', T0).result, 'unknown');
	// the total ever made never goes down when you spend
	assert.equal(c.total, 40);
});

test('the kitchens grill by themselves, also while away, up to the cap', () => {
	let c = { ...newClicker(), n: 0, own: { 'bc-grill': 3, 'bc-pan': 5 }, at: T0 };
	assert.equal(rateOf(c), 4);
	assert.equal(countAt(c, T0 + 10_000), 40);
	// reading the count changes nothing
	assert.equal(c.n, 0);
	const s = settle(c, T0 + 60_000);
	assert.equal(s.made, 240);
	assert.deepEqual([s.c.n, s.c.total, s.c.at], [240, 240, T0 + 60_000]);
	// a week away pays the cap, not the week
	assert.equal(countAt(c, T0 + 7 * 86_400_000), 4 * AWAY_CAP);
	// a clock that went backwards gives nothing (and takes nothing)
	assert.equal(countAt({ ...c, n: 9 }, T0 - 5000), 9);
	// settling twice never pays twice
	assert.equal(settle(s.c, T0 + 60_000).made, 0);
});

test('the spatula doubles the tap; kitchens add a little to every tap', () => {
	let c = { ...newClicker(), n: 1e6, total: 1e6, at: T0 };
	assert.equal(costOf(c, TAP_ID), 100);
	c = buy(c, TAP_ID, T0).c;
	assert.equal(tapOf(c), 2);
	assert.equal(costOf(c, TAP_ID), 300);
	c = buy(c, TAP_ID, T0).c;
	assert.equal(tapOf(c), 4);
	c = { ...c, own: { ...c.own, 'bc-factory': 10 } }; // 2 600 a second
	assert.equal(tapOf(c), 4 + 52);
});

test('a saved clicker is clamped, never thrown away', () => {
	assert.deepEqual(cleanClicker(null), newClicker());
	assert.deepEqual(cleanClicker('x'), newClicker());
	const c = cleanClicker({ n: 1e30, total: 5, taps: 12.7, own: { 'bc-pan': 1e9, 'bc-spatula': 999, 'bc-future': 3, 'BAD ID': 4, 'bc-grill': -2, 'bc-truck': 'x' }, at: T0 });
	assert.equal(c.n, MAX_BURGERS);
	assert.equal(c.total, MAX_BURGERS); // never less than what is in the bank
	assert.equal(c.taps, 12);
	assert.deepEqual(c.own, { 'bc-pan': MAX_OWNED, 'bc-spatula': MAX_TAP_LV, 'bc-future': 3 }); // a newer page's item is kept
	assert.equal(c.at, T0);
	// at the caps nothing more can be bought, and the count never passes the ceiling
	assert.equal(buy(c, 'bc-pan', T0).result, 'max');
	assert.equal(buy(c, TAP_ID, T0).result, 'max');
	assert.equal(tap(c, T0).c.n, MAX_BURGERS);
	assert.ok(Number.isFinite(tapOf(c)) && Number.isFinite(rateOf(c)));
	// it survives a round trip through JSON unchanged
	assert.deepEqual(cleanClicker(JSON.parse(JSON.stringify(c))), c);
});

test('short numbers for the big screen', () => {
	assert.equal(shortNum(0), '0');
	assert.equal(shortNum(999.9), '999');
	assert.equal(shortNum(1000), '1.00K');
	assert.equal(shortNum(1259), '1.25K');
	assert.equal(shortNum(38_460_000), '38.4M');
	assert.equal(shortNum(999_999), '999K');
	assert.equal(shortNum(2_070_000_000), '2.07B');
	assert.equal(shortNum(MAX_BURGERS), '1.00Q');
	assert.equal(shortNum(-5), '0');
});

test('a whole game can be played: every kitchen is reachable in order', () => {
	// tap, then always buy the dearest thing you can afford; half an hour of taps must reach the truck
	let c = newClicker();
	let now = T0;
	for (let i = 0; i < 1800; i++) {
		now += 1000;
		for (let k = 0; k < 4; k++) c = tap(c, now).c;
		for (const it of [...CLICKER_ITEMS].reverse()) {
			const r = buy(c, it.id, now);
			if (r.result === 'ok') c = r.c;
		}
	}
	assert.ok(c.own['bc-grill'] > 0, 'a grill within ten minutes');
	assert.ok(c.own['bc-truck'] > 0, 'a food truck within half an hour');
	assert.ok(rateOf(c) > 10);
	assert.ok(c.total >= c.n);
});
