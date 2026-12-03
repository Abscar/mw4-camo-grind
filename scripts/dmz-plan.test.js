// The DMZ upgrade plan + manual checklist + "is the key worth it" (2026-12-03).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlan, serializePlan, toggleGoal, toggleManual, setHave, planTotals, planKeep, clampHave, emptyPlan, HAVE_MAX } from '../src/lib/dmzPlan.ts';
import { DMZ_ITEMS, FOB_UPGRADES, itemByName, keyWorth } from '../src/lib/data/dmzItems.ts';

test('every upgrade cost names an item we know', () => {
	for (const u of FOB_UPGRADES) for (const [name] of u.cost) assert.ok(itemByName(name), `${u.id}: ${name}`);
});

test('totals add up across chosen upgrades', () => {
	let p = emptyPlan();
	p = toggleGoal(p, 'stashWeapon3');
	p = toggleGoal(p, 'mia4');
	const t = planTotals(p);
	assert.equal(t.cash, 0);
	const gold = t.needs.find((r) => r.name === 'Gold Bar');
	assert.equal(gold.need, 5);
	assert.equal(gold.missing, 5);
	p = setHave(p, gold.id, 3);
	const t2 = planTotals(p);
	assert.equal(t2.needs.find((r) => r.id === gold.id).missing, 2);
	assert.equal(planKeep(t2, gold.id), 5);
	assert.equal(planKeep(t2, 'medkit'), 0);
	// having more than needed never shows a negative gap
	p = setHave(p, gold.id, 50);
	assert.equal(planTotals(p).needs.find((r) => r.id === gold.id).missing, 0);
	// a shared item sums: Turned Components in Stash Item IV (30) + Stash Weapon II (10)
	const both = planTotals(toggleGoal(toggleGoal(emptyPlan(), 'stashItem4'), 'stashWeapon2'));
	assert.equal(both.needs.find((r) => r.name === 'Turned Components').need, 40);
	assert.equal(both.unsure, true);
	assert.equal(planTotals(toggleGoal(emptyPlan(), 'bank3')).cash, 100000);
});

test('saved shape: clamps, keeps unknown ids and fields, survives junk', () => {
	assert.equal(clampHave(-3), 0);
	assert.equal(clampHave(1e9), HAVE_MAX);
	assert.equal(clampHave('x'), 0);
	const raw = JSON.stringify({ v: 1, goals: ['bank3', 'future-upgrade', 'bank3', 7], have: { 'gold-bar': 1e9, x: 'oops' }, manuals: ['weapon-manual-50-gs'], theme: 'dark' });
	const p = parsePlan(raw);
	assert.deepEqual(p.goals, ['bank3', 'future-upgrade']);
	assert.deepEqual(p.have, { 'gold-bar': HAVE_MAX, x: 0 });
	const back = JSON.parse(serializePlan(toggleManual(p, 'weapon-manual-apoc-338')));
	assert.equal(back.theme, 'dark');
	assert.deepEqual(back.manuals, ['weapon-manual-50-gs', 'weapon-manual-apoc-338']);
	for (const junk of [null, '', '{', '[]', '"x"', 'null']) assert.deepEqual(parsePlan(junk), emptyPlan(), String(junk));
	assert.deepEqual(toggleManual(toggleManual(emptyPlan(), 'a'), 'a').manuals, []);
});

test('key worth only judges from the known loot', () => {
	const vault = keyWorth(itemByName('Counting Room Vault'));
	assert.equal(vault.level, 'yes');
	assert.match(vault.says, /Gold Skull/);
	for (const k of DMZ_ITEMS.filter((i) => i.cat === 'key')) {
		const w = keyWorth(k);
		assert.ok(w.says.length > 10, k.name);
		if (!k.inside) assert.equal(w.level, 'unknown', k.name);
	}
});

test('search forgives typos (the user types fast while playing)', async () => {
	const { searchItems } = await import('../src/lib/data/dmzItems.ts');
	const top = (q) => searchItems(q, 3)[0]?.name;
	assert.equal(top('specter facric'), 'Specter Fabric Sample');
	assert.equal(top('spectre fabric'), 'Specter Fabric Sample');
	assert.equal(top('sefl revive'), 'Self-Revive Kit');
	assert.equal(top('gilded guardain'), 'Gilded Guardian of Allegiance');
	assert.equal(top('nucelar'), 'Nuclear Program Files');
	assert.equal(top('gold'), 'Gold Bar');
	assert.equal(searchItems('zz').length, 0);
});

test('no item card claims an upgrade use it does not have', async () => {
	const m = await import('../src/lib/data/dmzItems.ts');
	const denies = /no (recipe or )?(fob )?upgrade[^.]*\.|no recipe or (fob )?upgrade[^.]*\./gi;
	for (const i of m.DMZ_ITEMS) {
		if (m.upgradesFor(i).length || i.cat === 'field') continue; // "Field upgrade" is a slot name
		const v = m.verdictOf(i);
		const text = [i.use, m.aboutFor(i), ...v.why].filter(Boolean).join(' ').replace(denies, '');
		assert.doesNotMatch(text, /upgrade/i, i.name);
	}
	assert.doesNotMatch(m.aboutFor(m.itemByName('Weapons Grade Isotope')), /upgrade/i);
	assert.deepEqual(m.verdictOf(m.itemByName('Weapons Grade Isotope')).why, ['No upgrades or recipes, only valuable.', 'Sells for $12,000']);
	assert.match(m.aboutFor(m.itemByName('Gold Bar')), /FOB upgrades use it/);
});
