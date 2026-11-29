/**
 * Abscars Madness: rooms behind the gates (2026-11-29, the user: "alla ställen du bara satt en barriär … gör det
 * istället som att det känns som att man går in i ett nytt rum varje gång … då kanske man kommer upp högst upp åt
 * höger på skärmen och man ska gå åt vänster eller man ska neråt … variera den spelstilen så mycket som möjligt,
 * nästan ha en randomness aspekt till det").
 *
 * A level's `gate` blocks (levels.ts) are solid walls with a glowing doorway. Walking into one takes you into a room:
 * a closed space of its own with its own way through (drop down a shaft, climb to the top, go back the other way,
 * an S-bend, an arena you drop into …). Clear it and its EXIT takes you out on the far side of the gate.
 * Which room sits behind which gate is picked at random every time you play (no repeats in a level), and half of
 * them come mirrored, so "enter top right, go left" can just as well be "enter top left, go right".
 *
 * Pure: `withRooms(level, seed)` returns a copy of the level with every room laid out to the right of it (beyond
 * the level's width, walled in, out of the camera's reach) plus where each room is. The engine handles the walking
 * in and out and keeps the camera inside the room you're in. Room ids never matter to saves (picked per run).
 */
import type { EnemyKind } from './engine.ts';
import type { GunKind } from './guns.ts';
import { CEIL, FLOOR, type Level, type Spawn } from './levels.ts';

type P = { x: number; y: number; w: number };
export interface RoomTemplate {
	id: string;
	name: string;
	w: number;
	/** the room's top edge (negative = a tall room; the ceiling otherwise) */
	top: number;
	/** where you come in / where the exit door stands (x, the surface you stand on) */
	entry: [number, number];
	exit: [number, number];
	platforms: P[];
	/** low walls / cover (x, height) on the floor */
	cover?: [number, number][];
	enemies: { kind: EnemyKind; x: number; y?: number; gun?: GunKind | 'none' }[];
	burgers?: [number, number?][];
	guns?: [GunKind, number, number?][];
	barrels?: number[];
	crates?: number[];
	/** a cracked wall (x) that needs a blast */
	cracked?: number[];
	lasers?: { x: number; top: number }[];
	/** a switch for every laser (shoot it or press E) */
	switches?: [number, number][];
	spikes?: [number, number][];
}

const p = (x: number, y: number, w: number): P => ({ x, y, w });

/**
 * The pool. Rules (scripts/madness-rooms.test.js): a chapter-1 jump (140 up, 190 across) gets you from the entry to
 * the exit, everyone stands on something, the room is at least one screen wide.
 */
