/**
 * Abscars Madness: MOVES, the Posing studio's animations (2026-12-09, the user: "kan vi inte ha som en playmodel som är
 * movable, som har flyttbara limbs … jag själv hade kanske kunnat sitta och göra stop motion animationer").
 *
 * The figures are already loose part pictures on a skeleton (painter.ts, figPic.ts), so a new movement needs no new
 * pictures: a MOVE is a list of FRAMES (poses), and the game eases from one to the next. A frame says where the two
 * fists and the two feet are, how far the body sinks, how much it tips round the hip, the head's nod, and which way
 * each elbow / knee bends. `toPose` turns a frame into the painter's own Pose, so any figure on the same skeleton
 * (every operator, every enemy) can play any move.
 *
 * Coordinates are the painter's (Pose.strike): feet on the floor at y 0, up is negative, +x is forward. The fists live
 * in the body's own tipped frame (they follow the body when it leans), the feet in floor coordinates.
 *
 * Saved per device under `mw4-camo-grind:madness-moves` as `{ v: 1, moves: Move[] }` (in the game's save file too,
 * saveGame.ts MADNESS_KEYS). Move ids (`mv-…`) are STORED: never rename one. Numbers are clamped, never dropped.
 * The studio itself is MadnessPoseStudio.svelte; cutscenes will play these moves later (not built yet).
 */
import type { Pose } from './painter.ts';

export type P2 = [number, number];
export type Limb = 'hf' | 'hb' | 'ff' | 'fb';
export const LIMBS: readonly Limb[] = ['hf', 'hb', 'ff', 'fb'];

export interface Frame {
	/** how long it takes to get INTO this pose from the one before (ms). The first frame's time is the way back from
	 *  the last frame when the move loops, and is not used otherwise. */
	ms: number;
	/** front / back fist (the body's tipped frame) */
	hf: P2;
	hb: P2;
	/** front / back foot (floor coordinates; y 0 = standing on the floor) */
	ff: P2;
	fb: P2;
	/** how far the body sinks (px; negative = up on the toes / off the floor) */
	drop: number;
	/** the body's tip round the hip (radians, + = forward) */
	lean: number;
	/** the head's nod (radians, + = chin down) */
	nod: number;
	/** which way each elbow / knee bends */
	bend: Record<Limb, 1 | -1>;
	/**
	 * THE WHOLE BODY (2026-12-09, the user: "jag vill kunna göra volter … jag kunde inte rotera gubben helt runt om"):
	 * `turn` = the whole figure turned round its middle (radians, + = a forward roll; 2π = once round, and it is NOT
	 * wrapped: from 0 to 2π between two frames is a whole flip), `dx` / `dy` = how far the whole figure has moved from
	 * its spot (px; dx + = forward, dy negative = up in the air). 0 / left out = standing on the spot as before.
	 */
	turn?: number;
	dx?: number;
	dy?: number;
}

export interface Move {
	/** STORED: `mv-…`, never renamed */
	id: string;
	name: string;
	/** plays round and round (a wave, a dance) instead of ending on its last pose */
	loop: boolean;
	frames: Frame[];
	/** a thing in the front fist (a hook for later: phone, holk, kebab bag); the studio keeps it, nothing draws it yet */
	prop?: string;
	/** one of the game's own moves (a copy is made when you change it) */
	built?: boolean;
	/** fields a newer game wrote: kept */
	more?: Record<string, unknown>;
}

export interface MovesSave {
	v: 1;
	moves: Move[];
	more?: Record<string, unknown>;
}

export const MOVES_KEY = 'mw4-camo-grind:madness-moves';
export const MAX_FRAMES = 60;
export const MAX_MOVES = 200;
export const MS_MIN = 60;
export const MS_MAX = 5000;
export const LIMITS = { x: 70, up: -110, down: 30, dropMin: -30, dropMax: 44, lean: 1.6, nod: 0.9, turn: Math.PI * 8, dx: 600, dyUp: -400, dyDown: 40 } as const;
/** the point the whole figure turns round: this far above its feet (painter units) */
export const TURN_MID = 45;

