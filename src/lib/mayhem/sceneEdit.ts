/**
 * Abscars Madness: THE SIMPLE STUDIO's rules (2026-12-09, the user: "jag vill ha ett enklare upplägg i programmet i
 * admin-rummet … förenkla hela processen till att bygga cutscenes och spela in", then "gör alla 5"): one big Record
 * button, three modes (Record / Fine-tune / Watch), pick the place and the others with pictures, a timeline of blocks
 * like a video editor, and your latest scenes on top. Screens: MadnessStudio.svelte + MadnessTimeline.svelte.
 *
 * A scene's place (which backdrop the recording stage has) and when it was last touched live in the scene's `more`
 * (`more.stage`, `more.at`): older pages keep them without knowing them.
 */
import type { Theme } from './levels.ts';
import { MAX_ACTORS, MAX_CLIPS, MAX_EFX, MAX_SHOTS, SP_MAX, SP_MIN, actorAt, clipMs, hasSpeed, innerMs, newSceneId, outerMs, spOf, type Actor, type Clip, type Efx, type Lib, type Scene, type ScenesSave, type Shot } from './scenes.ts';
import { takeAt, takeMs } from './takes.ts';

/** the places you can record in: a backdrop of the game + a level whose small picture shows it (missionPics.ts) */
export const STAGES: readonly { id: Theme; pic: string }[] = [
	{ id: 'warehouse', pic: 'w1' },
	{ id: 'office', pic: 'o1' },
	{ id: 'diner', pic: 'd1' },
	{ id: 'tower', pic: 'v1' },
	{ id: 'factory', pic: 'f1' },
	{ id: 'docks', pic: 'p1' },
	{ id: 'depths', pic: 'v5' }
];
/**
 * EVERY BACKGROUND a scene can have (2026-12-10, the user: "kanske till och med i efterhand ändra bakgrunden och ändra
 * vart vi är någonstans"): a level's backdrop (the recording stage IS that level's look), a painted HQ room, or a
 * painted place (Skeddbar, the places you drive to). A painting is `w` × `h` units with the feet line `floor` units
 * from its top; its file is `file` (sceneBackdrops.ts turns it into a picture). The scene's x = 0 stands at
 * `ANCHOR` of a painting's width. Ids are STORED in `more.stage` (the old ids are the level themes).
 */
export interface Backdrop {
	id: string;
	group: 'level' | 'hq' | 'place';
	/** the level look under it (the recording stage's ground / pits) */
	theme: Theme;
	/** level: the missionPics level id of its small picture */
	pic?: string;
	/** a painting: its file (folder/name under assets/mayhem) and size in units */
	file?: string;
	w?: number;
	h?: number;
	floor?: number;
}
export const ANCHOR = 0.3;
/** an HQ room painting: 4 px per unit, its bottom edge = the floor (roomPics.ts) */
const room = (id: string, wpx: number, hpx = 872): Backdrop => ({ id: `hq-${id}`, group: 'hq', theme: 'office', file: `hq/${id}`, w: wpx / 4, h: hpx / 4, floor: hpx / 4 });
/** a place you drive to (a front-on painting, 1600 × 900): shown 240 units tall, feet near the bottom */
const place = (id: string, file: string, wpx = 1600, hpx = 900): Backdrop => ({ id: `pl-${id}`, group: 'place', theme: 'diner', file, w: Math.round((240 * wpx) / hpx), h: 240, floor: 221 });
export const BACKDROPS: readonly Backdrop[] = [
	...STAGES.map((s): Backdrop => ({ id: s.id, group: 'level', theme: s.id, pic: s.pic })),
	room('sim', 3840),
	room('war', 1920, 920),
	room('admin', 1920),
	room('armory', 1920),
	room('lab', 1920),
	room('workshop', 3840, 920),
	room('gym', 1920),
	room('barber', 1920),
	room('dealer', 1920),
	room('garage', 1920),
	room('pgarage', 1920, 920),
	// Skeddbar inside: the side-on painting you walk through (barWalk.ts: 4 px per unit, feet at 196)
	{ id: 'pl-bar', group: 'place', theme: 'diner', file: 'skeddbar/bar', w: 847, h: 217, floor: 196 },
	place('skeddbar', 'trip/skeddbar'),
	place('macken', 'trip/macken'),
	place('smokespot', 'trip/smokespot', 1672, 941),
	place('stash', 'trip/stash')
];
export const BACKDROP_BY_ID = new Map(BACKDROPS.map((b) => [b.id, b]));
export const backdropOf = (s: Scene): Backdrop => BACKDROP_BY_ID.get(String(s.more?.stage ?? '')) ?? BACKDROPS[0];
/** the scene's background id (an unknown or missing one = the warehouse) */
export const stageOf = (s: Scene): string => backdropOf(s).id;
/** the scene with another background (everything in it stays as it is) */
export const withStage = (s: Scene, id: string): Scene => (BACKDROP_BY_ID.has(id) ? { ...s, more: { ...s.more, stage: id } } : s);
/**
 * "Plays when": a scene may wait until you have cleared this many levels (2026-12-10, the user: "när man har klarat 20
 * banor … och du går in i simulatorrummet så bara oj! Och så startas en scen"). Lives in `more.after`.
 */
