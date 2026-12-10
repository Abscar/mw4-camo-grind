/**
 * Abscars Madness: SCENES, the Director (2026-12-09, the user: "cutscenes som är gameplay … spelet spelar sig av sig
 * självt", "en cutscene eller någon grej som händer varje gång man går in i ett rum … med mig och någon av de andra
 * operatorsarna i rummet").
 *
 * A SCENE is a few ACTORS on a floor, each with a row of CLIPS played one after the other:
 *   move = one of the Posing studio's moves (moves.ts) on the spot · take = something recorded with the record button
 *   (takes.ts), played from where the actor stands · walk = walk this far · wait = stand still this long.
 * LINES are what they say, shown as film subtitles. `when` says what starts it: nothing (only from the Director), or
 * walking into a room of the HQ (every time, or only the first time), or reaching a place in a level (`level`: the level
 * holds still, the scene plays right there in the level, then you have the controls again; engine.ts "A SCENE IN THE LEVEL").
 *
 * `sceneAt` is the whole player: scene + time in → every actor's place and pose out. The HQ draws that instead of you
 * while a scene runs (MadnessHQ.svelte, hqRender.ts); the Director (MadnessDirector.svelte) draws the same thing.
 *
 * Places are in world units from the scene's anchor: +x is to the right, the floor is y 0 (in the HQ the anchor is
 * where you stood when it started). Saved under `mw4-camo-grind:madness-scenes`; scene ids (`sc-…`) are STORED.
 */
import { REST, frameAt, moveMs, rootOf, toPose, type Frame, type Move } from './moves.ts';
import type { Pose } from './painter.ts';
import { fxAt, takeAt, takeEnd, takeMs, type CastTake, type FxShot, type Take, type TakeGun } from './takes.ts';

/**
 * a take clip may be a PIECE of its take (`from` / `to` in ms: the timeline's cut, sceneEdit.ts splitClip).
 * `sp` = how fast this one block plays (2026-12-10, the user: "supermegasnabbt eller slowmotion"): 0.25 … 4, left out = 1.
 * A move's `hold` = ms it keeps its last pose after it has played (the phone at the ear while he talks).
 */
export type Clip = { k: 'move'; id: string; sp?: number; hold?: number } | { k: 'take'; id: string; mirror?: boolean; from?: number; to?: number; sp?: number } | { k: 'walk'; dx: number; sp?: number } | { k: 'wait'; ms: number } | { k: 'turn' };
/** the speeds the timeline offers (Slow-mo … Lightning) and the limits a saved speed is held to */
export const SPEEDS = [0.25, 0.5, 1, 2, 4] as const;
export const SP_MIN = 0.25;
export const SP_MAX = 4;
/** how fast a clip plays (1 = as made) */
export const spOf = (c: Clip): number => ('sp' in c && typeof c.sp === 'number' && c.sp > 0 ? Math.min(SP_MAX, Math.max(SP_MIN, c.sp)) : 1);
/** can this block have a speed of its own (a pause and a turn cannot) */
export const hasSpeed = (c: Clip) => c.k === 'move' || c.k === 'take' || c.k === 'walk';
/**
 * THE CAMERA (2026-12-10, the user: "zooma in på min gubbe … att man bara ser från nacken och uppåt"): shots on their own
 * row of the timeline, in scene time (ms). A shot frames actor `a`: `f` = how close (wide = the whole scene as usual,
 * body = head to toe, close = neck and up, face = only the face). `ease` = how it gets there from the shot before:
 * cut (at once), glide (a smooth 0.6 s move), slow (glides the whole shot long: a slow zoom / pan).
 */
export type Framing = 'wide' | 'body' | 'close' | 'face';
export type Ease = 'cut' | 'glide' | 'slow';
export interface Shot {
	at: number;
	ms: number;
	a: number;
	f: Framing;
	ease: Ease;
}
/**
 * EFFECTS on their own row (scene time too): shake = the picture shakes (a kick, a punch), flash = a white flash,
 * freeze = everything stops this long with a big caption (the freeze frame: the scene goes on afterwards, it gets longer).
 */
