/**
 * Abscars Madness: keeping what the record button caught (takes.ts). Your own take goes in the list as before; when
 * others were recorded with you (a mission: enemies, mates, bodies that fell) each gets a take too and the whole thing
 * becomes a scene in the Director's list (scenes.ts sceneFromCast), ready to be put in a level or worked on.
 */
import { addTake, newTakeId, readTakes, writeTakes, type TakeRecorder } from './takes.ts';
import { newSceneId, readScenes, sceneFromCast, upsertScene, writeScenes } from './scenes.ts';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface RecText {
	who: Record<string, string>;
	dir: { takeName: (n: number) => string; recSaved: (n: string) => string; recNone: string; recSavedAll: (n: string, others: number) => string; castScene: (n: string) => string };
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
		if (writeScenes(store, upsertScene(scenes, sc))) return T.dir.recSavedAll(name, cast.length);
		return T.dir.recSaved(take.name);
	}
	// alone (the HQ), or no room for everyone: your own take at least
	return writeTakes(store, addTake(all, take)) ? T.dir.recSaved(take.name) : T.dir.recNone;
}