export const afterOf = (s: Scene): number => (typeof s.more?.after === 'number' && Number.isFinite(s.more.after) ? Math.max(0, Math.min(999, Math.round(s.more.after))) : 0);
export const withAfter = (s: Scene, n: number): Scene => ({ ...s, more: { ...s.more, after: Math.max(0, Math.min(999, Math.round(n) || 0)) } });
export const touchedAt = (s: Scene): number => (typeof s.more?.at === 'number' ? s.more.at : 0);
/** the scene, marked as touched now (it goes first under "Latest") */
export const touch = (s: Scene, now = Date.now()): Scene => ({ ...s, more: { ...s.more, at: now } });
/** the latest scenes first (never touched = in the order they were made, newest first) */
export function latest(save: ScenesSave, n = 5): Scene[] {
	return save.scenes
		.map((s, i) => ({ s, i }))
		.sort((a, b) => touchedAt(b.s) - touchedAt(a.s) || b.i - a.i)
		.slice(0, n)
		.map((x) => x.s);
}

/** the enemies you can put on the stage, and how many of each at most */
export const CAST_KINDS = ['phillestar', 'lars', 'jeeven', 'ingman', 'aw', 'joker', 'meili', 'random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'] as const;
/** the squad (they stand in the recording as themselves but do not move: give them stop motion / ready moves) */
export const SQUAD_KINDS: readonly string[] = ['phillestar', 'lars', 'jeeven', 'ingman', 'aw', 'joker', 'meili'];
export type CastKind = (typeof CAST_KINDS)[number];
export const CAST_MAX = 4;
/** how many of this one may stand in a scene (one of each squad mate) */
export const castMax = (k: string) => (SQUAD_KINDS.includes(k) ? 1 : CAST_MAX);
/** a fresh scene for a recording: you, and the chosen enemies standing in a row in front of you, facing you */
export function setupScene(taken: Iterable<string>, name: string, stage: string, cast: Partial<Record<CastKind, number>>, now = Date.now()): Scene {
	const actors: Actor[] = [{ who: 'you', x: 0, face: 1, clips: [] }];
	for (const k of CAST_KINDS) {
		for (let i = 0; i < Math.min(SQUAD_KINDS.includes(k) ? 1 : CAST_MAX, Math.max(0, Math.floor(cast[k] ?? 0))) && actors.length < MAX_ACTORS; i++) actors.push({ who: k, x: 150 + actors.length * 80, face: -1, clips: [] });
	}
	return { id: newSceneId(taken), name: name.slice(0, 40), actors, lines: [], when: { k: 'off' }, more: { stage, at: now } };
}
/** the same scene with nothing recorded in it: everyone back at his first spot ("Record again") */
export const emptied = (s: Scene, now = Date.now()): Scene => ({ ...s, actors: s.actors.map((a) => ({ ...a, clips: [] })), lines: [], more: { ...s.more, at: now } });

