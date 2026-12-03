// Abscars Madness: the level's opening cutscene (intro.ts, 2026-12-03). He struts in, lights the holk, takes a drag, blows
// the smoke out, flicks the holk onto the floor, then he's yours; the level holds still meanwhile and any key skips it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { LEVELS } from '../src/lib/mayhem/levels.ts';
import { INTRO_CUES, INTRO_LEN, INTRO_TOSS, introPhase, introPose } from '../src/lib/mayhem/intro.ts';

const run = (g, secs, inp = NO_INPUT) => {
	const ev = [];
	for (let t = 0; t < secs; t += 1 / 60) {
		g.step(1 / 60, inp);
		ev.push(...g.events);
	}
	return ev;
};

test('the timeline: phases in order, the sounds in order, the holk leaves the hand during the flick', () => {
	const seen = [];
	for (let t = 0; t < INTRO_LEN + 0.2; t += 0.02) if (seen.at(-1) !== introPhase(t)) seen.push(introPhase(t));
	assert.deepEqual(seen, ['walk', 'lift', 'light', 'drag', 'lower', 'blow', 'flick', 'draw', 'done']);
	assert.deepEqual(INTRO_CUES.map((c) => c[1]), ['start', 'inhale', 'puff']);
	for (let i = 1; i < INTRO_CUES.length; i++) assert.ok(INTRO_CUES[i][0] > INTRO_CUES[i - 1][0]);
	assert.equal(introPose(0.5).holk, false, 'no holk while walking in');
	assert.equal(introPose(INTRO_CUES[1][0] + 0.1).holk, true, 'at the mouth during the drag');
	assert.equal(introPose(INTRO_TOSS + 0.02).holk, false, 'gone after the flick');
	assert.ok(INTRO_LEN > 4 && INTRO_LEN < 8, 'short enough to sit through');
});

for (const L of LEVELS.slice(0, 6)) {
	test(`${L.id}: the cutscene plays, holds the level still, ends at the start with the holk on the floor`, () => {
		const g = new Mayhem(L.id, STARTER, [], 7);
		const enemies = g.enemies.map((e) => [e.x, e.y]);
		g.startIntro();
		assert.ok(g.intro);
		const ev = run(g, INTRO_LEN + 0.05);
		assert.equal(g.intro, null, 'over');
		assert.deepEqual(ev.filter((e) => e.t === 'smoke').map((e) => e.e), ['start', 'inhale', 'puff'], 'lighter, drag, puff, once each');
		assert.ok(g.time < 0.1, 'the level clock waits');
		assert.equal(g.player.hp, g.player.maxHp, 'nothing hurt him');
		assert.ok(g.player.x >= 20 && g.player.x <= L.start + 220, `ends near the start (${g.player.x})`);
		assert.ok(g.butt && g.butt.down, 'the holk lies on the floor');
		g.enemies.forEach((e, i) => assert.ok(Math.abs(e.x - enemies[i][0]) < 2, 'enemies held still'));
	});
}

test('any key skips it: he is at the start with the holk already down, and play goes on', () => {
	const g = new Mayhem(LEVELS[0].id, STARTER, [], 7);
	g.startIntro();
	run(g, 1);
	assert.ok(g.intro);
	g.step(1 / 60, { ...NO_INPUT, jump: true });
	assert.equal(g.intro, null);
	assert.ok(g.butt);
	assert.ok(g.player.y <= FLOOR + 1);
	run(g, 0.5);
	assert.ok(g.time > 0.3, 'the level runs');
});

test('a level without startIntro (restart, play again) starts right away', () => {
	const g = new Mayhem(LEVELS[0].id, STARTER, [], 7);
	assert.equal(g.intro, null);
	run(g, 0.3);
	assert.ok(g.time > 0.2);
});
