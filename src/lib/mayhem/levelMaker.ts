/**
 * The Level maker (2026-12-02, the user: "kan vi göra en Level maker där jag själv kan sitta och göra banor till
 * spelet … hur banorna ser ut, vad som finns på dom etc o sen kan du och gpt göra själva utseendejobbet"). A drawing
 * board in the War room (HQ station `maker`, MadnessLevelMaker.svelte): the player lays out a level with the same
 * pieces the real levels use (levels.ts `Level`), test-plays it at once, keeps it under "My levels" and can save it
 * as a file ("Send to Claude") that a Claude session turns into a real level with GPT art.
 *
 * Pure (no DOM): the tools, hit boxes, cleaning a level read back from storage, the checks before a test run and the
 * storage format. Made level ids start with `my-` (never one of the real levels' ids).
 */
import { CEIL, FLOOR, type Block, type KeyColour, type Level, type Spawn, type Theme } from './levels.ts';
import type { EnemyKind } from './engine.ts';
import type { GunKind } from './guns.ts';

/** where the made levels are kept (in the save bundle too: saveGame.ts MADNESS_KEYS) */
export const MADE_KEY = 'mw4-camo-grind:madness-levels';
export const MADE_PREFIX = 'my-';
export const MAX_LEVELS = 60;

export const MIN_W = 1200;
export const MAX_W = 12000;
/** tall levels can reach this far above the usual screen */
export const MIN_TOP = -1600;
/** the world's lowest point anything may stand on (a little under the floor, for pits' edges) */
export const MAX_Y = FLOOR;
/** everything snaps to this grid */
export const GRID = 10;
export const CRATE = 44;
export const PAD_W = 44;

/** the themes a made level can use (the backdrops the real levels have) */
export const MAKER_THEMES: Theme[] = ['office', 'diner', 'warehouse', 'tower', 'depths', 'factory', 'docks'];
export const ENEMY_KINDS: EnemyKind[] = ['random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'];
export const GUN_KINDS: GunKind[] = ['pistol', 'smg', 'ar', 'shotgun', 'lmg', 'marksman', 'sniper', 'launcher'];
export const KEY_COLOURS: KeyColour[] = ['red', 'blue', 'yellow'];

export type Tool =
	| 'select'
	| 'erase'
	| 'ground'
	| 'pit'
	| 'platform'
	| 'wall'
	| 'door'
	| 'cracked'
	| 'gate'
	| 'key'
	| 'switch'
	| 'laser'
	| 'enemy'
	| 'gun'
	| 'burger'
	| 'crate'
	| 'barrel'
	| 'pad'
	| 'spikes'
	| 'mover'
	| 'belt'
	| 'crumble'
	| 'crusher'
	| 'checkpoint'
	| 'start'
	| 'exit';

/** how a tool is used: a click puts a thing down, a drag draws its width (or a box) */
export type ToolUse = 'click' | 'drag-w' | 'drag-box' | 'drag-x';

export interface ToolDef {
	id: Tool;
	use: ToolUse;
	group: 'edit' | 'build' | 'stuff' | 'enemies' | 'danger' | 'flow';
}

export const TOOLS: ToolDef[] = [
	{ id: 'select', use: 'click', group: 'edit' },
	{ id: 'erase', use: 'click', group: 'edit' },
	{ id: 'ground', use: 'drag-x', group: 'build' },
	{ id: 'pit', use: 'drag-x', group: 'build' },
	{ id: 'platform', use: 'drag-w', group: 'build' },
	{ id: 'wall', use: 'drag-box', group: 'build' },
	{ id: 'mover', use: 'drag-w', group: 'build' },
	{ id: 'crumble', use: 'drag-w', group: 'build' },
	{ id: 'belt', use: 'drag-w', group: 'build' },
	{ id: 'pad', use: 'click', group: 'build' },
	{ id: 'door', use: 'click', group: 'flow' },
	{ id: 'key', use: 'click', group: 'flow' },
	{ id: 'switch', use: 'click', group: 'flow' },
	{ id: 'cracked', use: 'click', group: 'flow' },
	{ id: 'gate', use: 'click', group: 'flow' },
	{ id: 'checkpoint', use: 'click', group: 'flow' },
	{ id: 'start', use: 'click', group: 'flow' },
	{ id: 'exit', use: 'click', group: 'flow' },
	{ id: 'enemy', use: 'click', group: 'enemies' },
	{ id: 'gun', use: 'click', group: 'stuff' },
	{ id: 'burger', use: 'click', group: 'stuff' },
	{ id: 'crate', use: 'click', group: 'stuff' },
	{ id: 'barrel', use: 'click', group: 'stuff' },
	{ id: 'spikes', use: 'drag-w', group: 'danger' },
	{ id: 'laser', use: 'click', group: 'danger' },
	{ id: 'crusher', use: 'drag-w', group: 'danger' }
];
export const TOOL_BY_ID = new Map(TOOLS.map((t) => [t.id, t]));

