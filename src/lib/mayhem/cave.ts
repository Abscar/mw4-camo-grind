/**
 * The Cave's rules (2026-11-29; the map is in caveMap.ts, the drawing in caveArt.ts, the camp screen in
 * MadnessCave.svelte). One run of the Mayhem engine plays the whole cave; this adds what a level doesn't have:
 *  - items that open the way: the PICKAXE (E at cracked rock or an ore boulder: a few swings) and the HEADLAMP
 *    (the dark part pushes you back without it);
 *  - ore (iron, gold) and glowing mushrooms you carry; die and it all drops in a sack where you fell: go get it back
 *    (a new death leaves a new sack and the old one is lost);
 *  - camps: a campfire (rest = heal, save, respawn point, the cave's critters come back, mushrooms grow back), a
 *    furnace (ore → bars, 2 mushrooms → a mushroom skewer that heals) and a workbench (bars → upgrades), and fast
 *    travel between the camps you've found;
 *  - a map that fills in as you explore, the Moss Giant's den and the crystal at the very bottom right.
 * Kept as a plain save (CaveSave) the page stores in the Madness save: unknown fields are kept, numbers clamped.
 */
import type { Fighter, Mayhem } from './engine.ts';
import type { Spawn } from './levels.ts';
import { CAVE_Y0, T, type CaveDef, type CaveItem, type OreKind } from './caveMap.ts';

export type Upgrade = 'pick2' | 'plate' | 'belt' | 'lamp2';
export interface Recipe {
	id: Upgrade;
	name: string;
	what: string;
	/** what the next level costs (n = levels you already have) */
	cost: (n: number) => { iron: number; gold: number };
	max: number;
	needs?: CaveItem;
}
export const RECIPES: Recipe[] = [
	{ id: 'pick2', name: 'Hardened Pickaxe', what: 'Mines twice as fast and breaks hard rock.', cost: () => ({ iron: 3, gold: 0 }), max: 1, needs: 'pick' },
	{ id: 'plate', name: 'Armour Plate', what: '+25 max health in the cave.', cost: (n) => ({ iron: 4 * (n + 1), gold: n + 1 }), max: 2 },
	{ id: 'belt', name: 'Knife Belt', what: '+2 throwing knives in the cave.', cost: () => ({ iron: 3, gold: 0 }), max: 1 },
	{ id: 'lamp2', name: 'Gold Lamp', what: 'Your headlamp shines much further.', cost: () => ({ iron: 0, gold: 3 }), max: 1, needs: 'lamp' }
];
export const FOOD_HEAL = 45;
export const FOOD_MAX = 9;
const CARRY_MAX = 99;
const SWING_T = 0.3;
const REACH = 64;

export interface Sack {
	x: number;
	y: number;
	iron: number;
	gold: number;
	shroom: number;
	food: number;
}
export interface CaveSave {
	items?: string[];
	camps?: string[];
	/** the camp you rested at last (where you come back) */
	at?: string;
	inv?: { iron?: number; gold?: number; shroom?: number; food?: number };
	bars?: { iron?: number; gold?: number };
	up?: Partial<Record<Upgrade, number>>;
	broken?: string[];
	mined?: string[];
	picked?: string[];
	/** the explored tiles: a bit per tile, base64 */
	seen?: string;
	/** how much of the map that is (for the HQ panel) */
	pct?: number;
	boss?: 1;
	crystal?: 1;
	sack?: Sack | null;
	time?: number;
	deaths?: number;
	/** the fastest run to the crystal (s) */
	best?: number;
	[more: string]: unknown;
}
export type CaveEvent = { t: 'item'; id: CaveItem } | { t: 'camp'; id: string; found: boolean } | { t: 'boss' } | { t: 'crystal' } | { t: 'save' } | { t: 'sack' };

const num = (v: unknown, max = 1e6) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 500) : []);
const enc = (b: Uint8Array) => {
	let s = '';
	for (const x of b) s += String.fromCharCode(x);
	return btoa(s);
};
const dec = (s: unknown, n: number) => {
	const out = new Uint8Array(n);
	if (typeof s !== 'string') return out;
	try {
		const raw = atob(s);
		for (let i = 0; i < Math.min(n, raw.length); i++) out[i] = raw.charCodeAt(i);
	} catch {
		/* a broken map: start it again */
	}
	return out;
};