export type Efx = { k: 'shake'; at: number; ms: number } | { k: 'flash'; at: number; ms: number } | { k: 'freeze'; at: number; ms: number; text: string };
export interface Actor {
	/** 'you' = your own operator, or a look id (painter LOOKS: phillestar, lars, …, sweat, zombie) */
	who: string;
	/** where he starts, from the anchor (y: how far above / below the anchor's floor; left out = on it) */
	x: number;
	y?: number;
	face: 1 | -1;
	clips: Clip[];
}
export interface Line {
	/** who says it (index in actors) */
	a: number;
	at: number;
	ms: number;
	text: string;
}
/** `place` = when you arrive at a place with the car (trips.ts PLACES ids; 2026-12-10, the user: "i storyn så ska jag ta min bil och åka någonstans. Och när jag har stannat där så vill jag kunna spela upp en cutscene") */
export type When = { k: 'off' } | { k: 'room'; room: string; once: boolean } | { k: 'level'; level: string; x: number; once: boolean } | { k: 'place'; place: string; once: boolean };
export interface Scene {
	/** STORED: `sc-…` */
	id: string;
	name: string;
	actors: Actor[];
	lines: Line[];
	when: When;
	/** the camera row (optional: a scene without it is filmed wide, as before) */
	cam?: Shot[];
	/** the effects row (optional) */
	efx?: Efx[];
	more?: Record<string, unknown>;
}
export interface ScenesSave {
	v: 1;
	scenes: Scene[];
	/** scenes that have played (for "only the first time") */
	played: string[];
	more?: Record<string, unknown>;
}
/** what the scene needs to look things up */
export interface Lib {
	move: (id: string) => Move | null;
	take: (id: string) => Take | null;
}
export interface ActorShot {
	who: string;
	x: number;
	y: number;
	scale: number;
	pose: Pose;
	gun: TakeGun | null;
	/** limp (a recorded body that fell): the ragdoll's points from (x, y); drawn with sceneArt.ts paintShot */
	rag?: { pts: { x: number; y: number }[]; s: number; facing: 1 | -1 };
	/** what was flying in his recorded take right now (shots, sparks, blood), from (ox, oy) in the scene */
	fx?: { ox: number; oy: number; f: FxShot };
}
export interface SceneShot {
	actors: ActorShot[];
	/** the recorded shots and effects of every take that is playing (or has played), drawn with sceneArt.ts paintFx */
	fx: { ox: number; oy: number; f: FxShot }[];
	/** what is being said right now */
	lines: { a: number; who: string; text: string }[];
	done: boolean;
}

export const SCENES_KEY = 'mw4-camo-grind:madness-scenes';
export const MAX_SCENES = 60;
export const MAX_ACTORS = 24;
export const MAX_CLIPS = 40;
export const MAX_LINES = 40;
export const WALK_SPEED = 120;
/** a moment to breathe after the last clip before the scene lets go */
export const TAIL_MS = 400;
export const MAX_SHOTS = 40;
export const MAX_EFX = 40;