/** where each of an actor's blocks lies on the timeline */
export function blocks(a: Actor, lib: Lib): { at: number; ms: number }[] {
	let at = 0;
	return a.clips.map((c) => {
		const ms = clipMs(c, lib);
		const b = { at, ms };
		at += ms;
		return b;
	});
}
/** which block of the actor is playing at `ms` (-1 = none) */
export function blockAt(a: Actor, ms: number, lib: Lib): number {
	return blocks(a, lib).findIndex((b) => ms >= b.at && ms < b.at + b.ms);
}
/** a block moved to another place in the actor's row */
export function moveClip(s: Scene, actor: number, from: number, to: number): Scene {
	const a = s.actors[actor];
	if (!a || from === to || from < 0 || from >= a.clips.length) return s;
	const clips = [...a.clips];
	const [c] = clips.splice(from, 1);
	clips.splice(Math.max(0, Math.min(clips.length, to)), 0, c);
	return { ...s, actors: s.actors.map((x, i) => (i === actor ? { ...x, clips } : x)) };
}
export function dropClip(s: Scene, actor: number, i: number): Scene {
	const a = s.actors[actor];
	if (!a || i < 0 || i >= a.clips.length) return s;
	return { ...s, actors: s.actors.map((x, j) => (j === actor ? { ...x, clips: x.clips.filter((_, k) => k !== i) } : x)) };
}
/** the shortest piece a cut may leave */
export const CUT_MIN = 80;
/**
 * Cut the actor's block that is playing at `ms` in two, right there. A recording, a walk and a pause can be cut (it
 * plays exactly as before, now as two blocks); a stop motion and a turn cannot. Returns the same scene when it can't.
 */
export function splitClip(s: Scene, actor: number, ms: number, lib: Lib): Scene {
	const a = s.actors[actor];
	if (!a || a.clips.length >= MAX_CLIPS) return s;
	const bl = blocks(a, lib);
	const i = bl.findIndex((b) => ms >= b.at + CUT_MIN && ms <= b.at + b.ms - CUT_MIN);
	if (i < 0) return s;
	const c = a.clips[i], k = ms - bl[i].at;
	let two: [Clip, Clip] | null = null;
	const sp = hasSpeed(c) && spOf(c) !== 1 ? { sp: spOf(c) } : {};
	if (c.k === 'wait') two = [{ k: 'wait', ms: Math.round(k) }, { k: 'wait', ms: Math.round(c.ms - k) }];
	else if (c.k === 'walk') {
		const d = Math.round((c.dx * k) / bl[i].ms);
		if (d && c.dx - d) two = [{ k: 'walk', dx: d, ...sp }, { k: 'walk', dx: c.dx - d, ...sp }];
	} else if (c.k === 'take') {
		const tk = lib.take(c.id);
		if (tk) {
			// (a block played faster / slower: `k` ms of it is k × speed ms of the recording)
			const from = c.from ?? 0, cut = Math.round(from + k * spOf(c)), to = c.to ?? takeMs(tk);
			// how the take is turned now, and how the second piece must be marked to stay turned the same way: a piece
			// is mirrored when its actor faces the other way than the take BEGAN, and he may have turned by the cut
			const first = (tk.rows[0]?.[2] ?? 1) >= 0 ? 1 : -1;
			const face1 = actorAt({ ...a, clips: [...a.clips.slice(0, i), { k: 'wait', ms: 1000 }] }, bl[i].at + 1, lib).pose.facing;
			const mirror = (first !== face1) !== !!c.mirror;
			const face2 = takeAt(tk, cut, mirror)?.pose.facing ?? face1;
			const m2 = mirror !== (first !== face2);
			two = [
				{ k: 'take', id: c.id, ...(c.mirror ? { mirror: true as const } : {}), ...(from > 0 ? { from } : {}), to: cut, ...sp },
				{ k: 'take', id: c.id, ...(m2 ? { mirror: true as const } : {}), from: cut, ...(c.to != null ? { to } : {}), ...sp }
			];
		}
	}
	if (!two) return s;
	const clips = [...a.clips.slice(0, i), ...two, ...a.clips.slice(i + 1)];
	return { ...s, actors: s.actors.map((x, j) => (j === actor ? { ...x, clips } : x)) };
}
/**
 * Cut EVERYONE at `ms` (the user, 2026-12-10: "när man kuttar videon så vill jag att det ska kutta för alla gubbarna"):
 * each actor whose block there can be cut gets it cut in two; the others (a stop motion, a turn, nothing playing, too
 * close to an edge) stay as they are. Returns the same scene when nobody could be cut.
 */
