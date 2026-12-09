import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanTwist, dayKey, twistDone, twistOf, TWISTS, TWIST_FX, TWIST_NAME } from '#lib/mayhem/dailyTwist.ts';
import { SPEEDRUN } from '#lib/mayhem/levels.ts';

const ids = SPEEDRUN.map((l) => l.id);

test('the same day gives the same level and rule, a speedrun level', () => {
	const a = twistOf('2026-12-09', ids), b = twistOf('2026-12-09', ids);
	assert.deepEqual(a, b);
	assert.ok(ids.includes(a.level));
	assert.ok(TWISTS.includes(a.kind));
});

test('over a month it varies (levels and rules)', () => {
	const levels = new Set(), kinds = new Set();
	for (let d = 1; d <= 31; d++) {
		const t = twistOf(`2027-01-${String(d).padStart(2, '0')}`, ids);
		levels.add(t.level);
		kinds.add(t.kind);
	}
	assert.ok(levels.size >= 5, 'levels ' + levels.size);
	assert.equal(kinds.size, TWISTS.length);
});

test('every rule has a name and keeps levels finishable (gravity only lower, pace only faster)', () => {
	for (const k of TWISTS) {
		assert.ok(TWIST_NAME[k]);
		assert.ok(TWIST_FX[k].grav > 0 && TWIST_FX[k].grav <= 1);
		assert.ok(TWIST_FX[k].pace >= 1 && TWIST_FX[k].pace <= 2);
	}
});

test('dayKey is the local date', () => {
	assert.equal(dayKey(new Date(2026, 11, 9, 23, 59)), '2026-12-09');
	assert.equal(dayKey(new Date(2026, 0, 2)), '2026-01-02');
});

test('a saved best only counts on its own day, junk is ignored, a huge number is clamped not dropped', () => {
	const s = { day: '2026-12-09', level: 'sr1', kind: 'moon', best: 1234 };
	assert.deepEqual(cleanTwist(s, '2026-12-09'), s);
	assert.equal(cleanTwist(s, '2026-12-10'), null);
	assert.equal(cleanTwist({ ...s, kind: 'nope' }, '2026-12-09'), null);
	assert.equal(cleanTwist('x', '2026-12-09'), null);
	assert.equal(cleanTwist({ ...s, best: 1e12 }, '2026-12-09').best, 360000);
});

test('a faster run is the new best, a slower one keeps the old', () => {
	const run = { day: '2026-12-09', level: 'sr1', kind: 'moon' };
	const first = twistDone(null, run, 2000);
	assert.equal(first.newBest, true);
	const slower = twistDone(first.save, run, 2500);
	assert.equal(slower.newBest, false);
	assert.equal(slower.save.best, 2000);
	assert.equal(slower.before, 2000);
	const faster = twistDone(first.save, run, 1500);
	assert.equal(faster.newBest, true);
	assert.equal(faster.save.best, 1500);
});
