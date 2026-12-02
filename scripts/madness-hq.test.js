// Abscars Madness' headquarters (src/lib/mayhem/hq.ts): walking, rooms, stations, ladders, auto-walk, fast travel,
// the secret vent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR_W, FLOORS, Hq, HQ_NO_INPUT, HQ_W, LADDERS, LEDGES, PGARAGE_X, PILE_X, ROOMS, SECRET_LEDGE, VAULT_X, roomAt } from '../src/lib/mayhem/hq.ts';

const run = (hq, secs, inp = HQ_NO_INPUT) => {
	const ev = [];
	for (let i = 0; i < secs * 60; i++) {
		hq.step(1 / 60, typeof inp === 'function' ? inp(i) : inp);
		ev.push(...hq.events);
	}
	return ev;
};

test('fourteen rooms, one station each (the private garage has none), inside their rooms and clear of the ladders', () => {
	assert.equal(ROOMS.length, 14);
	assert.deepEqual(ROOMS.filter((r) => r.station).map((r) => r.station).sort(), ['barber', 'brawl', 'dealer', 'deploy', 'garage', 'gun', 'gym', 'levels', 'operator', 'settings', 'sim', 'skills', 'workshop']);
	for (const r of ROOMS) {
		assert.ok(r.sx > r.x0 + 40 && r.sx < r.x1 - 40, r.id);
		for (const lx of LADDERS) assert.ok(Math.abs(lx - r.sx) > 100, `${r.id} too near a ladder`);
	}
	for (const lx of LADDERS) assert.ok((lx > 0 && lx < HQ_W) || (lx > PGARAGE_X && lx < FLOOR_W[0] - 14));
});

