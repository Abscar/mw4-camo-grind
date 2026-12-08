// Abscars Madness: weapon slots (2026-12-08, the user: "primary på 1, secondary på 2 och kniv på 3. Med vapnet på ryggen
// springer man lite snabbare och slåss med kniven … Man plockar upp det vapen man pekar på med musen").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, Mayhem, NO_INPUT } from '../src/lib/mayhem/engine.ts';
import { gunOf, STARTER, weaponsOfKind } from '../src/lib/mayhem/guns.ts';
import { KNIFE, MELEE, MELEE_IDS } from '../src/lib/mayhem/melee.ts';
import { ACTIONS, DEFAULT_KEYS } from '../src/lib/mayhem/controls.ts';

const DT = 1 / 60;
const AR = weaponsOfKind('ar')[0].id;
const AR2 = weaponsOfKind('ar')[1].id;
const SMG = weaponsOfKind('smg')[0].id;

function setup(start = STARTER, level = 'o1') {
	const g = new Mayhem(level, start, [], 7);
	const p = g.player;
	g.enemies = [];
	g.blocks = [];
	g.crates = [];
	g.barrels = [];
	g.lasers = [];
	g.switches = [];
	g.pickups = [];
	p.x = 400;
	p.y = FLOOR;
	p.safeT = 1e9;
	return { g, p, aim: { ...NO_INPUT, aimX: p.x + 300, aimY: FLOOR - 60 } };
}
const tap = (g, inp, k) => {
	g.step(DT, { ...inp, [k]: true });
	for (let i = 0; i < 20; i++) g.step(DT, inp);
};
const drop = (g, x, id) => g.pickups.push({ uid: g.uid++, x, y: FLOOR - 10, vx: 0, vy: 0, gun: { id, ammo: gunOf(id).mag || 0 }, heal: 0, life: 99, spin: 0, onGround: true });

test('the keys: 1 / 2 / 3 by default, named in the settings', () => {
	assert.deepEqual([DEFAULT_KEYS.slot1[0], DEFAULT_KEYS.slot2[0], DEFAULT_KEYS.slot3[0]], ['Digit1', 'Digit2', 'Digit3']);
	for (const a of ['slot1', 'slot2', 'slot3']) assert.ok(ACTIONS.some((x) => x.a === a), a);
});

test('the knife is not a floor weapon: never in a level, the Armory or a random\'s hands', () => {
	assert.ok(!MELEE_IDS.includes(KNIFE.id));
	assert.ok(!MELEE.some((m) => m.key === 'knife'));
	assert.equal(gunOf(KNIFE.id).kind, 'melee');
});

test('starting with a pistol: 3 = the knife (pistol on your back), 2 = the pistol again, 1 = nothing there yet', () => {
	const { g, p, aim } = setup();
	const pistol = p.held;
	tap(g, aim, 'slot3');
	assert.equal(p.held.id, KNIFE.id);
	assert.equal(g.backs[1], pistol);
	tap(g, aim, 'slot2');
	assert.equal(p.held, pistol);
	assert.equal(g.backs[1], null);
	tap(g, aim, 'slot1');
	assert.equal(p.held, pistol, 'no primary: nothing changes');
	assert.ok(g.popups.some((q) => q.text === 'NO PRIMARY'));
});

test('starting with a rifle: the starter pistol rides on your back; 1 and 2 swap them', () => {
	const { g, p, aim } = setup(AR);
	const rifle = p.held;
	assert.equal(g.backs[1]?.id, STARTER);
	tap(g, aim, 'slot2');
	assert.equal(p.held.id, STARTER);
	assert.equal(g.backs[0], rifle);
	tap(g, aim, 'slot1');
	assert.equal(p.held, rifle);
	assert.equal(g.mainGun(), rifle);
	tap(g, aim, 'slot3');
	assert.equal(g.mainGun(), rifle, 'the knife in hand: the gun on your back counts');
});

test('the knife: you run faster than with a gun out', () => {
	const run = (slot) => {
		const { g, p, aim } = setup(AR);
		if (slot) tap(g, aim, slot);
		const x0 = p.x;
		for (let i = 0; i < 60; i++) g.step(DT, { ...aim, right: true });
		return p.x - x0;
	};
	const gun = run(null), knife = run('slot3');
	assert.ok(knife > gun * 1.1, `knife ${knife} vs rifle ${gun}`);
});

test('picking up: a rifle with the pistol out goes to your hand and the pistol to your back; the same kind swaps', () => {
	const { g, p, aim } = setup();
	const pistol = p.held;
	drop(g, p.x + 10, AR);
	tap(g, aim, 'pick');
	assert.equal(p.held.id, AR);
	assert.equal(g.backs[1], pistol);
	drop(g, p.x + 10, AR2);
	tap(g, aim, 'pick');
	assert.equal(p.held.id, AR2, 'the new rifle');
	assert.ok(g.pickups.some((k) => k.gun?.id === AR), 'the old rifle dropped');
	assert.equal(g.backs[1], pistol, 'the pistol stays on your back');
});

test('with the knife out a rifle off the floor comes to your hand; walking over a gun of a kind you carry leaves it', () => {
	const { g, p, aim } = setup(AR);
	tap(g, aim, 'slot3');
	drop(g, p.x + 10, SMG);
	tap(g, aim, 'pick');
	assert.equal(p.held.id, SMG);
	assert.ok(g.pickups.some((k) => k.gun?.id === AR), 'the rifle on your back made room');
});

test('E takes what the mouse points at, not just the nearest', () => {
	const { g, p, aim } = setup();
	drop(g, p.x + 12, AR);
	drop(g, p.x - 70, SMG);
	tap(g, { ...aim, aimX: p.x - 120, aimY: FLOOR - 20 }, 'pick');
	assert.equal(p.held.id, SMG);
});

test('the knife is never thrown with E, and it stabs', () => {
	const { g, p, aim } = setup();
	tap(g, aim, 'slot3');
	for (let i = 0; i < 40; i++) g.step(DT, { ...aim, pick: true });
	g.step(DT, aim);
	assert.equal(p.held?.id, KNIFE.id);
	assert.ok(!g.bullets.some((b) => b.kind === 'thrown'));
});

test('speedruns: the knife works there too (everyone has it)', () => {
	const { g, p, aim } = setup(STARTER, 'sr1');
	tap(g, aim, 'slot3');
	assert.equal(p.held.id, KNIFE.id);
});

test('a click with the knife out hurts someone in front of you', () => {
	const g = new Mayhem('o1', STARTER, [], 7);
	const p = g.player;
	const e = g.enemies[0];
	g.enemies = [e];
	g.blocks = [];
	g.crates = [];
	g.pickups = [];
	Object.assign(p, { x: 400, y: FLOOR, safeT: 1e9 });
	Object.assign(e, { x: 430, y: FLOOR, home: 430, vx: 0, vy: 0, asleep: false, react: 1e9, stun: 1e9, facing: -1, hp: 1000, maxHp: 1000 });
	const aim = { ...NO_INPUT, aimX: 700, aimY: FLOOR - 60 };
	tap(g, aim, 'slot3');
	for (let i = 0; i < 30; i++) g.step(DT, { ...aim, fire: i % 10 === 0 });
	assert.ok(e.hp < 1000, `enemy hp ${e.hp}`);
});
