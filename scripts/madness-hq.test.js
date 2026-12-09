// Abscars Madness' headquarters (src/lib/mayhem/hq.ts): the layout (rooms on four levels, stairwells, ladders), walking,
// stations, auto-walk, fast travel, the secret vent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AREA, AREAS, FLOORS, Hq, HQ_NO_INPUT, JOINS, LADDERS, LEDGES, NEAR, PILE_X, ROOMS, SECRET_LEDGE, SPOTS, STAIR_DROP, VAULT_X, WORLD, ZONES, laddersIn, offOf, rowBox, tierOf, wayTo, worldBox, zoneOf } from '../src/lib/mayhem/hq.ts';

const run = (hq, secs, inp = HQ_NO_INPUT) => {
	const ev = [];
	for (let i = 0; i < secs * 60; i++) {
		hq.step(1 / 60, typeof inp === 'function' ? inp(i) : inp);
		ev.push(...hq.events);
	}
	return ev;
};

test('thirteen rooms in ten places: no Locker room, no Comms room; stations inside their rooms', () => {
	assert.equal(ROOMS.length, 13);
	assert.ok(!ROOMS.some((r) => r.id === 'locker' || r.id === 'comms'));
	assert.deepEqual(ZONES.map((r) => r.id).sort(), ['admin', 'armory', 'barber', 'club', 'dealer', 'heli', 'lab', 'sim', 'war', 'workshop']);
	assert.equal(zoneOf('gym'), 'club');
	assert.equal(zoneOf('garage'), 'dealer');
	assert.equal(zoneOf('pgarage'), 'dealer');
	for (const s of SPOTS) {
		const r = ROOMS.find((x) => x.id === s.id);
		assert.ok(s.sx > r.x0 + 40 && s.sx < r.x1 - 40, s.station);
		assert.equal(s.floor, r.floor, s.station);
		for (const lx of laddersIn(r.id)) assert.ok(Math.abs(lx - s.sx) > NEAR + 16, `${s.station} vs a ladder at ${lx}`);
	}
	// no settings room: the settings open from the Esc menu, and nothing in the HQ answers as 'settings' or 'operator'
	assert.ok(!SPOTS.some((s) => s.station === 'settings' || s.station === 'operator'));
});

test('the building: every side that joins meets its neighbour, nothing overlaps, ladders stand inside both rooms', () => {
	for (const j of JOINS) {
		const a = worldBox(AREA.get(j.a));
		const b = worldBox(AREA.get(j.b));
		assert.equal(a.x1, b.x0, `${j.a}|${j.b} x`);
		assert.equal(a.y1, b.y0, `${j.a}|${j.b} floor`);
	}
	const boxes = AREAS.map((a) => ({ k: a.key, room: !!a.room, ...worldBox(a) }));
	for (const a of boxes)
		for (const b of boxes) {
			if (a.k >= b.k) continue;
			const over = a.x0 < b.x1 && b.x0 < a.x1 && a.top < Math.max(b.y0, b.y1) && b.top < Math.max(a.y0, a.y1);
			assert.ok(!over, `${a.k} overlaps ${b.k}`);
		}
	for (const L of LADDERS) {
		const t = AREA.get(L.top);
		const b = AREA.get(L.bot);
		assert.ok(t.room && b.room, 'ladders join rooms');
		assert.ok(L.tx > t.x0 + 30 && L.tx < t.x1 - 30 && L.bx > b.x0 + 30 && L.bx < b.x1 - 30, `${L.top}-${L.bot} inside`);
		assert.equal(L.tx + offOf(L.top).dx, L.bx + offOf(L.bot).dx, 'one x in the world');
		assert.ok(L.h > 200, 'a real climb');
		// the bottom room's ceiling is under the top room's floor
		assert.ok(worldBox(b).top > worldBox(t).y0);
	}
	// height differences: four levels, and three stairwells that drop half a floor
	assert.deepEqual([...new Set(ROOMS.map((r) => tierOf(r.id)))].sort(), [0, 1, 2, 3]);
	assert.equal(tierOf('heli'), 0);
	assert.equal(worldBox(AREA.get('workshop')).y0 - worldBox(AREA.get('barber')).y0, STAIR_DROP);
	assert.equal(worldBox(AREA.get('sim')).y0 - worldBox(AREA.get('lab')).y0, STAIR_DROP);
	assert.equal(worldBox(AREA.get('dealer')).y0 - worldBox(AREA.get('club')).y0, STAIR_DROP);
	// smaller than the old HQ (its basement alone was 4800 wide)
	assert.ok(WORLD.x1 - WORLD.x0 <= 2900);
	// every room can be reached from every other
	for (const a of ROOMS) for (const b of ROOMS) assert.ok(wayTo(a.id, b.id), `${a.id} → ${b.id}`);
	assert.deepEqual(rowBox('barber'), { x0: 0, x1: 2112 });
});