/** the lists a made level's pieces live in (the ones a click can pick) */
export type ListName =
	| 'platforms'
	| 'blocks'
	| 'crates'
	| 'barrels'
	| 'lasers'
	| 'switches'
	| 'keys'
	| 'guns'
	| 'burgers'
	| 'enemies'
	| 'checkpoints'
	| 'pads'
	| 'spikes'
	| 'movers'
	| 'belts'
	| 'crumbles'
	| 'crushers';
export type Ref = { list: ListName; i: number } | { list: 'start' | 'exit'; i: 0 };

/** what the next click puts down (the options bar under the tools) */
export interface Brush {
	enemy: EnemyKind;
	/** the enemy's area: doors that wait for "kill all in area X" */
	zone: string;
	gun: GunKind;
	key: KeyColour;
	/** a new door's lock */
	lock: 'kill' | 'key' | 'switch' | 'none';
	/** belts: + = carries right */
	beltSpeed: number;
	/** jump pads: how hard they throw (px/s up) */
	padPower: number;
	/** laser gates: blink by themselves */
	laserBlink: boolean;
}
export const BRUSH: Brush = { enemy: 'random', zone: 'a', gun: 'smg', key: 'red', lock: 'kill', beltSpeed: 140, padPower: 1450, laserBlink: false };

export const snap = (v: number) => Math.round(v / GRID) * GRID;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const num = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), a, b) : d);
const optNum = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), a, b) : undefined);
const str = (v: unknown, max: number, d: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 400) : []);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export function newId(now = Date.now(), r = Math.random()): string {
	return `${MADE_PREFIX}${now.toString(36)}${Math.floor(r * 1296)
		.toString(36)
		.padStart(2, '0')}`;
}

/** a fresh level: flat ground, start on the left, the exit on the right */
export function blankLevel(id = newId(), name = 'My level'): Level {
	const w = 3000;
	return {
		id,
		name,
		theme: 'warehouse',
		w,
		hint: '',
		ground: [[0, w]],
		platforms: [],
		blocks: [],
		crates: [],
		barrels: [],
		lasers: [],
		switches: [],
		keys: [],
		guns: [],
		burgers: [],
		enemies: [],
		checkpoints: [],
		start: 80,
		exit: w - 90
	};
}

const LOCKS = (v: unknown): Block['lock'] => {
	const l = rec(v);
	if (typeof l.kill === 'string') return { kill: str(l.kill, 12, 'a') };
	if (typeof l.key === 'string') return { key: oneOf(l.key, KEY_COLOURS, 'red') };
	if (typeof l.sw === 'string') return { sw: str(l.sw, 16, 's1') };
	return undefined;
};

/**
 * A level read back from storage or a file, made safe to play: every number clamped into the world, unknown kinds
 * replaced, broken pieces dropped one by one (never the whole level). null = not a level at all.
 */
