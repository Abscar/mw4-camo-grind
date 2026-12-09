// The HQ editor's building pieces (2026-12-03): stairwells that go up, corridors, a catwalk, lifts, a fireman's pole,
// a slide and a secret door. A layout with all of them is checked (hqLayout.ts problems) and then walked and ridden
// through in the real HQ (hq.ts reads the layout from storage when it loads, so this file sets it first).
import assert from 'node:assert/strict';
import { test } from 'node:test';

const STD = {
	heli: [780, 0], war: [0, 270], barber: [480, 270], s1: [960, 270], workshop: [1152, 358], armory: [0, 580], lab: [480, 580], s2: [960, 580],
	sim: [1152, 668], admin: [2112, 668], gym: [240, 920], club: [720, 920], s3: [1200, 920], dealer: [1392, 1008], garage: [1872, 1008], pgarage: [2352, 1008]
};
const LAY = {
	place: { ...STD, p1: [2832, 1008], p2: [3152, 1008], p3: [3344, 920] },
	ladders: [
		{ top: 'heli', bot: 'barber', wx: 840 },
		{ top: 'war', bot: 'armory', wx: 392 },
		{ top: 'lab', bot: 'gym', wx: 554 }
	],
	pieces: [
		{ key: 'p1', kind: 'hall', w: 320 },
		{ key: 'p2', kind: 'stair', w: 192 },
		{ key: 'p3', kind: 'bridge', w: 160 }
	],
	flip: ['p2'],
	rides: [
		{ kind: 'lift', top: 'war', bot: 'gym', wx: 330 },
		{ kind: 'pole', top: 'barber', bot: 'lab', wx: 560 },
		{ kind: 'slide', top: 'sim', bot: 'dealer', wx: 1500, dir: 1 }
	],
	secret: ['garage|pgarage']
};
const store = new Map([['mw4-camo-grind:madness-hq-layout', JSON.stringify(LAY)]]);
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const L = await import('../src/lib/mayhem/hqLayout.ts');
const H = await import('../src/lib/mayhem/hq.ts');
const kinds = (lay) => L.problems(H.BOXES, lay, H.NEAR).map((p) => `${p.k}:${p.keys.join('+')}`);
const NO = H.HQ_NO_INPUT;

test('the layout with every piece has no problems and is the one in use', () => {
	assert.deepEqual(kinds(LAY), []);
	assert.ok(H.CUSTOM_LAYOUT, 'the saved layout is used');
	assert.deepEqual(H.RIDES[0].stops.map((s) => s.key), ['war', 'armory', 'gym'], 'the lift stops on every floor it passes');
	assert.equal(H.AREA.get('p2').flip, true);
	assert.ok(H.JOINS.some((j) => j.a === 'p1' && j.b === 'p2') && H.JOINS.some((j) => j.a === 'p2' && j.b === 'p3'));
	assert.equal(H.SECRETS.length, 1);
	assert.ok(L.sameLayout(L.cleanLayout(JSON.parse(JSON.stringify(LAY)), H.BOXES), LAY), 'read back the same');
});

test('problems: a lonely stairwell, a pole into a dead end, rides that do not fit', () => {
	const lonely = { ...LAY, place: { ...LAY.place, p2: [5000, 1500] } };
	assert.ok(kinds(lonely).includes('stairs:p2'));
	const dead = { ...LAY, pieces: [...LAY.pieces, { key: 'p5', kind: 'hall', w: 320 }], place: { ...LAY.place, p5: [1600, 1400] }, rides: [...LAY.rides, { kind: 'pole', top: 'dealer', bot: 'p5', wx: 1700 }] };
	assert.ok(kinds(dead).includes('stuck:p5'), 'down a pole and no way back');
	const lift = { ...dead, rides: [...LAY.rides, { kind: 'lift', top: 'dealer', bot: 'p5', wx: 1700 }] };
	assert.deepEqual(kinds(lift), [], 'a lift goes both ways');
	const wall = { ...LAY, rides: [{ kind: 'lift', top: 'war', bot: 'gym', wx: 270 }, ...LAY.rides.slice(1)] };
	assert.ok(kinds(wall).some((k) => k.startsWith('rideOut:gym')));
	const st = { ...LAY, rides: [{ kind: 'lift', top: 'war', bot: 'gym', wx: 240 + 250 + 4 }, ...LAY.rides.slice(1)] };
	assert.ok(kinds(st).some((k) => k.startsWith('rideNear') || k.startsWith('rideOut')));
	const tooFar = { ...LAY, rides: [...LAY.rides.slice(0, 2), { kind: 'slide', top: 'barber', bot: 'gym', wx: 600, dir: -1 }] };
	assert.ok(kinds(tooFar).some((k) => k.startsWith('rideLong') || k.startsWith('rideThrough')));
	const through = { ...LAY, rides: [LAY.rides[0], { kind: 'pole', top: 'war', bot: 'gym', wx: 300 }, LAY.rides[2]] };
	assert.ok(kinds(through).some((k) => k === 'rideThrough:armory'), 'a pole cannot stop half way');
});

