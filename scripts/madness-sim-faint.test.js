// The Simulation room skips the MADNESS BAR FULL card between specials: a short faint to black instead (2026-12-09)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FAINT_DELAY, FAINT_IN, Mayhem, NO_INPUT, SPECIAL_DELAY } from '../src/lib/mayhem/engine.ts';
import { SIM_LEVEL } from '../src/lib/mayhem/levels.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

function fill(id) {
	const g = new Mayhem(id, STARTER, [], 7);
	g.intro = null;
	assert.equal(g.adminSpecial(null), true);
	const ev = g.events.map((e) => e.t);
	return { g, ev };
}

test('in the Simulation room the bar fills into a faint, no title card sting', () => {
	const { g, ev } = fill(SIM_LEVEL.id);
	assert.equal(g.madnessFaint, true);
	assert.ok(!ev.includes('madness'));
	let t = 0;
	while (!g.special && t < 3) {
		g.step(1 / 60, NO_INPUT);
		t += 1 / 60;
	}
	assert.ok(g.special, 'a special starts');
	assert.ok(t <= FAINT_DELAY + 0.1 && t < SPECIAL_DELAY, 'quicker than the card: ' + t.toFixed(2));
	assert.ok(g.faintIn > 0 && g.faintIn <= FAINT_IN, 'it fades back in');
});

test('a normal level still gets the MADNESS BAR FULL card', () => {
	const { g, ev } = fill('o1');
	assert.equal(g.madnessFaint, false);
	assert.ok(ev.includes('madness'));
});

test('the moon rule lowers the player\'s gravity: a jump goes higher', () => {
	const peak = (grav) => {
		const g = new Mayhem('o1', STARTER, [], 7);
		g.intro = null;
		g.gravK = grav;
		for (let i = 0; i < 30; i++) g.step(1 / 60, NO_INPUT);
		const y0 = g.player.y;
		let top = y0;
		g.step(1 / 60, { ...NO_INPUT, jump: true });
		for (let i = 0; i < 90; i++) {
			g.step(1 / 60, { ...NO_INPUT, jump: true });
			top = Math.min(top, g.player.y);
		}
		return y0 - top;
	};
	assert.ok(peak(0.6) > peak(1) * 1.3);
});
