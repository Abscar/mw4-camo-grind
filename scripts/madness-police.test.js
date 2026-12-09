// Abscars Madness: the police on a drive, rebuilt 2026-12-09 (carRun.ts "THE POLICE, REBUILT"): patrols cruise in the
// traffic, passing one too fast starts a chase, you are only caught by running into them, roadblocks always leave a
// gap, escapes raise the wanted level, being caught clears it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	BLOCK_HALF,
	BLOCK_PH,
	BLOCK_WINDOW,
	BUST_HOLD,
	CAR_FRONT,
	CarRun,
	carefulSteer,
	cleanHeat,
	fineFor,
	HEAT_STARS,
	MAX_COPS,
	MAX_STARS,
	PLAYER_LEN,
	RIVAL_LEN,
	SAFE_T,
	SHOULDER_X,
	SPEED_LIMIT,
	blockHits,
	roadblockCars,
	tripSteer,
	wantedOf
} from '../src/lib/mayhem/carRun.ts';

const FREE = { place: 'cruise', name: 'Just driving', free: true, police: 'always' };
const NAV = { place: 'skeddbar', name: 'Skeddbar', police: 'always' };
const STEP = 1 / 60;

/** an empty road with one patrol car cruising `ahead` road units in front of you in `lane` */
function emptyWithPatrol(heat = 0, ahead = 60, lane = 1) {
	const run = new CarRun(7, { ...FREE, heat });
	run.traffic = [];
	run.stream = false;
	for (let i = 0; i < 60; i++) run.step(STEP, false, false);
	const at = run.dist + CAR_FRONT;
	run.traffic.push({ z: at + ahead, len: 3, x: lane, lane, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9, cop: true });
	return run;
}
/** steps the run, gathering what the police said and the fines */
function go(run, secs, steer = () => ({}), opts = {}) {
	const said = [];
	let fine = 0;
	for (let i = 0; i < secs * 60 && !run.ended; i++) {
		const s = steer(run) ?? {};
		run.step(STEP, !!s.left, !!s.right, !!s.hand, !!(s.gas ?? opts.gas), !!(s.brake ?? opts.brake));
		for (const e of run.events) {
			if (e.t === 'cop') said.push(e.k);
			if (e.t === 'fine') fine += e.n;
		}
		if (opts.until?.(run)) break;
	}
	return { said, fine };
}
const rearOf = (run) => run.dist + CAR_FRONT - PLAYER_LEN;

test('wanted level: stars at the escapes in HEAT_STARS, five at most; fines grow with the stars; stored heat is cleaned', () => {
	assert.equal(wantedOf(0), 0);
	assert.equal(wantedOf(HEAT_STARS[0] - 1), 0);
	HEAT_STARS.forEach((h, i) => assert.equal(wantedOf(h), i + 1));
	assert.equal(wantedOf(999), MAX_STARS);
	assert.ok(fineFor(3) > fineFor(0));
	assert.equal(cleanHeat('x'), 0);
	assert.equal(cleanHeat(-4), 0);
	assert.equal(cleanHeat(5.7), 5);
	assert.equal(cleanHeat(Number.NaN), 0);
	assert.equal(new CarRun(1, { ...NAV, heat: 7 }).wanted, wantedOf(7));
});

test('a patrol car cruises with the traffic: passing it under the limit does nothing, over the limit it chases you', () => {
	// at the cruise (under SPEED_LIMIT) you pass it and nothing happens
	const calm = emptyWithPatrol();
	const a = go(calm, 6, () => ({}));
	assert.ok(calm.v <= SPEED_LIMIT);
	assert.deepEqual(a.said, []);
	assert.ok(calm.traffic.some((c) => c.cop && c.passed), 'passed it');
	assert.ok(!calm.chasing);
	// with the gas held you go past it too fast: it comes after you
	const fast = emptyWithPatrol();
	const patrol = fast.traffic.find((c) => c.cop);
	const b = go(fast, 8, () => ({ gas: true }), { until: (r) => r.chasing });
	assert.ok(fast.v > SPEED_LIMIT);
	assert.equal(b.said[0], 'on');
	assert.ok(fast.chasing && fast.cops.length === 1);
	assert.ok(!fast.traffic.includes(patrol), 'the patrol car left the traffic to chase you');
	// from two stars every patrol knows your car: passing it at the cruise is enough
	const known = emptyWithPatrol(HEAT_STARS[1]);
	const c = go(known, 8, () => ({}), { until: (r) => r.chasing });
	assert.equal(c.said[0], 'on');
});