export const ROOMS: RoomTemplate[] = [
	{
		// come in high on the right, zigzag down the shaft, out at the bottom left
		id: 'drop',
		name: 'The Drop',
		w: 760,
		top: -300,
		entry: [680, -200],
		exit: [70, FLOOR],
		platforms: [p(590, -200, 170), p(350, -90, 170), p(560, 30, 150), p(300, 150, 170), p(80, 260, 170), p(330, 380, 150)],
		enemies: [
			{ kind: 'sweat', x: 420, y: -90 },
			{ kind: 'camper', x: 620, y: 30 },
			{ kind: 'random', x: 370, y: 150 },
			{ kind: 'shotty', x: 500 },
			{ kind: 'random', x: 250 }
		],
		burgers: [[150, 260]]
	},
	{
		// come in at the bottom left, climb the ledges, out at the top right
		id: 'climb',
		name: 'The Climb',
		w: 760,
		top: -280,
		entry: [70, FLOOR],
		exit: [690, -60],
		platforms: [p(200, 380, 140), p(420, 270, 140), p(220, 160, 140), p(430, 50, 140), p(600, -60, 160)],
		enemies: [
			{ kind: 'random', x: 500 },
			{ kind: 'sweat', x: 490, y: 270 },
			{ kind: 'random', x: 280, y: 160 },
			{ kind: 'camper', x: 500, y: 50 },
			{ kind: 'shotty', x: 640, y: -60 }
		],
		guns: [['smg', 260, 380]]
	},
	{
		// in on the right, fight back the other way past cover, out on the left
		id: 'backhall',
		name: 'Back Hall',
		w: 1000,
		top: CEIL,
		entry: [930, FLOOR],
		exit: [70, FLOOR],
		platforms: [p(380, 360, 240)],
		cover: [[720, 50], [520, 50], [250, 50]],
		enemies: [
			{ kind: 'random', x: 640 },
			{ kind: 'shotty', x: 430 },
			{ kind: 'sweat', x: 480, y: 360 },
			{ kind: 'random', x: 330 },
			{ kind: 'sweat', x: 160 }
		],
		burgers: [[600]]
	},
	{
		// in on a walkway at the top left, run to its end, drop, come back along the floor, out under where you came in
		id: 'switchback',
		name: 'Switchback',
		w: 900,
		top: -40,
		entry: [70, 250],
		exit: [80, FLOOR],
		platforms: [p(20, 250, 640)],
		enemies: [
			{ kind: 'random', x: 380, y: 250 },
			{ kind: 'sweat', x: 560, y: 250 },
			{ kind: 'shotty', x: 760 },
			{ kind: 'random', x: 450 },
			{ kind: 'camper', x: 230 }
		],
		guns: [['shotgun', 800]],
		burgers: [[620, 250]]
	},
	{
		// drop in from the middle of the ceiling into a pit full of them; out on the right
		id: 'pit',
		name: 'The Pit',
		w: 900,
		top: -200,
		entry: [450, -120],
		exit: [840, FLOOR],
		platforms: [p(380, -120, 140), p(80, 350, 160), p(660, 350, 160), p(370, 230, 160)],
		barrels: [250, 620],
		enemies: [
			{ kind: 'shotty', x: 300 },
			{ kind: 'random', x: 560 },
			{ kind: 'sweat', x: 150, y: 350 },
			{ kind: 'sweat', x: 740, y: 350 },
			{ kind: 'camper', x: 450, y: 230 },
			{ kind: 'random', x: 760 }
		],
		burgers: [[450, 230]]
	},
	{
		// in on the right, a cracked wall in the way: the barrel in front of it does the job
		id: 'blast',
		name: 'Blast Room',
		w: 900,
		top: CEIL,
		entry: [830, FLOOR],
		exit: [70, FLOOR],
		platforms: [p(560, 370, 180)],
		cracked: [300],
		barrels: [360],
		enemies: [
			{ kind: 'random', x: 600 },
			{ kind: 'sweat', x: 650, y: 370 },
			{ kind: 'shotty', x: 180 },
			{ kind: 'random', x: 120 }
		],
		guns: [['launcher', 700]]
	},
	{
		// in high on the right shelf, hop the shelves down and up again, out high on the left
		id: 'stockroom',
		name: 'Stockroom',
		w: 1000,
		top: -160,
		entry: [910, 120],
		exit: [70, 120],
		platforms: [p(840, 120, 160), p(620, 200, 140), p(400, 280, 140), p(500, 400, 120), p(180, 200, 140), p(20, 120, 140)],
		spikes: [[260, 120]],
		enemies: [
			{ kind: 'sweat', x: 680, y: 200 },
			{ kind: 'random', x: 700 },
			{ kind: 'shotty', x: 450 },
			{ kind: 'camper', x: 230, y: 200 },
			{ kind: 'random', x: 80, y: 120 }
		],
		burgers: [[460, 280]]
	},
	{
		// a laser across the room: shoot the switch on the wall, then through
		id: 'laserhall',
		name: 'Laser Hall',
		w: 900,
		top: CEIL,
		entry: [70, FLOOR],
		exit: [840, FLOOR],
		platforms: [p(300, 370, 160)],
		lasers: [{ x: 600, top: CEIL }],
		switches: [[420, 300]],
		enemies: [
			{ kind: 'random', x: 330 },
			{ kind: 'sweat', x: 380, y: 370 },
			{ kind: 'shotty', x: 720 },
			{ kind: 'camper', x: 800 }
		],
		crates: [180]
	}
];

/** the walls round a room and the empty strip between rooms */
export const ROOM_WALL = 30;
export const ROOM_GAP = 500;

export interface PlacedRoom {
	/** the gate it sits behind */
	gate: string;
	template: string;
	name: string;
	mirrored: boolean;
	/** world x of the room's inside, its width, its top */
	x0: number;
	x1: number;
	top: number;
	entry: { x: number; y: number };
	exit: { x: number; y: number };
	/** where you come out in the level (just past the gate) */
	out: { x: number; y: number };
	/** its enemies' zone (the exit opens once they're all down) */
	zone: string;
}

