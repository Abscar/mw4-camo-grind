// Abscars Madness' Workshop (src/lib/mayhem/workshop.ts): buying with cash, levels, looks, sets, the money printer,
// burger items, a broken save.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	buyBurgerItem,
	buyWs,
	burgerIdsIn,
	cleanWorkshop,
	emptyPress,
	nextCost,
	NO_WORKSHOP,
	perksOf,
	pileOf,
	pressHolds,
	rankOf,
	SETS,
	setItems,
	wear,
	worn,
	WS_ITEMS
} from '../src/lib/mayhem/workshop.ts';

const H = 3_600_000;
const none = new Set();

test('ids are unique, look like stored ids, prices go up level by level', () => {
	const ids = WS_ITEMS.map((i) => i.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const it of WS_ITEMS) {
		assert.match(it.id, /^[a-z0-9-]{2,24}$/);
		assert.ok(it.cost.length >= 1);
		for (let i = 1; i < it.cost.length; i++) assert.ok(it.cost[i] > it.cost[i - 1], it.id);
		if (it.tiers) assert.equal(it.tiers.length, it.cost.length, it.id);
		if (it.burgers) assert.ok(it.id.startsWith('mhb-'), it.id);
		assert.ok(it.name.length <= 40);
	}
	// a long goal at the top (the statue: a million until the 2026-12-03 balance, now about half)
	assert.ok(WS_ITEMS.some((i) => !i.burgers && i.cost.at(-1) >= 400_000));
});

test('buying: costs cash, levels up to the max, refuses when broke', () => {
	let w = cleanWorkshop(undefined);
	assert.equal(buyWs(w, 'up-heli', 100, 0).result, 'broke');
	const a = buyWs(w, 'up-heli', 1500, 0);
	assert.equal(a.result, 'ok');
	w = a.state;
	assert.equal(w.lv['up-heli'], 1);
	assert.equal(w.spent, 1500);
	assert.equal(perksOf(w).hp, 15);
	w = buyWs(w, 'up-heli', 1e9, 0).state;
	w = buyWs(w, 'up-heli', 1e9, 0).state;
	assert.equal(perksOf(w).hp, 50);
	assert.equal(nextCost(w, 'up-heli'), null);
	assert.equal(buyWs(w, 'up-heli', 1e9, 0).result, 'max');
	assert.equal(buyWs(w, 'nope', 1e9, 0).result, 'unknown');
	// burger items are never bought with cash
	assert.equal(buyWs(w, 'mhb-grill', 1e9, 0).result, 'unknown');
});

test('looks go on when bought, only owned ones can be worn, one per slot', () => {
	let w = buyWs(cleanWorkshop({}), 'pt-navy', 1e9, 0).state;
	assert.equal(worn(w, 'paint', none), 'pt-navy');
	assert.equal(wear(w, 'paint', 'pt-gold', none), null);
	w = buyWs(w, 'pt-gold', 1e9, 0).state;
	assert.equal(worn(w, 'paint', none), 'pt-gold');
	w = wear(w, 'paint', 'pt-navy', none);
	assert.equal(worn(w, 'paint', none), 'pt-navy');
	assert.equal(wear(w, 'floor', 'pt-navy', none), null);
	w = wear(w, 'paint', null, none);
	assert.equal(worn(w, 'paint', none), null);
	// a burger look: worn only while the burger item is owned
	assert.equal(wear(w, 'pet', 'mhb-pet', none), null);
	w = wear(w, 'pet', 'mhb-pet', new Set(['mhb-pet']));
	assert.equal(worn(w, 'pet', new Set(['mhb-pet'])), 'mhb-pet');
	assert.equal(worn(w, 'pet', none), null);
});

test('a full set gives its cash bonus, on top of the lab', () => {
	let w = cleanWorkshop({});
	for (const it of setItems('gangster')) w = buyWs(w, it.id, 1e9, 0).state;
	assert.deepEqual(perksOf(w).sets, ['gangster']);
	assert.equal(perksOf(w).cash, 0.03);
	w = buyWs(w, 'up-lab', 1e9, 0).state;
	assert.ok(Math.abs(perksOf(w).cash - 0.07) < 1e-9);
	for (const s of SETS) assert.ok(setItems(s.id).length >= 3, s.id);
});

test('the money printer: prints by the hour up to its cap, comms makes it faster, emptying keeps the leftover', () => {
	let w = buyWs(cleanWorkshop({}), 'press', 1e9, 1000).state;
	assert.equal(w.pressAt, 1000);
	assert.equal(pressHolds(w, 1000 + 2 * H), 80);
	assert.equal(pressHolds(w, 1000 + 100 * H), 200);
	// a clock set back never takes anything
	assert.equal(pressHolds(w, 0), 0);
	const e = emptyPress(w, 1000 + 2.5 * H);
	assert.equal(e.cash, 100);
	assert.equal(pressHolds(e.state, 1000 + 2.5 * H), 0);
	// comms level 3 doubles the rate
	for (let i = 0; i < 3; i++) w = buyWs(w, 'up-comms', 1e9, 0).state;
	assert.equal(perksOf(w).pressRate, 80);
	// nothing before you own one
	assert.equal(pressHolds(cleanWorkshop({ pressAt: 5 }), 10 * H), 0);
});

test('burger items: bought once with burgers, kept in the shop map', () => {
	const r = buyBurgerItem({ 's-cap': 500 }, 'mhb-grill', 30000);
	assert.equal(r.result, 'ok');
	assert.equal(r.own['mhb-grill'], 25000);
	assert.equal(r.own['s-cap'], 500);
	assert.equal(buyBurgerItem(r.own, 'mhb-grill', 1e9).result, 'owned');
	assert.equal(buyBurgerItem({}, 'mhb-throne', 10).result, 'broke');
	assert.equal(buyBurgerItem({}, 'up-heli', 1e9).result, 'unknown');
	assert.deepEqual([...burgerIdsIn(r.own)], ['mhb-grill']);
});

test('a broken save is clamped, never dropped; unknown ids are kept', () => {
	const w = cleanWorkshop({ lv: { 'up-heli': 99, 'future-thing': 2, 'BAD ID': 1, press: -3 }, eq: { paint: 'pt-navy', pet: 5 }, spent: 'x', pressAt: Infinity });
	assert.equal(w.lv['up-heli'], 3);
	assert.equal(w.lv['future-thing'], 2);
	assert.equal(w.lv['BAD ID'], undefined);
	assert.equal(w.lv.press, undefined);
	assert.deepEqual(w.eq, { paint: 'pt-navy' });
	assert.equal(w.spent, 0);
	assert.equal(w.pressAt, 0);
	assert.deepEqual(cleanWorkshop(null), NO_WORKSHOP);
});

test('ranks and the gold pile grow with money', () => {
	assert.equal(rankOf(0), 0);
	assert.equal(rankOf(5000), 1);
	assert.equal(rankOf(2e6), 5);
	assert.equal(pileOf(50), 0);
	assert.ok(pileOf(1000) > 0 && pileOf(1000) < pileOf(100000));
	assert.equal(pileOf(1e9), 1);
});