test('starts in the War room on the floor, walks right through the door into the Barbershop', () => {
	const hq = new Hq();
	assert.equal(hq.room, 'war');
	assert.equal(hq.p.y, FLOORS[0]);
	assert.ok(hq.p.onGround);
	const wx = hq.wx;
	const ev = run(hq, 4, { ...HQ_NO_INPUT, right: true });
	assert.equal(hq.at.key, 'barber');
	assert.ok(ev.some((e) => e.t === 'room' && e.id === 'barber'));
	assert.ok(ev.some((e) => e.t === 'step'));
	assert.ok(hq.wx > wx + 300, 'one unbroken walk in the world');
	assert.equal(hq.wy, worldBox(AREA.get('barber')).y0, 'same floor height through a door');
});

test('a stairwell: walking on takes you half a floor down into the Workshop, and back up', () => {
	const hq = new Hq('barber');
	const y0 = hq.wy;
	run(hq, 4.8, { ...HQ_NO_INPUT, right: true });
	assert.equal(hq.at.key, 'workshop');
	assert.equal(hq.wy, y0 + STAIR_DROP);
	assert.ok(hq.p.onGround);
	assert.equal(hq.room, 'workshop');
	// half way down the stairs you stand on the slope
	const mid = new Hq('barber');
	run(mid, 60, (i) => ({ ...HQ_NO_INPUT, right: mid.at.key !== 's1' || mid.p.x < AREA.get('s1').x0 + 115 }));
	assert.equal(mid.at.key, 's1');
	assert.ok(mid.wy > y0 + 20 && mid.wy < y0 + STAIR_DROP - 20, `on the slope: ${mid.wy - y0}`);
	assert.ok(mid.p.onGround);
	assert.equal(mid.room, 'barber', 'a stairwell is no room of its own');
	run(hq, 5, { ...HQ_NO_INPUT, left: true });
	assert.equal(hq.at.key, 'barber');
	assert.equal(hq.wy, y0);
});

test('ladders: down at the top climbs to the room below, up at the foot climbs back', () => {
	const L = LADDERS.find((l) => l.top === 'war');
	const hq = new Hq('war');
	hq.p.x = L.tx;
	const wx = hq.wx;
	const ev = run(hq, 4, (i) => ({ ...HQ_NO_INPUT, down: i < 200 }));
	assert.equal(hq.at.key, 'armory');
	assert.equal(hq.p.y, FLOORS[1]);
	assert.ok(hq.p.onGround && hq.p.climbing === null);
	assert.equal(hq.wx, wx, 'straight down');
	assert.ok(ev.some((e) => e.t === 'room' && e.id === 'armory'));
	run(hq, 4, { ...HQ_NO_INPUT, jump: true });
	assert.equal(hq.at.key, 'war');
	assert.equal(hq.p.y, FLOORS[0]);
	assert.equal(hq.p.x, L.tx);
	// letting go low on a ladder drops you to the floor of the room below
	const drop = new Hq('armory');
	drop.p.x = L.bx;
	run(drop, 0.5, { ...HQ_NO_INPUT, jump: true });
	assert.ok(drop.p.climbing !== null);
	run(drop, 1.5, { ...HQ_NO_INPUT, left: true });
	assert.equal(drop.p.climbing, null);
	assert.equal(drop.p.y, FLOORS[1]);
});

test('a tap on a station walks there by the doors, stairs and ladders and opens it', () => {
	for (const s of SPOTS) {
		const hq = new Hq('war');
		hq.vaultOpen = true;
		hq.goTo(s.station);
		const ev = run(hq, 30);
		assert.ok(ev.some((e) => e.t === 'arrive' && e.station === s.station), `to ${s.station}`);
		assert.equal(hq.near()?.station, s.station);
		assert.equal(hq.room, zoneOf(s.id));
		hq.goTo('deploy');
		assert.ok(run(hq, 30).some((e) => e.t === 'arrive' && e.station === 'deploy'), `back from ${s.station}`);
	}
});

