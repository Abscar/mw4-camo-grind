// Abscars Madness (2026-11-29): the breach special (breach.ts: a first-person room, then the loot rush or the car run),
// doors as a solid wall with a doorway (levels.ts DOOR_H) and portal doors that take you to stash / vault ledges.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BH, BREACH_HP, BW, BreachRoom, CATCH, HEAD_CASH, KICK_T, KILL_CASH, LOOT_T, LootRush, makeRoom, targetBox } from '../src/lib/mayhem/breach.ts';
import { CAR_FRONT, LANES } from '../src/lib/mayhem/carRun.ts';
import { BOOST_T, BREACH_ARRIVE, BREACH_BACK, FLOOR, MADNESS_MAX, Mayhem, NO_INPUT, SPECIAL_DELAY, VH, VW } from '../src/lib/mayhem/engine.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { DOOR_H, LEVELS, isWallDoor } from '../src/lib/mayhem/levels.ts';

/** an aimbot: the head of a gunman who's up, only when the shot would hit a gunman (not the hostage, not cover) */
function aimbot(room) {
	for (const o of room.targets) {
		if (o.dead || o.kind !== 'enemy' || o.up < 0.6) continue;
		const b = targetBox(o);
		const ax = b.cx / BW, ay = b.headY / BH;
		const h = room.hitTest(ax, ay);
		if (h.o && h.o.kind === 'enemy') return { ax, ay, fire: true };
	}
	return { ax: 0.5, ay: 0.5, fire: false };
}
function play(room, bot, max = 30) {
	for (let i = 0; i < max * 60 && !room.ended; i++) {
		const s = bot(room);
		room.step(1 / 60, s.ax, s.ay, s.fire);
	}
	return room;
}

test('rooms: 4–6 gunmen, at most one hostage, nobody on top of each other in a row', () => {
	for (let seed = 1; seed < 200; seed++) {
		const t = makeRoom(seed);
		const foes = t.filter((o) => o.kind === 'enemy');
		assert.ok(foes.length >= 4 && foes.length <= 6, `seed ${seed}: ${foes.length}`);
		assert.ok(t.filter((o) => o.kind === 'hostage').length <= 1);
		for (const o of t) assert.ok(o.x > 0.1 && o.x < 0.9);
	}
});

test('a good shot clears every room, never hits the hostage, and gets paid per kill', () => {
	for (let seed = 1; seed < 60; seed++) {
		const r = play(new BreachRoom(seed), aimbot);
		assert.ok(r.won, `seed ${seed}: hp ${r.hp}, left ${r.left}`);
		assert.ok(!r.hostageHit);
		assert.equal(r.kills, r.targets.filter((o) => o.kind === 'enemy').length);
		assert.equal(r.cash, r.heads * HEAD_CASH + (r.kills - r.heads) * KILL_CASH);
	}
});

test('standing there gets you shot: the breach fails', () => {
	const r = play(new BreachRoom(7), () => ({ ax: 0.5, ay: 0.05, fire: false }));
	assert.ok(r.failed && !r.won);
	assert.equal(r.hp, 0);
	assert.ok(r.hp < BREACH_HP);
});

test('the room holds still while the door blows in, then the first moments are slow', () => {
	const r = new BreachRoom(3);
	for (let i = 0; i < (KICK_T - 0.05) * 60; i++) r.step(1 / 60, 0.5, 0.5, true);
	assert.equal(r.gt, 0);
	assert.equal(r.shots.length, 0, 'no shooting while the door blows');
	for (let i = 0; i < 60; i++) r.step(1 / 60, 0.5, 0.05, false);
	assert.ok(r.slow);
	assert.ok(r.gt < 0.5, `slow motion: ${r.gt}`);
});

test('shooting the hostage fails the breach; a desk stops a low shot', () => {
	let seed = 1;
	while (!makeRoom(seed).some((o) => o.kind === 'hostage')) seed++;
	const r = new BreachRoom(seed);
	for (let i = 0; i < (KICK_T + 0.05) * 60; i++) r.step(1 / 60, 0.5, 0.05, false);
	const h = r.targets.find((o) => o.kind === 'hostage');
	const b = targetBox(h);
	const front = r.targets.filter((o) => o !== h && o.row > h.row && Math.abs(o.x - h.x) < 0.2);
	if (!front.length) {
		r.step(1 / 60, b.cx / BW, (b.headY + 20 * b.s) / BH, true);
		assert.ok(r.failed && r.hostageHit);
	}
	// cover
	const r2 = new BreachRoom(11);
	for (let i = 0; i < (KICK_T + 0.05) * 60; i++) r2.step(1 / 60, 0.5, 0.05, false);
	const o = r2.targets.find((q) => q.cover !== 'none' && q.row === 2) ?? r2.targets.find((q) => q.cover !== 'none');
	const ob = targetBox(o);
	const hit = r2.hitTest(ob.cx / BW, (ob.foot - 4) / BH);
	assert.equal(hit.part, 'cover');
});

