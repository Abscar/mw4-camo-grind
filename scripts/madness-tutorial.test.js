// Abscars Madness' Boot Camp (src/lib/mayhem/tutorial.ts, 2026-12-01): the tutorial course is sound, every step's
// check fires from the real engine (a scripted player walks the course move by move), skipping works, and the run
// keeps you alive and the Madness specials away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { FLOOR } from '../src/lib/mayhem/levels.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { ACTIONS } from '../src/lib/mayhem/controls.ts';
import { STEPS, STEP_X, TUTORIAL_ID, TUTORIAL_LEVEL, TUTORIAL_SKILLS, TutorialRun, gateId, hasGate, NEXT_T } from '../src/lib/mayhem/tutorial.ts';

const L = TUTORIAL_LEVEL;
const fresh = (seed = 7) => {
	const g = new Mayhem(TUTORIAL_ID, STARTER, TUTORIAL_SKILLS, seed, null, L);
	const t = new TutorialRun();
	t.setup(g);
	return { g, t };
};

test('the course: unique step ids, a gate for each step that needs one, doors in order, the EXIT at the end', () => {
	const ids = STEPS.map((s) => s.id);
	assert.equal(new Set(ids).size, ids.length, 'step ids are unique');
	const blockIds = L.blocks.map((b) => b.id);
	assert.equal(new Set(blockIds).size, blockIds.length, 'block ids are unique');
	const actions = new Set(ACTIONS.map((a) => a.a));
	STEPS.forEach((s, i) => {
		assert.ok(s.title.length <= 18 && s.text.length <= 150, `${s.id}: short words`);
		for (const k of s.keys) assert.ok(k === 'mouse' || k === 'click' || actions.has(k), `${s.id}: key ${k}`);
		const x0 = STEP_X[i];
		const x1 = x0 + (s.w ?? 460);
		const end = hasGate(s) ? L.blocks.find((b) => b.id === gateId(s.id)) : s.check.t === 'door' || s.check.t === 'gone' ? L.blocks.find((b) => b.id === s.check.id) : null;
		if (s.check.t !== 'exit') {
			assert.ok(end, `${s.id}: has a door at its end`);
			assert.ok(end.x > x0 && end.x + end.w <= x1, `${s.id}: its door sits in its own stretch`);
			assert.ok(end.y <= 40 && end.y + end.h === FLOOR, `${s.id}: its door goes from the ceiling to the floor`);
		}
		// everything a step puts on the course stays inside its stretch
		for (const b of L.blocks) if (b.x >= x0 && b.x < x1) assert.ok(b.x + b.w <= x1, `${b.id} inside ${s.id}`);
	});
	assert.ok(L.exit > STEP_X.at(-1) && L.exit < L.w, 'the EXIT is in the last stretch');
	assert.deepEqual([...L.checkpoints].sort((a, b) => a - b), L.checkpoints, 'checkpoints in order');
	assert.ok(!L.blocks.some((b) => b.kind === 'gate'), 'no random rooms in the tutorial');
});

// ---------- a scripted player ----------
const tap = (f, every = 14) => f % every < 2;
/** hold jump (a full jump, not a short hop), let go, hold again in the air */
const hop2 = (f) => f % 50 < 14 || (f % 50 >= 18 && f % 50 < 32);
function bot(id, g, f) {
	const p = g.player;
	const inp = { ...NO_INPUT, aimX: p.x + 400, aimY: p.y - 60 };
	const R = { right: true };
	switch (id) {
		case 'move':
		case 'exit':
			return { ...inp, ...R };
		case 'jump':
		case 'double':
		case 'wall':
			return { ...inp, ...R, jump: hop2(f) };
		case 'crouch':
			return { ...inp, down: true };
		case 'sprint':
			return { ...inp, ...R, sprint: true };
		case 'slide':
			return { ...inp, ...R, sprint: true, down: f % 40 > 30 };
		case 'dash':
			return { ...inp, dash: tap(f, 50) };
		case 'drop': {
			// onto the ledge, then down
			const ledge = L.platforms.find((q) => q.y === FLOOR - 120);
			const onIt = p.onGround && Math.abs(p.y - ledge.y) < 3 && p.x > ledge.x && p.x < ledge.x + ledge.w;
			if (onIt) return { ...inp, down: tap(f, 10) };
			// still behind the wall-jump step's wall: over it first
			if (p.x < ledge.x - 120) return { ...inp, right: true, jump: hop2(f) };
			return { ...inp, right: p.x < ledge.x + 120, left: p.x > ledge.x + 160, jump: Math.abs(p.x - (ledge.x + 140)) < 60 && f % 30 < 14 };
		}
		case 'slam':
			return { ...inp, jump: f % 60 < 6, down: f % 60 === 25 };
		case 'dive':
			return { ...inp, dive: tap(f, 60) };
		case 'knife':
			return { ...inp, knife: tap(f, 30) };
		case 'nade':
			return { ...inp, nade: tap(f, 30) };
		case 'takedown': {
			const e = g.enemies.find((q) => q.zone === 'tz-td' && q.hp > 0);
			if (!e) return inp;
			const dx = e.x - p.x;
			return { ...inp, right: dx > 0, left: dx < 0, dive: Math.abs(dx) < 140 && tap(f, 40) };
		}
		case 'gun': {
			const k = g.pickups.find((q) => q.gun && q.gun.id !== p.held?.id);
			if (!k) return inp;
			const dx = k.x - p.x;
			return { ...inp, right: dx > 20, left: dx < -20, pick: Math.abs(dx) < 30 && tap(f, 20) };
		}
		case 'switch': {
			const s = g.switches[0];
			const dx = s.x - p.x;
			return { ...inp, right: dx > 20, left: dx < -20, pick: Math.abs(dx) < 30 && tap(f, 20) };
		}
		case 'holk':
			return { ...inp, holk: f === 5 };
		default:
			return null;
	}
}
/** steps the script doesn't play (aiming a swing, a fight, the key ledge): skipped like the card's Skip button */
const MANUAL = new Set(['shoot', 'grab', 'throw', 'key', 'barrel']);