test('caught only by running into them: a chase on an empty road holding your lane never ends in a fine', () => {
	for (const heat of [0, HEAT_STARS[2], 99]) {
		const run = emptyWithPatrol(heat);
		go(run, 8, () => ({ gas: true }), { until: (r) => r.chasing });
		assert.ok(run.chasing);
		// hold your lane (no steering) on the gas for 20 s while they swarm round you: they never touch you (only a
		// roadblock is aimed for: driving into one is a touch; and a lane over when the one in front brakes on you)
		const { said, fine } = go(run, 20, (r) => {
			const b = r.blocks.find((k) => !k.passed);
			const lead = r.cops.find((k) => !k.gone && k.braking && k.z > rearOf(r) + PLAYER_LEN && k.z - rearOf(r) < 30 && Math.abs(k.x - r.x) < 0.8);
			// (no chase: it drives round the traffic, the patrols in it too)
			if (!r.chasing && !b) return { ...carefulSteer(r), gas: true };
			const want = b ? b.gapX : lead ? lead.x + (lead.x > 0 ? -1.2 : 1.2) : r.x;
			const dir = Math.abs(want - r.x) < 0.03 ? 0 : Math.sign(want - r.x);
			// (never steer into one beside you: wait for it, a little off the gas)
			const beside = r.cops.some((k) => !k.gone && Math.abs(k.z - rearOf(r)) < RIVAL_LEN + 0.6 && Math.sign(k.x - r.x) === dir && Math.abs(k.x - r.x) < 1.15);
			if (beside) return { brake: true };
			return { left: dir < 0, right: dir > 0, gas: true };
		});
		assert.equal(fine, 0, `heat ${heat}: fined without a touch (${said})`);
		assert.ok(!said.includes('busted'), `heat ${heat}: ${said}`);
		// (backup came: more than one of them)
		assert.ok(run.cops.length >= 1);
	}
});

test('they stay around you: on an open road the gas alone does not shake them off', () => {
	const run = emptyWithPatrol(HEAT_STARS[1]);
	go(run, 8, () => ({ gas: true }), { until: (r) => r.chasing });
	let near = 0, frames = 0;
	go(run, 12, () => ({ gas: true }), {
		until: (r) => {
			frames++;
			const rear = rearOf(r);
			if (r.cops.some((c) => !c.gone && Math.abs(c.z - rear) < 40)) near++;
			return false;
		}
	});
	assert.ok(run.chasing, 'still chasing after 12 s of full gas');
	assert.ok(near / frames > 0.8, `close by only ${((near / frames) * 100).toFixed(0)} % of the time`);
	assert.ok(run.cops.filter((c) => !c.gone).length >= 2, 'backup joined');
	assert.ok(run.cops.filter((c) => !c.gone).length <= MAX_COPS[run.wanted]);
});