export function cleanLevel(raw: unknown): Level | null {
	const r = rec(raw);
	if (typeof r.id !== 'string' || !r.id.startsWith(MADE_PREFIX)) return null;
	const w = num(r.w, MIN_W, MAX_W, 3000);
	const top = optNum(r.top, MIN_TOP, 0);
	const T = top ?? 0;
	const X = (v: unknown, d = 0) => num(v, 0, w, d);
	const Y = (v: unknown, d = FLOOR) => num(v, T - 200, MAX_Y, d);
	const oY = (v: unknown) => optNum(v, T - 200, MAX_Y);
	const W = (v: unknown, d: number) => num(v, GRID, w, d);
	const pts = <K>(list: unknown, f: (o: Record<string, unknown>) => K | null): K[] => arr(list).map((o) => f(rec(o))).filter((x): x is K => x !== null);
	const ground = pts(r.ground, (o) => {
		const p = o as unknown as unknown[];
		if (!Array.isArray(p)) return null;
		const a = X(p[0]);
		const b = X(p[1]);
		return b - a >= GRID ? ([a, b] as [number, number]) : null;
	});
	const blocks = pts(r.blocks, (o): Block | null => {
		const kind = oneOf(o.kind, ['wall', 'door', 'cracked', 'shelf', 'gate'] as const, 'wall');
		const b: Block = { id: str(o.id, 16, 'b'), x: X(o.x), y: Y(o.y, CEIL), w: W(o.w, 26), h: num(o.h, GRID, FLOOR - T + 200, 60), kind };
		if (kind === 'door') b.lock = LOCKS(o.lock);
		return b;
	});
	const lv: Level = {
		id: str(r.id, 32, newId()),
		name: str(r.name, 40, 'My level'),
		theme: oneOf(r.theme, MAKER_THEMES, 'warehouse'),
		w,
		hint: typeof r.hint === 'string' ? r.hint.slice(0, 140) : '',
		ground: mergeGround(ground),
		platforms: pts(r.platforms, (o) => ({ x: X(o.x), y: Y(o.y, 380), w: W(o.w, 160) })),
		blocks,
		crates: pts(r.crates, (o) => ({ x: X(o.x), y: oY(o.y) })),
		barrels: pts(r.barrels, (o) => ({ x: X(o.x), y: oY(o.y) })),
		lasers: pts(r.lasers, (o) => {
			const c = rec(o.cycle);
			const l: Level['lasers'][number] = { id: str(o.id, 16, 'l'), x: X(o.x), top: Y(o.top, CEIL), bottom: oY(o.bottom) };
			if (o.cycle) l.cycle = { on: num(c.on, 0.3, 10, 1.4), off: num(c.off, 0.3, 10, 1.2) };
			return l;
		}),
		switches: pts(r.switches, (o) => ({ id: str(o.id, 16, 's'), x: X(o.x), y: Y(o.y), opens: arr(o.opens).filter((s): s is string => typeof s === 'string').slice(0, 12) })),
		keys: pts(r.keys, (o) => ({ colour: oneOf(o.colour, KEY_COLOURS, 'red'), x: X(o.x), y: Y(o.y, FLOOR - 40) })),
		guns: pts(r.guns, (o) => ({ kind: oneOf(o.kind, GUN_KINDS, 'smg'), x: X(o.x), y: oY(o.y) })),
		burgers: pts(r.burgers, (o) => ({ x: X(o.x), y: oY(o.y) })),
		enemies: pts(r.enemies, (o): Spawn => {
			const s: Spawn = { kind: oneOf(o.kind, ENEMY_KINDS, 'random'), x: X(o.x) };
			const y = oY(o.y);
			if (y !== undefined) s.y = y;
			if (typeof o.zone === 'string' && o.zone.trim()) s.zone = o.zone.trim().slice(0, 12);
			return s;
		}),
		checkpoints: arr(r.checkpoints)
			.map((c) => (typeof c === 'number' ? X(c) : Array.isArray(c) ? ([X(c[0]), Y(c[1])] as [number, number]) : null))
			.filter((c): c is number | [number, number] => c !== null),
		start: X(r.start, 80),
		exit: X(r.exit, w - 90)
	};
	if (top !== undefined && top < 0) lv.top = top;
	const sY = oY(r.startY);
	const eY = oY(r.exitY);
	if (sY !== undefined && sY < FLOOR) lv.startY = sY;
	if (eY !== undefined && eY < FLOOR) lv.exitY = eY;
	const pads = pts(r.pads, (o) => ({ x: X(o.x), y: oY(o.y), power: optNum(o.power, 600, 2600) }));
	const spikes = pts(r.spikes, (o) => ({ x: X(o.x), w: W(o.w, 60), y: oY(o.y) }));
	const movers = pts(r.movers, (o) => ({ x: X(o.x), y: Y(o.y, 380), w: W(o.w, 120), dx: num(o.dx, -2000, 2000, 240), dy: num(o.dy, -1200, 1200, 0), period: num(o.period, 1, 20, 4) }));
	const belts = pts(r.belts, (o) => ({ x: X(o.x), y: oY(o.y), w: W(o.w, 200), speed: num(o.speed, -400, 400, 140) }));
	const crumbles = pts(r.crumbles, (o) => ({ x: X(o.x), y: Y(o.y, 380), w: W(o.w, 100) }));
	const crushers = pts(r.crushers, (o) => ({ x: X(o.x), w: W(o.w, 80), period: num(o.period, 1, 12, 3) }));
	if (pads.length) lv.pads = pads;
	if (spikes.length) lv.spikes = spikes;
	if (movers.length) lv.movers = movers;
	if (belts.length) lv.belts = belts;
	if (crumbles.length) lv.crumbles = crumbles;
	if (crushers.length) lv.crushers = crushers;
	return lv;
}

