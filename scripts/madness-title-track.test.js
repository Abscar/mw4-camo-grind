// Abscars Madness title song timing (src/lib/mayhem/titleTrack.ts): the loop keeps the kicks on the beat grid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, TRACK, beatAt, songPos } from '../src/lib/mayhem/titleTrack.ts';

test('the loop is whole bars, starts on a kick, fits in the 60 s song', () => {
	const bars = (TRACK.loopEnd - TRACK.loopStart) / (BEAT * 4);
	assert.ok(Math.abs(bars - Math.round(bars)) < 1e-6, `loop is ${bars} bars`);
	const fromFirst = (TRACK.loopStart - TRACK.first) / BEAT;
	assert.ok(Math.abs(fromFirst - Math.round(fromFirst)) < 1e-6, 'loop starts on a kick');
	assert.ok(TRACK.loopEnd < 60 && TRACK.loopStart > TRACK.xfade);
});

test('song position: intro once, then round and round', () => {
	assert.equal(songPos(0), 0);
	assert.equal(songPos(-3), 0);
	assert.equal(songPos(30), 30);
	const len = TRACK.loopEnd - TRACK.loopStart;
	assert.ok(Math.abs(songPos(TRACK.loopEnd + 1) - (TRACK.loopStart + 1)) < 1e-9);
	assert.ok(Math.abs(songPos(TRACK.loopEnd + len * 3 + 2.5) - (TRACK.loopStart + 2.5)) < 1e-9);
});

test('beats: the first kick is beat 0, the beat before it is -1, the seam keeps the count on the grid', () => {
	assert.deepEqual(beatAt(TRACK.first), { n: 0, phase: 0 });
	assert.equal(beatAt(0).n, -1);
	const b = beatAt(TRACK.first + BEAT * 10.5);
	assert.equal(b.n, 10);
	assert.ok(Math.abs(b.phase - 0.5) < 1e-9);
	// right after the seam it's again just after a kick
	const after = beatAt(songPos(TRACK.loopEnd + 0.01));
	assert.ok(after.phase < 0.05);
});