test('walking cancels an auto-walk; fast travel stands you at the station', () => {
	const hq = new Hq('war');
	hq.goTo('skills');
	run(hq, 0.5);
	assert.ok(hq.target);
	run(hq, 0.1, { ...HQ_NO_INPUT, left: true });
	assert.equal(hq.target, null);
	hq.teleport('dealer');
	const ev = run(hq, 0.1);
	assert.equal(hq.at.key, 'dealer');
	assert.equal(hq.near()?.station, 'dealer');
	assert.ok(ev.some((e) => e.t === 'room' && e.id === 'dealer'));
	// the garage is part of the car hall: walking on into it is no new place
	const walk = run(hq, 4, { ...HQ_NO_INPUT, right: true });
	assert.equal(hq.at.key, 'garage');
	assert.ok(!walk.some((e) => e.t === 'room'));
});

test('walls hold you in; the vault door stops you until the vault is bought', () => {
	const left = new Hq('war');
	run(left, 6, { ...HQ_NO_INPUT, left: true });
	assert.equal(left.at.key, 'war');
	assert.equal(left.p.x, AREA.get('war').x0 + 14);
	const shut = new Hq('workshop');
	run(shut, 8, { ...HQ_NO_INPUT, right: true });
	assert.equal(shut.p.x, VAULT_X - 16);
	const open = new Hq('workshop');
	open.vaultOpen = true;
	run(open, 10, { ...HQ_NO_INPUT, right: true });
	assert.equal(open.p.x, AREA.get('workshop').x1 - 14);
	const end = new Hq('garage');
	run(end, 10, { ...HQ_NO_INPUT, right: true });
	assert.equal(end.at.key, 'pgarage');
	assert.equal(end.p.x, AREA.get('pgarage').x1 - 14);
});

test('jump and double jump go higher than one jump, and you land again', () => {
	const one = new Hq('war');
	one.p.x = 520;
	let top1 = FLOORS[0];
	for (let i = 0; i < 90; i++) {
		one.step(1 / 60, { ...HQ_NO_INPUT, jump: i < 30 });
		top1 = Math.min(top1, one.p.y);
	}
	const two = new Hq('war');
	two.p.x = 520;
	let top2 = FLOORS[0];
	for (let i = 0; i < 120; i++) {
		two.step(1 / 60, { ...HQ_NO_INPUT, jump: i < 20 || (i > 24 && i < 50) });
		top2 = Math.min(top2, two.p.y);
	}
	assert.ok(FLOORS[0] - top1 > 60, `one jump ${FLOORS[0] - top1}`);
	assert.ok(top2 < top1 - 40, `double ${FLOORS[0] - top2} vs ${FLOORS[0] - top1}`);
	run(two, 2);
	assert.ok(two.p.onGround);
});


test('the secret vent ledge needs a double jump and is found once', () => {
	const l = LEDGES[SECRET_LEDGE];
	const one = new Hq('war');
	one.p.x = l.x + l.w / 2;
	run(one, 1.2, (i) => ({ ...HQ_NO_INPUT, jump: i < 40 }));
	assert.equal(one.secretFound, false, 'one jump is not enough');
	const hq = new Hq('war');
	hq.p.x = l.x + l.w / 2;
	const ev = run(hq, 1.5, (i) => ({ ...HQ_NO_INPUT, jump: i < 18 || (i > 22 && i < 45) }));
	assert.equal(hq.secretFound, true);
	assert.equal(ev.filter((e) => e.t === 'secret').length, 1);
	assert.equal(hq.p.y, l.y);
	// down drops through the ledge back to the floor
	run(hq, 1, (i) => ({ ...HQ_NO_INPUT, down: i < 3 }));
	assert.equal(hq.p.y, FLOORS[0]);
});