/** ground stretches sorted, joined where they touch or overlap */
export function mergeGround(g: [number, number][]): [number, number][] {
	const s = g.map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as [number, number]).sort((p, q) => p[0] - q[0]);
	const out: [number, number][] = [];
	for (const [a, b] of s) {
		const last = out[out.length - 1];
		if (last && a <= last[1]) last[1] = Math.max(last[1], b);
		else out.push([a, b]);
	}
	return out;
}

/** paint ground (solid) or dig a pit (not solid) between x0 and x1 */
export function paintGround(g: [number, number][], x0: number, x1: number, solid: boolean): [number, number][] {
	const a = Math.min(x0, x1);
	const b = Math.max(x0, x1);
	if (b - a < GRID) return g;
	if (solid) return mergeGround([...g, [a, b]]);
	const out: [number, number][] = [];
	for (const [p, q] of g) {
		if (q <= a || p >= b) out.push([p, q]);
		else {
			if (p < a) out.push([p, a]);
			if (q > b) out.push([b, q]);
		}
	}
	return out.filter(([p, q]) => q - p >= GRID);
}

/** is there ground under x (on the floor)? */
export const groundAt = (l: Level, x: number) => l.ground.some(([a, b]) => x >= a && x <= b);

/** the box a piece covers in the world (for picking, dragging and the outlines) */
export function boxOf(l: Level, ref: Ref): { x: number; y: number; w: number; h: number } | null {
	const L = l as unknown as Record<string, unknown[]>;
	if (ref.list === 'start') {
		const y = l.startY ?? FLOOR;
		return { x: l.start - 16, y: y - 70, w: 32, h: 70 };
	}
	if (ref.list === 'exit') {
		const y = l.exitY ?? FLOOR;
		return { x: l.exit - 30, y: y - 100, w: 60, h: 100 };
	}
	const it = L[ref.list]?.[ref.i] as Record<string, number> | number | [number, number] | undefined;
	if (it === undefined) return null;
	if (ref.list === 'checkpoints') {
		const [x, y] = typeof it === 'number' ? [it, FLOOR] : (it as [number, number]);
		return { x: x - 6, y: y - 80, w: 30, h: 80 };
	}
	const o = it as Record<string, number>;
	const y = o.y ?? FLOOR;
	switch (ref.list) {
		case 'platforms':
		case 'movers':
		case 'crumbles':
			return { x: o.x, y: o.y - 4, w: o.w, h: 18 };
		case 'belts':
			return { x: o.x, y: y - 14, w: o.w, h: 18 };
		case 'blocks':
			return { x: o.x, y: o.y, w: o.w, h: o.h };
		case 'crates':
			return { x: o.x, y: y - CRATE, w: CRATE, h: CRATE };
		case 'barrels':
			return { x: o.x - 15, y: y - 40, w: 30, h: 40 };
		case 'lasers':
			return { x: o.x - 8, y: o.top, w: 16, h: (o.bottom ?? FLOOR) - o.top };
		case 'switches':
			return { x: o.x - 14, y: y - 40, w: 28, h: 40 };
		case 'keys':
			return { x: o.x - 14, y: o.y - 14, w: 28, h: 28 };
		case 'guns':
			return { x: o.x - 22, y: y - 20, w: 44, h: 20 };
		case 'burgers':
			return { x: o.x - 13, y: y - 24, w: 26, h: 24 };
		case 'enemies':
			return { x: o.x - 16, y: y - 74, w: 32, h: 74 };
		case 'pads':
			return { x: o.x, y: y - 16, w: PAD_W, h: 16 };
		case 'spikes':
			return { x: o.x, y: y - 18, w: o.w, h: 18 };
		case 'crushers':
			return { x: o.x, y: FLOOR - 160, w: o.w, h: 160 };
	}
	return null;
}

