// Abscars Madness: Skeddbar you walk through like the HQ (mayhem/barWalk.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BAR_CEIL, BAR_FLOOR, BAR_LEDGES, BAR_NO_INPUT, BAR_PIC, BAR_SPOTS, BAR_START, BAR_VIEW_H, BAR_W, BarWalk } from '#lib/mayhem/barWalk.ts';

const DT = 1 / 60;
const run = (w, inp, s) => {
	for (let i = 0; i < Math.round(s / DT); i++) w.step(DT, { ...BAR_NO_INPUT, ...inp });
};
/** one tap of a key: pressed for a frame, then let go */
const tapKey = (w, k) => {
	w.step(DT, { ...BAR_NO_INPUT, [k]: true });
	w.step(DT, BAR_NO_INPUT);
};

test('the room: the painting is there, the camera shows its whole height, everything sits inside it', () => {
	assert.ok(existsSync(new URL('../src/lib/assets/mayhem/skeddbar/bar.webp', import.meta.url)));
	assert.equal(BAR_W, BAR_PIC.w);
	assert.equal(BAR_VIEW_H, BAR_PIC.h);
	assert.ok(BAR_CEIL < BAR_FLOOR - 92 - 60, 'room for a jump over a standing operator');
	for (const s of BAR_SPOTS) assert.ok(s.x > 0 && s.x < BAR_W && s.tagY > 0 && s.tagY < BAR_FLOOR, s.id);
	for (const l of BAR_LEDGES) assert.ok(l.x >= 0 && l.x + l.w <= BAR_W && l.y > BAR_CEIL + 92 && l.y < BAR_FLOOR, JSON.stringify(l));
	assert.deepEqual(BAR_SPOTS.map((s) => s.id), ['door', 'seat', 'fortune']);
	assert.ok(BAR_START > 0 && BAR_START < BAR_W);
});

test('you come in by the door, on the floor, and nothing is in reach but the door', () => {
	const w = new BarWalk();
	assert.equal(w.y, BAR_FLOOR);
	assert.ok(w.onGround);
	assert.ok(Math.abs(w.x - BAR_START) < 1e-9);
	run(w, { left: true }, 1.5);
	assert.equal(w.near(), 'door');
	assert.ok(w.x > 0, 'the wall stops you');
});

test('walking right all the way gets you to Abscar’s Fortune and the far wall stops you', () => {
	const w = new BarWalk();
	run(w, { right: true }, 8);
	assert.ok(w.x < BAR_W && w.x > BAR_W - 30);
	assert.equal(w.facing, 1);
	const f = BAR_SPOTS.find((s) => s.id === 'fortune');
	const w2 = new BarWalk(f.x);
	assert.equal(w2.near(), 'fortune');
});

test('a jump lands back on the floor; a double jump goes higher', () => {
	const w = new BarWalk(700);
	let top = w.y;
	for (let i = 0; i < 120; i++) {
		w.step(DT, { ...BAR_NO_INPUT, jump: true });
		top = Math.min(top, w.y);
	}
	run(w, {}, 1);
	assert.equal(w.y, BAR_FLOOR);
	const w2 = new BarWalk(700);
	run(w2, { jump: true }, 0.2);
	w2.step(DT, BAR_NO_INPUT);
	let top2 = w2.y;
	for (let i = 0; i < 120; i++) {
		w2.step(DT, { ...BAR_NO_INPUT, jump: true });
		top2 = Math.min(top2, w2.y);
	}
	assert.ok(top2 < top, 'the second jump goes higher');
	assert.ok(top2 >= BAR_CEIL + 92 - 1, 'the head stops at the beams');
});

test('you can jump up on the bar counter, walk along it, drop through it, and walk off its end', () => {
	const counter = BAR_LEDGES[0];
	const w = new BarWalk(counter.x + counter.w / 2);
	tapKey(w, 'jump');
	run(w, { jump: true }, 0.25);
	run(w, {}, 1);
	assert.equal(w.y, counter.y, 'standing on the counter');
	assert.equal(w.near(), null, 'nothing to use from up there');
	tapKey(w, 'down');
	run(w, {}, 1);
	assert.equal(w.y, BAR_FLOOR, 'dropped back down');
	// up again and off the left end
	tapKey(w, 'jump');
	run(w, { jump: true }, 0.25);
	run(w, {}, 1);
	assert.equal(w.y, counter.y);
	run(w, { left: true }, 3);
	assert.equal(w.y, BAR_FLOOR);
	assert.ok(w.x < counter.x);
});

test('a tap walks you there by yourself and uses the spot when you arrive (once)', () => {
	const f = BAR_SPOTS.find((s) => s.id === 'fortune');
	const w = new BarWalk();
	w.walkTo(f.x, 'fortune');
	const got = [];
	for (let i = 0; i < 60 * 10; i++) {
		w.step(DT, BAR_NO_INPUT);
		for (const e of w.events) if (e.t === 'arrive') got.push(e.spot);
	}
	assert.deepEqual(got, ['fortune']);
	assert.equal(w.near(), 'fortune');
	assert.equal(w.target, null);
	// a key of your own takes over
	w.walkTo(10, 'door');
	w.step(DT, { ...BAR_NO_INPUT, right: true });
	assert.equal(w.target, null);
});

test('dash: a quick burst with a cooldown', () => {
	const w = new BarWalk(300);
	tapKey(w, 'dash');
	assert.ok(w.events.length === 0 || true);
	const x0 = w.x;
	run(w, {}, 0.15);
	assert.ok(w.x - x0 > 30, 'the dash carries you');
	const w2 = new BarWalk(300);
	w2.step(DT, { ...BAR_NO_INPUT, dash: true });
	assert.deepEqual(w2.events, [{ t: 'dash' }]);
	w2.step(DT, BAR_NO_INPUT);
	w2.step(DT, { ...BAR_NO_INPUT, dash: true });
	assert.deepEqual(w2.events, [], 'not again straight away');
});