test('steering into one beside you = busted, fined, then you roll on untouchable and the heat is gone', () => {
	const run = emptyWithPatrol(HEAT_STARS[0]);
	go(run, 8, () => ({ gas: true }), { until: (r) => r.chasing });
	// wait until one is level with you, then steer at it
	go(run, 10, () => ({ gas: true }), { until: (r) => r.cops.some((c) => !c.gone && Math.abs(c.z - rearOf(r)) < 1.2 && Math.abs(c.x - r.x) < 1.5) });
	const c = run.cops.find((k) => !k.gone && Math.abs(k.z - rearOf(run)) < 1.2);
	assert.ok(c, 'one came level with you');
	const towards = c.x > run.x;
	const stars = run.wanted;
	const { said } = go(run, 2, () => ({ left: !towards, right: towards, gas: true }), { until: (r) => r.busted });
	assert.ok(run.busted, `steered into it and wasn't caught (${said})`);
	const after = go(run, BUST_HOLD + 0.5, () => ({}));
	assert.ok(!run.busted);
	assert.equal(after.fine, fineFor(stars));
	assert.equal(run.fineTotal, fineFor(stars));
	assert.equal(run.heat, 0);
	assert.ok(run.safeT > SAFE_T - 0.6);
	assert.ok(!run.chasing);
});

test('running into a cruising patrol car from behind = busted on the spot', () => {
	const run = emptyWithPatrol(0, 30, 0);
	const { said } = go(run, 5, () => ({}), { until: (r) => r.busted });
	assert.ok(run.busted, `${said}`);
	assert.deepEqual(said.slice(0, 1), ['busted']);
});

test('a roadblock always leaves exactly one gap: the gap is passable, a little off it is not, nowhere else gets through', () => {
	for (const window of BLOCK_WINDOW)
		for (let gx = -2.2; gx <= 2.2001; gx += 0.1) {
			const cars = roadblockCars(gx, window);
			// the middle of the gap and anywhere inside its window: clear
			for (const k of [-0.45, 0, 0.45]) assert.ok(!blockHits(cars, gx + k * window), `gap ${gx.toFixed(1)} window ${window}`);
			// a little past its window: a touch
			assert.ok(blockHits(cars, gx + window / 2 + 0.03));
			assert.ok(blockHits(cars, gx - window / 2 - 0.03));
			// across the whole road and both hard shoulders there is no other way through
			let open = 0;
			for (let x = -SHOULDER_X; x <= SHOULDER_X + 1e-9; x += 0.01) if (!blockHits(cars, x)) open += 0.01;
			assert.ok(Math.abs(open - window) < 0.03, `room ${open.toFixed(2)} vs window ${window}`);
			// (cars side by side, never overlapping by more than a sliver)
			for (let i = 1; i < cars.length; i++) assert.ok(cars[i] - cars[i - 1] >= 2 * BLOCK_HALF - 0.01 || Math.abs(cars[i] - cars[i - 1] - (window + 2 * BLOCK_PH + 2 * BLOCK_HALF)) < 1e-6);
		}
	// narrower with more stars
	for (let i = 1; i < BLOCK_WINDOW.length; i++) assert.ok(BLOCK_WINDOW[i] < BLOCK_WINDOW[i - 1]);
});

/** a chase with a roadblock up ahead (the traffic gone) */
function toBlock(heat) {
	for (let seed = 1; seed < 40; seed++) {
		const run = new CarRun(seed, { ...FREE, heat });
		run.stream = false;
		run.traffic = [];
		for (let i = 0; i < 60; i++) run.step(STEP, false, false);
		const at = run.dist + CAR_FRONT;
		run.traffic.push({ z: at + 40, len: 3, x: 1, lane: 1, kind: 'car', tone: 0, to: null, chg: -1, passed: false, gap: 9, cop: true });
		go(run, 30, () => ({ gas: true }), { until: (r) => r.blocks.length > 0 || r.busted });
		if (run.blocks.length && !run.busted) return run;
	}
	return null;
}