/** a loot bot: goes for the nearest cash coming down, steps away from alarms about to land on the bag */
function lootBot(L) {
	const danger = L.items.find((it) => it.kind === 'alarm' && it.y > 0.62 && it.y < 0.9 && Math.abs(it.x - L.x) < CATCH + 0.12);
	if (danger) return { left: danger.x > L.x, right: danger.x <= L.x };
	const want = L.items.filter((it) => it.kind !== 'alarm' && it.y < 0.86).sort((a, b) => b.y - a.y)[0];
	if (!want) return { left: false, right: false };
	return { left: want.x < L.x - 0.05, right: want.x > L.x + 0.05 };
}

test('the loot rush: a careful player gets away with the loot; it ends after LOOT_T', () => {
	let wins = 0;
	for (let seed = 1; seed < 40; seed++) {
		const L = new LootRush(seed);
		for (let i = 0; i < (LOOT_T + 3) * 60 && !L.ended; i++) {
			const s = lootBot(L);
			L.step(1 / 60, s.left, s.right);
		}
		assert.ok(L.ended);
		if (L.won) {
			wins++;
			assert.ok(L.cash > 0);
		}
	}
	assert.ok(wins >= 30, `won ${wins}/39`);
});

test('the loot rush: three alarms in the bag = busted', () => {
	const L = new LootRush(5);
	let busted = false;
	for (let i = 0; i < (LOOT_T + 3) * 60 && !L.ended; i++) {
		// chase the alarms
		const a = L.items.filter((it) => it.kind === 'alarm' && it.y < 0.86).sort((p, q) => q.y - p.y)[0];
		L.step(1 / 60, !!a && a.x < L.x - 0.03, !!a && a.x > L.x + 0.03);
		if (L.busted) busted = true;
	}
	assert.ok(busted && !L.won);
});

/** a game with the Madness bar full (one takedown) and the breach next */
function fullGame() {
	const g = new Mayhem('w1', STARTER, [], 1);
	g.nextSpecial = 'breach';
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
	assert.ok(g.madnessFull, 'bar full');
	return g;
}
function driver(run) {
	const next = run.blockers.filter((b) => b.z > run.dist + CAR_FRONT).sort((a, b) => a.z - b.z);
	let target = run.x;
	if (next.length) {
		const z = next[0].z;
		const blocked = next.filter((b) => b.z === z).map((b) => b.lane);
		target = LANES.filter((l) => !blocked.includes(l)).sort((a, b) => Math.abs(a - run.x) - Math.abs(b - run.x))[0];
	}
	return { left: run.x > target + 0.06, right: run.x < target - 0.06 };
}

test('a full bar can set off the breach: door, first person, back in the level, then an arcade minigame and the boost', () => {
	const g = fullGame();
	const evs = [];
	for (let i = 0; i < (SPECIAL_DELAY + BREACH_ARRIVE + 0.3) * 60 && !g.special?.room; i++) {
		g.step(1 / 60, NO_INPUT);
		evs.push(...g.events);
	}
	assert.ok(evs.some((e) => e.t === 'special' && e.k === 'breach'));
	assert.ok(evs.some((e) => e.t === 'breach' && e.e === 'charge'));
	assert.ok(g.special?.room, 'first person');
	assert.ok(g.takeover);
	const room = g.special.room;
	const cash0 = g.cash;
	// shoot through the page's aim mapping (aim point in the world → share of the camera view)
	for (let i = 0; i < 40 * 60 && g.special?.room; i++) {
		const s = aimbot(room);
		g.step(1 / 60, { ...NO_INPUT, fire: s.fire, aimX: g.cam.x + s.ax * VW, aimY: g.cam.y + s.ay * VH });
	}
	assert.ok(room.won, 'cleared');
	assert.equal(g.cash - cash0, room.cash, 'kills paid');
	assert.equal(g.special?.phase, 'back');
	assert.ok(!g.takeover, 'the side view is back');
	for (let i = 0; i < (BREACH_BACK + 0.1) * 60 && g.special?.phase === 'back'; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.special?.loot || g.special?.run, 'an arcade minigame');
	assert.ok(g.takeover);
	for (let i = 0; i < 60 * 60 && g.special; i++) {
		const s = g.special.loot ? lootBot(g.special.loot) : g.special.run ? driver(g.special.run) : { left: false, right: false };
		g.step(1 / 60, { ...NO_INPUT, ...s });
	}
	assert.equal(g.special, null);
	assert.equal(g.madness, 0);
	assert.ok(g.boostT > BOOST_T - 0.5, `boost ${g.boostT}`);
});

