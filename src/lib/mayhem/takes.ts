/**
 * Abscars Madness: TAKES, the record button (2026-12-09, the user: "trycka på en record-knapp och sen kunna styra gubben
 * in-game precis som vanligt. Och sen kunna använda det som någon slags cutscene").
 *
 * While the recorder is on, the game's own drawing hands it the player's body 30 times a second: where he is and the
 * exact pose the painter was given (render.ts drawPlayer, hqRender.ts). A TAKE is that list, relative to where it
 * started, so it can be played anywhere, by any figure on the same skeleton, at any speed (record slowly, play fast).
 * Only the body is kept: no bullets, no effects.
 *
 * EVERYONE (2026-12-09, the user: "jag går fram och slår på en gubbe … det som hände medan jag spelade, alla sakerna
 * kan sedan återanvändas"): on a mission the drawing also hands over every enemy and mate near you (`body`) and every
 * body that has gone limp (`limp`: the ragdoll's points). Each becomes its own take (`who` = whose look it was, `rag` =
 * the limp part after the posed rows), and `stopAll` says when and where each came in, so the page can make a scene of
 * the whole thing (scenes.ts sceneFromCast).
 *
 * Kept small: one row of numbers per sample (ROW below). Saved per device under `mw4-camo-grind:madness-takes` as
 * `{ v: 1, takes: Take[] }` (in the game's save file too). Take ids (`tk-…`) are STORED: never rename one. Numbers are
 * clamped, never dropped. Scenes (scenes.ts) play takes.
 */
import type { GunKind } from './guns.ts';
import type { Pose } from './painter.ts';

export const TAKE_FPS = 30;
export const TAKE_MAX_S = 30;
export const MAX_TAKES = 120;
/** a recording of everyone: at most this many besides you, and only those this near you when they are first seen */
export const MAX_CAST = 12;
export const CAST_NEAR = 760;
export const TAKES_KEY = 'mw4-camo-grind:madness-takes';

/** the columns of a row, in order (new ones go at the END: older takes simply don't have them) */
export const ROW = ['x', 'y', 'facing', 'aim', 'walk', 'ground', 'vx', 'recoil', 'punch', 'gun', 'drop', 'lean', 'flags', 'spin', 'wind', 'swing', 'climb', 'pose', 'scale'] as const;
const I = Object.fromEntries(ROW.map((k, i) => [k, i])) as Record<(typeof ROW)[number], number>;
/** "not set" for the optional numbers */
const NONE = -999;
const F_SLIDE = 1, F_LIE = 2, F_HANG = 4, F_MELEE = 8, F_CARRY = 16;

