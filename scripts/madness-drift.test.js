// Abscars Madness: the drift run (drift.ts), the third thing a full Madness bar can set off. A simple driver that
// steers along the track scores nothing without sliding; the same driver pulling the handbrake in the bends scores;
// the car never leaves the walls; the engine starts it after the car arrives and hands back control at the end.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Drift, DRIFT_T, TRACK, WALL, offTrack } from '../src/lib/mayhem/drift.ts';
import { CAR_ARRIVE, FLOOR, MADNESS_MAX, Mayhem, NO_INPUT, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const wrap = (a) => {
	while (a > Math.PI) a -= 2 * Math.PI;
	while (a < -Math.PI) a += 2 * Math.PI;
	return a;
};
const dir = (i) => {
	const a = TRACK[i % TRACK.length], b = TRACK[(i + 1) % TRACK.length];
	return Math.atan2(b.y - a.y, b.x - a.x);
};
function drive(handbrake) {
	const d = new Drift(1);
	let maxOff = 0;
	for (let i = 0; i < 60 * (DRIFT_T + 3) && !d.ended; i++) {
		const o = offTrack(d.x, d.y);
		maxOff = Math.max(maxOff, o.d);
		const tgt = TRACK[(o.i + 9) % TRACK.length];
		const want = wrap(Math.atan2(tgt.y - d.y, tgt.x - d.x) - d.h);
		const bend = Math.abs(wrap(dir(o.i + 22) - dir(o.i)));
		d.step(1 / 60, want < -0.08, want > 0.08, handbrake && bend > 0.5);
	}
	return { d, maxOff };
}

test('sliding scores, driving straight does not score much; the walls hold', () => {
	const grip = drive(false);
	const slide = drive(true);
	assert.ok(slide.d.score > 300, `slide ${slide.d.score}`);
	assert.ok(slide.d.score > grip.d.score * 2, `slide ${slide.d.score} vs grip ${grip.d.score}`);
	assert.ok(slide.maxOff <= WALL + 1 && grip.maxOff <= WALL + 1);
	assert.ok(slide.d.ended && slide.d.finished);
	assert.ok(slide.d.cash > 0);
});

test('the engine: the car arrives, the drift runs, control comes back and the bar empties', () => {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.player.x = 300;
	g.player.y = FLOOR;
	g.madness = MADNESS_MAX - 5;
	const e = g.enemies[0];
	for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
	const x = g.player.x + 26;
	Object.assign(e, { x, y: FLOOR, home: x, facing: 1, vx: 0, vy: 0, hp: e.maxHp, asleep: true, spot: 0 });
	g.enemies = [e];
	const aim = { ...NO_INPUT, aimX: 900, aimY: FLOOR - 60 };
	for (let i = 0; i < 4; i++) g.step(1 / 60, aim);
	g.step(1 / 60, { ...aim, fire: true });
	assert.ok(g.madnessFull);
	g.nextSpecial = 'drift';
	for (let i = 0; i < (SPECIAL_DELAY + CAR_ARRIVE + 0.5) * 60 && !g.special?.drift; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.special?.drift, 'drifting');
	assert.equal(g.special.run, null);
	for (let i = 0; i < (DRIFT_T + 4) * 60 && g.special; i++) g.step(1 / 60, { ...NO_INPUT, right: i % 90 < 50, jump: i % 90 > 30 && i % 90 < 60 });
	assert.equal(g.special, null, 'back in the level');
	assert.equal(g.madness, 0);
});
