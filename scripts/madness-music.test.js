// Abscars Madness background music (src/lib/mayhem/music.ts): every song has its file and a sane loop, and the right
// song goes with each scene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { CHAPTERS } from '../src/lib/mayhem/levels.ts';
import { SEAM, TRACKS, TRACK_IDS, trackFor, trackPos } from '../src/lib/mayhem/music.ts';

const DIR = new URL('../src/lib/assets/mayhem/musik/', import.meta.url);

test('file ↔ row: every song has its mp3 and every mp3 has a row', () => {
	const files = readdirSync(DIR)
		.filter((f) => f.endsWith('.mp3'))
		.map((f) => f.slice(0, -4))
		.sort();
	const rows = TRACK_IDS.map((id) => TRACKS[id].file).sort();
	assert.deepEqual(files, rows);
	for (const f of files) assert.ok(statSync(new URL(f + '.mp3', DIR)).size > 200_000, `${f}.mp3 looks too small`);
});

test('every song: a level under the sound effects and a loop the seam fits in', () => {
	for (const id of TRACK_IDS) {
		const t = TRACKS[id];
		assert.ok(t.vol > 0 && t.vol <= 0.4, `${id} vol`);
		assert.ok(t.loopStart >= SEAM, `${id} loop starts after the seam's lead-in`);
		assert.ok(t.loopEnd - t.loopStart >= 20, `${id} loop is at least 20 s`);
	}
});

test('a song per chapter', () => {
	for (const c of CHAPTERS) assert.equal(trackFor({ screen: 'play', fight: false, road: false, silent: false, chapter: c.n }), `ch${c.n}`);
});

test('the right song for the scene', () => {
	const base = { screen: 'menu', fight: false, road: false, silent: false, chapter: 1 };
	assert.equal(trackFor(base), 'hq');
	assert.equal(trackFor({ ...base, road: true }), 'highway');
	assert.equal(trackFor({ ...base, screen: 'play', road: true }), 'highway');
	assert.equal(trackFor({ ...base, fight: true }), 'boss');
	assert.equal(trackFor({ ...base, screen: 'play', fight: true, road: true }), 'boss');
	assert.equal(trackFor({ ...base, silent: true }), null);
	assert.equal(trackFor({ ...base, screen: 'done' }), null);
	assert.equal(trackFor({ ...base, screen: 'play', chapter: null }), null);
	assert.equal(trackFor({ ...base, screen: 'play', chapter: 99 }), null);
	assert.equal(trackFor({ ...base, screen: 'play', chapter: null, speedrun: true }), 'speedrun');
	assert.equal(trackFor({ ...base, screen: 'done', speedrun: true }), null);
	assert.equal(trackFor({ ...base, speedrun: true }), 'hq');
	assert.equal(trackFor({ ...base, bar: true }), 'skeddbar');
	assert.equal(trackFor({ ...base, bar: true, silent: true }), null);
	assert.equal(trackFor({ ...base, bar: true, fight: true }), 'boss');
});

test('song position: the intro once, then round the loop, also when picked up mid-song', () => {
	const t = TRACKS.hq;
	const len = t.loopEnd - t.loopStart;
	assert.equal(trackPos(t, 0), 0);
	assert.equal(trackPos(t, 5), 5);
	assert.ok(Math.abs(trackPos(t, t.loopEnd + 1) - (t.loopStart + 1)) < 1e-9);
	assert.ok(Math.abs(trackPos(t, len * 2 + 3, t.loopStart) - (t.loopStart + 3)) < 1e-9);
});