export interface TakeGun {
	kind: GunKind;
	/** the gun's id (guns.ts / melee.ts), for its painted picture */
	id?: string;
}
export interface Take {
	/** STORED: `tk-…` */
	id: string;
	name: string;
	fps: number;
	/** the guns held during the take (a row's `gun` column is an index here, -1 = empty hands) */
	guns: TakeGun[];
	rows: number[][];
	/** whose body it was when everyone was recorded (painter LOOKS id; left out = yours) */
	who?: string;
	/** the body went limp after the last row: the ragdoll's points (x0, y0, x1, y1 … from where the take started), one row per sample */
	rag?: { s: number; facing: 1 | -1; rows: number[][] };
	more?: Record<string, unknown>;
}
/** one of the others in a recording of everyone: his take, and when (ms) and where (from where you started) he came in */
export interface CastTake {
	take: Take;
	at: number;
	ox: number;
	oy: number;
}
export interface TakesSave {
	v: 1;
	takes: Take[];
	more?: Record<string, unknown>;
}
/** one moment of a take: where the body is (from where the take started) and its pose */
export interface TakeShot {
	x: number;
	y: number;
	scale: number;
	pose: Pose;
	gun: TakeGun | null;
	/** limp: the ragdoll's points, from (x, y) */
	rag?: { pts: { x: number; y: number }[]; s: number; facing: 1 | -1 };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

// ---------- recording ----------
interface Part {
	who: string;
	rows: number[][];
	guns: TakeGun[];
	x0: number;
	y0: number;
	/** the clock when he came in, and the next moment a row is due */
	t0: number;
	next: number;
	rag: number[][];
	ragS: number;
	ragFacing: 1 | -1;
}
const MAX_ROWS = TAKE_MAX_S * TAKE_FPS;
export class TakeRecorder {
	on = false;
	#me: Part | null = null;
	#cast = new Map<number, Part>();
	/** seconds recorded so far */
	get secs() {
		return this.#me ? (this.#me.rows.length + this.#me.rag.length) / TAKE_FPS : 0;
	}
	get full() {
		return this.secs >= TAKE_MAX_S;
	}
	start() {
		this.#me = null;
		this.#cast = new Map();
		this.on = true;
	}
	/** is a row due for this body now? (one per 1/30 s of the game's clock) */
	#due(p: Part, t: number) {
		if (p.rows.length + p.rag.length >= MAX_ROWS) return false;
		// (the clock jumped back = a new level / a restart: carry on from here)
		if (t < p.next - 1) p.next = t;
		if (t < p.next) return false;
		p.next = Math.max(p.next + 1 / TAKE_FPS, t - 1 / TAKE_FPS);
		return true;
	}
	#row(part: Part, x: number, y: number, scale: number, p: Pose, gunId?: string) {
		let gun = -1;
		if (p.gun) {
			gun = part.guns.findIndex((g) => g.kind === p.gun && g.id === gunId);
			if (gun < 0) gun = part.guns.push(gunId ? { kind: p.gun, id: gunId } : { kind: p.gun }) - 1;
		}
		const flags = (p.slide ? F_SLIDE : 0) | (p.lie ? F_LIE : 0) | (p.hang ? F_HANG : 0) | (p.meleeSwing ? F_MELEE : 0) | (p.carry ? F_CARRY : 0);
		part.rows.push([
			r2(x - part.x0),
			r2(y - part.y0),
			p.facing,
			r3(p.aim),
			r2(p.walk),
			p.onGround ? 1 : 0,
			Math.round(p.vx),
			r2(p.recoil),
			r2(p.punch),
			gun,
			r2(p.drop ?? 0),
			r3(p.lean ?? 0),
			flags,
			p.spin === undefined ? NONE : r3(p.spin),
			r2(p.wind ?? 0),
			p.swing === undefined ? NONE : r3(p.swing),
			p.climb === undefined ? NONE : r2(p.climb),
			r2(p.pose ?? 0),
			r2(scale)
		]);
	}
	/**
	 * The drawing calls this every time it paints the player (`t` = the game's clock in seconds; while the game is
	 * paused or in slow motion the clock crawls, so the take keeps the body's own time). One row per 1/30 s.
	 */
	sample(t: number, x: number, y: number, scale: number, p: Pose, gunId?: string) {
		if (!this.on || this.full) return;
		this.#me ??= { who: 'you', rows: [], guns: [], x0: x, y0: y, t0: t, next: t, rag: [], ragS: 1, ragFacing: 1 };
		// (once limp, always limp: a body does not get up inside one take)
		if (this.#me.rag.length || !this.#due(this.#me, t)) return;
		this.#row(this.#me, x, y, scale, p, gunId);
	}
	/** someone else the drawing paints (an enemy, a mate): he comes into the recording the first time he is near you */
	body(uid: number, who: string, t: number, x: number, y: number, scale: number, p: Pose) {
		const me = this.#me;
		if (!this.on || !me || this.full) return;
		let part = this.#cast.get(uid);
		if (!part) {
			const mx = me.x0 + (me.rows[me.rows.length - 1]?.[0] ?? 0);
			if (this.#cast.size >= MAX_CAST || Math.abs(x - mx) > CAST_NEAR) return;
			part = { who, rows: [], guns: [], x0: x, y0: y, t0: t, next: t, rag: [], ragS: 1, ragFacing: 1 };
			this.#cast.set(uid, part);
		}
		if (part.rag.length || !this.#due(part, t)) return;
		this.#row(part, x, y, scale, p);
	}
	/** a body that has gone limp (`uid` = whose, null = yours): the ragdoll's points. Only for a body that was recorded alive. */
	limp(uid: number | null, t: number, pts: { x: number; y: number }[], s: number, facing: 1 | -1) {
		const part = uid === null ? this.#me : this.#cast.get(uid);
		if (!this.on || !part || part.rows.length < 2 || !this.#due(part, t)) return;
		part.ragS = s;
		part.ragFacing = facing;
		const row: number[] = [];
		for (const p of pts) row.push(r2(p.x - part.x0), r2(p.y - part.y0));
		part.rag.push(row);
	}
	#take(p: Part, id: string, name: string): Take | null {
		if (p.rows.length < 2) return null;
		const t: Take = { id, name, fps: TAKE_FPS, guns: p.guns, rows: p.rows };
		if (p.who !== 'you') t.who = p.who;
		if (p.rag.length) t.rag = { s: p.ragS, facing: p.ragFacing, rows: p.rag };
		return t;
	}
	/** stop and hand over your own take (null when nothing was caught) */
	stop(id: string, name: string): Take | null {
		return this.stopAll(() => id, name).take;
	}
	/** stop and hand over everything: your take, and everyone else's with when and where they came in */
	stopAll(newId: () => string, name: string, castName: (who: string) => string = (w) => `${name} · ${w}`): { take: Take | null; cast: CastTake[] } {
		this.on = false;
		const me = this.#me, others = [...this.#cast.values()];
		this.#me = null;
		this.#cast = new Map();
		const take = me ? this.#take(me, newId(), name) : null;
		const cast: CastTake[] = [];
		if (me && take)
			for (const p of others) {
				const t = this.#take(p, newId(), castName(p.who).slice(0, 40));
				if (t) cast.push({ take: t, at: Math.max(0, Math.round((p.t0 - me.t0) * 1000)), ox: r2(p.x0 - me.x0), oy: r2(p.y0 - me.y0) });
			}
		return { take, cast };
	}
	cancel() {
		this.on = false;
		this.#me = null;
		this.#cast = new Map();
	}
}
/** the one recorder the game's drawing feeds (render.ts, hqRender.ts) */
export const RECORDER = new TakeRecorder();

// ---------- playing ----------
export const takeMs = (t: Take) => (t.rows.length < 2 ? 0 : ((t.rows.length + (t.rag?.rows.length ?? 0) - 1) / t.fps) * 1000);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function mixAngle(a: number, b: number, k: number) {
	const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
	return a + d * k;
}
const at = (r: number[], k: (typeof ROW)[number], dflt = 0) => (r[I[k]] === undefined ? dflt : r[I[k]]);
/**
 * The body at `ms` into the take (it holds its last moment after the end). `mirror` plays it the other way round
 * (recorded running right, played running left).
 */
export function takeAt(t: Take, ms: number, mirror = false): TakeShot | null {
	const n = t.rows.length;
	if (!n) return null;
	// past the posed rows: the body is limp (the ragdoll's points, mixed between two samples)
	const lim = t.rag?.rows.length ? (ms / 1000) * t.fps - (n - 1) : 0;
	if (t.rag && lim > 0) {
		const base = takeAt({ ...t, rag: undefined }, ((n - 1) / t.fps) * 1000, mirror)!;
		const rr = t.rag.rows;
		const fi = Math.min(rr.length - 1, Math.max(0, lim - 1));
		const i0 = Math.floor(fi), ra = rr[i0], rb = rr[Math.min(rr.length - 1, i0 + 1)];
		const kk = fi - i0, sx = mirror ? -1 : 1;
		const pts: { x: number; y: number }[] = [];
		for (let j = 0; j + 1 < ra.length; j += 2) pts.push({ x: (mix(ra[j], rb[j] ?? ra[j], kk)) * sx - base.x, y: mix(ra[j + 1], rb[j + 1] ?? ra[j + 1], kk) - base.y });
		return { ...base, rag: { pts, s: t.rag.s, facing: (mirror ? -t.rag.facing : t.rag.facing) as 1 | -1 } };
	}
	const f = Math.min(n - 1, Math.max(0, (ms / 1000) * t.fps));
	const i = Math.min(n - 1, Math.floor(f));
	const a = t.rows[i], b = t.rows[Math.min(n - 1, i + 1)];
	const k = f - i;
	// (the pose's switches come from the nearer row; the smooth numbers are mixed)
	const near = k < 0.5 ? a : b;
	const flags = at(near, 'flags');
	const m = mirror ? -1 : 1;
	const facing = (at(near, 'facing', 1) >= 0 ? 1 : -1) * m as 1 | -1;
	let aim = mixAngle(at(a, 'aim'), at(b, 'aim'), k);
	if (mirror) aim = Math.PI - aim;
	const pose: Pose = {
		facing,
		aim,
		walk: mix(at(a, 'walk'), at(b, 'walk'), k),
		onGround: at(near, 'ground', 1) > 0,
		vx: mix(at(a, 'vx'), at(b, 'vx'), k) * m,
		recoil: mix(at(a, 'recoil'), at(b, 'recoil'), k),
		punch: mix(at(a, 'punch'), at(b, 'punch'), k),
		gun: null,
		t: ms / 1000
	};
	const drop = mix(at(a, 'drop'), at(b, 'drop'), k);
	const lean = mix(at(a, 'lean'), at(b, 'lean'), k);
	if (drop) pose.drop = drop;
	if (lean) pose.lean = lean;
	if (flags & F_SLIDE) pose.slide = true;
	if (flags & F_LIE) pose.lie = true;
	if (flags & F_HANG) pose.hang = true;
	if (flags & F_MELEE) pose.meleeSwing = true;
	if (flags & F_CARRY) pose.carry = true;
	const spin = at(near, 'spin', NONE);
	if (spin !== NONE) pose.spin = at(a, 'spin', NONE) !== NONE && at(b, 'spin', NONE) !== NONE ? mix(at(a, 'spin'), at(b, 'spin'), k) : spin;
	const wind = mix(at(a, 'wind'), at(b, 'wind'), k);
	if (wind > 0) pose.wind = wind;
	const swing = at(near, 'swing', NONE);
	if (swing !== NONE) pose.swing = mirror ? Math.PI - swing : swing;
	const climb = at(near, 'climb', NONE);
	if (climb !== NONE) pose.climb = at(a, 'climb', NONE) !== NONE && at(b, 'climb', NONE) !== NONE ? mix(at(a, 'climb'), at(b, 'climb'), k) : climb;
	const hq = mix(at(a, 'pose'), at(b, 'pose'), k);
	if (hq > 0) pose.pose = hq;
	const gun = t.guns[at(near, 'gun', -1)] ?? null;
	if (gun) pose.gun = gun.kind;
	return { x: mix(at(a, 'x'), at(b, 'x'), k) * m, y: mix(at(a, 'y'), at(b, 'y'), k), scale: at(near, 'scale', 1) || 1, pose, gun };
}
/** where the take ends up, from where it started */
export function takeEnd(t: Take, mirror = false): { x: number; y: number; facing: 1 | -1 } {
	const s = takeAt(t, takeMs(t), mirror);
	return s ? { x: s.x, y: s.y, facing: s.pose.facing } : { x: 0, y: 0, facing: 1 };
}

// ---------- cleaning + storage ----------
const KINDS: readonly GunKind[] = ['pistol', 'smg', 'ar', 'shotgun', 'lmg', 'marksman', 'sniper', 'launcher', 'melee'];
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const ID_OK = /^tk-[a-z0-9-]{1,40}$/;
const LIM = 1e5;
export function cleanTake(v: unknown): Take | null {
	if (!isObj(v) || typeof v.id !== 'string' || !ID_OK.test(v.id) || !Array.isArray(v.rows)) return null;
	const fps = typeof v.fps === 'number' && v.fps >= 5 && v.fps <= 120 ? v.fps : TAKE_FPS;
	const rows: number[][] = [];
	for (const r of v.rows.slice(0, Math.ceil(TAKE_MAX_S * fps) + 1)) {
		if (!Array.isArray(r)) continue;
		rows.push(r.slice(0, 40).map((n) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(LIM, Math.max(-LIM, n)) : 0)));
	}
	if (rows.length < 2) return null;
	const guns: TakeGun[] = [];
	for (const g of Array.isArray(v.guns) ? v.guns.slice(0, 20) : []) {
		const kind = isObj(g) && KINDS.includes(g.kind as GunKind) ? (g.kind as GunKind) : 'pistol';
		guns.push(isObj(g) && typeof g.id === 'string' ? { kind, id: g.id.slice(0, 60) } : { kind });
	}
	const t: Take = { id: v.id, name: (typeof v.name === 'string' ? v.name : '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Take', fps, guns, rows };
	if (typeof v.who === 'string' && /^[a-z0-9-]{1,30}$/.test(v.who) && v.who !== 'you') t.who = v.who;
	if (isObj(v.rag) && Array.isArray(v.rag.rows)) {
		const rr: number[][] = [];
		for (const r of v.rag.rows.slice(0, Math.max(0, Math.ceil(TAKE_MAX_S * fps) + 1 - rows.length))) {
			if (!Array.isArray(r) || r.length < 8) continue;
			rr.push(r.slice(0, 60).map((n) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(LIM, Math.max(-LIM, n)) : 0)));
		}
		const rs = typeof v.rag.s === 'number' && Number.isFinite(v.rag.s) ? Math.min(6, Math.max(0.2, v.rag.s)) : 1;
		if (rr.length) t.rag = { s: rs, facing: v.rag.facing === -1 ? -1 : 1, rows: rr };
	}
	const more: Record<string, unknown> = isObj(v.more) ? { ...v.more } : {};
	for (const k of Object.keys(v)) if (!['id', 'name', 'fps', 'guns', 'rows', 'who', 'rag', 'more'].includes(k)) more[k] = v[k];
	if (Object.keys(more).length) t.more = more;
	return t;
}
export function newTakeId(taken: Iterable<string> = []): string {
	const used = new Set(taken);
	for (;;) {
		const id = `tk-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
		if (!used.has(id)) return id;
	}
}
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function parseTakes(text: string | null): TakesSave {
	const out: TakesSave = { v: 1, takes: [] };
	if (!text) return out;
	let o: unknown;
	try {
		o = JSON.parse(text);
	} catch {
		return out;
	}
	if (!isObj(o)) return out;
	const seen = new Set<string>();
	for (const raw of Array.isArray(o.takes) ? o.takes : []) {
		const t = cleanTake(raw);
		if (!t || seen.has(t.id) || out.takes.length >= MAX_TAKES) continue;
		seen.add(t.id);
		out.takes.push(t);
	}
	const more: Record<string, unknown> = isObj(o.more) ? { ...o.more } : {};
	for (const k of Object.keys(o)) if (k !== 'v' && k !== 'takes' && k !== 'more') more[k] = o[k];
	if (Object.keys(more).length) out.more = more;
	return out;
}
export function readTakes(store: Store | null): TakesSave {
	try {
		return parseTakes(store?.getItem(TAKES_KEY) ?? null);
	} catch {
		return { v: 1, takes: [] };
	}
}
export function writeTakes(store: Store | null, s: TakesSave): boolean {
	try {
		store?.setItem(TAKES_KEY, JSON.stringify(s));
		return !!store;
	} catch {
		return false;
	}
}
/** add a take (the list is full = the oldest one makes room) */
export function addTake(s: TakesSave, t: Take): TakesSave {
	const takes = [...s.takes.filter((x) => x.id !== t.id), t];
	return { ...s, takes: takes.slice(Math.max(0, takes.length - MAX_TAKES)) };
}
export const dropTake = (s: TakesSave, id: string): TakesSave => ({ ...s, takes: s.takes.filter((x) => x.id !== id) });
export const renameTake = (s: TakesSave, id: string, name: string): TakesSave => ({
	...s,
	takes: s.takes.map((x) => (x.id === id ? { ...x, name: name.replace(/\s+/g, ' ').trim().slice(0, 40) || x.name } : x))
});
export const takeOf = (s: TakesSave | null, id: string) => s?.takes.find((x) => x.id === id) ?? null;