export function splitAll(s: Scene, ms: number, lib: Lib): Scene {
	let n = s;
	for (let i = 0; i < s.actors.length; i++) n = splitClip(n, i, ms, lib);
	return n;
}
/** `splitAll` at a moment of the TIMELINE (scene time: after a freeze frame the blocks lie later than their own time) */
export const splitAllAt = (s: Scene, ms: number, lib: Lib): Scene => splitAll(s, innerMs(s, ms), lib);
/** the actor's blocks as they lie on the timeline (scene time: a freeze frame inside a block makes it longer) */
export function blocksOut(s: Scene, a: Actor, lib: Lib): { at: number; ms: number }[] {
	return blocks(a, lib).map((b) => {
		const at = outerMs(s, b.at);
		return { at, ms: outerMs(s, b.at + b.ms) - at };
	});
}

// ---------- speed per block (2026-12-10, the user: "hur fort just det ska gå … supermegasnabbt eller slowmotion") ----------
/** the block played at `sp` × its own speed (1 = as made; a pause or a turn has no speed and stays as it is) */
export function withSpeed(s: Scene, actor: number, i: number, sp: number): Scene {
	const c = s.actors[actor]?.clips[i];
	if (!c || !hasSpeed(c)) return s;
	const v = Math.round(Math.min(SP_MAX, Math.max(SP_MIN, sp || 1)) * 100) / 100;
	const { sp: _old, ...rest } = c as Clip & { sp?: number };
	const n = (v === 1 ? rest : { ...rest, sp: v }) as Clip;
	return { ...s, actors: s.actors.map((x, j) => (j === actor ? { ...x, clips: x.clips.map((y, k) => (k === i ? n : y)) } : x)) };
}

// ---------- the camera row and the effects row ----------
const byAt = <T extends { at: number }>(xs: T[]) => [...xs].sort((a, b) => a.at - b.at);
/** a camera shot added at `at` (in scene time) */
export function addShot(s: Scene, sh: Shot): Scene {
	if ((s.cam?.length ?? 0) >= MAX_SHOTS) return s;
	return { ...s, cam: byAt([...(s.cam ?? []), { ...sh, at: Math.max(0, Math.round(sh.at)), ms: Math.max(100, Math.round(sh.ms)) }]) };
}
/** shot `i` changed (and the row kept in time order); the new index comes back with it */
export function setShot(s: Scene, i: number, ch: Partial<Shot>): { s: Scene; i: number } {
	const cam = s.cam ?? [];
	if (!cam[i]) return { s, i };
	const n = { ...cam[i], ...ch };
	n.at = Math.max(0, Math.round(n.at));
	n.ms = Math.max(100, Math.round(n.ms));
	const row = byAt(cam.map((c, j) => (j === i ? n : c)));
	return { s: { ...s, cam: row }, i: row.indexOf(n) };
}
export function dropShot(s: Scene, i: number): Scene {
	const cam = (s.cam ?? []).filter((_, j) => j !== i);
	const { cam: _c, ...rest } = s;
	return cam.length ? { ...rest, cam } : rest;
}
/**
 * A freeze frame puts time INTO the scene (everyone stands still, then goes on): the camera shots and effects after it
 * move along with the blocks, `d` ms (negative = back, when a freeze gets shorter or goes away). `skip` stays put.
 */
