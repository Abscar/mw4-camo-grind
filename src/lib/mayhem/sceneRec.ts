/**
 * Abscars Madness: RECORD STRAIGHT INTO A SCENE (2026-12-09, the user: "i den här directorn vill jag bara kunna trycka
 * på record och styra gubben precis som om jag vore in-game … och sen har jag spelat in en scen. Måste vi komplicera
 * det med plus move, plus walk?"). The Director's Record button starts the real game on a bare stage (`recPlan`): you
 * stand where the chosen actor stands when the scene so far has ended, the scene's enemy actors stand where they
 * ended (real enemies that do not think: you can hit, shoot and throw them), and you play with the game's own
 * controls. Stop: what you did is the actor's next clip, what happened to the others is theirs (`recMerge`), all in
 * step with each other. Stop motion, lines and the rest go on top in the Director as before.
 */
import type { Level } from './levels.ts';
import { TAIL_MS, actorMs, sceneAt, sceneMs, type Actor, type Clip, type Lib, type Scene, MAX_ACTORS, MAX_CLIPS } from './scenes.ts';
import type { CastTake, Take } from './takes.ts';
import { ANCHOR, backdropOf } from './sceneEdit.ts';

export const REC_STAGE_ID = 'rec-stage';
const W = 4000;
/** the enemy kinds the game can put on the stage (engine.ts EnemyKind) */
const ENEMY = ['random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'] as const;
type Kind = (typeof ENEMY)[number];
const isEnemy = (w: string): w is Kind => (ENEMY as readonly string[]).includes(w);

export interface RecPlan {
	scene: string;
	/** which actor you play */
	me: number;
	/** the scene's length when the recording starts: everything recorded comes after it */
	t0: number;
	/** the stage to play on, where you start on it and which way you face */
	level: Level;
	startX: number;
	face: 1 | -1;
	/** the world x of the scene's own x = 0 */
	ox: number;
	/** every actor when the recording starts: where (scene coords), facing, how long his own clips are, is he on the stage */
	ends: { x: number; y: number; face: 1 | -1; len: number; on: boolean }[];
}
export function recPlan(scene: Scene, me: number, lib: Lib): RecPlan {
	me = Math.max(0, Math.min(scene.actors.length - 1, me));
	// (the end of what happens in it: without the quiet moment a scene ends on)
	const t0 = Math.max(0, sceneMs(scene, lib) - TAIL_MS);
	const shot = sceneAt(scene, t0, lib);
	const ends = shot.actors.map((a, i) => ({
		x: Math.round(a.x),
		y: Math.round(a.y),
		face: a.pose.facing,
		len: actorMs(scene.actors[i], lib),
		// (someone lying on the floor stays lying: he is not put on the stage again)
		on: i !== me && isEnemy(a.who) && !a.rag
	}));
	// (a painting: the stage is that painting, the scene's x = 0 at ANCHOR of it; a level look: a long stage round you)
	const bd = backdropOf(scene);
	const pic = bd.file && bd.w && bd.h && bd.floor ? { file: bd.file, w: bd.w, h: bd.h, floor: bd.floor } : null;
	const w = pic ? Math.max(240, Math.round(pic.w)) : W;
	const ox = pic ? Math.round(w * ANCHOR) : W / 2 - (ends[me]?.x ?? 0);
	const startX = Math.max(30, Math.min(w - 30, ox + (ends[me]?.x ?? 0)));
	const level: Level = {
		id: REC_STAGE_ID,
		name: 'Scene',
		hint: 'F8 stops the recording and puts it in the scene.',
		theme: bd.theme,
		w,
		ground: [[0, w]],
		...(pic ? { scenePic: pic } : {}),
		// (the others who are not enemies stand there as they are: squad mates, you while you play someone else)
		standIns: ends.flatMap((e, i) => (i !== me && !e.on && !shot.actors[i].rag ? [{ who: scene.actors[i].who === 'you' ? 'abscar' : scene.actors[i].who, x: ox + e.x, y: e.y, face: e.face }] : [])),
		platforms: [],
		blocks: [],
		crates: [],
		barrels: [],
		lasers: [],
		switches: [],
		keys: [],
		guns: [],
		burgers: [],
		enemies: ends.flatMap((e, i) => (e.on ? [{ kind: scene.actors[i].who as Kind, x: Math.max(40, Math.min(w - 40, ox + e.x)) }] : [])),
		checkpoints: [],
		start: startX,
		exit: w + 400
	};
	return { scene: scene.id, me, t0, level, startX, face: ends[me]?.face ?? 1, ox, ends };
}

const firstFace = (t: Take): 1 | -1 => ((t.rows[0]?.[2] ?? 1) >= 0 ? 1 : -1);
/** the clips that put `take` on an actor `at` ms into the scene, played exactly as it was recorded */
function put(a: Actor, len: number, face: 1 | -1, at: number, take: Take) {
	const add: Clip[] = [];
	for (let pad = Math.round(at - len); pad >= 50; pad -= 20000) add.push({ k: 'wait', ms: Math.min(20000, pad) });
	// (an actor facing the other way than the take began would play it mirrored: undo that)
	add.push({ k: 'take', id: take.id, ...(firstFace(take) !== face ? { mirror: true } : {}) });
	if (a.clips.length + add.length > MAX_CLIPS) return false;
	a.clips.push(...add);
	return true;
}
/**
 * The scene with a recording added: your take on the actor you played, each recorded body on the actor that stood
 * there (same kind, nearest), anyone else as a new actor. Returns the scene and how many others are in it.
 */
export function recMerge(scene: Scene, plan: RecPlan, mine: Take, cast: CastTake[]): { scene: Scene; others: number; full: boolean } {
	const s = JSON.parse(JSON.stringify(scene)) as Scene;
	const me = s.actors[plan.me], end = plan.ends[plan.me];
	if (!me || !end) return { scene, others: 0, full: false };
	let full = !put(me, end.len, end.face, plan.t0, mine);
	if (full) return { scene, others: 0, full };
	const used = new Set<number>();
	let others = 0;
	for (const c of cast) {
		// where he stood when he came into the recording, in the scene's own coordinates
		const x = end.x + c.ox, y = end.y + c.oy;
		let best = -1, bd = 90;
		plan.ends.forEach((e, i) => {
			if (!e.on || used.has(i) || s.actors[i]?.who !== c.take.who) return;
			const d = Math.abs(e.x - x);
			if (d < bd) (best = i), (bd = d);
		});
		if (best >= 0) {
			used.add(best);
			if (put(s.actors[best], plan.ends[best].len, plan.ends[best].face, plan.t0 + c.at, c.take)) others++;
			else full = true;
		} else if (s.actors.length < MAX_ACTORS) {
			const a: Actor = { who: c.take.who ?? 'random', x: Math.round(x), ...(Math.round(y) ? { y: Math.round(y) } : {}), face: firstFace(c.take), clips: [] };
			put(a, 0, a.face, plan.t0 + c.at, c.take);
			s.actors.push(a);
			others++;
		} else full = true;
	}
	return { scene: s, others, full };
}