export class CaveRun {
	m: Mayhem;
	def: CaveDef;
	items = new Set<CaveItem>();
	camps = new Set<string>();
	at = '';
	inv = { iron: 0, gold: 0, shroom: 0, food: 0 };
	bars = { iron: 0, gold: 0 };
	up: Partial<Record<Upgrade, number>> = {};
	mined = new Set<string>();
	picked = new Set<string>();
	broken = new Set<string>();
	boss = false;
	crystal = false;
	sack: Sack | null = null;
	/** time and deaths over every visit (the page adds this run's) */
	time = 0;
	deaths = 0;
	best = 0;
	seen: Uint8Array;
	/** the run's own events (the page reads them each frame) */
	events: CaveEvent[] = [];
	/** what E does here (the HUD shows it): 'camp' | 'mine' | 'rock' | 'hard' | 'shroom' | '' */
	near: '' | 'camp' | 'mine' | 'rock' | 'hard' | 'shroom' | 'nopick' = '';
	nearCamp: string | null = null;
	/** hits on the ore / rock being worked on, and the swing timer */
	#hits = new Map<string, number>();
	#swing = 0;
	#darkMsg = 0;
	#extra: Record<string, unknown> = {};
	#visibleSpawns: Spawn[];
	airTiles: number;

	constructor(m: Mayhem, def: CaveDef) {
		this.m = m;
		this.def = def;
		this.seen = new Uint8Array(Math.ceil((def.cols * def.rows) / 8));
		this.airTiles = def.rock.reduce((n, v) => n + (v ? 0 : 1), 0);
		this.#visibleSpawns = m.level.enemies;
		// the boss gets big
		for (const e of m.enemies) if (e.zone === def.boss && e.kind === 'jugg') this.#bossUp(e);
	}