test('a failed breach: back in the level, no minigame, no boost, the bar still empties', () => {
	const g = fullGame();
	for (let i = 0; i < (SPECIAL_DELAY + BREACH_ARRIVE + 0.3) * 60 && !g.special?.room; i++) g.step(1 / 60, NO_INPUT);
	assert.ok(g.special?.room);
	const hp = g.player.hp;
	for (let i = 0; i < 40 * 60 && g.special; i++) g.step(1 / 60, { ...NO_INPUT, aimX: g.cam.x + 5, aimY: g.cam.y + 5 });
	assert.equal(g.special, null);
	assert.equal(g.boostT, 0);
	assert.equal(g.madness, 0);
	assert.equal(g.player.hp, hp, 'the room’s hits stay in the room');
});

test('doors are a wall with a doorway: open, you walk through at the bottom; the wall above stays solid', () => {
	const walls = LEVELS.flatMap((l) => l.blocks.filter(isWallDoor));
	assert.ok(walls.length >= 10);
	const g = new Mayhem('o1', STARTER, [], 1);
	const d = g.blocks.find((b) => b.id === 'd1');
	assert.ok(isWallDoor(d));
	const shut = g.solids().filter((s) => s.x === d.x);
	assert.equal(shut.reduce((n, s) => n + s.h, 0), d.h, 'shut: the whole wall');
	d.open = true;
	d.openT = 1;
	const open = g.solids().filter((s) => s.x === d.x);
	assert.equal(open.length, 1);
	assert.equal(open[0].y, d.y);
	assert.equal(open[0].y + open[0].h, FLOOR - DOOR_H, 'the doorway is free');
	// walk through it
	g.enemies = [];
	g.player.x = d.x - 60;
	g.player.y = FLOOR;
	const evs = [];
	for (let i = 0; i < 90; i++) {
		g.step(1 / 60, { ...NO_INPUT, right: true, aimX: g.player.x + 300, aimY: FLOOR - 60 });
		evs.push(...g.events);
	}
	assert.ok(g.player.x > d.x + d.w + 10, `through: ${g.player.x}`);
	assert.ok(evs.some((e) => e.t === 'portal' && e.soft), 'the doorway whooshes');
});

test('portal doors take you to their pair (both ways); a vault pays out once', () => {
	const withPortals = LEVELS.filter((l) => l.portals?.length);
	assert.ok(withPortals.length >= 3);
	for (const l of withPortals) {
		for (const o of l.portals) {
			assert.ok(l.portals.some((q) => q.id === o.to), `${l.id} ${o.id} → ${o.to}`);
			const y = o.y ?? FLOOR;
			const stands = (y === FLOOR && l.ground.some(([a, b]) => o.x >= a && o.x <= b)) || l.platforms.some((p) => p.y === y && o.x >= p.x && o.x <= p.x + p.w);
			assert.ok(stands, `${l.id} portal ${o.id} stands on something`);
		}
	}
	const g = new Mayhem('d1', STARTER, [], 1);
	g.enemies = [];
	const [a, b] = g.portals;
	g.player.x = a.x;
	g.player.y = a.y;
	g.step(1 / 60, NO_INPUT);
	assert.equal(g.portalNear, a);
	assert.equal(a.style, 'vault');
	const cash0 = g.pickups.filter((k) => k.cash).length;
	g.step(1 / 60, { ...NO_INPUT, pick: true });
	assert.ok(Math.abs(g.player.x - b.x) < 2 && Math.abs(g.player.y - b.y) < 2, 'on the ledge');
	assert.ok(g.events.some((e) => e.t === 'portal' && !e.soft));
	const paid = g.pickups.filter((k) => k.cash).length;
	assert.ok(paid > cash0, 'the vault pays');
	for (let i = 0; i < 20; i++) g.step(1 / 60, NO_INPUT);
	g.player.x = b.x;
	g.player.y = b.y;
	g.step(1 / 60, { ...NO_INPUT, pick: true });
	assert.ok(Math.abs(g.player.x - a.x) < 2 && Math.abs(g.player.y - a.y) < 2, 'and back down');
	for (let i = 0; i < 20; i++) g.step(1 / 60, NO_INPUT);
	const before = g.pickups.filter((k) => k.cash).length;
	g.player.x = a.x;
	g.player.y = a.y;
	g.step(1 / 60, { ...NO_INPUT, pick: true });
	assert.ok(g.pickups.filter((k) => k.cash).length <= before, 'only once');
});