// ---------- playing ----------
const idle = (face: 1 | -1, t: number): Pose => ({ facing: face, aim: face > 0 ? 0.55 : Math.PI - 0.55, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t, hang: true });
export function clipMs(c: Clip, lib: Lib): number {
	if (c.k === 'move') {
		const m = lib.move(c.id);
		return m ? Math.max(200, moveMs(m)) / spOf(c) + (c.hold ?? 0) : 0;
	}
	if (c.k === 'take') {
		const t = lib.take(c.id);
		if (!t) return 0;
		const len = takeMs(t), from = Math.min(len, c.from ?? 0);
		return Math.max(0, Math.min(len, c.to ?? len) - from) / spOf(c);
	}
	if (c.k === 'walk') return (Math.abs(c.dx) / (WALK_SPEED * spOf(c))) * 1000;
	if (c.k === 'wait') return c.ms;
	return 180;
}
export const actorMs = (a: Actor, lib: Lib) => a.clips.reduce((n, c) => n + clipMs(c, lib), 0);
/** how long the scene plays: everyone's blocks and lines (+ the freeze frames that stop it), the camera and effects rows */
export function sceneMs(s: Scene, lib: Lib): number {
	let end = 0;
	for (const a of s.actors) end = Math.max(end, actorMs(a, lib));
	for (const l of s.lines) end = Math.max(end, l.at + l.ms);
	end = outerMs(s, end);
	for (const c of s.cam ?? []) end = Math.max(end, c.at + c.ms);
	for (const e of s.efx ?? []) end = Math.max(end, e.at + e.ms);
	return end + TAIL_MS;
}
const freezes = (s: Scene) => (s.efx ?? []).filter((e): e is Extract<Efx, { k: 'freeze' }> => e.k === 'freeze').sort((a, b) => a.at - b.at);
/** scene time → the time the actors are at (a freeze frame holds them still while scene time goes on) */
export function innerMs(s: Scene, ms: number): number {
	let gone = 0, last = -Infinity;
	for (const f of freezes(s)) {
		const at = Math.max(f.at, last);
		gone += Math.max(0, Math.min(ms, at + f.ms) - at);
		last = at + f.ms;
	}
	return ms - gone;
}
/** the actors' time → scene time (where a moment of the blocks lands on the timeline, after the freezes before it) */
export function outerMs(s: Scene, inner: number): number {
	let gone = 0, last = -Infinity;
	for (const f of freezes(s)) {
		const at = Math.max(f.at, last);
		// (the freeze holds the moment the actors had reached when it began: later moments come after it)
		if (at - gone >= inner) break;
		gone += f.ms;
		last = at + f.ms;
	}
	return inner + gone;
}
/** an actor in a frame of a move: where the frame has carried the whole body from his spot */
function posed(who: string, x: number, y: number, f: Frame, face: 1 | -1, sec: number): ActorShot {
	const [dx, dy] = rootOf(f, face);
	return { who, x: x + dx, y: y + dy, scale: 1, pose: toPose(f, face, sec), gun: null };
}
/** where `clip` (index) of an actor begins: the time, his spot and which way he faces then */
export function clipStart(a: Actor, clip: number, lib: Lib): { ms: number; x: number; face: 1 | -1 } {
	let ms = 0;
	for (let i = 0; i < clip && i < a.clips.length; i++) ms += clipMs(a.clips[i], lib);
	const at = actorAt({ ...a, clips: [...a.clips.slice(0, clip), { k: 'wait', ms: 1000 }] }, ms + 1, lib);
	return { ms, x: at.x, face: at.pose.facing };
}
/** one actor at `ms`: walk through his clips, keeping where he stands and which way he faces */
export function actorAt(a: Actor, ms: number, lib: Lib): ActorShot {
	let x = a.x, y = a.y ?? 0, face = a.face;
	/** where the last take began, and how it was turned (a take that was the last thing holds its last moment) */
	let held: { tk: Take; mirror: boolean; x: number; y: number; start: number; from: number; sp: number; end: number | null } | null = null;
	const fxOf = (tk: Take, at: number, mirror: boolean, ox: number, oy: number) => {
		const f = fxAt(tk, at, mirror);
		return f ? { fx: { ox, oy, f } } : {};
	};
	let t = Math.max(0, ms);
	const sec = ms / 1000;
	for (const c of a.clips) {
		const d = clipMs(c, lib);
		const inside = t < d;
		const k = d > 0 ? Math.min(1, t / d) : 1;
		if (c.k === 'move') {
			const m = lib.move(c.id);
			if (m && inside) return posed(a.who, x, y, frameAt(m, t * spOf(c)), face, sec);
			// a stop motion that carried him somewhere: the next clip goes on from there (on the floor again)
			if (m && !m.loop) x += rootOf(m.frames[m.frames.length - 1], face)[0];
		} else if (c.k === 'take') {
			const tk = lib.take(c.id);
			if (tk) {
				// a take was recorded facing some way: played by an actor facing the other way it is mirrored
				const first = (tk.rows[0]?.[2] ?? 1) >= 0 ? 1 : -1;
				const mirror = (first !== face) !== !!c.mirror;
				// (a piece of a take: it plays from `from`, as if he had stood here when that moment came)
				const from = Math.min(takeMs(tk), c.from ?? 0);
				const b = from > 0 ? takeAt(tk, from, mirror) : null;
				const bx = x - (b?.x ?? 0), by = y - (b?.y ?? 0);
				if (inside) {
					const at = from + t * spOf(c);
					const s = takeAt(tk, at, mirror)!;
					return { who: a.who, x: bx + s.x, y: by + s.y, scale: s.scale, pose: s.pose, gun: s.gun, ...(s.rag ? { rag: s.rag } : {}), ...fxOf(tk, at, mirror, bx, by) };
				}
				const cut = c.to != null && c.to < takeMs(tk);
				held = { tk, mirror, x: bx, y: by, start: ms - t, from, sp: spOf(c), end: cut ? c.to! : null };
				const es = cut ? takeAt(tk, c.to!, mirror) : null;
				const e = es ? { x: es.x, y: es.y, facing: es.pose.facing } : takeEnd(tk, mirror);
				x = bx + e.x;
				y = by + e.y;
				face = e.facing;
			}
		} else if (c.k === 'walk') {
			const dir = c.dx >= 0 ? 1 : -1;
			if (inside) {
				const gone = Math.abs(c.dx) * k;
				return { who: a.who, x: x + dir * gone, y, scale: 1, pose: { ...idle(dir, sec), vx: dir * WALK_SPEED * spOf(c), walk: gone * 0.05 }, gun: null };
			}
			x += c.dx;
			face = dir;
		} else if (c.k === 'turn') {
			if (inside) return { who: a.who, x, y, scale: 1, pose: idle(k < 0.5 ? face : (-face as 1 | -1), sec), gun: null };
			face = -face as 1 | -1;
		} else if (inside) return { who: a.who, x, y, scale: 1, pose: idle(face, sec), gun: null };
		t -= d;
	}
	// after the last clip: he stays as the last clip left him (a move holds its last pose, anything else stands)
	const last = a.clips[a.clips.length - 1];
	if (last?.k === 'take' && held) {
		// (he stays exactly as the recording left him: lying where he fell, or standing as he stood)
		const s = takeAt(held.tk, held.end ?? takeMs(held.tk), held.mirror)!;
		return { who: a.who, x: held.x + s.x, y: held.y + s.y, scale: s.scale, pose: { ...s.pose, vx: 0, t: sec }, gun: s.gun, ...(s.rag ? { rag: s.rag } : {}), ...fxOf(held.tk, held.end ?? held.from + (ms - held.start) * held.sp, held.mirror, held.x, held.y) };
	}
	if (last?.k === 'move') {
		const m = lib.move(last.id);
		if (m && !m.loop) {
			const end = m.frames[m.frames.length - 1] ?? REST;
			return posed(a.who, x - rootOf(end, face)[0], y, end, face, sec);
		}
	}
	return { who: a.who, x, y, scale: 1, pose: idle(face, sec), gun: null };
}
/** the scene at scene time `ms` (a freeze frame holds everyone; sceneAtInner = at the actors' own time) */
export function sceneAt(s: Scene, ms: number, lib: Lib): SceneShot {
	const shot = sceneAtInner(s, innerMs(s, ms), lib);
	return { ...shot, done: ms >= sceneMs(s, lib) };
}
export function sceneAtInner(s: Scene, ms: number, lib: Lib): SceneShot {
	const actors = s.actors.map((a) => actorAt(a, ms, lib));
	return {
		actors,
		fx: actors.flatMap((a) => (a.fx ? [a.fx] : [])),
		lines: s.lines.filter((l) => ms >= l.at && ms < l.at + l.ms && s.actors[l.a]).map((l) => ({ a: l.a, who: s.actors[l.a].who, text: l.text })),
		done: ms >= sceneMs(s, lib)
	};
}
/** a scene waiting for you to have cleared this many levels (`more.after`, sceneEdit.ts withAfter) is not ready before that */
const ready = (s: Scene, cleared: number) => (typeof s.more?.after === 'number' ? s.more.after : 0) <= cleared;
/** the scene that starts when you walk into `room` (the first one that fits; "once" ones only until they have played) */
export function sceneFor(save: ScenesSave, room: string, cleared = Infinity): Scene | null {
	return save.scenes.find((s) => s.when.k === 'room' && s.when.room === room && s.actors.length > 0 && ready(s, cleared) && !(s.when.once && save.played.includes(s.id))) ?? null;
}
/** the scene that plays when you arrive at `place` with the car (MadnessTrip; "once" ones only until they have played) */
export function sceneForPlace(save: ScenesSave, place: string, cleared = Infinity): Scene | null {
	return save.scenes.find((s) => s.when.k === 'place' && s.when.place === place && s.actors.length > 0 && ready(s, cleared) && !(s.when.once && save.played.includes(s.id))) ?? null;
}
/** the scenes that start somewhere in `level`, in the order you reach them ("once" ones only until they have played) */
export function scenesForLevel(save: ScenesSave, level: string, cleared = Infinity): Scene[] {
	return save.scenes
		.filter((s) => s.when.k === 'level' && s.when.level === level && s.actors.length > 0 && ready(s, cleared) && !(s.when.once && save.played.includes(s.id)))
		.sort((a, b) => (a.when.k === 'level' && b.when.k === 'level' ? a.when.x - b.when.x : 0));
}
/** how many levels you have cleared (any kind): the page keeps it up to date, scenes with "after N levels" wait for it */
export const SCENE_GATE = { cleared: 0 };
/** the Director's "try it in the level": the scene the next level started should play at once (the page reads and clears it) */
export const TRY_SCENE = { id: '' };
export const markPlayed = (save: ScenesSave, id: string): ScenesSave => (save.played.includes(id) ? save : { ...save, played: [...save.played, id] });

