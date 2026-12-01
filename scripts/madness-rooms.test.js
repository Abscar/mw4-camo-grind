// Abscars Madness: rooms behind the gates (rooms.ts, 2026-11-29): every room can be got through with a plain jump
// (both ways round), the picks are random but never repeat in a level, and on the real engine you walk in, clear the
// room, take its exit and come out past the gate; the camera never shows the room next door.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR, LEVELS } from '../src/lib/mayhem/levels.ts';
import { Mayhem, NO_INPUT, ROOM_EDGE, VH, VW } from '../src/lib/mayhem/engine.ts';
import { mirror, pickRooms, ROOMS, withRooms } from '../src/lib/mayhem/rooms.ts';

const RISE = 140;
const ACROSS = 190;

/** the surfaces in a room you can get to from where you come in (a chapter-1 jump: 140 up, 190 across) */
function reach(t) {
	const surf = [{ x0: 0, x1: t.w, y: FLOOR }, ...t.platforms.map((q) => ({ x0: q.x, x1: q.x + q.w, y: q.y })), ...(t.cover ?? []).map(([x, h]) => ({ x0: x, x1: x + 26, y: FLOOR - h }))];
	const on = (x, y) => surf.findIndex((s) => s.y === y && x >= s.x0 && x <= s.x1);
	const first = on(t.entry[0], t.entry[1]);
	assert.ok(first >= 0, `${t.id}: the entry stands on something`);
	const ok = new Set([first]);
	let grew = true;
	while (grew) {
		grew = false;
		for (let i = 0; i < surf.length; i++) {
			if (ok.has(i)) continue;
			for (const j of ok) {
				const a = surf[j], b = surf[i];
				const gap = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
				const up = a.y - b.y;
				if ((up <= RISE && gap <= ACROSS) || (up < 0 && gap <= ACROSS + 80)) {
					ok.add(i);
					grew = true;
					break;
				}
			}
		}
	}
	return { surf, ok, on };
}

for (const base of ROOMS)
	for (const t of [base, mirror(base)])
		test(`room ${t.id}${t === base ? '' : ' (mirrored)'}: you get from the entry to the exit, everyone stands somewhere`, () => {
			assert.ok(t.w >= VW + 100, 'at least a screen wide');
			assert.ok(t.top >= -400 && t.top <= 40);
			const { surf, ok, on } = reach(t);
			const ex = on(t.exit[0], t.exit[1]);
			assert.ok(ex >= 0, 'the exit stands on something');
			assert.ok(ok.has(ex), 'the exit can be reached');
			for (const e of t.enemies) assert.ok(on(e.x, e.y ?? FLOOR) >= 0, `${e.kind} at ${e.x},${e.y ?? FLOOR}`);
			for (const [x, y] of t.burgers ?? []) assert.ok(on(x, y ?? FLOOR) >= 0, `burger at ${x}`);
			for (const [, x, y] of t.guns ?? []) assert.ok(on(x, y ?? FLOOR) >= 0, `gun at ${x}`);
			// a cracked wall needs a barrel on the side you come from, next to it
			for (const c of t.cracked ?? []) {
				const fromRight = t.entry[0] > c;
				assert.ok((t.barrels ?? []).some((b) => (fromRight ? b > c + 34 && b - (c + 34) <= 90 : b < c && c - b <= 90)), 'a barrel by the cracked wall');
			}
			// every laser has a switch on the side you come from
			(t.lasers ?? []).forEach((l, i) => {
				const sw = t.switches?.[i];
				assert.ok(sw && (t.entry[0] < l.x ? sw[0] < l.x : sw[0] > l.x), 'a switch before the laser');
			});
			// nothing stands right at the entry
			for (const e of t.enemies) assert.ok(Math.hypot(e.x - t.entry[0], (e.y ?? FLOOR) - t.entry[1]) > 90, `${e.kind} not on top of you when you come in`);
			for (const [x, w] of t.spikes ?? []) for (const [px, py] of [t.entry, t.exit]) assert.ok(!(py === FLOOR && px >= x - 30 && px <= x + w + 30), 'no spikes at the doors');
			void surf;
		});

test('picks: random per run, never the same room twice in a level, half of them mirrored', () => {
	const seen = new Set();
	let mirrored = 0, total = 0;
	for (let seed = 1; seed < 200; seed++) {
		const p = pickRooms(3, seed);
		assert.equal(new Set(p.map((x) => x.i)).size, 3);
		seen.add(p.map((x) => x.i).join());
		for (const x of p) {
			total++;
			if (x.mirrored) mirrored++;
		}
		assert.deepEqual(pickRooms(3, seed), p, 'same seed, same rooms');
	}
	assert.ok(seen.size > 100, `${seen.size} different line-ups`);
	assert.ok(mirrored > total * 0.35 && mirrored < total * 0.65);
});

