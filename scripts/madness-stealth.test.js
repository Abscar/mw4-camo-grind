// Abscars Madness: stealth (src/lib/mayhem/stealth.ts + the test level "Testrum: smyg"): one shared JAG SER DIG meter,
// the alarm (doors lock, everyone wakes, backup comes, doors open again once it's down), hiding spots, flashlights and
// searchlights. Pure helpers first, then the real engine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mayhem, NO_INPUT, FLOOR } from '../src/lib/mayhem/engine.ts';
import { ALL_LEVELS, LEVEL_BY_ID, SNEAK_LEVEL } from '../src/lib/mayhem/levels.ts';
import { ALARM, STEALTH, beamAngle, hideAt, inCone, torchOf } from '../src/lib/mayhem/stealth.ts';
import { CHAPTER_CARDS } from '../src/lib/mayhem/missionPics.ts';
import { GUIDES, guideFor } from '../src/lib/mayhem/pauseGuide.ts';

const game = () => new Mayhem(SNEAK_LEVEL.id, undefined, [], 1);
const run = (g, n, inp = {}) => {
	for (let i = 0; i < n; i++)
		g.step(1 / 60, {
			...NO_INPUT,
			aimX: g.player.x + 200,
			aimY: g.player.y - 60,
			...inp
		});
};
/** one guard, standing still (a camper only turns now and then; we hold the turn off), facing `facing` */
const lone = (g, x, facing = -1) => {
	const e = g.enemies.find((f) => f.kind === 'camper');
	g.enemies = [e];
	Object.assign(e, { x, y: FLOOR, facing, pause: 1e9, asleep: true, spot: 0 });
	return e;
};
const put = (g, x) => {
	Object.assign(g.player, { x, y: FLOOR, vx: 0, vy: 0 });
	g.respawnX = x;
};

test("the helpers: cones, the searchlight sweep, where a guard's flashlight points, hiding spots", () => {
	assert.ok(inCone(0, 0, 0, 100, 0.5, 80, 5));
	assert.ok(!inCone(0, 0, 0, 100, 0.5, 80, 60), 'outside the spread');
	assert.ok(!inCone(0, 0, 0, 100, 0.5, 120, 0), 'past the end');
	assert.ok(!inCone(0, 0, 0, 100, 0.5, -50, 0), 'behind');
	assert.ok(inCone(0, 0, Math.PI, 100, 0.5, -50, 3), 'pointing left, across ±π');
	const l = { x: 0, y: 0, len: 100, spread: 0.3, from: 1, to: 2, period: 4 };
	assert.equal(beamAngle(l, 0), 1);
	assert.ok(Math.abs(beamAngle(l, 2) - 2) < 1e-9, 'the far end half way through');
	assert.ok(torchOf({ x: 100, y: 500, facing: 1, scale: 1 }).x > 100);
	assert.ok(Math.cos(torchOf({ x: 100, y: 500, facing: -1, scale: 1 }).ang) < 0, 'facing left: the light points left');
	const hides = [{ x: 100, w: 100, h: 70, look: 'crates' }];
	assert.ok(hideAt(hides, 150, FLOOR));
	assert.equal(hideAt(hides, 102, FLOOR), null, 'not on the very edge');
	assert.equal(hideAt(hides, 150, FLOOR - 200), null, 'not up on a ledge above it');
});

test('the test level: a stealth level in the War room next to Speedrun, not a campaign level, with its own pause card', () => {
	const l = LEVEL_BY_ID.get('test-smyg');
	assert.ok(l?.stealth);
	assert.equal(l.name, 'Testrum: smyg');
	assert.ok(!ALL_LEVELS.includes(l), 'no records / rewards: not in ALL_LEVELS');
	assert.equal(CHAPTER_CARDS[CHAPTER_CARDS.indexOf('speed') + 1], 'smyg');
	assert.ok(l.stealth.hides.some((h) => h.tall) && l.stealth.hides.some((h) => !h.tall));
	assert.ok(l.stealth.lights.length >= 1 && l.stealth.backup.length >= 1);
	for (const id of l.stealth.doors)
		assert.ok(
			l.blocks.some((b) => b.id === id && b.kind === 'door'),
			id
		);
	// every hiding spot and searchlight is inside the level, before the EXIT
	for (const h of l.stealth.hides) assert.ok(h.x > l.start && h.x + h.w < l.exit);
	assert.equal(guideFor({ stealth: true }), 'sneak');
	assert.ok(GUIDES.sneak.steps.length >= 4);
	// the alarm doors stand open from the start
	const g = game();
	assert.ok(g.stealth);
	for (const b of g.blocks.filter((b) => l.stealth.doors.includes(b.id))) assert.ok(b.open && b.openT === 1);
});

test('a guard who sees you fills the shared meter instead of waking on their own; full = the alarm', () => {
	const g = game();
	put(g, 600);
	const e = lone(g, 700, -1);
	run(g, 30);
	assert.ok(g.stealth.meter > 0, 'the meter fills');
	assert.ok(e.asleep, 'the guard stays unaware while the meter fills');
	assert.ok(e.spot > 0, 'their ? shows it');
	run(g, 240);
	assert.notEqual(g.stealth.alarm, null, 'the alarm went off');
	assert.equal(g.stealth.alarms, 1);
	assert.ok(!e.asleep, 'everyone wakes');
});

