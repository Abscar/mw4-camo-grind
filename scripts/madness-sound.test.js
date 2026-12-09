// Abscars Madness: the recorded sounds (soundMap.ts, 2026-12-01). Every clip has its file and every file its clip;
// the sounds of things REMOVED from the game stay out; game events find their clips; the looping beds follow the game;
// the games really send their sound events (Run Home's dog, the Cave's eating).
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Mayhem, NO_INPUT, SPECIALS } from '../src/lib/mayhem/engine.ts';
import { HOME_LEVEL } from '../src/lib/mayhem/homeRun.ts';
import { STARTER } from '../src/lib/mayhem/guns.ts';
import { CLIPS, CLIP_NAMES, LOOP_NAMES, SPECIAL_GROUPS, STARTERS, clipsFor, clipsIn, wantedLoops } from '../src/lib/mayhem/soundMap.ts';

const DIR = new URL('../src/lib/assets/mayhem/ljud/', import.meta.url);
const files = readdirSync(DIR)
	.filter((f) => f.endsWith('.mp3'))
	.map((f) => f.slice(0, -4))
	.sort();

test('every clip has its file, every file its clip', () => {
	assert.deepEqual(files, [...CLIP_NAMES].sort());
	assert.equal(files.length, 138); // + 3 Skeddbar counter sounds (pour, glass slide, gulps; 2026-12-09) + 4 menu sounds (open, close, click, film strip; 2026-12-09) + + the HQ's 12 (room beds, printer, boots, squad chatter, lift, pole; 2026-12-09) + 93 from LJUDLISTA + the MADNESS BAR FULL jingle (2026-12-01) + 5 brawl specials / finisher + the navigator's 5 lines (2026-12-02) + the War room info screen's hiss + the police siren + the car cabin's window and rev (2026-12-03) + the low-HP heartbeat (2026-12-08) + breathing, 4 radio calls, the sigh, the smooth pling, sativa full / done, the gun catch (2026-12-08)
	// plain names only: they end up in addresses
	for (const f of files) assert.match(f, /^[a-z0-9-]+$/, f);
});

test('nothing for what was removed from the game', () => {
	for (const n of CLIP_NAMES) {
		assert.ok(!n.startsWith('drive-'), n); // the Drive-Thru Rush
		assert.ok(!['hem-tvattlina', 'hem-tappa', 'hem-plocka'].includes(n), n); // washing lines, the dropped bag
	}
});

test('the loops are loops; levels are sane', () => {
	assert.deepEqual([...LOOP_NAMES].sort(), ['bil-motor', 'drift-motor', 'drift-sladd', 'grotta-eld', 'grotta-stamning', 'hem-sprinkler', 'hiss-motor', 'hq-gym', 'hq-helipad-vind', 'hq-krigsrum-radio', 'hq-labb', 'hq-pengamaskin', 'hq-tv-brus', 'lagt-hp-andning', 'lagt-hp-hjarta', 'polis-siren', 'showdown-vind', 'slot-rullar', 'squad-smaprat', 'steg-betong', 'steg-metall']);
	for (const n of CLIP_NAMES) {
		const c = CLIPS[n];
		assert.ok(c.vol > 0 && c.vol <= 1, n);
		for (const o of c.stop ?? []) assert.ok(CLIP_NAMES.includes(o), `${n} stops ${o}`);
		if (c.loop) assert.ok(!c.max && !c.gap && !c.solo, n);
	}
});

test('game events find their clips', () => {
	assert.deepEqual(clipsFor({ t: 'car', e: 'crash' }), ['bil-krasch']);
	assert.deepEqual(clipsFor({ t: 'breach', e: 'head' }), ['breach-headshot']);
	assert.deepEqual(clipsFor({ t: 'loot', e: 'gold' }), ['loot-guld']);
	assert.deepEqual(clipsFor({ t: 'smoke', e: 'cough' }), ['rok-hosta']);
	assert.deepEqual(clipsFor({ t: 'mini', k: 'slot', e: 'jackpot' }), ['slot-jackpot']);
	assert.deepEqual(clipsFor({ t: 'mini', k: 'roll', e: 'lick' }), ['rulla-slicka']);
	assert.deepEqual(clipsFor({ t: 'special', k: 'munchies' }), ['munchies-mage']);
	assert.deepEqual(clipsFor({ t: 'portal' }), ['portal']);
	// no recording: the synth sound stays
	assert.equal(clipsFor({ t: 'portal', soft: true }), null);
	assert.equal(clipsFor({ t: 'jump', n: 1 }), null);
	assert.equal(clipsFor({ t: 'mini', k: 'slot', e: 'lose' }), null);
	// whatever comes back is a real clip, never a loop
	const all = [
		...['start', 'crash', 'win', 'pass'].map((e) => ({ t: 'car', e })),
		...['charge', 'boom', 'shot', 'hit', 'kill', 'head', 'hurt', 'hostage', 'clear', 'fail', 'back'].map((e) => ({ t: 'breach', e })),
		...['start', 'cash', 'gold', 'alarm', 'win', 'bust'].map((e) => ({ t: 'loot', e })),
		...['start', 'inhale', 'puff', 'big', 'cough', 'win', 'lose'].map((e) => ({ t: 'smoke', e })),
		...['drop', 'shot', 'out'].map((e) => ({ t: 'squad', e })),
		...['start', 'pull', 'stop', 'win', 'jackpot', 'lose'].map((e) => ({ t: 'mini', k: 'slot', e })),
		...['start', 'grind', 'stage', 'paper', 'good', 'wrong', 'lick', 'spill', 'win', 'lose'].map((e) => ({ t: 'mini', k: 'roll', e })),
		...SPECIALS.map((k) => ({ t: 'special', k }))
	];
	for (const e of all) for (const n of clipsFor(e) ?? []) assert.ok(CLIPS[n] && !CLIPS[n].loop, `${JSON.stringify(e)} → ${n}`);
});

