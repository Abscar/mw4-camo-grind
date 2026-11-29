import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skinOptions, resolveSkin, bestCamo, cleanSkins, cs2SkinsFor } from '#lib/skinPick.ts';
import { WEAPON_LOOKS } from '#lib/data/weaponLooks.ts';

const none = new Set();
const gp = new Set(['gold', 'platinum']);

test('options: original, ladder + Divergence (locked greyed), CS2 skins for twins only', () => {
	const o = skinOptions('m4', gp, 'Original');
	assert.equal(o[0].id, 'orig');
	const camo = o.filter((x) => x.kind === 'camo');
	assert.deepEqual(camo.map((x) => x.id), ['gold', 'platinum', 'harmonicBreak', 'divergence']);
	assert.deepEqual(camo.filter((x) => x.locked).map((x) => x.id), ['harmonicBreak', 'divergence']);
	const cs2 = o.filter((x) => x.kind === 'cs2');
	assert.ok(cs2.length > 0 && cs2.length <= cs2SkinsFor('m4').length);
	// the easter-egg skin M4 already wears isn't listed twice
	const orig = WEAPON_LOOKS.m4;
	assert.ok(!cs2.some((x) => x.look.kind === 'cs2' && orig.kind === 'cs2' && x.look.skin === orig.skin && x.look.model === orig.model));
	// camo paint on a CS2 twin uses its plain look
	assert.notEqual(camo[0].look.kind, 'cs2');
	// a gun without a CS2 twin has no CS2 options
	const plain = Object.keys(WEAPON_LOOKS).find((id) => cs2SkinsFor(id).length === 0);
	assert.equal(skinOptions(plain, none, 'O').filter((x) => x.kind === 'cs2').length, 0);
});

test('mastery camos only when unlocked', () => {
	const all = new Set(['gold', 'platinum', 'harmonicBreak', 'divergence', 'mercurialDrift']);
	const ids = skinOptions('m4', all, 'O').map((x) => x.id);
	assert.ok(ids.includes('mercurialDrift'));
	assert.ok(!ids.includes('orionReforged'));
});

test('resolve: locked or unknown picks fall back to the original', () => {
	assert.equal(resolveSkin('m4', 'harmonicBreak', gp).camo, null);
	assert.equal(resolveSkin('m4', 'platinum', gp).camo, 'platinum');
	assert.equal(resolveSkin('m4', 'nope', gp).look, WEAPON_LOOKS.m4);
	const key = cs2SkinsFor('kastov-762')[0].key;
	assert.equal(resolveSkin('kastov-762', `cs2:${key}`, none).look.kind, 'cs2');
	assert.equal(resolveSkin('not-a-gun', 'gold', gp), undefined);
});

test('bestCamo and cleanSkins', () => {
	assert.equal(bestCamo(gp), 'platinum');
	assert.equal(bestCamo(none), null);
	assert.deepEqual(cleanSkins({ m4: 'gold', x: 'gold', 'kastov-762': 'orig', 'vel-46': 3 }), { m4: 'gold' });
	assert.deepEqual(cleanSkins(null), {});
});
