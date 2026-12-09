/**
 * Abscars Madness: keeping what the record button caught (takes.ts). Your own take goes in the list as before; when
 * others were recorded with you (a mission: enemies, mates, bodies that fell) each gets a take too and the whole thing
 * becomes a scene in the Director's list (scenes.ts sceneFromCast), ready to be put in a level or worked on.
 */
import { addTake, newTakeId, readTakes, writeTakes, type TakeRecorder } from './takes.ts';
import { newSceneId, readScenes, sceneFromCast, upsertScene, writeScenes } from './scenes.ts';
import { recMerge, type RecPlan } from './sceneRec.ts';
import { touch } from './sceneEdit.ts';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface RecText {
	who: Record<string, string>;
	dir: { takeName: (n: number) => string; recSaved: (n: string) => string; recNone: string; recSavedAll: (n: string, others: number) => string; castScene: (n: string) => string; recInto: (scene: string, others: number) => string; recFull: string };
}
/** stop the recorder and save it all; returns what to tell the player */
export function saveRecording(store: Store | null, rec: TakeRecorder, T: RecText): string {
	const all = readTakes(store);
	const used = new Set(all.takes.map((t) => t.id));
	const newId = () => {
		const id = newTakeId(used);
		used.add(id);
		return id;
	};
	const name = T.dir.takeName(all.takes.filter((t) => !t.who).length + 1);
	const { take, cast } = rec.stopAll(newId, name, (who) => `${name} · ${T.who[who] ?? who}`);
	if (!take) return T.dir.recNone;
	let withAll = addTake(all, take);
	for (const c of cast) withAll = addTake(withAll, c.take);
	if (cast.length && writeTakes(store, withAll)) {
		const scenes = readScenes(store);
		const sc = sceneFromCast(newSceneId(scenes.scenes.map((s) => s.id)), T.dir.castScene(name), take, cast);
		if (writeScenes(store, upsertScene(scenes, touch(sc)))) return T.dir.recSavedAll(name, cast.length);
		return T.dir.recSaved(take.name);
	}
	// alone (the HQ), or no room for everyone: your own take at least
	return writeTakes(store, addTake(all, take)) ? T.dir.recSaved(take.name) : T.dir.recNone;
}

/** the Director's Record (sceneRec.ts): stop the recorder and put it all into the scene it was recorded for */
export function saveSceneRecording(store: Store | null, rec: TakeRecorder, T: RecText, plan: RecPlan): string {
	const all = readTakes(store);
	const scenes = readScenes(store);
	const sc = scenes.scenes.find((s) => s.id === plan.scene);
	const used = new Set(all.takes.map((t) => t.id));
	const newId = () => {
		const id = newTakeId(used);
		used.add(id);
		return id;
	};
	const name = T.dir.takeName(all.takes.filter((t) => !t.who).length + 1);
	const { take, cast } = rec.stopAll(newId, name, (who) => `${name} · ${T.who[who] ?? who}`);
	if (!take || !sc) return T.dir.recNone;
	const m = recMerge(sc, plan, take, cast);
	if (m.scene === sc) return T.dir.recFull;
	let withAll = addTake(all, take);
	for (const c of cast) withAll = addTake(withAll, c.take);
	if (!writeTakes(store, withAll) || !writeScenes(store, upsertScene(scenes, touch(m.scene)))) return T.dir.recNone;
	return T.dir.recInto(sc.name, m.others);
}