const LISTS: ListName[] = ['enemies', 'keys', 'switches', 'guns', 'burgers', 'barrels', 'crates', 'pads', 'checkpoints', 'lasers', 'spikes', 'belts', 'crumbles', 'movers', 'platforms', 'crushers', 'blocks'];

/** what is under (x, y): the smallest thing first, start / exit on top of all */
export function pick(l: Level, x: number, y: number, slack = 6): Ref | null {
	const hit = (b: { x: number; y: number; w: number; h: number } | null) => !!b && x >= b.x - slack && x <= b.x + b.w + slack && y >= b.y - slack && y <= b.y + b.h + slack;
	if (hit(boxOf(l, { list: 'start', i: 0 }))) return { list: 'start', i: 0 };
	if (hit(boxOf(l, { list: 'exit', i: 0 }))) return { list: 'exit', i: 0 };
	let best: Ref | null = null;
	let area = Infinity;
	for (const list of LISTS) {
		const n = ((l as unknown as Record<string, unknown[]>)[list] ?? []).length;
		for (let i = 0; i < n; i++) {
			const b = boxOf(l, { list, i });
			if (!hit(b)) continue;
			const a = b!.w * b!.h;
			if (a < area) {
				area = a;
				best = { list, i };
			}
		}
	}
	return best;
}

const clone = (l: Level): Level => JSON.parse(JSON.stringify(l));

/** take a piece away (start / exit can't be taken away; a removed door is taken off switches' lists too) */
export function remove(l: Level, ref: Ref): Level {
	if (ref.list === 'start' || ref.list === 'exit') return l;
	const n = clone(l);
	const list = (n as unknown as Record<string, unknown[]>)[ref.list];
	if (!list?.[ref.i]) return l;
	const [gone] = list.splice(ref.i, 1) as [{ id?: string }];
	if (gone?.id && (ref.list === 'blocks' || ref.list === 'lasers')) for (const s of n.switches) s.opens = s.opens.filter((id) => id !== gone.id);
	if (ref.list === 'switches' && gone?.id) for (const b of n.blocks) if (b.lock && 'sw' in b.lock && b.lock.sw === gone.id) b.lock = { kill: 'a' };
	return n;
}

/** move a piece by (dx, dy), snapped; things stay inside the world */
export function move(l: Level, ref: Ref, dx: number, dy: number): Level {
	const n = clone(l);
	const T = (n.top ?? 0) - 200;
	const X = (v: number) => clamp(snap(v + dx), 0, n.w);
	const Y = (v: number) => clamp(snap(v + dy), T, FLOOR);
	if (ref.list === 'start') {
		n.start = X(n.start);
		const y = Y(n.startY ?? FLOOR);
		if (y < FLOOR) n.startY = y;
		else delete n.startY;
		return n;
	}
	if (ref.list === 'exit') {
		n.exit = X(n.exit);
		const y = Y(n.exitY ?? FLOOR);
		if (y < FLOOR) n.exitY = y;
		else delete n.exitY;
		return n;
	}
	const list = (n as unknown as Record<string, unknown[]>)[ref.list];
	const it = list?.[ref.i];
	if (it === undefined) return l;
	if (ref.list === 'checkpoints') {
		list[ref.i] = typeof it === 'number' ? X(it) : [X((it as number[])[0]), Y((it as number[])[1])];
		return n;
	}
	const o = it as Record<string, number | undefined>;
	o.x = X(o.x ?? 0);
	if (ref.list === 'lasers') {
		const h = (o.bottom ?? FLOOR) - (o.top ?? CEIL);
		o.top = Y(o.top ?? CEIL);
		if (o.bottom !== undefined || o.top + h < FLOOR) o.bottom = Math.min(FLOOR, o.top + h);
		return n;
	}
	if (ref.list === 'crushers') return n;
	if (o.y !== undefined || dy !== 0) {
		const y = Y(o.y ?? FLOOR);
		// the "default = on the floor" pieces keep no y when they are put back on the floor
		const floorish = ['crates', 'barrels', 'guns', 'burgers', 'enemies', 'pads', 'spikes', 'belts'].includes(ref.list);
		if (floorish && y >= FLOOR) delete o.y;
		else o.y = y;
	}
	return n;
}