/** standing relaxed, arms by the sides: every new move starts here */
export const REST: Frame = {
	ms: 400,
	hf: [7.5, -41.5],
	hb: [-6, -41.5],
	ff: [6, 0],
	fb: [-6, 0],
	drop: 0,
	lean: 0,
	nod: 0,
	bend: { hf: 1, hb: 1, ff: -1, fb: -1 }
};

const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
const r2 = (n: number) => Math.round(n * 100) / 100;
function pt(v: unknown, dflt: P2): P2 {
	const a = Array.isArray(v) ? v : [];
	return [r2(num(a[0], -LIMITS.x, LIMITS.x, dflt[0])), r2(num(a[1], LIMITS.up, LIMITS.down, dflt[1]))];
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** a frame from anything: missing or wild numbers become the rest pose's / the nearest limit */
export function cleanFrame(v: unknown): Frame {
	const o = isObj(v) ? v : {};
	const b = isObj(o.bend) ? o.bend : {};
	const side = (k: Limb): 1 | -1 => (b[k] === 1 || b[k] === -1 ? b[k] : REST.bend[k]);
	const root: Pick<Frame, 'turn' | 'dx' | 'dy'> = {};
	const turn = Math.round(num(o.turn, -LIMITS.turn, LIMITS.turn, 0) * 1000) / 1000;
	const dx = r2(num(o.dx, -LIMITS.dx, LIMITS.dx, 0)), dy = r2(num(o.dy, LIMITS.dyUp, LIMITS.dyDown, 0));
	if (turn) root.turn = turn;
	if (dx) root.dx = dx;
	if (dy) root.dy = dy;
	return {
		...root,
		ms: Math.round(num(o.ms, MS_MIN, MS_MAX, REST.ms)),
		hf: pt(o.hf, REST.hf),
		hb: pt(o.hb, REST.hb),
		ff: pt(o.ff, REST.ff),
		fb: pt(o.fb, REST.fb),
		drop: r2(num(o.drop, LIMITS.dropMin, LIMITS.dropMax, 0)),
		lean: r2(num(o.lean, -LIMITS.lean, LIMITS.lean, 0)),
		nod: r2(num(o.nod, -LIMITS.nod, LIMITS.nod, 0)),
		bend: { hf: side('hf'), hb: side('hb'), ff: side('ff'), fb: side('fb') }
	};
}

const ID_OK = /^mv-[a-z0-9-]{1,40}$/;
const KNOWN = new Set(['id', 'name', 'loop', 'frames', 'prop', 'built', 'more']);
/** a move from anything, or null when it has no usable id (a move always has at least one frame) */
export function cleanMove(v: unknown): Move | null {
	if (!isObj(v) || typeof v.id !== 'string' || !ID_OK.test(v.id)) return null;
	const frames = (Array.isArray(v.frames) ? v.frames : []).slice(0, MAX_FRAMES).map(cleanFrame);
	if (!frames.length) frames.push(cleanFrame(REST));
	const m: Move = {
		id: v.id,
		name: (typeof v.name === 'string' ? v.name : '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Move',
		loop: v.loop === true,
		frames
	};
	if (typeof v.prop === 'string' && v.prop) m.prop = v.prop.slice(0, 40);
	const more: Record<string, unknown> = isObj(v.more) ? { ...v.more } : {};
	for (const k of Object.keys(v)) if (!KNOWN.has(k)) more[k] = v[k];
	if (Object.keys(more).length) m.more = more;
	return m;
}

export function newMoveId(taken: Iterable<string> = []): string {
	const used = new Set(taken);
	for (;;) {
		const id = `mv-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
		if (!used.has(id)) return id;
	}
}
export function blankMove(taken: Iterable<string> = [], name = 'New move'): Move {
	return { id: newMoveId(taken), name, loop: false, frames: [cleanFrame(REST)] };
}
export const copyFrame = (f: Frame): Frame => cleanFrame(JSON.parse(JSON.stringify(f)));
export function copyMove(m: Move, taken: Iterable<string>, name = m.name): Move {
	return { id: newMoveId(taken), name: name.slice(0, 40), loop: m.loop, frames: m.frames.map(copyFrame), ...(m.prop ? { prop: m.prop } : {}) };
}

// ---------- storage ----------
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function parseMoves(text: string | null): MovesSave {
	const out: MovesSave = { v: 1, moves: [] };
	if (!text) return out;
	let o: unknown;
	try {
		o = JSON.parse(text);
	} catch {
		return out;
	}
	if (!isObj(o)) return out;
	const seen = new Set<string>();
	for (const raw of Array.isArray(o.moves) ? o.moves : []) {
		const m = cleanMove(raw);
		// (a saved move can't take a built-in move's id: the game's own always win)
		if (!m || seen.has(m.id) || STARTER_IDS.has(m.id) || out.moves.length >= MAX_MOVES) continue;
		seen.add(m.id);
		out.moves.push(m);
	}
	const more: Record<string, unknown> = isObj(o.more) ? { ...o.more } : {};
	for (const k of Object.keys(o)) if (k !== 'v' && k !== 'moves' && k !== 'more') more[k] = o[k];
	if (Object.keys(more).length) out.more = more;
	return out;
}
export function readMoves(store: Store | null): MovesSave {
	try {
		return parseMoves(store?.getItem(MOVES_KEY) ?? null);
	} catch {
		return { v: 1, moves: [] };
	}
}
export function writeMoves(store: Store | null, s: MovesSave): boolean {
	try {
		store?.setItem(MOVES_KEY, JSON.stringify(s));
		return !!store;
	} catch {
		return false;
	}
}
/** put a move in the list (same id = replaced in place) */
export function upsertMove(s: MovesSave, m: Move): MovesSave {
	const i = s.moves.findIndex((x) => x.id === m.id);
	const moves = i < 0 ? [...s.moves, m].slice(0, MAX_MOVES) : s.moves.map((x, j) => (j === i ? m : x));
	return { ...s, moves };
}
export function dropMove(s: MovesSave, id: string): MovesSave {
	return { ...s, moves: s.moves.filter((x) => x.id !== id) };
}

// ---------- a file of moves (keep them safe, send them to Claude) ----------
export interface MovesFile {
	kind: 'abscars-madness-moves';
	v: 1;
	at: string;
	moves: Move[];
}
export function movesFile(moves: Move[], at = new Date().toISOString()): MovesFile {
	return { kind: 'abscars-madness-moves', v: 1, at, moves };
}
/** the moves in a file's text (cleaned), or null when it isn't a moves file */
export function readMovesFile(text: string): Move[] | null {
	let o: unknown;
	try {
		o = JSON.parse(text);
	} catch {
		return null;
	}
	if (!isObj(o) || o.kind !== 'abscars-madness-moves' || !Array.isArray(o.moves)) return null;
	return o.moves.map(cleanMove).filter((m): m is Move => !!m);
}

// ---------- playing ----------
/** how long a move takes once through (a loop includes the way back to the first pose) */
export function moveMs(m: Move): number {
	let t = 0;
	for (let i = m.loop ? 0 : 1; i < m.frames.length; i++) t += m.frames[i].ms;
	return t;
}
const ease = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixP = (a: P2, b: P2, k: number): P2 => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
/** the pose `k` (0 … 1) of the way from one frame to the next, eased; a bend flips half way */
export function between(a: Frame, b: Frame, k: number): Frame {
	const e = ease(Math.min(1, Math.max(0, k)));
	const side = e < 0.5 ? a.bend : b.bend;
	return {
		ms: b.ms,
		hf: mixP(a.hf, b.hf, e),
		hb: mixP(a.hb, b.hb, e),
		ff: mixP(a.ff, b.ff, e),
		fb: mixP(a.fb, b.fb, e),
		drop: mix(a.drop, b.drop, e),
		lean: mix(a.lean, b.lean, e),
		nod: mix(a.nod, b.nod, e),
		bend: { ...side },
		turn: mix(a.turn ?? 0, b.turn ?? 0, e),
		dx: mix(a.dx ?? 0, b.dx ?? 0, e),
		dy: mix(a.dy ?? 0, b.dy ?? 0, e)
	};
}
/** the pose at `ms` into the move: a loop goes round, anything else holds its last pose */
export function frameAt(m: Move, ms: number): Frame {
	const fr = m.frames;
	if (fr.length < 2) return fr[0];
	const total = moveMs(m);
	if (total <= 0) return fr[fr.length - 1];
	let t = m.loop ? ((ms % total) + total) % total : Math.min(Math.max(0, ms), total);
	if (!m.loop && t >= total) return fr[fr.length - 1];
	for (let i = 1; i < fr.length; i++) {
		if (t < fr[i].ms) return between(fr[i - 1], fr[i], t / fr[i].ms);
		t -= fr[i].ms;
	}
	// (a loop's last leg: from the last frame back to the first; a body that has turned round goes on the short way, it never unwinds)
	const lastF = fr[fr.length - 1];
	const gap = (fr[0].turn ?? 0) - (lastF.turn ?? 0);
	const short = Math.atan2(Math.sin(gap), Math.cos(gap));
	return between(lastF, { ...fr[0], turn: (lastF.turn ?? 0) + short }, t / fr[0].ms);
}
/** has a move that doesn't loop played to its end? */
export const moveDone = (m: Move, ms: number) => !m.loop && ms >= moveMs(m);

/** a frame as the painter's Pose: empty hands, standing where the feet are */
export function toPose(f: Frame, facing: 1 | -1 = 1, t = 0): Pose {
	return {
		facing,
		aim: facing > 0 ? 0 : Math.PI,
		walk: 0,
		onGround: true,
		vx: 0,
		recoil: 0,
		gun: null,
		punch: 0,
		t,
		drop: f.drop,
		lean: f.lean,
		nod: f.nod,
		bend: { ...f.bend },
		...(f.turn ? { turn: f.turn } : {}),
		strike: { hf: [f.hf[0], f.hf[1]], hb: [f.hb[0], f.hb[1]], ff: [f.ff[0], f.ff[1]], fb: [f.fb[0], f.fb[1]] }
	};
}

/** where the whole figure is, from its spot, for someone facing `facing` (screen x, y; y negative = up) */
export const rootOf = (f: Frame, facing: 1 | -1 = 1): P2 => [(f.dx ?? 0) * facing, f.dy ?? 0];

// ---------- the game's own moves ----------
const fr = (ms: number, o: Partial<Omit<Frame, 'ms' | 'bend'>> & { bend?: Partial<Frame['bend']> } = {}): Frame =>
	cleanFrame({ ...REST, ...o, ms, bend: { ...REST.bend, ...o.bend } });
const built = (id: string, name: string, frames: Frame[], loop = false): Move => ({ id, name, loop, frames, built: true });

/** five to start with (2026-12-09): the first things the cutscenes need. Ids STORED. */
export const STARTER_MOVES: readonly Move[] = [
	built('mv-pickup', 'Pick up', [
		fr(400),
		fr(520, { drop: 25, lean: 1.08, nod: 0.25, hf: [27, -50], hb: [10, -46], ff: [14, 0], fb: [-14, -3] }),
		fr(260, { drop: 26, lean: 1.12, nod: 0.3, hf: [27.5, -49], hb: [10, -46], ff: [14, 0], fb: [-14, -3] }),
		fr(560, { drop: 4, lean: 0.1, nod: 0.25, hf: [20, -54], ff: [8, 0], fb: [-8, 0] }),
		fr(520, { hf: [19, -56], nod: 0.3 })
	]),
	built('mv-phone', 'Answer the phone', [
		fr(400),
		fr(380, { hf: [12, -46], nod: 0.28 }),
		fr(420, { hf: [18, -60], nod: 0.32 }),
		fr(420, { hf: [10, -80], nod: -0.05, lean: -0.04 }),
		fr(900, { hf: [10.4, -80.6], nod: -0.1, lean: -0.05 })
	]),
	built('mv-look', 'Look around', [
		fr(400),
		fr(420, { nod: -0.32, lean: -0.07 }),
		fr(520, { nod: -0.36, lean: -0.08 }),
		fr(460, { nod: 0.34, lean: 0.09 }),
		fr(520, { nod: 0.38, lean: 0.1 }),
		fr(460)
	]),
	built('mv-point', 'Point', [
		fr(400),
		fr(300, { hf: [20, -56], lean: 0.03 }),
		fr(240, { hf: [33, -68], lean: 0.07, nod: -0.06, ff: [9, 0] }),
		fr(900, { hf: [33.4, -68.4], lean: 0.08, nod: -0.06, ff: [9, 0] }),
		fr(420)
	]),
	built('mv-sit', 'Sit down', [
		fr(400),
		fr(420, { drop: 14, lean: 0.34, hf: [16, -50], hb: [4, -50], ff: [10, 0], fb: [-2, 0] }),
		fr(520, { drop: 37, lean: -0.2, nod: 0.1, hf: [18, -46], hb: [8, -45], ff: [30, 0], fb: [25, 0] }),
		fr(700, { drop: 38, lean: -0.26, nod: 0.06, hf: [19, -45], hb: [9, -44], ff: [31, 0], fb: [26, 0] })
	]),
	// (2026-12-10, the user: "fötterna på skrivbordet hade varit nice med bakåtlutad": the Admin room's chair, hqChill.ts)
	built('mv-feetup', 'Feet up on the desk', [
		fr(400),
		fr(520, { drop: 37, lean: -0.2, nod: 0.1, hf: [18, -46], hb: [8, -45], ff: [30, 0], fb: [25, 0] }),
		fr(700, { drop: 38, lean: -0.5, nod: -0.12, hf: [-5, -84], hb: [-9, -82], ff: [45, -8], fb: [41, -12] }),
		fr(900, { drop: 38, lean: -0.52, nod: -0.14, hf: [-5, -84.5], hb: [-9, -82.5], ff: [45, -8], fb: [41, -12] })
	]),
	// (2026-12-10, the user: "Spela + sova i stolen": the chair goes feet up → gaming → dozes off, MadnessHQ CHAIR_PLAN)
	built('mv-gaming', 'Gaming at the desk', [
		fr(500, { drop: 10, lean: 0.12, nod: 0.12, hf: [38, -62], hb: [31, -60], ff: [26, 0], fb: [20, 0] }),
		fr(240, { drop: 10, lean: 0.12, nod: 0.12, hf: [39, -63.5], hb: [31, -60], ff: [26, 0], fb: [20, 0] }),
		fr(200, { drop: 10, lean: 0.12, nod: 0.13, hf: [38, -62], hb: [32, -61.5], ff: [26, 0], fb: [20, 0] }),
		fr(650, { drop: 10, lean: 0.18, nod: 0.18, hf: [40, -63], hb: [33, -61], ff: [26, 0], fb: [20, 0] }),
		fr(260, { drop: 10, lean: 0.17, nod: 0.17, hf: [38.5, -64], hb: [33, -61], ff: [26, 0], fb: [20, 0] }),
		fr(420, { drop: 10, lean: 0.14, nod: 0.14, hf: [38, -62], hb: [31.5, -60.5], ff: [26, 0], fb: [20, 0] })
	], true),
	built('mv-sleep', 'Doze off in the chair', [
		fr(400, { drop: 38, lean: -0.52, nod: -0.14, hf: [-5, -84.5], hb: [-9, -82.5], ff: [45, -8], fb: [41, -12] }),
		fr(1600, { drop: 38, lean: -0.48, nod: 0.05, hf: [14, -50], hb: [6, -48], ff: [45, -8], fb: [41, -12] }),
		fr(2600, { drop: 40, lean: -0.36, nod: 0.9, hf: [8, -36], hb: [0, -34], ff: [45, -7], fb: [41, -11] })
	])
];
const STARTER_IDS: ReadonlySet<string> = new Set(STARTER_MOVES.map((m) => m.id));

/** every move there is: the game's own, then the saved ones */
export function allMoves(s: MovesSave): Move[] {
	return [...STARTER_MOVES, ...s.moves];
}
export function moveOf(s: MovesSave | null, id: string): Move | null {
	return STARTER_MOVES.find((m) => m.id === id) ?? s?.moves.find((m) => m.id === id) ?? null;
}
