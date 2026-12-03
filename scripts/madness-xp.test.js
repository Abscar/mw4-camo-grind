// Abscars Madness' XP, levels and prestige (src/lib/mayhem/xp.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LEVEL, MAX_PRESTIGE, NO_XP, PRESTIGE_CASH, UNLOCKS, XP, XP_CAP, addXp, canPrestige, cleanXp, clearXp, levelCash, levelOf, perksAt, prestige, rankName, seedXp, xpAt, xpBoost, xpToNext } from '../src/lib/mayhem/xp.ts';

test('the curve: xpAt adds up xpToNext, level 50 is the top', () => {
	let sum = 0;
	for (let lv = 1; lv < MAX_LEVEL; lv++) {
		assert.equal(xpAt(lv), sum);
		sum += xpToNext(lv);
	}
	assert.equal(XP_CAP, sum);
	assert.deepEqual(levelOf(0), { lv: 1, into: 0, need: 400 });
	assert.deepEqual(levelOf(399), { lv: 1, into: 399, need: 400 });
	assert.deepEqual(levelOf(400), { lv: 2, into: 0, need: 500 });
	assert.equal(levelOf(XP_CAP).lv, MAX_LEVEL);
	assert.equal(levelOf(XP_CAP - 1).lv, MAX_LEVEL - 1);
});

test('a gain levels up, pays cash per level, unlocks perks once', () => {
	const r = addXp(NO_XP, xpAt(5));
	assert.deepEqual(r.ups, [2, 3, 4, 5]);
	assert.equal(r.cash, levelCash(2) + levelCash(3) + levelCash(4) + levelCash(5));
	assert.deepEqual(r.unlocked.map((u) => u.lv), [3, 5]);
	assert.equal(r.state.peak, 5);
	const again = addXp(r.state, 10);
	assert.deepEqual([again.ups.length, again.unlocked.length, again.cash], [0, 0, 0]);
	assert.equal(addXp(NO_XP, 0).state, NO_XP);
	assert.equal(addXp(NO_XP, NaN).gained, 0);
});

test('at the top XP stops (prestige to go on); prestige keeps the perks and adds a star', () => {
	const top = addXp(NO_XP, XP_CAP * 2).state;
	assert.equal(top.xp, XP_CAP);
	assert.equal(addXp(top, 500).gained, 0);
	assert.ok(canPrestige(top));
	assert.equal(prestige(NO_XP), null);
	const p = prestige(top);
	assert.equal(p.cash, PRESTIGE_CASH);
	assert.deepEqual([p.state.xp, p.state.prestige, p.state.peak], [0, 1, MAX_LEVEL]);
	assert.deepEqual(perksAt(p.state.peak), perksAt(MAX_LEVEL));
	// the new climb pays its level cash again, but no perk is unlocked twice
	const climb = addXp(p.state, 1000);
	assert.ok(climb.ups.length > 0 && climb.cash > 0);
	assert.equal(climb.unlocked.length, 0);
	assert.ok(xpBoost(p.state) > xpBoost(top));
	let s = top;
	for (let i = 0; i < MAX_PRESTIGE; i++) s = { ...prestige(s).state, xp: XP_CAP };
	assert.equal(s.prestige, MAX_PRESTIGE);
	assert.equal(canPrestige(s), false);
});

test('perks add up; unlocks are in level order with unique ids', () => {
	assert.deepEqual(perksAt(1), { hp: 0, cash: 0, melee: 0, xp: 0 });
	const all = perksAt(MAX_LEVEL);
	assert.equal(all.hp, 50);
	assert.ok(Math.abs(all.cash - 0.3) < 1e-9 && Math.abs(all.melee - 0.25) < 1e-9 && Math.abs(all.xp - 0.2) < 1e-9);
	assert.equal(new Set(UNLOCKS.map((u) => u.id)).size, UNLOCKS.length);
	for (let i = 1; i < UNLOCKS.length; i++) assert.ok(UNLOCKS[i].lv > UNLOCKS[i - 1].lv);
	assert.ok(UNLOCKS.every((u) => u.lv >= 2 && u.lv <= MAX_LEVEL));
});

test('clearXp: first clear and medals pay most, × difficulty', () => {
	assert.equal(clearXp(1, true, false, false), XP.first);
	assert.equal(clearXp(3, false, false, false), 3 * XP.again);
	assert.equal(clearXp(5, true, true, true), 5 * (XP.first + 2 * XP.medal));
	assert.equal(clearXp(99, true, false, false), 5 * XP.first);
});

test('an old save is seeded from its history, no cash', () => {
	const s = seedXp(100, [{ difficulty: 2, all: true, clean: false }]);
	assert.equal(s.xp, 100 * XP.kill + 2 * (XP.first + XP.medal));
	assert.equal(s.peak, levelOf(s.xp).lv);
	assert.equal(seedXp(1e9, []).xp, XP_CAP);
});

test('cleanXp clamps, never drops, keeps unknown fields', () => {
	assert.equal(cleanXp(null), null);
	assert.equal(cleanXp([1]), null);
	const c = cleanXp({ xp: 1e15, prestige: 99, peak: -3, total: 'x', future: 7 });
	assert.deepEqual([c.xp, c.prestige, c.peak, c.future], [XP_CAP, MAX_PRESTIGE, MAX_LEVEL, 7]);
	assert.equal(c.total, XP_CAP);
	const d = cleanXp({ xp: 450, peak: 12 });
	assert.deepEqual([d.xp, d.peak, d.prestige], [450, 12, 0]);
});

test('rank names', () => {
	assert.equal(rankName(1), 'Recruit');
	assert.equal(rankName(6), 'Private');
	assert.equal(rankName(49), 'General');
	assert.equal(rankName(MAX_LEVEL), 'Legend');
});