/** the next free id with a prefix ("d1", "d2", …) among blocks, lasers and switches */
export function freeId(l: Level, prefix: string): string {
	const used = new Set([...l.blocks.map((b) => b.id), ...l.lasers.map((x) => x.id), ...l.switches.map((s) => s.id)]);
	for (let i = 1; ; i++) if (!used.has(`${prefix}${i}`)) return `${prefix}${i}`;
}

/** the top of whatever you'd stand on at x, at or under y (a platform / belt / crumble or the floor); null = a pit */
export function surfaceUnder(l: Level, x: number, y: number): number | null {
	// a click inside a wall: on top of it
	for (const b of l.blocks) if (b.kind === 'wall' && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.y;
	let best: number | null = groundAt(l, x) ? FLOOR : null;
	const tops = [...l.platforms, ...(l.crumbles ?? []), ...(l.movers ?? []), ...(l.belts ?? []).map((b) => ({ ...b, y: b.y ?? FLOOR }))];
	for (const p of tops) if (x >= p.x && x <= p.x + p.w && p.y >= y - 4 && (best === null || p.y < best)) best = p.y;
	for (const b of l.blocks) if (b.kind === 'wall' && x >= b.x && x <= b.x + b.w && b.y >= y - 4 && (best === null || b.y < best)) best = b.y;
	return best;
}

/**
 * Put a piece down with a tool at (x, y) (or drawn from x0,y0 to x1,y1 for the drag tools). Point pieces land on
 * the surface under the click, like dropping them. Returns the new level and the new piece (to select it).
 */
export function place(l: Level, tool: Tool, b: Brush, x0: number, y0: number, x1 = x0, y1 = y0): { l: Level; ref: Ref | null } {
	const n = clone(l);
	const T = (n.top ?? 0) - 200;
	const sx = clamp(snap(Math.min(x0, x1)), 0, n.w);
	const ex = clamp(snap(Math.max(x0, x1)), 0, n.w);
	const x = clamp(snap(x0), 0, n.w);
	const yy = clamp(snap(y0), T, FLOOR);
	const land = surfaceUnder(n, x, yy) ?? FLOOR;
	const onY = (y: number) => (y >= FLOOR ? undefined : y);
	const w = Math.max(GRID * 4, ex - sx);
	const push = <K extends ListName>(list: K, item: unknown): Ref => {
		const a = ((n as unknown as Record<string, unknown[]>)[list] ??= []);
		a.push(item);
		return { list, i: a.length - 1 };
	};
	let ref: Ref | null = null;
	switch (tool) {
		case 'ground':
		case 'pit':
			n.ground = paintGround(n.ground, sx, ex, tool === 'ground');
			break;
		case 'platform':
			ref = push('platforms', { x: sx, y: Math.min(FLOOR - 40, yy), w });
			break;
		case 'crumble':
			ref = push('crumbles', { x: sx, y: Math.min(FLOOR - 40, yy), w });
			break;
		case 'mover':
			ref = push('movers', { x: sx, y: Math.min(FLOOR - 40, yy), w, dx: 240, dy: 0, period: 4 });
			break;
		case 'belt': {
			const by = yy >= FLOOR - 30 ? undefined : yy;
			ref = push('belts', { x: sx, w, speed: b.beltSpeed, ...(by === undefined ? {} : { y: by }) });
			break;
		}
		case 'wall': {
			const top = clamp(snap(Math.min(y0, y1)), T, FLOOR - GRID * 2);
			const bot = clamp(snap(Math.max(y0, y1)), top + GRID * 2, FLOOR);
			ref = push('blocks', { id: freeId(n, 'w'), x: sx, y: top, w: Math.max(GRID * 2, ex - sx), h: bot - top, kind: 'wall' });
			break;
		}
		case 'door': {
			const lock: Block['lock'] =
				b.lock === 'key' ? { key: b.key } : b.lock === 'switch' ? { sw: n.switches[n.switches.length - 1]?.id ?? 's1' } : b.lock === 'kill' ? { kill: b.zone || 'a' } : undefined;
			const d: Block = { id: freeId(n, 'd'), x, y: CEIL, w: 22, h: FLOOR - CEIL, kind: 'door' };
			if (lock) d.lock = lock;
			ref = push('blocks', d);
			// a switch door: the last switch opens it
			if (b.lock === 'switch' && n.switches.length) n.switches[n.switches.length - 1].opens.push(d.id);
			break;
		}
		case 'cracked':
			ref = push('blocks', { id: freeId(n, 'c'), x, y: CEIL, w: 34, h: FLOOR - CEIL, kind: 'cracked' });
			break;
		case 'gate':
			ref = push('blocks', { id: freeId(n, 'x'), x, y: CEIL, w: 30, h: FLOOR - CEIL, kind: 'gate' });
			break;
		case 'key':
			ref = push('keys', { colour: b.key, x, y: Math.min(yy, land - 30) });
			break;
		case 'switch':
			ref = push('switches', { id: freeId(n, 's'), x, y: land, opens: [] });
			break;
		case 'laser': {
			const l2: Level['lasers'][number] = { id: freeId(n, 'l'), x, top: CEIL };
			if (b.laserBlink) l2.cycle = { on: 1.4, off: 1.2 };
			ref = push('lasers', l2);
			break;
		}
		case 'enemy': {
			const s: Spawn = { kind: b.enemy, x };
			if (land < FLOOR) s.y = land;
			if (b.zone) s.zone = b.zone;
			ref = push('enemies', s);
			break;
		}
		case 'gun':
			ref = push('guns', { kind: b.gun, x, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'burger':
			ref = push('burgers', { x, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'crate':
			ref = push('crates', { x: x - CRATE / 2, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'barrel':
			ref = push('barrels', { x, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'pad':
			ref = push('pads', { x: x - PAD_W / 2, power: b.padPower, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'spikes':
			ref = push('spikes', { x: sx, w, ...(onY(land) === undefined ? {} : { y: land }) });
			break;
		case 'crusher':
			ref = push('crushers', { x: sx, w: Math.min(w, 200), period: 3 });
			break;
		case 'checkpoint':
			ref = push('checkpoints', land < FLOOR ? [x, land] : x);
			break;
		case 'start':
			n.start = x;
			if (land < FLOOR) n.startY = land;
			else delete n.startY;
			ref = { list: 'start', i: 0 };
			break;
		case 'exit':
			n.exit = x;
			if (land < FLOOR) n.exitY = land;
			else delete n.exitY;
			ref = { list: 'exit', i: 0 };
			break;
		default:
			return { l, ref: null };
	}
	return { l: n, ref };
}

/** the level's width changed: everything past the new edge is pulled back inside */
export function resize(l: Level, w: number): Level {
	const nw = clamp(snap(w), MIN_W, MAX_W);
	const n = clone(l);
	const grow = nw > n.w;
	const oldW = n.w;
	n.w = nw;
	// growing: the last ground stretch that reached the old edge reaches the new one
	if (grow) n.ground = n.ground.map(([a, b]) => (b >= oldW - 1 ? [a, nw] : [a, b]));
	if (grow && n.exit >= oldW - 200) n.exit = nw - 90;
	return cleanLevel(n) ?? l;
}

export type Problem = 'noGroundStart' | 'exitBeforeStart' | 'noGroundExit' | 'switchOpensNothing' | 'keyNoDoor' | 'doorNoKey' | 'zoneEmpty' | 'tooClose';

/** what keeps a made level from being fair to play (shown on the board; it can still be test-played) */
export function problems(l: Level): { p: Problem; arg?: string }[] {
	const out: { p: Problem; arg?: string }[] = [];
	if (l.startY === undefined && !groundAt(l, l.start)) out.push({ p: 'noGroundStart' });
	if (l.exitY === undefined && !groundAt(l, l.exit)) out.push({ p: 'noGroundExit' });
	if (l.exit <= l.start) out.push({ p: 'exitBeforeStart' });
	else if (l.exit - l.start < 300) out.push({ p: 'tooClose' });
	for (const s of l.switches) if (!s.opens.length) out.push({ p: 'switchOpensNothing', arg: s.id });
	const doorKeys = new Set(l.blocks.flatMap((b) => (b.lock && 'key' in b.lock ? [b.lock.key] : [])));
	const keyCols = new Set(l.keys.map((k) => k.colour));
	for (const c of keyCols) if (!doorKeys.has(c)) out.push({ p: 'keyNoDoor', arg: c });
	for (const c of doorKeys) if (!keyCols.has(c)) out.push({ p: 'doorNoKey', arg: c });
	const zones = new Set(l.enemies.map((e) => e.zone).filter(Boolean));
	for (const b of l.blocks) if (b.lock && 'kill' in b.lock && !zones.has(b.lock.kill)) out.push({ p: 'zoneEmpty', arg: b.lock.kill });
	return out;
}

/** the level ready for the engine: the doors whose switch is gone fall back to "kill everyone in area a" */
export function playable(l: Level): Level {
	const n = cleanLevel(l) ?? blankLevel(l.id, l.name);
	const sw = new Set(n.switches.map((s) => s.id));
	for (const b of n.blocks) if (b.lock && 'sw' in b.lock && !sw.has(b.lock.sw)) b.lock = { kill: 'a' };
	if (!n.hint) n.hint = 'Made in the War room.';
	return n;
}

// ---------- storage ----------
export interface MadeEntry {
	/** ms since 1970: the last change */
	at: number;
	/** test runs: fastest clear in seconds (0 = never cleared) */
	best: number;
	level: Level;
}
export interface MadeSave {
	v: 1;
	list: MadeEntry[];
}

export function parseMade(raw: string | null): MadeSave {
	if (!raw) return { v: 1, list: [] };
	try {
		const s = rec(JSON.parse(raw));
		const list = arr(s.list)
			.map((e) => {
				const o = rec(e);
				const level = cleanLevel(o.level);
				return level ? { at: num(o.at, 0, 9e15, 0), best: typeof o.best === 'number' && o.best > 0 ? Math.min(o.best, 99999) : 0, level } : null;
			})
			.filter((e): e is MadeEntry => e !== null);
		// one entry per id (the newest wins)
		const seen = new Set<string>();
		const out = list.sort((a, b) => b.at - a.at).filter((e) => (seen.has(e.level.id) ? false : (seen.add(e.level.id), true)));
		return { v: 1, list: out.slice(0, MAX_LEVELS) };
	} catch {
		return { v: 1, list: [] };
	}
}

/** keep a level (newest first); the old entry's best time stays unless the level changed */
export function upsert(s: MadeSave, l: Level, now = Date.now()): MadeSave {
	const old = s.list.find((e) => e.level.id === l.id);
	const same = old && JSON.stringify(old.level) === JSON.stringify(l);
	const entry: MadeEntry = { at: now, best: same ? old.best : 0, level: l };
	return { v: 1, list: [entry, ...s.list.filter((e) => e.level.id !== l.id)].slice(0, MAX_LEVELS) };
}

export function dropMade(s: MadeSave, id: string): MadeSave {
	return { v: 1, list: s.list.filter((e) => e.level.id !== id) };
}

export function setBest(s: MadeSave, id: string, time: number): MadeSave {
	return { v: 1, list: s.list.map((e) => (e.level.id === id && time > 0 && (!e.best || time < e.best) ? { ...e, best: Math.round(time * 100) / 100 } : e)) };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function readMade(store: Store | null): MadeSave {
	try {
		return parseMade(store?.getItem(MADE_KEY) ?? null);
	} catch {
		return { v: 1, list: [] };
	}
}
export function writeMade(store: Store | null, s: MadeSave): boolean {
	try {
		store?.setItem(MADE_KEY, JSON.stringify(s));
		return !!store;
	} catch {
		return false;
	}
}

// ---------- "Send to Claude": the file ----------
export interface LevelFile {
	kind: 'abscars-madness-level';
	v: 1;
	/** when it was saved */
	at: string;
	/** a plain note for the Claude session that picks it up */
	note: string;
	level: Level;
}

export function levelFile(l: Level, now = new Date()): LevelFile {
	return {
		kind: 'abscars-madness-level',
		v: 1,
		at: now.toISOString(),
		note: 'Made by Abscar in the Level maker (War room). Add it to levels.ts as a real level (a DIFFICULTY entry, its GPT pictures) and keep the layout as drawn.',
		level: playable(l)
	};
}

export function readLevelFile(text: string): Level | null {
	try {
		const f = rec(JSON.parse(text));
		const l = cleanLevel(f.kind === 'abscars-madness-level' ? f.level : f);
		return l;
	} catch {
		return null;
	}
}

/** a safe file name: "Bana - Name.json" */
export function fileName(l: Level): string {
	const n = l.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'My level';
	return `Bana - ${n}.json`;
}
