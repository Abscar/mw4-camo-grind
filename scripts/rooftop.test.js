// The rooftop easter egg in Abscars Madness' HQ (src/lib/mayhem/rooftop.ts): the fire escape stands on the Helipad,
// reachable, clear of stations and the side quest's spots; the wallpaper sizes and file names are sane.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOORS, LADDERS, NEAR, SPOTS, roomAt } from '../src/lib/mayhem/hq.ts';
import { STEPS } from '../src/lib/mayhem/holkQuest.ts';
import { ROOF_STAIRS, ROOF_TEXT, STAIRS_W, WALLPAPERS, fileName, nearRoof } from '../src/lib/mayhem/rooftop.ts';

test('the fire escape stands on the Helipad floor, inside the room', () => {
	assert.equal(ROOF_STAIRS.y, FLOORS[ROOF_STAIRS.floor]);
	assert.equal(roomAt(ROOF_STAIRS.x - STAIRS_W / 2, ROOF_STAIRS.y).id, 'heli');
	assert.equal(roomAt(ROOF_STAIRS.x + STAIRS_W / 2, ROOF_STAIRS.y).id, 'heli');
});

test('clear of every station and the side quest, not on top of a ladder', () => {
	for (const s of SPOTS) if (s.floor === ROOF_STAIRS.floor) assert.ok(Math.abs(s.sx - ROOF_STAIRS.x) > NEAR + 30, s.station);
	for (const s of STEPS) if (s.floor === ROOF_STAIRS.floor) assert.ok(Math.abs(s.x - ROOF_STAIRS.x) > 70, s.id);
	for (const lx of LADDERS) assert.ok(Math.abs(lx - ROOF_STAIRS.x) >= 30, `ladder ${lx}`);
});

test('near only when standing on the floor right there', () => {
	const at = (x, y = ROOF_STAIRS.y, onGround = true, climbing = null) => nearRoof({ x, y, onGround, climbing });
	assert.ok(at(ROOF_STAIRS.x));
	assert.ok(at(ROOF_STAIRS.x + 20));
	assert.ok(!at(ROOF_STAIRS.x + 40));
	assert.ok(!at(ROOF_STAIRS.x, ROOF_STAIRS.y - 30, false));
	assert.ok(!at(ROOF_STAIRS.x, ROOF_STAIRS.y, true, 1020));
	assert.ok(!at(ROOF_STAIRS.x, FLOORS[1]));
});

test('wallpapers: a wide one, a tall one, png names with the size', () => {
	assert.ok(WALLPAPERS.desktop.w > WALLPAPERS.desktop.h);
	assert.ok(WALLPAPERS.phone.h > WALLPAPERS.phone.w * 1.4, 'the phone picture uses the tall layout');
	for (const k of /** @type {const} */ (['desktop', 'phone'])) {
		const { w, h } = WALLPAPERS[k];
		assert.ok(w * h <= 16_777_216, `${k} fits every browser's canvas limit`);
		assert.match(fileName(k), new RegExp(`^abscars-madness-rooftop-${w}x${h}\\.png$`));
	}
	for (const v of Object.values(ROOF_TEXT)) assert.ok(v.length > 0 && v.length <= 44, v);
});