test('the gold pile in the vault: a ledge you can jump onto, as high as the pile', () => {
	const hq = new Hq('workshop');
	hq.vaultOpen = true;
	hq.pile = 1;
	hq.p.x = PILE_X - 90;
	// a full pile needs the double jump
	run(hq, 0.9, (i) => ({ ...HQ_NO_INPUT, right: i < 34, jump: i < 14 || (i > 18 && i < 34) }));
	run(hq, 1.5);
	assert.equal(hq.p.ledge, LEDGES.length);
	assert.ok(hq.p.y < FLOORS[0] - 60);
	// the pile shrinks (you spent it): you sink with it, then it is gone and you drop
	hq.pile = 0.5;
	run(hq, 0.2);
	assert.ok(Math.abs(hq.p.y - (FLOORS[0] - 12 - 0.5 * 78)) < 1);
	hq.pile = 0;
	run(hq, 1);
	assert.equal(hq.p.y, FLOORS[0]);
	// no pile without the vault
	assert.equal(new Hq('workshop').ledgeAt(LEDGES.length), null);
});


test('the gym corner of the Brawl Club: walk there, train (a rep every repT), any move key stops', () => {
	const hq = new Hq('war');
	hq.goTo('gym');
	const ev = run(hq, 40);
	assert.ok(ev.some((e) => e.t === 'arrive' && e.station === 'gym'));
	assert.equal(hq.room, 'club', 'the gym corner is part of the Brawl Club');
	assert.equal(hq.at.key, 'gym');
	assert.ok(hq.startLift());
	assert.equal(hq.startLift(), false, 'already training');
	const x = hq.p.x;
	const reps = run(hq, hq.repT * 4 + 0.1).filter((e) => e.t === 'rep');
	assert.equal(reps.length, 4);
	assert.equal(hq.p.x, x, 'you stay at the bench');
	const end = run(hq, 0.5, (i) => ({ ...HQ_NO_INPUT, left: i > 2 }));
	assert.ok(end.some((e) => e.t === 'liftEnd'));
	assert.equal(hq.lift, null);
	assert.ok(hq.p.x < x, 'and you walk off');
	assert.equal(new Hq('war').startLift(), false, 'only at the bench');
});


test('the Helipad: the chopper stands on a platform, the Burger Clicker under it, deploy at the stairs', async () => {
	const { CLICKER_SPOT, DEPLOY_X, NEAR, PAD, PAD_LEDGE, SPOTS } = await import('../src/lib/mayhem/hq.ts');
	const heli = ROOMS.find((r) => r.id === 'heli');
	assert.equal(heli.sx, DEPLOY_X);
	assert.ok(SPOTS.some((s) => s.station === 'clicker' && s.id === 'heli' && s.sx === CLICKER_SPOT.sx));
	// the two stations never answer at the same spot, and the clicker is clear of the ladder's foot
	assert.ok(Math.abs(DEPLOY_X - CLICKER_SPOT.sx) > 2 * NEAR);
	for (const lx of laddersIn('heli')) assert.ok(Math.abs(lx - CLICKER_SPOT.sx) > 40);
	// the deck is inside the room and high enough to walk under
	assert.ok(PAD.x0 > heli.x0 + 40 && PAD.x1 < heli.x1 && PAD.h > 100);
	assert.deepEqual(LEDGES[PAD_LEDGE], { x: PAD.x0, y: FLOORS[0] - PAD.h, w: PAD.x1 - PAD.x0 });

	// walking there by yourself opens the clicker; the deploy spot still works
	const hq = new Hq('war');
	hq.goTo('clicker');
	assert.ok(run(hq, 20).some((e) => e.t === 'arrive' && e.station === 'clicker'));
	assert.equal(hq.near()?.station, 'clicker');
	hq.goTo('deploy');
	assert.ok(run(hq, 4).some((e) => e.t === 'arrive' && e.station === 'deploy'));
	assert.equal(hq.near()?.station, 'deploy');

	// one jump never reaches the deck, a double jump does; no station answers from up there
	const one = new Hq('heli');
	one.p.x = CLICKER_SPOT.sx + 30;
	run(one, 2, (i) => ({ ...HQ_NO_INPUT, jump: i < 30 }));
	assert.equal(one.p.y, FLOORS[0]);
	const two = new Hq('heli');
	two.p.x = CLICKER_SPOT.sx;
	run(two, 2.5, (i) => ({ ...HQ_NO_INPUT, jump: i < 20 || (i > 24 && i < 50) }));
	assert.equal(two.p.ledge, PAD_LEDGE);
	assert.equal(two.p.y, FLOORS[0] - PAD.h);
	assert.equal(two.near(), null);
	// down again with the down key
	run(two, 1.5, (i) => ({ ...HQ_NO_INPUT, down: i < 5 }));
	assert.equal(two.p.y, FLOORS[0]);
	assert.equal(two.near()?.station, 'clicker');
});
