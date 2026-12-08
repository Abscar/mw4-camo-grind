// Abscars Madness: the speedrun ghost (src/lib/mayhem/ghost.ts). A run is recorded on the clock's grid, packs small,
// comes back exactly, plays back smoothly between samples, and only a faster run replaces the one kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatsGhost, cleanGhosts, decodeGhost, encodeGhost, GHOST_HZ, GhostRecorder, sampleGhost } from '../src/lib/mayhem/ghost.ts';

const P = (x, y, extra = {}) => ({ x, y, facing: 1, onGround: true, stance: 'stand', sprint: false, ...extra });

/** a 30 s run at 60 fps: running right at 300 px/s, a jump every 2 s, a slide now and then */
function record(seconds = 30) {
	const r = new GhostRecorder();
	for (let t = 0; t <= seconds; t += 1 / 60) {
		const air = t % 2 < 0.5;
		r.tick(t, P(100 + t * 300, 500 - (air ? Math.sin((t % 2) * 2 * Math.PI) * 80 : 0), { onGround: !air, stance: t % 5 > 4 ? 'slide' : 'stand', sprint: t > 3 }));
	}
	return r;
}

test('records one sample per 1/20 s of run time, whatever the frame rate', () => {
	const r = record(10);
	assert.ok(Math.abs(r.frames.length - (10 * GHOST_HZ + 1)) <= 1, `${r.frames.length}`);
	// a long frame (a hitch) still fills the grid with the spot it ended on
	const h = new GhostRecorder();
	h.tick(0, P(0, 0));
	h.tick(0.5, P(150, 0));
	assert.equal(h.frames.length, 11);
	// the clock standing still (you're down) adds nothing
	h.tick(0.5, P(999, 0));
	assert.equal(h.frames.length, 11);
});

test('encode → decode gives the same run back, and it is small', () => {
	const r = record(30);
	const g = encodeGhost(r.frames, 3000);
	assert.ok(g);
	assert.equal(g.cs, 3000);
	const back = decodeGhost(JSON.parse(JSON.stringify(g)));
	assert.ok(back);
	assert.deepEqual(back.frames, r.frames);
	// ~600 samples of a 30 s run fit in a few kB
	assert.ok(JSON.stringify(g).length < 8000, `${JSON.stringify(g).length} chars`);
});

test('playback is smooth between samples and holds at the finish', () => {
	const r = new GhostRecorder();
	for (let i = 0; i <= 40; i++) r.tick(i / GHOST_HZ, P(i * 10, 300, { facing: i < 30 ? 1 : -1, stance: i >= 20 ? 'slide' : 'stand' }));
	const run = decodeGhost(encodeGhost(r.frames, 200));
	const a = sampleGhost(run, 0.525); // halfway between samples 10 and 11
	assert.equal(a.x, 105);
	assert.equal(a.vx, 10 * GHOST_HZ);
	assert.equal(a.stance, 'stand');
	assert.equal(sampleGhost(run, 1.0).stance, 'slide');
	assert.equal(sampleGhost(run, 1.6).facing, -1);
	assert.ok(sampleGhost(run, 0.6).walk > sampleGhost(run, 0.5).walk);
	const end = sampleGhost(run, 99);
	assert.equal(end.x, 400);
	assert.equal(end.done, true);
	assert.equal(sampleGhost(run, -1).x, 0);
});

test('only a faster run replaces the ghost', () => {
	const old = { v: 1, cs: 3000, hz: GHOST_HZ, d: '0,0,3,1,0,3' };
	assert.equal(beatsGhost(old, 2999), true);
	assert.equal(beatsGhost(old, 3000), false);
	assert.equal(beatsGhost(old, 3500), false);
	assert.equal(beatsGhost(undefined, 3500), true);
	assert.equal(beatsGhost({ cs: 'x' }, 3500), true);
	assert.equal(beatsGhost(old, 0), false);
});

test('broken saves give no ghost, never an error; good ones survive next to bad ones', () => {
	for (const bad of [null, 'x', 5, [], {}, { v: 2, cs: 100, hz: GHOST_HZ, d: '0,0,0,1,1,1' }, { v: 1, cs: 100, hz: 7, d: '0,0,0,1,1,1' }, { v: 1, cs: 100, hz: GHOST_HZ, d: '0,0' }, { v: 1, cs: 100, hz: GHOST_HZ, d: '0,0,0,1,!,1' }, { v: 1, cs: 0, hz: GHOST_HZ, d: '0,0,0,1,1,1' }, { v: 1, cs: 100, hz: GHOST_HZ, d: '0,0,zz,1,1,1' }])
		assert.equal(decodeGhost(bad), null, JSON.stringify(bad));
	const good = encodeGhost(record(3).frames, 300);
	const c = cleanGhosts({ sr1: good, sr2: { v: 1 }, 'BAD ID': good, sr3: 'nope' });
	assert.deepEqual(Object.keys(c), ['sr1']);
	assert.deepEqual(cleanGhosts(null), {});
	assert.deepEqual(cleanGhosts([good]), {});
	assert.equal(encodeGhost([], 100), null);
	assert.equal(encodeGhost(record(1).frames, 0), null);
});

test('a run longer than 10 minutes stops recording and keeps nothing', () => {
	const r = new GhostRecorder();
	r.tick(601, P(0, 0));
	assert.equal(r.full, true);
	assert.equal(encodeGhost(r.frames, 60100), null);
});