test('starts in the locker room on the floor, walks right into the war room', () => {
	const hq = new Hq('locker');
	assert.equal(hq.room, 'locker');
	assert.equal(hq.p.y, FLOORS[0]);
	const ev = run(hq, 3.5, { ...HQ_NO_INPUT, right: true });
	assert.equal(hq.room, 'war');
	assert.ok(ev.some((e) => e.t === 'room' && e.id === 'war'));
	assert.ok(ev.some((e) => e.t === 'step'));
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

test('ladders: down at the top climbs to the basement, up at the foot climbs back', () => {
	const hq = new Hq('locker');
	hq.p.x = LADDERS[0];
	run(hq, 3, (i) => ({ ...HQ_NO_INPUT, down: true }));
	assert.equal(hq.p.y, FLOORS[1]);
	assert.equal(hq.room, 'armory');
	run(hq, 0.2);
	run(hq, 3, () => ({ ...HQ_NO_INPUT, jump: true }));
	assert.equal(hq.p.y, FLOORS[0]);
	assert.equal(hq.room, 'locker');
});

test('a tap on a station on the other floor walks there by the ladder and opens it', () => {
	const hq = new Hq('locker');
	hq.goTo('settings');
	const ev = run(hq, 20);
	const arrive = ev.find((e) => e.t === 'arrive');
	assert.ok(arrive, 'arrived');
	assert.equal(arrive.station, 'settings');
	assert.equal(roomAt(hq.p.x, hq.p.y).id, 'comms');
	assert.equal(hq.near()?.station, 'settings');
	// and back up to the helipad
	hq.goTo('deploy');
	const ev2 = run(hq, 20);
	assert.ok(ev2.some((e) => e.t === 'arrive' && e.station === 'deploy'));
	assert.equal(hq.room, 'heli');
});

test('walking cancels an auto-walk; fast travel stands you at the station', () => {
	const hq = new Hq('locker');
	hq.goTo('levels');
	run(hq, 0.3);
	run(hq, 0.1, { ...HQ_NO_INPUT, left: true });
	assert.equal(hq.target, null);
	hq.teleport('lab');
	assert.equal(hq.room, 'lab');
	assert.equal(hq.near()?.station, 'skills');
});

test('the walls of the HQ hold you in', () => {
	const hq = new Hq('locker');
	run(hq, 4, { ...HQ_NO_INPUT, left: true });
	assert.ok(hq.p.x >= 14);
	hq.teleport('workshop');
	run(hq, 8, { ...HQ_NO_INPUT, right: true });
	assert.ok(hq.p.x <= FLOOR_W[0] - 14);
});

test('the basement goes on into the big simulation room; the top floor goes on into the workshop', () => {
	const hq = new Hq('comms');
	run(hq, 6.5, { ...HQ_NO_INPUT, right: true });
	assert.equal(hq.room, 'sim');
	assert.ok(hq.p.x > HQ_W + 600);
	const sim = ROOMS.find((r) => r.id === 'sim');
	assert.ok(sim.x1 - sim.x0 >= 2 * (HQ_W / 3), 'the simulation room is big');
	const top = new Hq('heli');
	run(top, 6, { ...HQ_NO_INPUT, right: true });
	assert.equal(top.room, 'workshop');
	// the vault door holds you until the vault is bought
	assert.ok(top.p.x <= VAULT_X - 14);
	top.vaultOpen = true;
	run(top, 4, { ...HQ_NO_INPUT, right: true });
	assert.ok(top.p.x > VAULT_X + 200 && top.p.x <= FLOOR_W[0] - 14);
	const ws = new Hq('locker');
	ws.goTo('workshop');
	assert.ok(run(ws, 25).some((e) => e.t === 'arrive' && e.station === 'workshop'));
	const go = new Hq('locker');
	go.goTo('sim');
	const ev = run(go, 25);
	assert.ok(ev.some((e) => e.t === 'arrive' && e.station === 'sim'));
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

test('the gym past the simulation room: walk there, train (a rep every repT), any move key stops', () => {
	const hq = new Hq('locker');
	hq.goTo('gym');
	const ev = run(hq, 40);
	assert.ok(ev.some((e) => e.t === 'arrive' && e.station === 'gym'));
	assert.equal(hq.room, 'gym');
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

test('the Barbershop sits past the gym, the car hall at the far end of the basement, and you can walk there', () => {
	const r = ROOMS.find((x) => x.id === 'barber');
	assert.ok(r && r.floor === 1 && r.x1 === ROOMS.find((x) => x.id === 'dealer').x0);
	assert.equal(ROOMS.find((x) => x.id === 'garage').x1, ROOMS.find((x) => x.id === 'club').x0);
	assert.equal(ROOMS.find((x) => x.id === 'club').x1, FLOOR_W[1]);
	const hq = new Hq('locker');
	hq.goTo('barber');
	let ev = [];
	for (let i = 0; i < 60 * 60 && !ev.some((e) => e.t === 'arrive'); i++) {
		hq.step(1 / 60, HQ_NO_INPUT);
		ev = hq.events;
	}
	assert.ok(ev.some((e) => e.t === 'arrive' && e.station === 'barber'));
	assert.equal(hq.room, 'barber');
	const t = new Hq('locker');
	t.teleport('barber');
	assert.equal(t.near()?.station, 'barber');
});

test('the car hall (dealer, garage) and the Brawl Club past it at the far end of the basement, all reachable', () => {
	for (const id of ['dealer', 'garage', 'brawl']) {
		const hq = new Hq('locker');
		hq.goTo(id);
		let ev = [];
		for (let i = 0; i < 60 * 90 && !ev.some((e) => e.t === 'arrive'); i++) {
			hq.step(1 / 60, HQ_NO_INPUT);
			ev = hq.events;
		}
		assert.ok(ev.some((e) => e.t === 'arrive' && e.station === id), id);
		assert.equal(hq.room, id === 'brawl' ? 'club' : id);
	}
});

test('the private garage: walled off from the Workshop, reached by the ladder up from the gym', () => {
	const r = ROOMS.find((x) => x.id === 'pgarage');
	assert.ok(r && r.floor === 0 && r.x0 === ROOMS.find((x) => x.id === 'workshop').x1 && r.x1 === FLOOR_W[0]);
	const gym = ROOMS.find((x) => x.id === 'gym');
	const lad = LADDERS.find((l) => l > r.x0);
	assert.ok(lad > gym.x0 && lad < gym.x1, 'its ladder comes up from the gym');
	// walking right through the open vault stops at the wall
	const ws = new Hq('workshop');
	ws.vaultOpen = true;
	run(ws, 12, { ...HQ_NO_INPUT, right: true });
	assert.equal(ws.room, 'workshop');
	assert.ok(ws.p.x < PGARAGE_X);
	// fast travel in, walk about: you stay in the garage
	const g = new Hq('locker');
	g.teleport('pgarage');
	run(g, 0.1);
	assert.equal(g.room, 'pgarage');
	run(g, 6, { ...HQ_NO_INPUT, left: true });
	assert.equal(g.room, 'pgarage');
	assert.ok(g.p.x >= PGARAGE_X + 14);
	run(g, 6, { ...HQ_NO_INPUT, right: true });
	assert.ok(g.p.x <= FLOOR_W[0] - 14);
	// from the garage auto-walk finds its way to the Workshop (down to the gym, along the basement, up the HQ's ladder)
	g.goTo('workshop');
	let ev = [];
	for (let i = 0; i < 60 * 90 && !ev.some((e) => e.t === 'arrive'); i++) {
		g.step(1 / 60, HQ_NO_INPUT);
		ev = g.events;
	}
	assert.ok(ev.some((e) => e.t === 'arrive' && e.station === 'workshop'));
	// and from the gym, a tap on the garage floor walks you up its ladder
	const up = new Hq('gym');
	up.target = { x: up.clampX(0, r.x0 + 200), floor: 0, station: null };
	for (let i = 0; i < 60 * 30 && up.target; i++) up.step(1 / 60, HQ_NO_INPUT);
	assert.equal(up.room, 'pgarage');
	// a tap on the Workshop floor from the garage goes the long way round, not through the wall
	const back = new Hq('locker');
	back.teleport('pgarage');
	back.target = { x: 1700, floor: 0, station: null };
	for (let i = 0; i < 60 * 90 && back.target; i++) back.step(1 / 60, HQ_NO_INPUT);
	assert.equal(back.room, 'workshop');
});

test('the Helipad: the chopper stands on a platform, the Burger Clicker under it, deploy at the stairs', async () => {
	const { CLICKER_SPOT, DEPLOY_X, NEAR, PAD, PAD_LEDGE, SPOTS } = await import('../src/lib/mayhem/hq.ts');
	const heli = ROOMS.find((r) => r.id === 'heli');
	assert.equal(heli.sx, DEPLOY_X);
	assert.ok(SPOTS.some((s) => s.station === 'clicker' && s.id === 'heli' && s.sx === CLICKER_SPOT.sx));
	// the two stations never answer at the same spot, and the clicker is clear of the ladder's foot
	assert.ok(Math.abs(DEPLOY_X - CLICKER_SPOT.sx) > 2 * NEAR);
	for (const lx of LADDERS) assert.ok(Math.abs(lx - CLICKER_SPOT.sx) > 40);
	// the deck is inside the room and high enough to walk under
	assert.ok(PAD.x0 > heli.x0 + 40 && PAD.x1 < heli.x1 && PAD.h > 100);
	assert.deepEqual(LEDGES[PAD_LEDGE], { x: PAD.x0, y: FLOORS[0] - PAD.h, w: PAD.x1 - PAD.x0 });

	// walking there by yourself opens the clicker; the deploy spot still works
	const hq = new Hq('locker');
	hq.goTo('clicker');
	assert.ok(run(hq, 14).some((e) => e.t === 'arrive' && e.station === 'clicker'));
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