function seeded(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** a room flipped left ↔ right */
export function mirror(t: RoomTemplate): RoomTemplate {
	const W = t.w;
	const fx = (x: number) => W - x;
	return {
		...t,
		entry: [fx(t.entry[0]), t.entry[1]],
		exit: [fx(t.exit[0]), t.exit[1]],
		platforms: t.platforms.map((q) => p(W - q.x - q.w, q.y, q.w)),
		cover: t.cover?.map(([x, h]) => [W - x - 26, h]),
		enemies: t.enemies.map((e) => ({ ...e, x: fx(e.x) })),
		burgers: t.burgers?.map(([x, y]) => [fx(x), y]),
		guns: t.guns?.map(([k, x, y]) => [k, fx(x), y]),
		barrels: t.barrels?.map(fx),
		crates: t.crates?.map((x) => W - x - 44),
		cracked: t.cracked?.map((x) => W - x - 34),
		lasers: t.lasers?.map((l) => ({ ...l, x: fx(l.x) })),
		switches: t.switches?.map(([x, y]) => [fx(x), y]),
		spikes: t.spikes?.map(([x, w]) => [W - x - w, w])
	};
}

/** which room (and which way round) goes behind each gate this run: no room twice in a level */
export function pickRooms(gates: number, seed: number) {
	const r = seeded(seed ^ 0x2c1b3c6d);
	const pool = ROOMS.map((_, i) => i);
	const out: { i: number; mirrored: boolean }[] = [];
	for (let g = 0; g < gates; g++) {
		if (!pool.length) pool.push(...ROOMS.map((_, i) => i));
		const k = Math.floor(r() * pool.length);
		out.push({ i: pool.splice(k, 1)[0], mirrored: r() < 0.5 });
	}
	return out;
}

/** the level with its rooms laid out to the right of it; levels without gates come back as they are */
export function withRooms(L: Level, seed: number): { level: Level; rooms: PlacedRoom[] } {
	const gates = L.blocks.filter((b) => b.kind === 'gate');
	if (!gates.length) return { level: L, rooms: [] };
	const picks = pickRooms(gates.length, seed);
	const lv: Level = {
		...L,
		ground: [...L.ground],
		platforms: [...L.platforms],
		blocks: [...L.blocks],
		crates: [...L.crates],
		barrels: [...L.barrels],
		lasers: [...L.lasers],
		switches: [...L.switches],
		guns: [...L.guns],
		burgers: [...L.burgers],
		enemies: [...L.enemies],
		spikes: [...(L.spikes ?? [])]
	};
	const rooms: PlacedRoom[] = [];
	let x = L.w + ROOM_GAP;
	let top = L.top ?? 0;
	gates.forEach((gate, gi) => {
		const base = ROOMS[picks[gi].i];
		const t = picks[gi].mirrored ? mirror(base) : base;
		const ox = x + ROOM_WALL;
		const id = (s: string) => `r${gi}-${s}`;
		const zone = id('zone');
		const roomTop = Math.min(CEIL, t.top);
		top = Math.min(top, roomTop - 20);
		lv.ground.push([ox - ROOM_WALL, ox + t.w + ROOM_WALL]);
		// walls on both sides, ceiling to floor
		const wallH = FLOOR - (roomTop - 40);
		lv.blocks.push({ id: id('wl'), x: ox - ROOM_WALL, y: roomTop - 40, w: ROOM_WALL, h: wallH, kind: 'wall' });
		lv.blocks.push({ id: id('wr'), x: ox + t.w, y: roomTop - 40, w: ROOM_WALL, h: wallH, kind: 'wall' });
		for (const q of t.platforms) lv.platforms.push({ x: ox + q.x, y: q.y, w: q.w });
		for (const [cx, h] of t.cover ?? []) lv.blocks.push({ id: id(`c${cx}`), x: ox + cx, y: FLOOR - h, w: 26, h, kind: 'wall' });
		for (const cx of t.cracked ?? []) lv.blocks.push({ id: id(`k${cx}`), x: ox + cx, y: CEIL, w: 34, h: FLOOR - CEIL, kind: 'cracked' });
		for (const e of t.enemies) lv.enemies.push({ kind: e.kind, x: ox + e.x, y: e.y, zone, gun: e.gun } satisfies Spawn);
		for (const [bx, by] of t.burgers ?? []) lv.burgers.push({ x: ox + bx, y: by });
		for (const [k, gx, gy] of t.guns ?? []) lv.guns.push({ kind: k, x: ox + gx, y: gy });
		for (const bx of t.barrels ?? []) lv.barrels.push({ x: ox + bx });
		for (const cx of t.crates ?? []) lv.crates.push({ x: ox + cx });
		(t.lasers ?? []).forEach((l, i) => lv.lasers.push({ id: id(`l${i}`), x: ox + l.x, top: l.top }));
		(t.switches ?? []).forEach(([sx, sy], i) => lv.switches.push({ id: id(`s${i}`), x: ox + sx, y: sy, opens: [id(`l${i}`)] }));
		for (const [sx, w] of t.spikes ?? []) lv.spikes!.push({ x: ox + sx, w });
		rooms.push({
			gate: gate.id,
			template: t.id,
			name: t.name,
			mirrored: picks[gi].mirrored,
			x0: ox,
			x1: ox + t.w,
			top: roomTop - 30,
			entry: { x: ox + t.entry[0], y: t.entry[1] },
			exit: { x: ox + t.exit[0], y: t.exit[1] },
			out: { x: gate.x + gate.w + 40, y: FLOOR },
			zone
		});
		x = ox + t.w + ROOM_WALL + ROOM_GAP;
	});
	lv.w = x;
	lv.top = top;
	return { level: lv, rooms };
}