	#bossUp(e: Fighter) {
		e.hp = e.maxHp = e.maxHp * 3;
		e.scale = 1.45;
		e.tag = 'MOSS GIANT';
	}

	/** what's in the save goes into the world: broken rock, mined ore, the boss, where you stand */
	load(s: CaveSave | null | undefined) {
		const v = s && typeof s === 'object' ? s : {};
		const { items, camps, at, inv, bars, up, broken, mined, picked, seen, boss, crystal, sack, time, deaths, best, ...rest } = v;
		this.#extra = rest;
		for (const i of ids(items)) if (i === 'pick' || i === 'lamp') this.items.add(i);
		for (const c of ids(camps)) if (this.def.camps.some((x) => x.id === c)) this.camps.add(c);
		this.at = typeof at === 'string' && this.camps.has(at) ? at : '';
		const iv = inv && typeof inv === 'object' ? inv : {};
		this.inv = { iron: num(iv.iron, CARRY_MAX), gold: num(iv.gold, CARRY_MAX), shroom: num(iv.shroom, CARRY_MAX), food: num(iv.food, FOOD_MAX) };
		const bv = bars && typeof bars === 'object' ? bars : {};
		this.bars = { iron: num(bv.iron, 999), gold: num(bv.gold, 999) };
		const uv = up && typeof up === 'object' ? up : {};
		for (const r of RECIPES) {
			const n = Math.min(r.max, num((uv as Record<string, unknown>)[r.id], r.max));
			if (n) this.up[r.id] = n;
		}
		for (const id of ids(broken)) this.broken.add(id);
		for (const id of ids(mined)) this.mined.add(id);
		for (const id of ids(picked)) this.picked.add(id);
		this.seen = dec(seen, this.seen.length);
		this.boss = boss === 1;
		this.crystal = crystal === 1;
		if (sack && typeof sack === 'object' && Number.isFinite(sack.x) && Number.isFinite(sack.y))
			this.sack = { x: sack.x, y: sack.y, iron: num(sack.iron, CARRY_MAX), gold: num(sack.gold, CARRY_MAX), shroom: num(sack.shroom, CARRY_MAX), food: num(sack.food, FOOD_MAX) };
		this.time = num(time, 1e8);
		this.deaths = num(deaths, 1e6);
		this.best = num(best, 1e8);
		const m = this.m;
		for (const b of m.blocks) if (this.broken.has(b.id) && b.kind === 'cracked') b.gone = true;
		if (this.boss) {
			m.enemies = m.enemies.filter((e) => e.zone !== this.def.boss);
			for (const b of m.blocks) if (b.kind === 'door') (b.open = true), (b.openT = 1);
		}
		m.totalEnemies = m.enemies.length;
		const camp = this.def.camps.find((c) => c.id === this.at);
		if (camp) this.#placeAt(camp.x - 30, camp.y);
		this.fit();
	}

	toSave(): CaveSave {
		return {
			...this.#extra,
			items: [...this.items],
			camps: [...this.camps],
			at: this.at,
			inv: { ...this.inv },
			bars: { ...this.bars },
			up: { ...this.up },
			broken: [...this.broken],
			mined: [...this.mined],
			picked: [...this.picked],
			seen: enc(this.seen),
			pct: this.percent,
			...(this.boss ? { boss: 1 as const } : {}),
			...(this.crystal ? { crystal: 1 as const } : {}),
			sack: this.sack,
			time: Math.round(this.time + this.m.time),
			deaths: this.deaths + this.m.deaths,
			...(this.best ? { best: this.best } : {})
		};
	}

	has(i: CaveItem) {
		return this.items.has(i);
	}
	lvl(u: Upgrade) {
		return this.up[u] ?? 0;
	}
	/** how much of the cave you've seen (0–100) */
	get percent() {
		let n = 0;
		const d = this.def;
		for (let i = 0; i < d.cols * d.rows; i++) if (!d.rock[i] && this.seen[i >> 3] & (1 << (i & 7))) n++;
		return Math.min(100, Math.round((n / this.airTiles) * 100));
	}
	isSeen(c: number, r: number) {
		const i = r * this.def.cols + c;
		return !!(this.seen[i >> 3] & (1 << (i & 7)));
	}
	/** the light around you: none, the dim glow of your helmet, the headlamp, the gold lamp */
	get light() {
		return this.has('lamp') ? (this.lvl('lamp2') ? 240 : 170) : 95;
	}
	inDark(x: number, y: number) {
		return this.def.dark.some((d) => x >= d.x0 && x < d.x1 && y >= d.y0 && y < d.y1);
	}

	/** your cave upgrades on the body (after a respawn too) */
	fit() {
		const p = this.m.player;
		const max = (this.m.skills.has('skin') ? 140 : 100) + 25 * this.lvl('plate');
		if (p.maxHp !== max) {
			const full = p.hp >= p.maxHp;
			p.maxHp = max;
			if (full || p.hp > max) p.hp = max;
		}
		if (this.lvl('belt')) this.m.knives = Math.max(this.m.knives, this.m.knivesStart + 2);
	}

	#placeAt(x: number, y: number) {
		const m = this.m;
		const p = m.player;
		p.x = x;
		p.y = y;
		p.vx = p.vy = 0;
		p.onGround = true;
		m.respawnX = x;
		m.respawnY = y;
		m.cam.x = Math.max(0, Math.min(m.w - 480, x - 240));
		m.cam.y = Math.max(m.top, Math.min(540 - 270, y - 50 - 270 * 0.55));
	}

	#pop(text: string, tone: 'info' | 'wave' | 'combo' | 'cash' | 'alert' | 'heal' = 'info', screen = false) {
		const p = this.m.player;
		this.m.popups.push({ x: p.x, y: p.y - 110, text, t: 0, tone, screen });
	}

	/** one step (after the engine's own) */
	step(dt: number) {
		const m = this.m;
		const p = m.player;
		this.#swing = Math.max(0, this.#swing - dt);
		this.#darkMsg = Math.max(0, this.#darkMsg - dt);
		// the boss: when the den's crew is down, the door opens by itself (engine) and the boss counts as beaten
		if (!this.boss && !m.enemies.some((e) => e.zone === this.def.boss)) {
			this.boss = true;
			this.events.push({ t: 'boss' });
			m.events.push({ t: 'sfx', k: 'grotta-jatte' });
			m.popups.push({ x: 0, y: 0, text: 'MOSS GIANT DOWN', t: 0, tone: 'wave', screen: true });
		}
		for (const b of m.blocks) if (b.kind === 'cracked' && b.gone && !this.broken.has(b.id)) this.broken.add(b.id);
		this.near = '';
		this.nearCamp = null;
		if (p.hp <= 0) return;
		// explore: the tiles around you
		const c0 = Math.floor(p.x / T), r0 = Math.floor((p.y - 45 - CAVE_Y0) / T);
		const R = this.has('lamp') ? 6 : 4;
		for (let r = r0 - R; r <= r0 + R; r++)
			for (let c = c0 - R; c <= c0 + R; c++) {
				if (c < 0 || r < 0 || c >= this.def.cols || r >= this.def.rows || (c - c0) ** 2 + (r - r0) ** 2 > R * R) continue;
				const i = r * this.def.cols + c;
				this.seen[i >> 3] |= 1 << (i & 7);
			}
		// the dark: no headlamp, no way in
		if (!this.has('lamp') && this.inDark(p.x, p.y - 40)) {
			const d = this.def.dark.find((q) => p.x >= q.x0 && p.x < q.x1 && p.y - 40 >= q.y0 && p.y - 40 < q.y1)!;
			p.x = d.x0 - 14;
			p.vx = -120;
			if (this.#darkMsg <= 0) {
				this.#darkMsg = 2.5;
				this.#pop('TOO DARK. FIND A LIGHT.', 'alert');
				m.events.push({ t: 'empty' });
			}
		}
		// walk into things: the items, the sack, the crystal
		const touch = (x: number, y: number, rx = 30) => Math.abs(p.x - x) < rx && y > p.y - 100 && y < p.y + 20;
		for (const it of this.def.items) {
			if (this.items.has(it.id) || !touch(it.x, it.y)) continue;
			this.items.add(it.id);
			this.events.push({ t: 'item', id: it.id });
			m.events.push(it.id === 'pick' ? { t: 'key' } : { t: 'sfx', k: 'grotta-lampa', or: { t: 'key' } });
			m.popups.push({ x: 0, y: 0, text: it.id === 'pick' ? 'PICKAXE' : 'HEADLAMP', t: 0, tone: 'wave', screen: true });
			this.#pop(it.id === 'pick' ? 'E: BREAK CRACKED ROCK, MINE ORE' : 'NOW YOU CAN GO INTO THE DARK', 'info');
		}
		if (this.sack && touch(this.sack.x, this.sack.y)) {
			const s = this.sack;
			this.inv.iron = Math.min(CARRY_MAX, this.inv.iron + s.iron);
			this.inv.gold = Math.min(CARRY_MAX, this.inv.gold + s.gold);
			this.inv.shroom = Math.min(CARRY_MAX, this.inv.shroom + s.shroom);
			this.inv.food = Math.min(FOOD_MAX, this.inv.food + s.food);
			this.sack = null;
			this.events.push({ t: 'sack' });
			m.events.push({ t: 'sfx', k: 'grotta-sack', or: { t: 'pickup', id: null } });
			this.#pop('LOOT BACK', 'cash');
		}
		const cr = this.def.crystal;
		if (!this.crystal && touch(cr.x, cr.y, 26) && p.onGround) {
			this.crystal = true;
			const run = Math.round(this.time + m.time);
			if (!this.best || run < this.best) this.best = run;
			m.complete = true;
			m.over = true;
			p.vx = 0;
			this.events.push({ t: 'crystal' });
			m.events.push({ t: 'complete' }, { t: 'sfx', k: 'grotta-kristall' });
			m.popups.push({ x: 0, y: 0, text: 'THE CRYSTAL IS YOURS', t: 0, tone: 'wave', screen: true });
		}
		// camps: walking past one finds it (and makes it your respawn point until you rest elsewhere)
		for (const c of this.def.camps) {
			if (Math.abs(p.x - c.x) > 70 || Math.abs(p.y - c.y) > 40) continue;
			this.nearCamp = c.id;
			if (!this.camps.has(c.id)) {
				this.camps.add(c.id);
				this.at = c.id;
				m.respawnX = c.x - 30;
				m.respawnY = c.y;
				this.events.push({ t: 'camp', id: c.id, found: true });
				m.events.push({ t: 'checkpoint' });
				m.popups.push({ x: 0, y: 0, text: 'CAMP FOUND', t: 0, tone: 'combo', screen: true });
			}
		}
		this.near = this.#target()?.what ?? '';
	}

	/** what E would work on here */
	#target(): { what: CaveRun['near']; id: string; x: number; y: number } | null {
		const p = this.m.player;
		if (this.nearCamp) {
			const c = this.def.camps.find((x) => x.id === this.nearCamp)!;
			return { what: 'camp', id: c.id, x: c.x, y: c.y };
		}
		const cx = p.x, cy = p.y - 40;
		let best: { what: CaveRun['near']; id: string; x: number; y: number; d: number } | null = null;
		const consider = (what: CaveRun['near'], id: string, x: number, y: number, d: number) => {
			if (d < REACH && (!best || d < best.d)) best = { what, id, x, y, d };
		};
		for (const s of this.def.shrooms) if (!this.picked.has(s.id)) consider('shroom', s.id, s.x, s.y, Math.hypot(s.x - cx, s.y - 8 - cy));
		for (const o of this.def.ores) if (!this.mined.has(o.id)) consider(this.has('pick') ? 'mine' : 'nopick', o.id, o.x, o.y, Math.hypot(o.x - cx, o.y - 12 - cy));
		for (const b of this.m.blocks) {
			if (b.kind !== 'cracked' || b.gone) continue;
			// the nearest point of the rock to your chest
			const nx = Math.max(b.x, Math.min(b.x + b.w, cx)), ny = Math.max(b.y, Math.min(b.y + b.h, cy));
			const what = !this.has('pick') ? 'nopick' : this.def.hard.includes(b.id) && !this.lvl('pick2') ? 'hard' : 'rock';
			consider(what, b.id, nx, ny, Math.hypot(nx - cx, ny - cy) + 8);
		}
		return best;
	}

	/** E: rest at a camp, pick a mushroom, swing the pickaxe. false = nothing here (the engine does its own E) */
	use(): boolean {
		const m = this.m;
		const p = m.player;
		const tg = this.#target();
		if (!tg || tg.what === '') return false;
		if (tg.what === 'camp') {
			this.events.push({ t: 'camp', id: tg.id, found: false });
			return true;
		}
		if (tg.what === 'shroom') {
			if (this.inv.shroom >= CARRY_MAX) return true;
			this.picked.add(tg.id);
			this.inv.shroom++;
			m.events.push({ t: 'sfx', k: 'grotta-svamp', or: { t: 'pickup', id: null } });
			m.popups.push({ x: tg.x, y: tg.y - 30, text: '+1 MUSHROOM', t: 0, tone: 'heal' });
			return true;
		}
		if (tg.what === 'nopick') {
			this.#pop('YOU NEED A PICKAXE', 'alert');
			m.events.push({ t: 'empty' });
			return true;
		}
		if (tg.what === 'hard') {
			this.#pop('TOO HARD. NEEDS A HARDENED PICKAXE', 'alert');
			m.events.push({ t: 'empty' });
			this.#chips(tg.x, tg.y, 3, '#9aa2a8');
			return true;
		}
		if (this.#swing > 0) return true;
		this.#swing = SWING_T;
		p.facing = tg.x < p.x ? -1 : 1;
		p.punch = 0.22;
		m.events.push({ t: 'sfx', k: 'grotta-hacka', or: { t: 'punch' } });
		const need = (tg.what === 'mine' ? 3 : 4) - (this.lvl('pick2') ? (tg.what === 'mine' ? 1 : 2) : 0);
		const n = (this.#hits.get(tg.id) ?? 0) + 1;
		const ore = tg.what === 'mine' ? this.def.ores.find((o) => o.id === tg.id) : undefined;
		this.#chips(tg.x, tg.y - (ore ? 10 : 0), 5, ore ? (ore.kind === 'gold' ? '#ffd84a' : '#c9875a') : '#8a8f86');
		m.shake = Math.max(m.shake, 2);
		if (n < need) {
			this.#hits.set(tg.id, n);
			return true;
		}
		this.#hits.delete(tg.id);
		if (ore) {
			this.mined.add(ore.id);
			this.inv[ore.kind] = Math.min(CARRY_MAX, this.inv[ore.kind] + 1);
			m.events.push({ t: 'sfx', k: 'grotta-malm', or: { t: 'pickup', id: null } });
			m.popups.push({ x: ore.x, y: ore.y - 34, text: `+1 ${ore.kind === 'gold' ? 'GOLD' : 'IRON'} ORE`, t: 0, tone: ore.kind === 'gold' ? 'cash' : 'info' });
		} else {
			const b = m.blocks.find((x) => x.id === tg.id);
			if (b) {
				b.gone = true;
				this.broken.add(b.id);
				m.events.push({ t: 'sfx', k: 'grotta-sten-spricker', or: { t: 'boom' } });
				m.shake = Math.max(m.shake, 7);
				for (let i = 0; i < 26; i++)
					m.parts.push({ x: b.x + m.r() * b.w, y: b.y + m.r() * b.h, vx: (m.r() - 0.5) * 300, vy: -m.r() * 260, life: 0.9, max: 0.9, kind: 'debris', r: 2 + m.r() * 4, c: '#6d6a5e' });
			}
		}
		return true;
	}

	#chips(x: number, y: number, n: number, c: string) {
		const m = this.m;
		for (let i = 0; i < n; i++) m.parts.push({ x, y, vx: (m.r() - 0.5) * 260, vy: -80 - m.r() * 200, life: 0.5, max: 0.5, kind: 'spark', r: 1.4 + m.r() * 1.5, c });
	}

	/** the player died: everything carried drops in a sack right there */
	onDeath() {
		const p = this.m.player;
		const i = this.inv;
		if (i.iron + i.gold + i.shroom + i.food === 0) return;
		this.sack = { x: p.x, y: p.y, ...i };
		this.inv = { iron: 0, gold: 0, shroom: 0, food: 0 };
		this.events.push({ t: 'save' });
	}

	/** H (or the HUD button): eat a mushroom skewer */
	eat(): boolean {
		const p = this.m.player;
		if (this.inv.food <= 0 || p.hp <= 0 || p.hp >= p.maxHp) return false;
		this.inv.food--;
		p.hp = Math.min(p.maxHp, p.hp + FOOD_HEAL);
		this.m.events.push({ t: 'sfx', k: 'grotta-ata', or: { t: 'pickup', id: null } });
		this.m.popups.push({ x: p.x, y: p.y - 110, text: `+${FOOD_HEAL} HP`, t: 0, tone: 'heal' });
		return true;
	}

	// ---------- the camp screen (the page pauses the game meanwhile) ----------
	/** rest: full health, this camp is home, the critters come back, the mushrooms grow back */
	rest(id: string) {
		const c = this.def.camps.find((x) => x.id === id);
		if (!c) return;
		const m = this.m;
		this.at = id;
		this.camps.add(id);
		this.picked.clear();
		// the critters come back (not the boss, once beaten), each where it lived
		const alive = new Set(m.enemies.map((e) => e.home));
		for (const s of this.#visibleSpawns) {
			if (s.zone === this.def.boss && this.boss) continue;
			if (alive.has(s.x)) continue;
			const e = m.respawnEnemy(s);
			if (e && s.zone === this.def.boss && e.kind === 'jugg') this.#bossUp(e);
		}
		this.#placeAt(c.x - 30, c.y);
		this.fit();
		m.player.hp = m.player.maxHp;
		m.stamina = m.staminaMax;
		this.events.push({ t: 'save' });
	}
	smelt() {
		const n = this.inv.iron + this.inv.gold;
		this.bars.iron = Math.min(999, this.bars.iron + this.inv.iron);
		this.bars.gold = Math.min(999, this.bars.gold + this.inv.gold);
		this.inv.iron = this.inv.gold = 0;
		if (n) this.events.push({ t: 'save' });
		return n;
	}
	cook() {
		const n = Math.min(Math.floor(this.inv.shroom / 2), FOOD_MAX - this.inv.food);
		if (n <= 0) return 0;
		this.inv.shroom -= n * 2;
		this.inv.food += n;
		this.events.push({ t: 'save' });
		return n;
	}
	canCraft(r: Recipe): 'ok' | 'max' | 'needs' | 'bars' {
		const n = this.lvl(r.id);
		if (n >= r.max) return 'max';
		if (r.needs && !this.has(r.needs)) return 'needs';
		const c = r.cost(n);
		return this.bars.iron >= c.iron && this.bars.gold >= c.gold ? 'ok' : 'bars';
	}
	craft(id: Upgrade) {
		const r = RECIPES.find((x) => x.id === id);
		if (!r || this.canCraft(r) !== 'ok') return false;
		const c = r.cost(this.lvl(id));
		this.bars.iron -= c.iron;
		this.bars.gold -= c.gold;
		this.up[id] = this.lvl(id) + 1;
		this.fit();
		if (id === 'plate') this.m.player.hp = this.m.player.maxHp;
		this.events.push({ t: 'save' });
		return true;
	}
	/** fast travel to a camp you've found */
	travel(id: string) {
		if (!this.camps.has(id)) return false;
		const c = this.def.camps.find((x) => x.id === id)!;
		this.at = id;
		this.#placeAt(c.x - 30, c.y);
		this.events.push({ t: 'save' });
		return true;
	}
	/** a fresh start of the whole cave (keeps the best time) */
	static fresh(old: CaveSave | null | undefined): CaveSave {
		return old && typeof old === 'object' && num(old.best) ? { best: num(old.best) } : {};
	}
}
export type { OreKind };