test('every level with gates gets a room behind each, laid out past the level, walled in', () => {
	for (const l of LEVELS) {
		const gates = l.blocks.filter((b) => b.kind === 'gate');
		const { level, rooms } = withRooms(l, 5);
		assert.equal(rooms.length, gates.length, l.id);
		if (!gates.length) {
			assert.equal(level, l);
			continue;
		}
		let x = l.w;
		for (const r of rooms) {
			assert.ok(r.x0 > x + 200, `${l.id}: room after the level / the room before`);
			x = r.x1;
			assert.ok(level.blocks.some((b) => b.kind === 'wall' && b.x + b.w === r.x0) && level.blocks.some((b) => b.kind === 'wall' && b.x === r.x1), 'walls both sides');
			const gate = gates.find((g) => g.id === r.gate);
			assert.ok(r.out.x > gate.x + gate.w && r.out.x < l.w);
		}
		assert.ok(level.w > x);
	}
});

function stepN(g, n, inp = {}) {
	const evs = [];
	for (let i = 0; i < n; i++) {
		g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x + 300, aimY: g.player.y - 60, ...inp });
		evs.push(...g.events);
	}
	return evs;
}

test('walk into a gate: you are in its room, the camera stays in it; clear it, take the exit, out past the gate', () => {
	const g = new Mayhem('o1', undefined, [], 4);
	g.enemies = g.enemies.filter((e) => e.zone?.startsWith('r0'));
	// this test walks about blind: no lasers or spikes in the way, nobody shoots back
	for (const l of g.lasers) l.on = false;
	g.level.spikes = [];
	for (const e of g.enemies) e.asleep = true;
	g.player.safeT = 1e9;
	const r = g.rooms[0];
	const gate = g.blocks.find((b) => b.id === r.gate);
	g.player.x = gate.x - 80;
	g.player.y = FLOOR;
	stepN(g, 30);
	const evs = [];
	for (let i = 0; i < 90 && !g.room; i++) evs.push(...stepN(g, 1, { right: true }));
	assert.equal(g.room, r, 'in the room');
	assert.ok(Math.abs(g.player.x - r.entry.x) < 120, `near the entry (${Math.round(g.player.x)} vs ${r.entry.x})`);
	assert.ok(evs.some((e) => e.t === 'sfx' && e.k === 'port-rum' && e.or?.t === 'portal'));
	assert.ok(r.entered && !r.cleared);
	// the camera never shows the next room or the level
	for (let i = 0; i < 120; i++) {
		stepN(g, 1, { left: i % 80 < 40, right: i % 80 >= 40 });
		assert.ok(g.cam.x >= r.x0 - ROOM_EDGE - 1 && g.cam.x + VW <= r.x1 + ROOM_EDGE + 1, `camera ${Math.round(g.cam.x)}`);
		assert.ok(g.cam.y >= r.top - 1 && g.cam.y <= FLOOR - VH + 300);
	}
	// standing at the exit before the room is clear does nothing
	g.player.x = r.exit.x;
	g.player.y = r.exit.y;
	g.player.vy = 0;
	stepN(g, 5);
	assert.equal(g.room, r, 'locked until clear');
	// no checkpoint or level exit fires from in here
	assert.equal(g.complete, false);
	// clear it (away from the exit)
	g.player.x = (r.x0 + r.x1) / 2;
	g.player.y = FLOOR;
	for (const e of g.enemies) e.hp = 0;
	stepN(g, 2);
	assert.ok(r.cleared);
	g.player.x = r.exit.x;
	g.player.y = r.exit.y;
	stepN(g, 3);
	assert.equal(g.room, null, 'out ' + JSON.stringify({ x: g.player.x, y: g.player.y, hp: g.player.hp, ex: r.exit, cl: r.cleared, dn: r.done, left: g.enemies.filter((e) => e.hp > 0).length }));
	assert.ok(Math.abs(g.player.x - r.out.x) < 30, `past the gate (${Math.round(g.player.x)})`);
	assert.ok(gate.open && r.done);
	// the gate is a doorway now: walk back through it, no room this time
	stepN(g, 90, { left: true });
	assert.ok(g.player.x < gate.x, 'back through the open gate');
	assert.equal(g.room, null);
});

test('dying in a room brings you back at the room door, not at the start of the level', () => {
	const g = new Mayhem('o1', undefined, [], 9);
	g.enemies = [];
	const r = g.rooms[0];
	const gate = g.blocks.find((b) => b.id === r.gate);
	g.player.x = gate.x - 40;
	g.player.y = FLOOR;
	stepN(g, 40, { right: true });
	assert.equal(g.room, r);
	g.player.hp = 0;
	g.player.x = r.x0 + 200;
	stepN(g, 60 * 5);
	assert.ok(g.player.hp > 0);
	assert.equal(g.room, r);
	assert.ok(Math.abs(g.player.x - r.entry.x) < 140, `back at the entry (${Math.round(g.player.x)} vs ${r.entry.x})`);
});
