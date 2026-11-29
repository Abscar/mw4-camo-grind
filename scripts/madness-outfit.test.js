// Abscars Madness: Customize your character (src/lib/mayhem/outfit.ts): cleaning saves, colours, gear, nudges.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	applyOutfit,
	buyGear,
	cleanBarber,
	owns,
	cleanOutfit,
	cleanSave,
	colourKeys,
	emptyOutfit,
	GEAR,
	GEAR_SLOTS,
	isPlain,
	NUDGE_MAX,
	nudgeGear,
	recolourGear,
	setColour,
	wearGear
} from '../src/lib/mayhem/outfit.ts';

const base = { head: 'lars', skin: '#8a5a3a', top: '#18191b', vest: '#222420', pouch: '#2c2f28', accent: '#7ee236', pants: '#1c1d1f', knee: '#141516', boot: '#17171a', glove: '#2a2c2e' };
const endo = { ...base, head: 'endo', endo: true };

test('gear ids are unique, start with o- and every slot has pieces', () => {
	const ids = GEAR.map((g) => g.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const id of ids) assert.match(id, /^o-[a-z-]+$/);
	for (const s of GEAR_SLOTS) assert.ok(GEAR.filter((g) => g.slot === s).length >= 4, s);
	for (const g of GEAR) assert.match(g.col, /^#[0-9a-f]{6}$/i);
});

test('a plain outfit leaves the look alone', () => {
	assert.equal(applyOutfit(base, emptyOutfit()), base);
	assert.ok(isPlain(emptyOutfit()));
});

test('colours and gear go on the look; the base is not changed', () => {
	let o = setColour(emptyOutfit(), 'top', '#FF0000');
	o = wearGear(o, 'hat', 'o-hat-burger');
	o = nudgeGear(o, 'hat', 2, -3);
	o = recolourGear(o, 'hat', '#00ff00');
	const L = applyOutfit(base, o);
	assert.equal(L.top, '#ff0000');
	assert.deepEqual(L.gear.hat, { id: 'o-hat-burger', col: '#00ff00', x: 2, y: -3 });
	assert.equal(base.top, '#18191b');
	assert.equal(base.gear, undefined);
});

test('a new piece in a slot keeps the nudge but not the old colour; null takes it off', () => {
	let o = wearGear(emptyOutfit(), 'face', 'o-face-shades');
	o = nudgeGear(o, 'face', 1, 2);
	o = recolourGear(o, 'face', '#123456');
	o = wearGear(o, 'face', 'o-face-visor');
	assert.deepEqual(o.gear.face, { id: 'o-face-visor', x: 1, y: 2 });
	o = wearGear(o, 'face', null);
	assert.equal(o.gear.face, undefined);
	// a piece in the wrong slot is refused
	assert.equal(wearGear(o, 'hat', 'o-face-visor'), o);
});

test('nudges are clamped', () => {
	let o = wearGear(emptyOutfit(), 'back', 'o-back-wings');
	for (let i = 0; i < 40; i++) o = nudgeGear(o, 'back', 1, -1);
	assert.equal(o.gear.back.x, NUDGE_MAX);
	assert.equal(o.gear.back.y, -NUDGE_MAX);
});

test('cleaning keeps the good parts, clamps, and never drops the whole outfit', () => {
	const o = cleanOutfit({
		col: { top: '#ABCDEF', skin: 'red', metal: '#000000', bogus: '#ffffff' },
		gear: { hat: { id: 'o-hat-crown', x: 999, y: -2.4, col: 'nope' }, face: { id: 'o-hat-burger' }, neck: { id: 'gone' }, back: 7 }
	});
	assert.deepEqual(o.col, { top: '#abcdef', metal: '#000000' });
	assert.deepEqual(o.gear, { hat: { id: 'o-hat-crown', x: NUDGE_MAX, y: -2 } });
	assert.deepEqual(cleanOutfit(null), emptyOutfit());
	const s = cleanSave({ v: 1, by: { abscar: { col: { accent: '#00ff00' } }, 'BAD KEY': {} } });
	assert.deepEqual(Object.keys(s.by), ['abscar']);
	assert.deepEqual(cleanSave('junk'), { v: 1, by: {} });
});

test('an endoskeleton offers metal + glow, others the kit colours (+ coat / cape when they have one)', () => {
	assert.deepEqual(colourKeys(endo), ['metal', 'accent']);
	assert.ok(!colourKeys(base).includes('metal'));
	assert.ok(colourKeys({ ...base, coat: { col: '#111111', to: 30 } }).includes('coat'));
	const L = applyOutfit(endo, setColour(emptyOutfit(), 'metal', '#c9a23a'));
	assert.equal(L.metal, '#c9a23a');
});

test('the Barbershop: free pieces are yours, priced ones are bought once with cash', () => {
	const paid = GEAR.filter((g) => g.price);
	assert.ok(paid.length >= 10);
	assert.ok(GEAR.filter((g) => g.slot === 'hair' && !g.price).length >= 2, 'some free cuts');
	for (const g of paid) assert.ok(Number.isInteger(g.price) && g.price > 0);
	let b = cleanBarber(null);
	assert.deepEqual(b, { own: [], spent: 0 });
	assert.ok(owns(b, 'o-hat-burger'));
	assert.ok(!owns(b, 'o-hair-mohawk'));
	assert.deepEqual(buyGear(b, 'o-hair-mohawk', 100), { ok: false, why: 'cash' });
	assert.deepEqual(buyGear(b, 'o-hat-burger', 1e6), { ok: false, why: 'owned' });
	assert.deepEqual(buyGear(b, 'o-nope', 1e6), { ok: false, why: 'unknown' });
	const r = buyGear(b, 'o-hair-mohawk', 1500);
	assert.ok(r.ok);
	b = r.barber;
	assert.ok(owns(b, 'o-hair-mohawk'));
	assert.equal(b.spent, 1500);
	assert.deepEqual(buyGear(b, 'o-hair-mohawk', 1e6), { ok: false, why: 'owned' });
});

test('cleanBarber drops unknown / free ids and clamps the spend, never the whole record', () => {
	const b = cleanBarber({ own: ['o-hair-afro', 'o-hair-afro', 'o-hat-burger', 'x', 5], spent: -40, more: 1 });
	assert.deepEqual(b.own, ['o-hair-afro']);
	assert.equal(b.spent, 0);
	assert.equal(cleanBarber({ own: ['o-neck-ice'], spent: 1e12 }).spent, 1e9);
	assert.equal(cleanBarber({ own: 'nope', spent: 'x' }).own.length, 0);
});

test('hair is a slot: worn, cleaned and put on the look', () => {
	const o = wearGear(emptyOutfit(), 'hair', 'o-hair-afro');
	assert.equal(o.gear.hair.id, 'o-hair-afro');
	assert.equal(cleanOutfit(JSON.parse(JSON.stringify(o))).gear.hair.id, 'o-hair-afro');
	assert.equal(cleanOutfit({ gear: { hair: { id: 'o-hat-burger' } } }).gear.hair, undefined);
	assert.equal(applyOutfit(base, o).gear.hair.id, 'o-hair-afro');
});
