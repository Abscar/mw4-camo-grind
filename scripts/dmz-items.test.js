// The DMZ item lookup (2026-12-03): data shape, recipes point at real items, values have sources, search finds things fast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DMZ_ITEMS, DMZ_SOURCES, DMZ_CATEGORIES, itemByName, usedIn, valueOf, searchItems } from '../src/lib/data/dmzItems.ts';

const RARITIES = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary', 'ultra']);
const SOURCES = new Set(DMZ_SOURCES.map((s) => s.id));

test('items: unique ids and names, known categories and rarities', () => {
	assert.ok(DMZ_ITEMS.length > 200);
	assert.equal(new Set(DMZ_ITEMS.map((i) => i.id)).size, DMZ_ITEMS.length, 'ids unique');
	assert.equal(new Set(DMZ_ITEMS.map((i) => i.name.toLowerCase())).size, DMZ_ITEMS.length, 'names unique');
	for (const i of DMZ_ITEMS) {
		assert.ok(i.id && /^[a-z0-9-]+$/.test(i.id), i.name);
		assert.ok(DMZ_CATEGORIES[i.cat], `${i.name}: category ${i.cat}`);
		if (i.rarity) assert.ok(RARITIES.has(i.rarity), `${i.name}: rarity ${i.rarity}`);
		if (i.grid) assert.match(i.grid, /^[A-J]\d{1,2}$/, i.name);
	}
});

test('values: every value has a known source and is a sane number', () => {
	for (const i of DMZ_ITEMS) {
		for (const [src, n] of Object.entries(i.v ?? {})) {
			assert.ok(SOURCES.has(src), `${i.name}: unknown source ${src}`);
			assert.ok(Number.isInteger(n) && n > 0 && n <= 100000, `${i.name}: value ${n}`);
		}
	}
	for (const s of DMZ_SOURCES) assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
	const gold = valueOf(itemByName('Gold Bar'));
	assert.deepEqual(gold, { typical: 25000, low: 25000, high: 25000, count: 4 });
	const vest = valueOf(itemByName('3-Plate Armor Vest'));
	assert.equal(vest.typical, 5000);
	assert.equal(vest.high, 7500);
	assert.equal(valueOf(itemByName('Basic Pack')), undefined);
});

test('recipes: every ingredient is an item, counts are positive, and usedIn finds the way back', () => {
	for (const i of DMZ_ITEMS) {
		for (const [ing, n] of i.recipe?.ing ?? []) {
			assert.ok(itemByName(ing), `${i.name}: ingredient ${ing} is not in the list`);
			assert.ok(Number.isInteger(n) && n > 0, `${i.name}: ${ing} count`);
		}
	}
	const bio = usedIn(itemByName('Biomaterials')).map((i) => i.name);
	assert.deepEqual(bio.sort(), ['Medkit', 'Self-Revive Kit']);
	assert.ok(usedIn(itemByName('Chemicals')).length >= 5);
});

test('every weapon manual is there once', () => {
	const manuals = DMZ_ITEMS.filter((i) => i.cat === 'manual');
	assert.equal(manuals.length, 37);
});

test('search: a few letters find the item first', () => {
	const first = (q) => searchItems(q)[0]?.name;
	assert.equal(first('gold b'), 'Gold Bar');
	assert.equal(first('nvg'), 'Night Vision Goggles');
	assert.equal(first('srk'), 'Self-Revive Kit');
	assert.equal(first('self rev'), 'Self-Revive Kit');
	assert.equal(first('selfrev'), 'Self-Revive Kit');
	assert.equal(first('medkit'), 'Medkit');
	assert.equal(first('binding'), 'Binding Catalyst');
	assert.equal(first('wmd'), 'W.M.D Manifest');
	assert.equal(first('mar-9'), 'Weapon Manual: MAR-9');
	assert.equal(first('bale'), "Bale's Dog Tag");
	assert.ok(searchItems('vault').length >= 5);
	assert.deepEqual(searchItems(''), []);
	assert.deepEqual(searchItems('zzzzqqq'), []);
});

test('keys: where the door is, valid squares and threat, place search finds them', () => {
	const keys = DMZ_ITEMS.filter((i) => i.cat === 'key');
	assert.ok(keys.length >= 80, `${keys.length} keys`);
	const withArea = keys.filter((k) => k.area);
	assert.ok(withArea.length >= keys.length - 5, 'nearly every key says where its door is');
	for (const k of keys) {
		for (const g of k.grids ?? []) assert.match(g, /^[A-J]\d{1,2}$/, k.name);
		if (k.grids) assert.ok(k.grids.includes(k.grid), `${k.name}: grid is one of grids`);
		if (k.threat) assert.ok(['low', 'medium', 'high', 'critical', 'extreme'].includes(k.threat), k.name);
		if (k.uses) assert.ok(['single', 'multi'].includes(k.uses), k.name);
	}
	assert.ok(searchItems('casino').some((i) => i.name === 'Counting Room Vault'));
	assert.ok(searchItems('reactor').some((i) => i.name === 'Reactor DRC Locker'));
	assert.equal(searchItems('counting')[0].name, 'Counting Room Vault');
	assert.equal(searchItems('police station key')[0].name, 'Police Station Armory');
});

test('keep or sell: every item gets a clear verdict with a reason, upgrades point at real items', async () => {
	const { FOB_UPGRADES, verdictOf, upgradesFor } = await import('../src/lib/data/dmzItems.ts');
	assert.equal(new Set(FOB_UPGRADES.map((u) => u.id)).size, FOB_UPGRADES.length);
	for (const u of FOB_UPGRADES) {
		assert.ok(u.does.length > 5, u.id);
		for (const [name, n] of u.cost) {
			assert.ok(itemByName(name), `${u.id}: ${name} is not an item`);
			assert.ok(Number.isInteger(n) && n > 0, u.id);
		}
	}
	for (const i of DMZ_ITEMS) {
		const v = verdictOf(i);
		assert.ok(['keep', 'sell', 'use', 'extract'].includes(v.advice), i.name);
		assert.ok(v.why.length > 0 && v.why.every((w) => w.length > 10), `${i.name}: needs a reason`);
		assert.ok(!v.why.join(' ').includes('unless an upgrade'), `${i.name}: vague reason`);
	}
	const plans = verdictOf(itemByName('Infantry Invasion Plans'));
	assert.equal(plans.advice, 'keep');
	assert.equal(plans.keep, 5);
	assert.equal(verdictOf(itemByName('Weapons Grade Isotope')).advice, 'sell');
	assert.equal(verdictOf(itemByName('Gold Bar')).keep, 5);
	assert.equal(verdictOf(itemByName('Sanctioned Assassination List')).keep, 15);
	assert.equal(verdictOf(itemByName('Weapon Manual: M4')).advice, 'extract');
	assert.deepEqual(upgradesFor(itemByName('Medkit')), []);
});