// ---------- cleaning + storage ----------
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
const str = (v: unknown, max: number, dflt = '') => (typeof v === 'string' ? v : dflt).replace(/\s+/g, ' ').trim().slice(0, max);
const WHO_OK = /^[a-z0-9-]{1,30}$/;
const REF_OK = /^(mv|tk)-[a-z0-9-]{1,40}$/;
/** a saved speed: clamped to 0.25 … 4, and left out when it is 1 */
const spPart = (v: unknown) => {
	const sp = Math.round(num(v, SP_MIN, SP_MAX, 1) * 100) / 100;
	return sp !== 1 ? { sp } : {};
};
function cleanClip(v: unknown): Clip | null {
	if (!isObj(v)) return null;
	if (v.k === 'move' && typeof v.id === 'string' && REF_OK.test(v.id)) {
		const hold = Math.round(num(v.hold, 0, 20000, 0));
		return { k: 'move', id: v.id, ...spPart(v.sp), ...(hold > 0 ? { hold } : {}) };
	}
	if (v.k === 'take' && typeof v.id === 'string' && REF_OK.test(v.id)) {
		const from = Math.round(num(v.from, 0, 60000, 0)), to = Math.round(num(v.to, 0, 60000, -1));
		return { k: 'take', id: v.id, ...(v.mirror === true ? { mirror: true as const } : {}), ...(from > 0 ? { from } : {}), ...(to > from ? { to } : {}), ...spPart(v.sp) };
	}
	if (v.k === 'walk') return { k: 'walk', dx: Math.round(num(v.dx, -4000, 4000, 100)), ...spPart(v.sp) };
	if (v.k === 'wait') return { k: 'wait', ms: Math.round(num(v.ms, 50, 20000, 500)) };
	if (v.k === 'turn') return { k: 'turn' };
	return null;
}
function cleanActor(v: unknown): Actor | null {
	if (!isObj(v)) return null;
	const who = typeof v.who === 'string' && WHO_OK.test(v.who) ? v.who : 'you';
	const clips = (Array.isArray(v.clips) ? v.clips : []).map(cleanClip).filter((c): c is Clip => !!c).slice(0, MAX_CLIPS);
	const y = Math.round(num(v.y, -2000, 2000, 0));
	return { who, x: Math.round(num(v.x, -4000, 4000, 0)), ...(y ? { y } : {}), face: v.face === -1 ? -1 : 1, clips };
}
const FRAMINGS: readonly Framing[] = ['wide', 'body', 'close', 'face'];
const EASES: readonly Ease[] = ['cut', 'glide', 'slow'];
function cleanShot(v: unknown): Shot | null {
	if (!isObj(v)) return null;
	return {
		at: Math.round(num(v.at, 0, 600000, 0)),
		ms: Math.round(num(v.ms, 100, 60000, 2000)),
		a: Math.round(num(v.a, 0, MAX_ACTORS - 1, 0)),
		f: FRAMINGS.includes(v.f as Framing) ? (v.f as Framing) : 'body',
		ease: EASES.includes(v.ease as Ease) ? (v.ease as Ease) : 'cut'
	};
}
function cleanEfx(v: unknown): Efx | null {
	if (!isObj(v)) return null;
	const at = Math.round(num(v.at, 0, 600000, 0));
	if (v.k === 'shake' || v.k === 'flash') return { k: v.k, at, ms: Math.round(num(v.ms, 60, 5000, v.k === 'flash' ? 250 : 500)) };
	if (v.k === 'freeze') return { k: 'freeze', at, ms: Math.round(num(v.ms, 200, 20000, 2000)), text: str(v.text, 80) };
	return null;
}
const ID_OK = /^sc-[a-z0-9-]{1,40}$/;
export function cleanScene(v: unknown): Scene | null {
	if (!isObj(v) || typeof v.id !== 'string' || !ID_OK.test(v.id)) return null;
	const actors = (Array.isArray(v.actors) ? v.actors : []).map(cleanActor).filter((a): a is Actor => !!a).slice(0, MAX_ACTORS);
	const lines: Line[] = [];
	for (const l of Array.isArray(v.lines) ? v.lines.slice(0, MAX_LINES) : []) {
		if (!isObj(l)) continue;
		lines.push({ a: Math.round(num(l.a, 0, MAX_ACTORS - 1, 0)), at: Math.round(num(l.at, 0, 600000, 0)), ms: Math.round(num(l.ms, 300, 20000, 2000)), text: str(l.text, 140) });
	}
	const w = isObj(v.when) ? v.when : {};
	const when: When =
		w.k === 'room' && typeof w.room === 'string' && WHO_OK.test(w.room)
			? { k: 'room', room: w.room, once: w.once === true }
			: w.k === 'level' && typeof w.level === 'string' && WHO_OK.test(w.level)
				? { k: 'level', level: w.level, x: Math.round(num(w.x, 0, 60000, 0)), once: w.once === true }
				: w.k === 'place' && typeof w.place === 'string' && WHO_OK.test(w.place)
					? { k: 'place', place: w.place, once: w.once === true }
					: { k: 'off' };
	const s: Scene = { id: v.id, name: str(v.name, 40) || 'Scene', actors, lines, when };
	// (the camera and effects rows: kept only when there is something on them)
	const cam = (Array.isArray(v.cam) ? v.cam : []).map(cleanShot).filter((c): c is Shot => !!c && c.a < actors.length).slice(0, MAX_SHOTS);
	const efx = (Array.isArray(v.efx) ? v.efx : []).map(cleanEfx).filter((e): e is Efx => !!e).slice(0, MAX_EFX);
	if (cam.length) s.cam = cam.sort((a, b) => a.at - b.at);
	if (efx.length) s.efx = efx.sort((a, b) => a.at - b.at);
	const more: Record<string, unknown> = isObj(v.more) ? { ...v.more } : {};
	for (const k of Object.keys(v)) if (!['id', 'name', 'actors', 'lines', 'when', 'cam', 'efx', 'more'].includes(k)) more[k] = v[k];
	if (Object.keys(more).length) s.more = more;
	return s;
}
export function newSceneId(taken: Iterable<string> = []): string {
	const used = new Set(taken);
	for (;;) {
		const id = `sc-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
		if (!used.has(id)) return id;
	}
}
export function blankScene(taken: Iterable<string> = [], name = 'New scene'): Scene {
	return { id: newSceneId(taken), name, actors: [{ who: 'you', x: 0, face: 1, clips: [] }], lines: [], when: { k: 'off' } };
}
/**
 * A scene out of a recording of everyone (takes.ts stopAll): you play your take, each of the others waits until he
 * came in and then plays his, from where he was. Nothing starts it: it lies in the Director's list to be worked on.
 */
export function sceneFromCast(id: string, name: string, mine: Take, cast: CastTake[]): Scene {
	const face = (t: Take): 1 | -1 => ((t.rows[0]?.[2] ?? 1) >= 0 ? 1 : -1);
	const actors: Actor[] = [{ who: 'you', x: 0, face: face(mine), clips: [{ k: 'take', id: mine.id }] }];
	for (const c of cast.slice(0, MAX_ACTORS - 1)) {
		const y = Math.round(c.oy);
		actors.push({ who: c.take.who ?? 'random', x: Math.round(c.ox), ...(y ? { y } : {}), face: face(c.take), clips: [...(c.at >= 50 ? [{ k: 'wait' as const, ms: Math.min(20000, c.at) }] : []), { k: 'take', id: c.take.id }] });
	}
	return { id, name: name.slice(0, 40), actors, lines: [], when: { k: 'off' } };
}
type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function parseScenes(text: string | null): ScenesSave {
	const out: ScenesSave = { v: 1, scenes: [], played: [] };
	if (!text) return out;
	let o: unknown;
	try {
		o = JSON.parse(text);
	} catch {
		return out;
	}
	if (!isObj(o)) return out;
	const seen = new Set<string>();
	for (const raw of Array.isArray(o.scenes) ? o.scenes : []) {
		const s = cleanScene(raw);
		if (!s || seen.has(s.id) || out.scenes.length >= MAX_SCENES) continue;
		seen.add(s.id);
		out.scenes.push(s);
	}
	out.played = (Array.isArray(o.played) ? o.played : []).filter((x): x is string => typeof x === 'string' && ID_OK.test(x)).slice(0, 400);
	const more: Record<string, unknown> = isObj(o.more) ? { ...o.more } : {};
	for (const k of Object.keys(o)) if (!['v', 'scenes', 'played', 'more'].includes(k)) more[k] = o[k];
	if (Object.keys(more).length) out.more = more;
	return out;
}
export function readScenes(store: Store | null): ScenesSave {
	try {
		return parseScenes(store?.getItem(SCENES_KEY) ?? null);
	} catch {
		return { v: 1, scenes: [], played: [] };
	}
}
export function writeScenes(store: Store | null, s: ScenesSave): boolean {
	try {
		store?.setItem(SCENES_KEY, JSON.stringify(s));
		return !!store;
	} catch {
		return false;
	}
}
export function upsertScene(s: ScenesSave, sc: Scene): ScenesSave {
	const i = s.scenes.findIndex((x) => x.id === sc.id);
	return { ...s, scenes: i < 0 ? [...s.scenes, sc].slice(0, MAX_SCENES) : s.scenes.map((x, j) => (j === i ? sc : x)) };
}
export const dropScene = (s: ScenesSave, id: string): ScenesSave => ({ ...s, scenes: s.scenes.filter((x) => x.id !== id), played: s.played.filter((x) => x !== id) });
