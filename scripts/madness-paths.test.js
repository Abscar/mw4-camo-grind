// Abscars Madness: the skill paths' own moves (2026-11-30, skills.ts + engine.ts): Rebirth Demon's landing 360 and
// Rebirth, Burgi Bulldozer's Shoulder Charge and Suplex Toss, CDL Sweat's Drop Shot and Sweat Focus.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT, SPIN_T } from '../src/lib/mayhem/engine.ts';
import { MOVE_TECH, pick, respecFee, RESPEC_EACH, RESPEC_MAX, unpick } from '../src/lib/mayhem/skills.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';

const idle = { ...NO_INPUT };
const run = (g, secs, inp = idle) => {
	for (let i = 0; i < secs * 60; i++) g.step(1 / 60, typeof inp === 'function' ? inp(i) : inp);
};
/** a level with one enemy (or none), the player standing at x */
const setup = (skills, x = 300, foe = false) => {
	const g = new Mayhem('o1', STARTER, skills, 4);
	const e = g.enemies[0];
	g.enemies = foe ? [e] : [];
	Object.assign(g.player, { x, y: FLOOR, vx: 0, vy: 0 });
	run(g, 0.3);
	return { g, e };
};

test('Rebirth Demon: every landing from a jump ends in a 360, a plain walk does not', () => {
	const landSpin = (skills) => {
		const { g } = setup([...MOVE_TECH, ...skills]);
		g.step(1 / 60, { ...idle, jump: true });
		let spun = 0;
		for (let i = 0; i < 90; i++) {
			g.step(1 / 60, idle);
			spun = Math.max(spun, g.player.spinT ?? 0);
		}
		return { spun, after: g.player.spinT ?? 0 };
	};
	const d = landSpin(['triple', 'demon']);
	assert.ok(d.spun > SPIN_T * 0.8, `spun ${d.spun}`);
	assert.equal(d.after, 0, 'and it ends');
	assert.equal(landSpin(['triple']).spun, 0, 'not without the path');
	const { g } = setup([...MOVE_TECH, 'demon']);
	run(g, 1, { ...idle, right: true });
	assert.equal(g.player.spinT ?? 0, 0, 'walking never spins');
});

test('Rebirth: a kill in mid-air gives back an air jump and an air dash', () => {
	const { g, e } = setup([...MOVE_TECH, 'triple', 'rebirth'], 300, true);
	Object.assign(e, { x: 330, y: FLOOR - 60, hp: 1, asleep: false });
	Object.assign(g.player, { y: FLOOR - 120, vy: -100, onGround: false, jumps: 3, airDash: 1, facing: 1 });
	g.strike(g.player, 60, 200, 50, 100, -100, { round: true });
	assert.ok(e.hp <= 0, 'killed');
	assert.equal(g.player.jumps, 2);
	assert.equal(g.player.airDash, 0);
});

test('Shoulder Charge: a sprint bowls over whoever it runs into', () => {
	const charge = (skills) => {
		const { g, e } = setup([...MOVE_TECH, ...skills], 300, true);
		Object.assign(e, { x: 470, y: FLOOR, vx: 0, vy: 0, asleep: true, hp: 200, maxHp: 200 });
		run(g, 0.7, { ...idle, right: true, sprint: true, aimX: 900 });
		return e;
	};
	const hit = charge(['charge']);
	assert.ok(hit.hp < 200, `hurt (${hit.hp})`);
	assert.equal(charge([]).hp, 200, 'not without the skill');
});

test('Suplex Toss: USE by a dazed enemy hurls them', () => {
	const toss = (skills, stun) => {
		const { g, e } = setup([...MOVE_TECH, ...skills], 300, true);
		Object.assign(e, { x: 335, y: FLOOR, vx: 0, vy: 0, asleep: false, stun, hp: 400, maxHp: 400 });
		g.step(1 / 60, { ...idle, pick: true, aimX: 900 });
		return e;
	};
	const e = toss(['suplex'], 1);
	assert.ok(e.hp < 400 && Math.abs(e.vx) > 300, `thrown (${e.hp}, vx ${e.vx})`);
	assert.equal(toss(['suplex'], 0).hp, 400, 'only a dazed one');
	assert.equal(toss([], 1).hp, 400, 'not without the skill');
});

test('Drop Shot: crouch + dive drops flat on the spot and stays down while ▼ is held', () => {
	const { g } = setup([...MOVE_TECH, 'dropshot']);
	const x = g.player.x;
	run(g, 0.2, { ...idle, down: true });
	g.step(1 / 60, { ...idle, down: true, dive: true });
	assert.equal(g.player.stance, 'prone');
	run(g, 2, { ...idle, down: true });
	assert.equal(g.player.stance, 'prone', 'still down after 2 s');
	assert.ok(Math.abs(g.player.x - x) < 20, 'on the spot');
	run(g, 0.5);
	assert.equal(g.player.stance, 'stand', 'up once ▼ is let go');
	// without it the same keys are an ordinary dive that flies off
	const h = setup(MOVE_TECH).g;
	run(h, 0.2, { ...idle, down: true });
	h.step(1 / 60, { ...idle, down: true, dive: true });
	assert.equal(h.player.stance, 'dive');
});

test('Sweat Focus: a dive slows the world down further', () => {
	const worldDuringDive = (skills) => {
		const { g } = setup([...MOVE_TECH, ...skills]);
		g.step(1 / 60, { ...idle, dive: true, right: true });
		const t0 = g.t;
		run(g, 0.15, idle);
		return g.t - t0;
	};
	assert.ok(worldDuringDive(['focus']) < worldDuringDive([]) * 0.8);
});

test('Changing your mind costs cash: one fee per skill dropped, capped; picking is free', () => {
	const a = ['triple', 'flow', 'stomp'];
	assert.equal(respecFee([], ['triple']), 0);
	assert.equal(respecFee(a, [...a, 'marathon']), 0);
	assert.equal(respecFee(a, pick('airdash', a, 5)), RESPEC_EACH); // swap tier 1: triple out
	assert.equal(respecFee(a, unpick('stomp', a)), RESPEC_EACH);
	assert.equal(respecFee(a, unpick('triple', a)), RESPEC_EACH * 3); // the whole chain falls
	assert.equal(respecFee([...a, 'rebirth', 'marathon'], []), RESPEC_MAX);
});