test('editor moves: add / remove pieces, flip, rides that find a spot', () => {
	const a = L.addPiece(H.BOXES, L.cleanLayout(LAY, H.BOXES), 'hall', 160);
	assert.equal(a.key, 'p4');
	assert.ok(a.lay.place.p4);
	const r = L.removePiece(LAY, 'p1');
	assert.equal(r.place.p1, undefined);
	assert.ok(kinds(r).some((k) => k.startsWith('reach:p2') || k.startsWith('stairs:p2')));
	assert.deepEqual(L.flipStair(LAY, 'p2').flip, []);
	const base = { ...LAY, rides: [] };
	for (const kind of ['lift', 'pole', 'slide']) {
		const n = L.addRide(H.BOXES, base, kind === 'slide' ? 'sim' : 'barber', kind, H.NEAR);
		assert.ok(n, `a ${kind} fits`);
		assert.deepEqual(kinds(n), []);
	}
	assert.deepEqual(L.toggleSecret(LAY, 'garage|pgarage').secret, []);
});

/** step the HQ with an input until done() or the time runs out; returns the seconds it took */
function run(hq, inp, done, max = 12) {
	let t = 0;
	for (; t < max && !done(); t += 1 / 60) hq.step(1 / 60, inp);
	return t;
}
const tap = (hq, k) => {
	hq.step(1 / 60, { ...NO, [k]: true });
	hq.step(1 / 60, NO);
};

test('the lift: get in on the War room floor, down to the Armory, then to the gym; it comes back when called', () => {
	const hq = new H.Hq('war');
	hq.p.x = H.RIDES[0].stops[0].x;
	hq.step(1 / 60, NO);
	assert.deepEqual(hq.rideHere(), { i: 0, s: 0 });
	tap(hq, 'down');
	assert.ok(hq.p.ride, 'riding');
	run(hq, NO, () => !hq.p.ride);
	assert.equal(hq.at.key, 'armory');
	tap(hq, 'down');
	run(hq, NO, () => !hq.p.ride);
	assert.equal(hq.at.key, 'gym');
	assert.ok(Math.abs(hq.wy - 920) < 1);
	// up again with jump
	tap(hq, 'jump');
	run(hq, NO, () => !hq.p.ride);
	assert.equal(hq.at.key, 'armory');
	// someone waiting upstairs: the car comes up to the War room by itself
	const b = new H.Hq('war');
	b.cars[0] = 920;
	b.p.x = H.RIDES[0].stops[0].x;
	tap(b, 'down');
	assert.ok(!b.p.ride, 'the car is not here yet');
	run(b, NO, () => b.carAt(0, 0));
	assert.ok(b.carAt(0, 0));
});

test('the pole and the slide take you down; walking by yourself uses them', () => {
	const hq = new H.Hq('barber');
	hq.p.x = H.RIDES[1].stops[0].x;
	tap(hq, 'down');
	const t = run(hq, NO, () => !hq.p.ride);
	assert.equal(hq.at.key, 'lab');
	assert.ok(t < 1.2, 'the pole is quick');
	tap(hq, 'jump');
	assert.ok(!hq.p.ride, 'no way up a pole');
	const s = new H.Hq('sim');
	s.p.x = H.RIDES[2].stops[0].x;
	tap(s, 'down');
	run(s, NO, () => !s.p.ride);
	assert.equal(s.at.key, 'dealer');
	assert.ok(Math.abs(s.wx - 1740) < 1, 'out at the side');
	// from the War room to the gym bench: the lift is the short way
	const w = new H.Hq('war');
	w.goTo('gym');
	let rode = false;
	run(w, NO, () => ((rode ||= !!w.p.ride), w.at.key === 'gym' && !w.target), 30);
	assert.equal(w.at.key, 'gym');
	assert.ok(rode, 'it took the lift');
});

test('the secret door: a wall until you push it, then on through the corridor, up the stairs onto the catwalk', () => {
	const hq = new H.Hq('garage');
	hq.p.x = H.AREA.get('garage').x1 - 40;
	run(hq, { ...NO, right: true }, () => false, 0.25);
	assert.equal(hq.at.key, 'garage', 'stopped by the wall');
	run(hq, { ...NO, right: true }, () => hq.at.key === 'pgarage', 3);
	assert.equal(hq.at.key, 'pgarage', 'it gave way');
	run(hq, { ...NO, right: true }, () => hq.at.key === 'p3', 12);
	assert.equal(hq.at.key, 'p3');
	assert.ok(Math.abs(hq.wy - 920) < 1, 'up the turned stairwell');
	// E opens it from the other side too
	const e = new H.Hq('pgarage');
	e.p.x = H.AREA.get('pgarage').x0 + 30;
	e.step(1 / 60, NO);
	assert.equal(e.useSecret(), true);
	run(e, { ...NO, left: true }, () => e.at.key === 'garage', 3);
	assert.equal(e.at.key, 'garage');
});