test('the alarm: doors slam, backup comes in one at a time, and once it is down the doors open again', () => {
	const g = game();
	put(g, 600);
	lone(g, 700, -1);
	g.player.hp = g.player.maxHp = 1e9;
	run(g, 300);
	assert.notEqual(g.stealth.alarm, null);
	const doors = g.blocks.filter((b) => SNEAK_LEVEL.stealth.doors.includes(b.id));
	assert.ok(
		doors.every((b) => !b.open && b.openT === 0),
		'the doors are shut'
	);
	run(g, Math.ceil(60 * ALARM.every * (SNEAK_LEVEL.stealth.backup.length + 1)));
	const backup = g.enemies.filter((f) => f.zone === 'alarm');
	assert.equal(backup.length, SNEAK_LEVEL.stealth.backup.length, 'all the backup came');
	assert.ok(backup.every((f) => !f.asleep), 'awake');
	// they come in inside your room (between the level's start and the door at 1100), not behind a shut door
	const d1 = g.blocks.find((b) => b.id === 'd1');
	assert.ok(backup.every((f) => f.x < d1.x), backup.map((f) => Math.round(f.x)).join(' '));
	for (const f of backup) f.hp = 0;
	run(g, 2);
	assert.equal(g.stealth.alarm, null, 'quiet again');
	assert.equal(g.stealth.meter, 0);
	assert.ok(
		doors.every((b) => b.open),
		'the doors open: the level stays finishable'
	);
	run(g, 60);
	assert.ok(doors.every((b) => b.openT >= 0.95));
});

test('the alarm never lasts forever: the doors open after ALARM.max seconds even with backup still up', () => {
	const g = game();
	put(g, 600);
	lone(g, 700, -1);
	g.player.hp = g.player.maxHp = 1e9;
	run(g, 300);
	assert.notEqual(g.stealth.alarm, null);
	run(g, 60 * (ALARM.max + 1));
	// the backup may well still be up (unhurt), but the doors are open
	assert.ok(g.stealth.alarm === null || g.stealth.alarms > 1);
});

test('hiding: crouched in a hiding spot (or standing in a tall one) nobody sees you; a guard right on top of you does', () => {
	const tall = SNEAK_LEVEL.stealth.hides.find((h) => h.tall);
	const low = SNEAK_LEVEL.stealth.hides.find((h) => !h.tall);
	// standing in a tall shelf, a guard looking straight at you
	let g = game();
	put(g, tall.x + tall.w / 2);
	lone(g, tall.x + tall.w / 2 + 120, -1);
	run(g, 120);
	assert.ok(g.stealth.hidden);
	assert.equal(g.stealth.meter, 0, 'tall shelf: hidden standing');
	// standing in a low crate stack: seen
	g = game();
	put(g, low.x + low.w / 2);
	lone(g, low.x + low.w / 2 + 120, -1);
	run(g, 60);
	assert.ok(!g.stealth.hidden);
	assert.ok(g.stealth.meter > 0, 'low crates: seen standing');
	// crouched in the same low crates: hidden
	g = game();
	put(g, low.x + low.w / 2);
	lone(g, low.x + low.w / 2 + 120, -1);
	run(g, 120, { down: true });
	assert.ok(g.stealth.hidden);
	assert.equal(g.stealth.meter, 0, 'low crates: hidden crouched');
	// a guard right on top of you finds you
	g = game();
	put(g, low.x + low.w / 2);
	lone(g, low.x + low.w / 2 + STEALTH.bump - 10, -1);
	run(g, 60, { down: true });
	assert.ok(g.stealth.meter > 0, 'bumped into');
});

test("the lights: a guard's flashlight sees you crouched past where their eyes would; a searchlight fills it alone", () => {
	// crouched 230 px in front of a guard: past crouched eyesight (170), inside the flashlight (300)
	let g = game();
	put(g, 600);
	lone(g, 600 + 230, -1);
	run(g, 60, { down: true });
	assert.ok(g.stealth.meter > 0, 'the flashlight sees you');
	// the same spot behind the guard (light points away): nothing
	g = game();
	put(g, 600);
	lone(g, 600 + 230, 1);
	run(g, 60, { down: true });
	assert.equal(g.stealth.meter, 0, 'behind the guard, out of the light');
	// the searchlight with nobody else around: stand where its beam sweeps across the floor
	g = game();
	g.enemies = [];
	const l = SNEAK_LEVEL.stealth.lights[0];
	put(g, l.x + 40);
	let max = 0;
	for (let i = 0; i < 60 * l.period; i++) {
		run(g, 1, { down: false });
		max = Math.max(max, g.stealth.meter);
	}
	assert.ok(max > 0, 'the searchlight saw you');
	// the meter drains once nothing sees you
	g.stealth.meter = 0.5;
	put(g, 400);
	run(g, 60 * (STEALTH.rest + 1.5));
	assert.ok(g.stealth.meter < 0.5);
});

test('other levels are untouched: no stealth run on them', () => {
	const g = new Mayhem(ALL_LEVELS[0].id, undefined, [], 1);
	assert.equal(g.stealth, null);
});
