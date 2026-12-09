/**
 * "Testrum: klättring" (2026-12-09, the Banplan's step 1, the movement half): a small room to try the climb surfaces
 * and the ledge grabs (climb.ts) before any real level uses them. Reached from its own card in the War room while
 * the story is put away (STORY_ON false). It pays nothing and keeps no record; the EXIT just takes you back.
 *
 * Left to right, each station one move (the floor runs all the way, nothing kills you):
 *  1. the drainpipe up a wall: ▲ at its foot, climb, step onto the wall
 *  2. the ledge: a jump from that wall falls just short of the next one, catch its edge and pull up
 *  3. the fence: climb it, ← / → along it, over the top onto the wall behind
 *  4. the ladder up to a walkway
 *  5. the rope: jump at it, climb, kick off to the right and catch the high wall's ledge
 *  6. a last tall wall: wall-jump or pipe, ledge at the top
 * Placeholder look: the warehouse theme + climbArt.ts (no GPT pictures yet).
 */
import type { Level } from './levels.ts';
import { FLOOR } from './levels.ts';

export const CLIMB_TEST_ID = 'test-climb';

const W = 2560;

export const CLIMB_TEST: Level = {
	id: CLIMB_TEST_ID,
	name: 'Testrum: klättring',
	theme: 'warehouse',
	w: W,
	hint: 'TEST ROOM: drainpipes, fences, ladders, ropes and ledges. ▲ grabs, ▲ / ▼ climb, jump kicks off.',
	ground: [[0, W]],
	platforms: [
		// 4. the walkway the ladder leads up to
		{ x: 1290, y: 190, w: 240 }
	],
	blocks: [
		// 1. the wall the drainpipe runs up
		{ id: 'ct-a', x: 300, y: 240, w: 150, h: FLOOR - 240, kind: 'wall' },
		// 2. the higher wall a jump from A just misses
		{ id: 'ct-b', x: 600, y: 170, w: 160, h: FLOOR - 170, kind: 'wall' },
		// 3. the wall behind the fence
		{ id: 'ct-c', x: 1000, y: 300, w: 130, h: FLOOR - 300, kind: 'wall' },
		// 5. the high wall past the rope
		{ id: 'ct-d', x: 1820, y: 210, w: 150, h: FLOOR - 210, kind: 'wall' },
		// 6. the last tall wall, and a facing wall to kick between
		{ id: 'ct-e', x: 2160, y: 120, w: 60, h: FLOOR - 120, kind: 'wall' },
		{ id: 'ct-f', x: 2050, y: 230, w: 26, h: 150, kind: 'wall' }
	],
	climbs: [
		{ kind: 'pipe', x: 292, top: 240 },
		{ kind: 'fence', x: 900, w: 96, top: 300 },
		{ kind: 'ladder', x: 1310, top: 190 },
		{ kind: 'rope', x: 1690, top: 110, bottom: 380 },
		{ kind: 'pipe', x: 2152, top: 120 }
	],
	ledges: [
		{ x: 300, y: 240, dir: 1 },
		{ x: 450, y: 240, dir: -1 },
		{ x: 600, y: 170, dir: 1 },
		{ x: 760, y: 170, dir: -1 },
		{ x: 1000, y: 300, dir: 1 },
		{ x: 1820, y: 210, dir: 1 },
		{ x: 1970, y: 210, dir: -1 },
		{ x: 2160, y: 120, dir: 1 },
		{ x: 2220, y: 120, dir: -1 }
	],
	crates: [],
	barrels: [],
	lasers: [],
	switches: [],
	keys: [],
	guns: [],
	burgers: [],
	enemies: [],
	checkpoints: [560, 860, 1240, 1600, 2010],
	start: 90,
	exit: W - 160
};

/** the War room card's words */
export const CLIMB_TEST_TEXT = {
	kicker: 'Test room',
	sub: 'Pipes · fences · ladders · ropes · ledges',
	note: 'The new movement for the coming levels. Try it and say if it feels right.'
};