function shiftAfter(s: Scene, at: number, d: number, skip?: Efx): Scene {
	if (!d) return s;
	const cam = s.cam?.map((c) => (c.at >= at ? { ...c, at: Math.max(0, c.at + d) } : c));
	const efx = s.efx?.map((e) => (e !== skip && e.at > at ? { ...e, at: Math.max(0, e.at + d) } : e));
	return { ...s, ...(cam ? { cam } : {}), ...(efx ? { efx } : {}) };
}
export function addEfx(s: Scene, e: Efx): Scene {
	if ((s.efx?.length ?? 0) >= MAX_EFX) return s;
	const n = { ...e, at: Math.max(0, Math.round(e.at)) } as Efx;
	const sh = n.k === 'freeze' ? shiftAfter(s, n.at, n.ms) : s;
	return { ...sh, efx: byAt([...(sh.efx ?? []), n]) };
}
export function setEfx(s: Scene, i: number, ch: Partial<Efx>): { s: Scene; i: number } {
	const ex = s.efx ?? [];
	if (!ex[i]) return { s, i };
	const n = { ...ex[i], ...ch } as Efx;
	n.at = Math.max(0, Math.round(n.at));
	// (a freeze made longer / shorter pushes what comes after it along; one dragged elsewhere does not)
	const d = n.k === 'freeze' && n.at === ex[i].at ? n.ms - ex[i].ms : 0;
	const sh = d ? shiftAfter(s, n.at, d, ex[i]) : s;
	const row = byAt((sh.efx ?? ex).map((e, j) => (j === i ? n : e)));
	return { s: { ...sh, efx: row }, i: row.indexOf(n) };
}
export function dropEfx(s: Scene, i: number): Scene {
	const gone = s.efx?.[i];
	const sh = gone?.k === 'freeze' ? shiftAfter(s, gone.at, -gone.ms, gone) : s;
	const efx = (sh.efx ?? []).filter((_, j) => j !== i);
	const { efx: _e, ...rest } = sh;
	return efx.length ? { ...rest, efx } : rest;
}
/** someone taken out of the scene (the Studio never takes out the first one, you): his lines and camera shots go with him, the others' shots keep pointing at the right man */
export function dropActor(s: Scene, i: number): Scene {
	if (i < 0 || i >= s.actors.length) return s;
	const cam = (s.cam ?? []).filter((c) => c.a !== i).map((c) => (c.a > i ? { ...c, a: c.a - 1 } : c));
	const { cam: _c, ...rest } = s;
	return {
		...rest,
		actors: s.actors.filter((_, j) => j !== i),
		lines: s.lines.filter((l) => l.a !== i).map((l) => (l.a > i ? { ...l, a: l.a - 1 } : l)),
		...(cam.length ? { cam } : {})
	};
}
/** the phone call's parts: the ready move he answers with, how long he talks */
export const PHONE_MOVE = 'mv-phone';
export const PHONE_TALK = 2500;
/**
 * A PHONE CALL in one go (the user's example): actor `actor` answers the phone after his block `after` (-1 = at the
 * end of his row), keeps it at his ear while he says `text`, and the camera goes close on him (neck and up) the whole
 * time and back to wide after. `talk` = how long he talks (ms).
 */
export function phoneCall(s: Scene, actor: number, after: number, text: string, lib: Lib, talk = PHONE_TALK): Scene {
	const a = s.actors[actor];
	if (!a || a.clips.length >= MAX_CLIPS || !lib.move(PHONE_MOVE)) return s;
	const at = after >= 0 ? Math.min(a.clips.length, after + 1) : a.clips.length;
	const clip: Clip = { k: 'move', id: PHONE_MOVE, hold: Math.max(500, Math.round(talk)) };
	const clips = [...a.clips.slice(0, at), clip, ...a.clips.slice(at)];
	let n: Scene = { ...s, actors: s.actors.map((x, j) => (j === actor ? { ...x, clips } : x)) };
	const b = blocks(n.actors[actor], lib)[at];
	const pick = clipMs({ ...clip, hold: 0 }, lib);
	const line = text.trim().slice(0, 140);
	if (line) n = { ...n, lines: [...n.lines, { a: actor, at: Math.round(b.at + pick * 0.7), ms: Math.max(1200, Math.round(b.ms - pick * 0.7)), text: line }] };
	n = addShot(n, { at: outerMs(n, b.at), ms: Math.round(outerMs(n, b.at + b.ms) - outerMs(n, b.at)), a: actor, f: 'close', ease: 'glide' });
	return n;
}
