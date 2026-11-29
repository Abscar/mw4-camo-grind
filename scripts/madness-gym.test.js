// Abscars Madness' HQ gym (src/lib/mayhem/gym.ts): reps, the daily cap, streaks, Strength levels and their perks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAILY_CAP, MAX_LV, NO_GYM, addRep, cleanGym, dayKey, gymPerks, liveStreak, lvCost, repsLeft, strength, streakMult } from '../src/lib/mayhem/gym.ts';

const DAY = 86400000;
const t0 = new Date(2026, 10, 29, 18, 0).getTime();
const train = (g, n, now) => {
	for (let i = 0; i < n; i++) g = addRep(g, now).state;
	return g;
};

test('a fresh gym gives nothing', () => {
	const p = gymPerks(NO_GYM);
	assert.deepEqual([p.lv, p.hp, p.melee, p.grow], [0, 0, 0, 0]);
});

test('a rep gives gains, the daily cap stops more counting, the next day counts again', () => {
	let r = addRep(NO_GYM, t0);
	assert.equal(r.gained, 1);
	assert.equal(r.state.streak, 1);
	let g = train(NO_GYM, DAILY_CAP, t0);
	assert.equal(g.gains, DAILY_CAP);
	assert.equal(repsLeft(g, t0), 0);
	r = addRep(g, t0 + 60000);
	assert.equal(r.gained, 0);
	assert.ok(r.capped);
	assert.equal(r.state.gains, DAILY_CAP);
	assert.equal(r.state.reps, DAILY_CAP + 1);
	r = addRep(g, t0 + DAY);
	assert.ok(r.gained > 1, 'day two has a streak bonus');
	assert.equal(r.state.streak, 2);
	assert.equal(repsLeft(r.state, t0 + DAY), DAILY_CAP - 1);
});

test('a skipped day breaks the streak, training days in a row grow it up to the max bonus', () => {
	let g = NO_GYM;
	for (let d = 0; d < 10; d++) g = train(g, 5, t0 + d * DAY);
	assert.equal(g.streak, 10);
	assert.equal(g.best, 10);
	assert.equal(streakMult(10), streakMult(7));
	assert.equal(liveStreak(g, t0 + 10 * DAY), 10, 'yesterday still counts');
	assert.equal(liveStreak(g, t0 + 11 * DAY), 0, 'two days off broke it');
	g = addRep(g, t0 + 12 * DAY).state;
	assert.equal(g.streak, 1);
	assert.equal(g.best, 10);
});

test('Strength levels: costs add up, perks grow with the level, capped at the max', () => {
	let need = 0;
	for (let n = 1; n <= MAX_LV; n++) need += lvCost(n);
	assert.equal(strength(need - 0.1).lv, MAX_LV - 1);
	assert.equal(strength(need).lv, MAX_LV);
	assert.equal(strength(need * 5).lv, MAX_LV);
	const p = gymPerks({ ...NO_GYM, gains: need });
	assert.equal(p.grow, 1);
	assert.ok(p.hp >= 100 && p.melee > 0.5);
	const a = gymPerks({ ...NO_GYM, gains: lvCost(1) });
	const b = gymPerks({ ...NO_GYM, gains: lvCost(1) + 10 });
	assert.equal(a.lv, 1);
	assert.ok(b.grow > a.grow, 'the look grows inside a level too');
});

test('a level-up is reported on the rep that reaches it', () => {
	const g = train(NO_GYM, lvCost(1) - 1, t0);
	const r = addRep(g, t0);
	assert.equal(r.levelUp, 1);
	assert.equal(addRep(r.state, t0).levelUp, null);
});

test('frequent beats a binge: a week of daily visits out-grows one huge day', () => {
	const binge = train(NO_GYM, 2000, t0);
	let week = NO_GYM;
	for (let d = 0; d < 7; d++) week = train(week, 120, t0 + d * DAY);
	assert.ok(strength(week.gains).lv > strength(binge.gains).lv);
});

test('cleanGym clamps bad values, keeps unknown fields and never throws', () => {
	assert.deepEqual(cleanGym(null), NO_GYM);
	assert.deepEqual(cleanGym('x'), NO_GYM);
	const g = cleanGym({ gains: 1e12, today: -4, day: 'nope', streak: 3.7, best: NaN, reps: 12, future: { a: 1 } });
	assert.equal(g.gains, 1e7);
	assert.equal(g.today, 0);
	assert.equal(g.day, '');
	assert.equal(g.streak, 3);
	assert.equal(g.best, 0);
	assert.equal(g.reps, 12);
	assert.deepEqual(g.future, { a: 1 });
	assert.match(dayKey(t0), /^2026-11-29$/);
});
