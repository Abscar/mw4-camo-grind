import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAR_MODELS, STOCK_TUNE } from '../src/lib/mayhem/carModelsArt.ts';
import { buyCar, buyPart, CAR_OFFERS, cleanGarage, cleanTune, FINISHES, HOODS, KITS, NO_GARAGE, PART_BY_ID, partFor, RIMS, rideOf, setActive, setTune, VINYLS, WINGS } from '../src/lib/mayhem/garage.ts';

test('every model is for sale exactly once and every offer has a drawing', () => {
	assert.equal(CAR_OFFERS.length, CAR_MODELS.length);
	const ids = new Set(CAR_MODELS.map((m) => m.id));
	for (const o of CAR_OFFERS) {
		assert.ok(ids.has(o.id), o.id);
		assert.ok(o.price > 0 && o.nick.length > 0);
		for (const k of ['speed', 'grip', 'style']) assert.ok(o[k] >= 1 && o[k] <= 10);
	}
	assert.equal(new Set(CAR_OFFERS.map((o) => o.id)).size, CAR_OFFERS.length);
});

test('every paid styling choice maps to a real part', () => {
	const check = (field, list) => {
		for (const v of list) {
			const id = partFor(field, v);
			if (id) assert.ok(PART_BY_ID.has(id), `${field}=${v} → ${id}`);
		}
	};
	check('finish', FINISHES);
	check('rim', RIMS);
	check('wing', WINGS);
	check('kit', KITS);
	check('hood', HOODS);
	check('vinyl', VINYLS);
	check('drop', [0, 1, 2, 3]);
	check('tint', [0, 1, 2, 3]);
	assert.equal(partFor('neon', '#26e0ff'), 'neon');
	assert.equal(partFor('neon', null), null);
	assert.equal(partFor('paint', '#ff0000'), null);
});

test('buying a car: cash, owned, first car becomes active', () => {
	let g = cleanGarage(undefined);
	assert.equal(buyCar(g, 'v244', 100).result, 'broke');
	assert.equal(buyCar(g, 'nope', 1e9).result, 'unknown');
	const r = buyCar(g, 'v244', 6000);
	assert.equal(r.result, 'ok');
	g = r.state;
	assert.deepEqual(g.own, ['v244']);
	assert.equal(g.active, 'v244');
	assert.equal(g.spent, 6000);
	assert.equal(buyCar(g, 'v244', 1e9).result, 'owned');
	const r2 = buyCar(g, 'ae86', 1e9);
	assert.equal(r2.state.active, 'v244', 'a second car does not steal the active slot');
});

test('styling needs the part, colours are free', () => {
	let g = buyCar(cleanGarage(null), 's13', 1e9).state;
	assert.equal(setTune(g, 's13', 'wing', 'gt'), null);
	assert.ok(setTune(g, 's13', 'paint', '#ff2a8a'));
	assert.ok(setTune(g, 's13', 'wing', 'none'), 'taking the wing off is free');
	assert.equal(setTune(g, 'v244', 'paint', '#ff2a8a'), null, 'not your car');
	const b = buyPart(g, 'wing-gt', 4000);
	assert.equal(b.result, 'ok');
	g = b.state;
	assert.equal(buyPart(g, 'wing-gt', 1e9).result, 'owned');
	g = setTune(g, 's13', 'wing', 'gt');
	assert.equal(g.tunes.s13.wing, 'gt');
	assert.equal(rideOf(g).model.id, 's13');
	assert.equal(rideOf(g).tune.wing, 'gt');
	assert.equal(setActive(g, 'v244'), null);
	assert.equal(rideOf(setActive(g, null)), null);
});

test('clean keeps good data, drops only the bad bits, clamps money', () => {
	const g = cleanGarage({ own: ['v244', 'bogus', 'v244', 's15'], active: 'bogus', parts: ['neon', 'x'], tunes: { v244: { paint: '#123456', wing: 'rocket', drop: 9 }, bogus: {} }, spent: 1e99 });
	assert.deepEqual(g.own, ['v244', 's15']);
	assert.equal(g.active, null);
	assert.deepEqual(g.parts, ['neon']);
	assert.equal(g.tunes.v244.paint, '#123456');
	assert.equal(g.tunes.v244.wing, 'stock');
	assert.equal(g.tunes.v244.drop, 3);
	assert.equal(g.tunes.bogus, undefined);
	assert.equal(g.spent, 1e12);
	assert.deepEqual(cleanTune('junk'), STOCK_TUNE);
	assert.deepEqual(cleanGarage('junk'), NO_GARAGE);
});
