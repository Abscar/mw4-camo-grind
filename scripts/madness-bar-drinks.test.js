// Abscars Madness: a seat at Skeddbar's counter and its drink menu (mayhem/barDrinks.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BUZZ_MAX, DRINKS, addBuzz, buyDrink, cleanBar, drinkById, fadeBuzz, sway } from '#lib/mayhem/barDrinks.ts';
import { BAR_SPOTS, BarWalk } from '#lib/mayhem/barWalk.ts';

test('the menu: unique stored ids, a picture for every drink, sane prices, the water is free', () => {
	const ids = DRINKS.map((d) => d.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const d of DRINKS) {
		assert.match(d.id, /^dr-[a-z]+$/);
		assert.ok(d.name.length > 0 && d.name.length <= 24, d.id);
		assert.ok(d.line.length > 0 && d.line.length <= 38, d.id);
		assert.ok(Number.isInteger(d.price) && d.price >= 0 && d.price <= 500, d.id);
		assert.ok(existsSync(new URL(`../src/lib/assets/mayhem/skeddbar/drink-${d.pic}.webp`, import.meta.url)), d.pic);
	}
	assert.equal(drinkById('dr-vatten').price, 0);
	for (const p of ['sitta', 'meny']) assert.ok(existsSync(new URL(`../src/lib/assets/mayhem/skeddbar/${p}.webp`, import.meta.url)), p);
});

test('buying: costs cash, counts the drink, refused when you are short; water works on an empty wallet', () => {
	let s = cleanBar(undefined);
	assert.deepEqual(s, { paid: 0, n: {} });
	s = buyDrink(s, 'dr-stark', 100);
	assert.equal(s.paid, 45);
	assert.equal(s.n['dr-stark'], 1);
	assert.equal(buyDrink(s, 'dr-klover', 139), null);
	assert.equal(buyDrink(s, 'nope', 1e6), null);
	const w = buyDrink(s, 'dr-vatten', 0);
	assert.equal(w.paid, 45);
	assert.equal(w.n['dr-vatten'], 1);
});

test('the save is cleaned, clamped, never dropped; unknown fields and drinks are kept', () => {
	const s = cleanBar({ paid: 1e15, n: { 'dr-stark': 3, 'dr-new': 2, bad: -4, nan: NaN }, more: 'x' });
	assert.equal(s.paid, 1e9);
	assert.deepEqual(s.n, { 'dr-stark': 3, 'dr-new': 2 });
	assert.equal(s.more, 'x');
	assert.deepEqual(cleanBar('junk'), { paid: 0, n: {} });
});

test('the buzz: drinks add, water takes off, it caps and wears off, the bar only sways when buzzed', () => {
	const beer = drinkById('dr-stark');
	let b = addBuzz(0, beer);
	assert.equal(b, 1);
	b = addBuzz(b, drinkById('dr-vatten'));
	assert.equal(b, 0);
	for (let i = 0; i < 20; i++) b = addBuzz(b, drinkById('dr-klover'));
	assert.equal(b, BUZZ_MAX);
	assert.equal(fadeBuzz(1, 45), 0);
	assert.ok(fadeBuzz(1, 10) < 1 && fadeBuzz(1, 10) > 0);
	assert.equal(fadeBuzz(NaN, 1), 0);
	assert.deepEqual(sway(0, 3), { roll: 0, dx: 0, dy: 0 });
	let most = 0;
	for (let t = 0; t < 20; t += 0.1) most = Math.max(most, Math.abs(sway(BUZZ_MAX, t).roll));
	assert.ok(most > 0.02 && most < 0.06);
});

test('the bar has a seat to use, by the stools, on the floor', () => {
	const seat = BAR_SPOTS.find((s) => s.id === 'seat');
	assert.ok(seat);
	const w = new BarWalk(seat.x);
	assert.equal(w.near(), 'seat');
});
