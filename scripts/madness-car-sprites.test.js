// The painted car side pictures (carSpriteData.ts, made by the private script ritningar/bilar/gpt-bilar.mjs): every
// measured car is a real model, has both pictures, two sensible wheel arches, and stays small (it is inlined in the
// offline file and the desktop game).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { CAR_SPRITE_DATA } from '../src/lib/mayhem/carSpriteData.ts';
import { CAR_MODELS, hasCarSide, setCarSide } from '../src/lib/mayhem/carModelsArt.ts';

const DIR = new URL('../src/lib/assets/cars/', import.meta.url);

test('every measured car is a model with both pictures', () => {
	const ids = new Set(CAR_MODELS.map((m) => m.id));
	for (const id of Object.keys(CAR_SPRITE_DATA)) {
		assert.ok(ids.has(id), `${id} is a model id`);
		assert.ok(existsSync(new URL(`${id}-side.webp`, DIR)), `${id}-side.webp`);
		assert.ok(existsSync(new URL(`${id}-wheel.webp`, DIR)), `${id}-wheel.webp`);
	}
	// and no stray pictures without measurements
	if (existsSync(DIR))
		for (const f of readdirSync(DIR)) {
			// (<id>-back.webp = the rear picture for the road games, 2026-12-02: cut to the car, no measurements; the
			// V70's own rear is src/lib/assets/v70-back.webp)
			const back = /^(.+)-back\.webp$/.exec(f);
			if (back) {
				assert.ok(ids.has(back[1]), `${f} is a model's rear picture`);
				continue;
			}
			const m = /^(.+)-(side|wheel)\.webp$/.exec(f);
			assert.ok(m && CAR_SPRITE_DATA[m[1]], `${f} has measurements`);
		}
	// every car but the V70 has its rear picture
	for (const id of ids) if (id !== 'v70p2') assert.ok(existsSync(new URL(`${id}-back.webp`, DIR)), `${id}-back.webp`);
});

test('two wheel arches, rear then front, inside the picture and under the roof', () => {
	for (const [id, f] of Object.entries(CAR_SPRITE_DATA)) {
		assert.equal(f.arches.length, 2, id);
		const [a, b] = f.arches;
		assert.ok(a.cx < b.cx, `${id}: rear arch first`);
		for (const r of f.arches) {
			assert.ok(r.cx > 0 && r.cx < f.w, `${id}: arch inside`);
			assert.ok(r.r > f.h * 0.12 && r.r < f.h * 0.45, `${id}: arch radius ${r.r} sensible for height ${f.h}`);
			assert.ok(r.top > f.h * 0.35, `${id}: arch below the belt`);
		}
		// the wheelbase is a sensible share of the length (real cars: about 50–65 %)
		const wb = (b.cx - a.cx) / f.w;
		assert.ok(wb > 0.45 && wb < 0.72, `${id}: wheelbase share ${wb.toFixed(2)}`);
		assert.equal(f.top.length, 121, id);
		assert.ok(f.paintRef > 60 && f.paintRef < 250, `${id}: paint brightness ${f.paintRef}`);
	}
});

test('the pictures stay small (≤ 120 KB per car)', () => {
	for (const id of Object.keys(CAR_SPRITE_DATA)) {
		const bytes = statSync(new URL(`${id}-side.webp`, DIR)).size + statSync(new URL(`${id}-wheel.webp`, DIR)).size;
		assert.ok(bytes <= 120 * 1024, `${id}: ${(bytes / 1024).toFixed(1)} KB`);
	}
});

test('without loaded pictures (Node) the drawing is used', () => {
	const id = Object.keys(CAR_SPRITE_DATA)[0] ?? 'v244';
	assert.equal(hasCarSide(id), false);
	setCarSide('not-a-car', /** @type {any} */ ({ complete: true, naturalWidth: 10 }), /** @type {any} */ ({ complete: true, naturalWidth: 10 }));
	assert.equal(hasCarSide('not-a-car'), false, 'unknown ids are ignored');
});