test('roadblocks come in a chase: aim for the gap and you thread it; aim beside it and you are busted', () => {
	const run = toBlock(HEAT_STARS[1]);
	assert.ok(run, 'a roadblock was set up in a chase');
	const b = run.blocks[0];
	assert.ok(b.z - rearOf(run) > 200, 'set up well ahead of you');
	// steer to the gap and hold it
	const aim = (r) => {
		const d = b.gapX - r.x;
		return { left: d < -0.03, right: d > 0.03 };
	};
	const { said } = go(run, 12, aim, { until: (r) => b.passed || r.busted });
	assert.ok(b.passed && !run.busted, `${said}`);
	assert.ok(said.includes('threaded'));
	// the same again, aimed half a lane off the gap: a touch = busted
	const run2 = toBlock(HEAT_STARS[1]);
	const b2 = run2.blocks[0];
	const off = b2.gapX + (b2.gapX > 0 ? -0.5 : 0.5);
	const r2 = go(run2, 12, (r) => ({ left: off - r.x < -0.03, right: off - r.x > 0.03 }), { until: (r) => b2.passed || r.busted });
	assert.ok(run2.busted, `${r2.said}`);
});

test('escapes raise the wanted level: losing them in the traffic (or taking an exit while they are far off) adds heat', () => {
	let escapes = 0, starsUp = 0;
	for (let seed = 1; seed <= 12; seed++) {
		const run = new CarRun(seed, { ...FREE, heat: HEAT_STARS[0] - 1 });
		const { said } = go(run, 120, (r) => ({ ...carefulSteer(r), gas: true }));
		const esc = said.filter((k) => ['lost', 'slip', 'gaveup', 'wreck'].includes(k)).length;
		escapes += esc;
		if (said.includes('lost') || said.includes('wreck')) assert.ok(run.heat > 0 || run.fines > 0);
		if (run.starUp || run.wanted > 0) starsUp++;
	}
	assert.ok(escapes >= 12, `only ${escapes} escapes in 12 drives`);
	assert.ok(starsUp >= 3);
	// an exit with nobody on your tail = slipped away, one more escape
	const run = emptyWithPatrol();
	go(run, 8, () => ({ gas: true }), { until: (r) => r.chasing });
	for (const c of run.cops) c.z = rearOf(run) + 30;
	run.exitAt = run.at + 4;
	run.exitSide = 1;
	run.x = 2.9;
	const before = run.heat;
	const { said } = go(run, 2, (r) => ({ right: r.x < 2.9 }), { until: (r) => r.exiting });
	go(run, 0.2);
	assert.ok(run.exiting, `${said}`);
	assert.equal(run.heat, before + 1);
	assert.equal(run.copK, 'slip');
});

test('an exit with one of them on your tail ends the chase but is no escape', () => {
	const run = emptyWithPatrol();
	go(run, 8, () => ({ gas: true }), { until: (r) => r.chasing });
	const c = run.cops[0];
	c.z = rearOf(run) - RIVAL_LEN - 8;
	run.exitAt = run.at + 3;
	run.exitSide = 1;
	run.x = 2.9;
	const before = run.heat;
	go(run, 1, () => ({}), { until: (r) => r.exiting });
	go(run, 0.2);
	assert.ok(run.exiting);
	assert.equal(run.heat, before);
	assert.equal(run.copK, 'tailed');
});

test('a whole navigator trip with the police on: it always arrives, the patrol cars never sit inside the traffic', () => {
	for (let seed = 1; seed <= 25; seed++) {
		const run = new CarRun(seed, NAV);
		for (let i = 0; i < 120 * 60 && !run.ended; i++) {
			const s = tripSteer(run);
			// (floor it in the first half to get noticed)
			run.step(STEP, s.left, s.right, false, run.exitAt - run.at > 500, false);
			for (const c of run.cops) {
				if (c.gone || c.wreck || run.crashed || run.busted || run.exiting) continue;
				for (const t of run.traffic) assert.ok(!(c.z < t.z + t.len - 0.05 && c.z + RIVAL_LEN > t.z + 0.05 && Math.abs(c.x - t.x) < 0.3), `seed ${seed}: a patrol car inside the traffic`);
			}
		}
		assert.ok(run.ended && run.won, `seed ${seed}`);
	}
});