test('a scripted player gets through every move with the real engine (the rest skipped), and the EXIT finishes it', () => {
	const { g, t } = fresh();
	const passed = [];
	let f = 0;
	for (let i = 0; i < STEPS.length; i++) {
		const id = t.step.id;
		assert.equal(t.i, i, `on step ${i}`);
		if (MANUAL.has(id)) {
			t.pass(g);
			passed.push(id + ' (skipped)');
		} else {
			let met = false;
			for (let k = 0; k < 60 * 25 && !met; k++, f++) {
				const inp = bot(id, g, k);
				g.step(1 / 60, inp);
				met = t.tick(g, 1 / 60);
				if (t.finished) met = true;
			}
			assert.ok(met, `step "${id}" was done by the scripted player (x ${Math.round(g.player.x)})`);
			passed.push(id);
		}
		if (t.finished) break;
		// the done tick, then the next card
		for (let k = 0; k < Math.ceil(NEXT_T * 60) + 2; k++) {
			g.step(1 / 60, NO_INPUT);
			t.tick(g, 1 / 60);
		}
		// the step's door is open (or the wall gone)
		const s = STEPS[i];
		const id2 = hasGate(s) ? gateId(s.id) : s.check.t === 'door' || s.check.t === 'gone' ? s.check.id : null;
		if (id2) {
			const b = g.blocks.find((q) => q.id === id2);
			assert.ok(b.open || b.gone, `${s.id}: its door opened`);
		}
	}
	assert.ok(t.finished, `finished (${passed.join(', ')})`);
	assert.ok(g.complete, 'the EXIT was reached');
});

test('training: you can\'t die, the Madness bar stays empty, grenades and Holk Time are there when their step comes', () => {
	const { g, t } = fresh(3);
	g.player.hp = 1;
	g.madness = 999;
	g.step(1 / 60, NO_INPUT);
	t.tick(g, 1 / 60);
	assert.equal(g.player.hp, g.player.maxHp);
	assert.equal(g.madness, 0);
	assert.ok(g.grenades >= 1, 'grenades in the pocket');
	// jump to the Holk step: the meter is topped up
	const r = new TutorialRun(STEPS.findIndex((s) => s.id === 'holk'));
	g.holk = 0;
	r.setup(g);
	assert.equal(g.holk, 100);
	// resuming puts you at that stretch with every earlier door open
	assert.ok(Math.abs(g.player.x - STEP_X[r.i] - 40) < 1);
	for (const s of STEPS.slice(0, r.i)) if (hasGate(s)) assert.ok(g.blocks.find((b) => b.id === gateId(s.id)).open, `${s.id} open`);
});

test('dummies from a finished step don\'t follow you: leaving the shoot / throw steps clears their zones', () => {
	const { g, t } = fresh(5);
	const shoot = STEPS.findIndex((s) => s.id === 'shoot');
	while (t.i <= shoot) {
		t.pass(g);
		for (let k = 0; k < Math.ceil(NEXT_T * 60) + 2; k++) t.tick(g, 1 / 60);
	}
	assert.ok(!g.enemies.some((e) => e.zone === 'tz-shoot'), 'the shooting targets are gone after the shoot step');
	assert.ok(g.enemies.some((e) => e.zone === 'tz-td'), 'the takedown dummy is still there');
	const throwI = STEPS.findIndex((s) => s.id === 'throw');
	while (t.i <= throwI) {
		t.pass(g);
		for (let k = 0; k < Math.ceil(NEXT_T * 60) + 2; k++) t.tick(g, 1 / 60);
	}
	assert.ok(!g.enemies.some((e) => e.zone === 'tz-td'), 'no takedown dummy after the throw step');
	assert.ok(g.blocks.find((b) => b.id === 'td-shoot').open, 'the skipped fight\'s door is open');
});