test('what is fetched ahead exists', () => {
	for (const [k, groups] of Object.entries(SPECIAL_GROUPS)) {
		assert.ok(SPECIALS.includes(k), k);
		for (const g of groups) assert.ok(clipsIn(g).length > 0, `${k}: ${g}`);
	}
	for (const n of STARTERS) assert.ok(CLIP_NAMES.includes(n), n);
	assert.equal(clipsIn('grotta').length, 14);
	assert.equal(clipsIn('hem').length, 10);
});

test('Run Home: the sprinkler is heard near it, the dog barks, a flip swishes', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, ['double'], 3);
	assert.deepEqual(wantedLoops(g), {}); // the shop's door is far from any sprinkler
	const sp = HOME_LEVEL.home.traps.find((t) => t.kind === 'sprinkler');
	g.player.x = sp.x - 100;
	const w = wantedLoops(g)['hem-sprinkler'];
	assert.ok(w && w.vol > 0.5 && w.vol <= 1, JSON.stringify(w));
	// into the first dog's garden: it barks once
	const d = HOME_LEVEL.home.dogs[0];
	g.player.x = d.home + 60;
	const heard = [];
	for (let i = 0; i < 30; i++) {
		g.step(1 / 60, { ...NO_INPUT, aimX: g.player.x + 200, aimY: g.player.y - 60 });
		for (const e of g.events) if (e.t === 'sfx') heard.push(e.k);
	}
	assert.equal(heard.filter((k) => k === 'hem-hund-skall').length, 1, heard.join());
});

test('the Cave: the drip always, the fire near a camp; the pickaxe and the rest keep their synth reserve', () => {
	const g = new Mayhem('cave-moss', STARTER, [], 1);
	assert.ok(g.cave, 'the cave level');
	const w = wantedLoops(g);
	assert.equal(w['grotta-stamning']?.vol, 1);
	const camp = g.cave.def.camps[0];
	g.player.x = camp.x;
	g.player.y = camp.y;
	assert.ok(wantedLoops(g)['grotta-eld'].vol > 0.9);
	g.player.x = camp.x + 5000;
	assert.equal(wantedLoops(g)['grotta-eld'], undefined);
	// eating: the recorded bite, the old pickup blip as its reserve
	g.cave.inv.food = 1;
	g.player.hp = 10;
	g.events = [];
	assert.ok(g.cave.eat());
	assert.deepEqual(g.events, [{ t: 'sfx', k: 'grotta-ata', or: { t: 'pickup', id: null } }]);
});

test('the car run and the slot: their loops run while they do', () => {
	const g = new Mayhem(HOME_LEVEL.id, STARTER, [], 1);
	g.home = null;
	g.special = { kind: 'car', phase: 'drive', t: 0, carX: 0, run: { v: 60, ended: false, crashed: false, finished: false } };
	const m = wantedLoops(g)['bil-motor'];
	assert.ok(m && m.rate > 0.85 && m.rate < 1.15 && m.vol > 0.8, JSON.stringify(m));
	g.special.run.crashed = true;
	assert.equal(wantedLoops(g)['bil-motor'], undefined);
	g.special = { kind: 'slot', phase: 'mini', t: 0, carX: 0, run: null, mini: { kind: 'slot', phase: 'spin', stopped: [true, false, false] } };
	assert.ok(wantedLoops(g)['slot-rullar'].vol > 0.7);
	g.special.mini.stopped = [true, true, true];
	assert.equal(wantedLoops(g)['slot-rullar'], undefined);
	g.special = { kind: 'showdown', phase: 'aim', t: 0, carX: 0, run: null };
	assert.ok(wantedLoops(g)['showdown-vind']);
	g.special.phase = 'fire';
	assert.equal(wantedLoops(g)['showdown-vind'], undefined);
});
