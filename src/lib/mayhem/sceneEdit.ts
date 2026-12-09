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
import { MAX_ACTORS, MAX_CLIPS, actorAt, clipMs, newSceneId, type Actor, type Clip, type Lib, type Scene, type ScenesSave } from './scenes.ts';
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
export const stageOf = (s: Scene): Theme => {
	const v = s.more?.stage;
	return STAGES.find((x) => x.id === v)?.id ?? 'warehouse';
};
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
export const CAST_KINDS = ['random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'] as const;
export type CastKind = (typeof CAST_KINDS)[number];
export const CAST_MAX = 4;
/** a fresh scene for a recording: you, and the chosen enemies standing in a row in front of you, facing you */
export function setupScene(taken: Iterable<string>, name: string, stage: Theme, cast: Partial<Record<CastKind, number>>, now = Date.now()): Scene {
	const actors: Actor[] = [{ who: 'you', x: 0, face: 1, clips: [] }];
	for (const k of CAST_KINDS) {
		for (let i = 0; i < Math.min(CAST_MAX, Math.max(0, Math.floor(cast[k] ?? 0))) && actors.length < MAX_ACTORS; i++) actors.push({ who: k, x: 150 + actors.length * 80, face: -1, clips: [] });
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
	if (c.k === 'wait') two = [{ k: 'wait', ms: Math.round(k) }, { k: 'wait', ms: Math.round(c.ms - k) }];
	else if (c.k === 'walk') {
		const d = Math.round((c.dx * k) / bl[i].ms);
		if (d && c.dx - d) two = [{ k: 'walk', dx: d }, { k: 'walk', dx: c.dx - d }];
	} else if (c.k === 'take') {
		const tk = lib.take(c.id);
		if (tk) {
			const from = c.from ?? 0, cut = Math.round(from + k), to = c.to ?? takeMs(tk);
			// how the take is turned now, and how the second piece must be marked to stay turned the same way: a piece
			// is mirrored when its actor faces the other way than the take BEGAN, and he may have turned by the cut
			const first = (tk.rows[0]?.[2] ?? 1) >= 0 ? 1 : -1;
			const face1 = actorAt({ ...a, clips: [...a.clips.slice(0, i), { k: 'wait', ms: 1000 }] }, bl[i].at + 1, lib).pose.facing;
			const mirror = (first !== face1) !== !!c.mirror;
			const face2 = takeAt(tk, cut, mirror)?.pose.facing ?? face1;
			const m2 = mirror !== (first !== face2);
			two = [
				{ k: 'take', id: c.id, ...(c.mirror ? { mirror: true as const } : {}), ...(from > 0 ? { from } : {}), to: cut },
				{ k: 'take', id: c.id, ...(m2 ? { mirror: true as const } : {}), from: cut, ...(c.to != null ? { to } : {}) }
			];
		}
	}
	if (!two) return s;
	const clips = [...a.clips.slice(0, i), ...two, ...a.clips.slice(i + 1)];
	return { ...s, actors: s.actors.map((x, j) => (j === actor ? { ...x, clips } : x)) };
}
