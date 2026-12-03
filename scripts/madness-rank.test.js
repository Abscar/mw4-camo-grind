// Abscars Madness: the level locks (mayhem/rank.ts, rankUnlocks.ts; the level is xp.ts) and the Kaka Klicker's orders (burgerClicker.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { isLocked, KNOCK_LEVEL, levelForPrice, partLevel, pointsFromLevel, stationLevel } from '#lib/mayhem/rank.ts';
import { clearXp, levelOf, MAX_LEVEL, XP } from '#lib/mayhem/xp.ts';
import { allLocks, unlocksBetween } from '#lib/mayhem/rankUnlocks.ts';
import { MAX_BUILD_COST } from '#lib/mayhem/skills.ts';
import { DIFFICULTY } from '#lib/mayhem/rewards.ts';
import { LEVELS } from '#lib/mayhem/levels.ts';
import { BIG_SIZE, ORDER_EVERY, ORDER_MAX, ORDER_MIN, RUSH_SECS, cleanClicker, deliver, fillOrders, newClicker, nextOrderIn, orderPay, orderSize } from '#lib/mayhem/burgerClicker.ts';

const T0 = 1_800_000_000_000;

test('skill points: one per level above 1, the dearest build lands in the 20s, not in chapter 2', () => {
	assert.equal(pointsFromLevel(1), 0);
	assert.equal(pointsFromLevel(MAX_LEVEL), MAX_LEVEL - 1);
	const at = MAX_BUILD_COST + 1;
	assert.ok(at >= 18 && at <= 30, `max build at level ${at}`);
	// a first campaign (every level once, about half the medals) does not reach it yet
	let xp = 0;
	LEVELS.forEach((l, i) => (xp += clearXp(DIFFICULTY[l.id] ?? 1, true, i % 2 === 0, false) + 9 * XP.kill));
	const lv = levelOf(xp).lv;
	assert.ok(lv >= 12 && lv < at + 4, `level ${lv} after the campaign (${xp} XP)`);
});

test('locks: cheap things open at once, dearer later; every lock is inside 1 … MAX_LEVEL', () => {
	assert.equal(levelForPrice(200), 1);
	assert.ok(levelForPrice(85_000) > levelForPrice(6_000));
	assert.ok(levelForPrice(450_000) <= MAX_LEVEL);
	assert.ok(partLevel(1) < partLevel(2) && partLevel(2) < partLevel(3));
	assert.equal(stationLevel('clicker'), 1); // the Kaka Klicker is always open
	assert.equal(stationLevel('levels'), 1);
	assert.ok(isLocked(KNOCK_LEVEL, 1) && !isLocked(KNOCK_LEVEL, KNOCK_LEVEL));
	const locks = allLocks();
	assert.ok(locks.every((r) => r >= 1 && r <= MAX_LEVEL));
	// "lås massor": plenty is locked past the first levels
	assert.ok(locks.filter((r) => r > 3).length >= 40, `${locks.filter((r) => r > 3).length} locked past level 3`);
	assert.equal(unlocksBetween(0, MAX_LEVEL), locks.length);
	assert.equal(unlocksBetween(5, 5), 0);
});

test('orders: the counter fills by the clock, at most ORDER_MAX, never piles up while full', () => {
	let c = fillOrders({ ...newClicker(), at: T0 }, T0);
	assert.equal(c.ord.length, 1); // a welcome order at once
	assert.equal(nextOrderIn(c, T0), ORDER_EVERY);
	c = fillOrders(c, T0 + ORDER_EVERY * 1000 * 2 + 5);
	assert.equal(c.ord.length, 3);
	c = fillOrders(c, T0 + ORDER_EVERY * 1000 * 50);
	assert.equal(c.ord.length, ORDER_MAX);
	assert.equal(nextOrderIn(c, T0 + ORDER_EVERY * 1000 * 50), 0);
	// saved and read back
	const back = cleanClicker(JSON.parse(JSON.stringify(c)));
	assert.deepEqual(back.ord, c.ord);
	assert.equal(back.ordAt, c.ordAt);
	assert.deepEqual(cleanClicker({ ord: [1, 'x', -4, 2, 3, 4, 5, 6] }).ord.length, ORDER_MAX);
});

test('orders: size follows the kitchens, pay grows slowly, rush and big pay more, delivering takes the burgers', () => {
	const poor = { ...newClicker(), at: T0 };
	assert.equal(orderSize(poor), ORDER_MIN);
	const rich = { ...poor, own: { 'bc-factory': 4 } };
	assert.ok(orderSize(rich) > orderSize(poor));
	assert.equal(orderSize(rich, true), orderSize(rich) * BIG_SIZE);
	const a = orderPay(1_000, false, false);
	const b = orderPay(1_000_000, false, false);
	assert.ok(b.cash > a.cash && b.cash < a.cash * 10, 'log scale: never runs away like the burger count');
	assert.ok(orderPay(1_000, true, false).cash > a.cash);
	assert.ok(orderPay(10_000, false, true).cash > 2 * a.cash);
	let c = fillOrders({ ...poor, n: 10_000, total: 10_000 }, T0);
	const r = deliver(c, 0, false, T0 + 1000);
	assert.equal(r.result, 'ok');
	assert.equal(r.rush, true);
	assert.equal(r.c.n, 10_000 - ORDER_MIN);
	assert.equal(r.c.ord.length, 0);
	assert.equal(r.c.sold, 1);
	assert.ok(r.cash > 0 && r.xp > 0);
	// too few burgers / no such order
	assert.equal(deliver({ ...c, n: 5 }, 0, false, T0).result, 'broke');
	assert.equal(deliver(c, 3, false, T0).result, 'none');
	// late: no rush
	const late = deliver(c, 0, false, T0 + (RUSH_SECS + 5) * 1000);
	assert.equal(late.result, 'ok');
	assert.equal(late.rush, false);
});
