/**
 * Abscars Madness' levels (2026-11-23, the user: "bygg massor med banor … ta mig framåt i spelet genom att döda,
 * men också lite pussel för att ta sig vidare"). Each level is a long side-scrolling stage: you fight your way to
 * the EXIT on the right. Puzzles: doors that open when an area is cleared, key cards (red / blue / yellow),
 * switches (press E or shoot them) that open doors and switch lasers off, pushable crates to climb up to ledges,
 * explosive barrels that blow up cracked walls, and pits. Checkpoints along the way.
 * Units: world px, y down, the ground at FLOOR (500). A jump reaches 150 up and ≈ 200 across.
 * Pure data, built with small helpers so the levels stay readable. Never change a level id (records use it).
 */
import type { EnemyKind } from './engine.ts';
import type { GunKind } from './guns.ts';
import type { CaveDef } from './caveMap.ts';
import type { HomeDef } from './homeRun.ts';
import type { SkillId } from './skills.ts';
import type { GearKind } from './gear.ts';
import type { StealthDef } from './stealth.ts';
import type { ClimbDef, LedgeDef } from './climb.ts';

export const FLOOR = 500;
export type Theme = 'office' | 'diner' | 'warehouse' | 'tower' | 'depths' | 'sim' | 'factory' | 'docks' | 'cave';
export type KeyColour = 'red' | 'blue' | 'yellow';
/** portal doors' looks: a stash (burgers / a gun), a vault (cash the first time), the way back */
export type PortalStyle = 'stash' | 'vault' | 'back';

export interface Block {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
	kind: 'wall' | 'door' | 'cracked' | 'shelf' | 'barricade' | 'gate';
	/** barricades: how much damage breaks it (default BARRICADE_HP) */
	hp?: number;
	/** doors: what opens them */
	lock?: { kill: string } | { key: KeyColour } | { sw: string };
}
export interface Spawn {
	kind: EnemyKind;
	x: number;
	y?: number;
	/** the area this enemy belongs to (doors with { kill: zone } wait for it) */
	zone?: string;
	gun?: GunKind | 'none';
}
export interface Level {
	id: string;
	name: string;
	theme: Theme;
	w: number;
	/** the ground, as [from, to] stretches; the gaps between are pits */
	ground: [number, number][];
	platforms: { x: number; y: number; w: number }[];
	blocks: Block[];
	crates: { x: number; y?: number }[];
	barrels: { x: number; y?: number }[];
	/** laser gates; `cycle` = it blinks on for `on` s, off for `off` s by itself (chapter 3; a switch still cuts it for good) */
	lasers: { id: string; x: number; top: number; bottom?: number; cycle?: { on: number; off: number; phase?: number } }[];
	switches: { id: string; x: number; y: number; opens: string[] }[];
	keys: { colour: KeyColour; x: number; y: number }[];
	guns: { kind: GunKind; x: number; y?: number }[];
	burgers: { x: number; y?: number }[];
	enemies: Spawn[];
	/** chapter 1: x lines you pass; chapter 2 also [x, y] spots you stand on */
	checkpoints: (number | [number, number])[];
	start: number;
	exit: number;
	/** chapter (default 1); each chapter's first level is open from the start */
	chapter?: 1 | 2 | 3;
	/** tall levels: the world's top edge (negative = above the usual screen) */
	top?: number;
	/** where you start / where the EXIT stands, when not on the ground */
	startY?: number;
	exitY?: number;
	/** moving platforms: go back and forth between (x, y) and (x + dx, y + dy) every `period` seconds */
	movers?: { x: number; y: number; w: number; dx: number; dy: number; period: number; phase?: number }[];
	/** jump pads (44 wide) that throw you up; power ≈ px/s up (1450 ≈ 500 px high) */
	pads?: { x: number; y?: number; power?: number }[];
	/** spikes on a surface (y = the surface, default the ground) */
	spikes?: { x: number; w: number; y?: number }[];
	/** rising sludge: climbs `speed` px/s after `delay` s; touching it kills */
	flood?: { speed: number; delay?: number };
	/** chapter 3: conveyor belts that carry whoever stands on them (speed px/s, + = right); on the ground (y = FLOOR,
	 * the default) or raised, where they are one-way platforms like the others */
	belts?: { x: number; y?: number; w: number; speed: number }[];
	/** chapter 3: rotten planks that give way half a second after you step on them, and come back a few seconds later */
	crumbles?: { x: number; y: number; w: number }[];
	/** chapter 3: hydraulic presses that slam down from `top` to `bottom` (default: the ceiling to the floor) every
	 * `period` s; under one when it comes down = squashed (enemies too: lure them in) */
	crushers?: { x: number; w: number; top?: number; bottom?: number; period: number; phase?: number }[];
	/** a line under the name on the level card */
	hint: string;
	/** a hidden entrance to a bonus level (2026-11-28, the user: easter eggs, "on level 3 you'd need a double jump to
	 * reach a special entrance that takes you to a bonus level you couldn't see at first"): a vent on a high ledge;
	 * (x, y) = the spot on that ledge you stand on (the ledge itself is in `platforms`), `to` = the bonus level */
	secret?: { x: number; y: number; to: string };
	/**
	 * portal doors (2026-11-29, the user: "olika slags dörrar som leder till olika ställen … som en portal"): a door
	 * standing on the ground or a ledge; the pick key (E) at it takes you out of its pair (`to` = the other door's id).
	 * Used for stash ledges up high you couldn't reach otherwise. (x, y) = where you stand (y default the ground).
	 */
	portals?: { id: string; x: number; y?: number; to: string; style: PortalStyle }[];
	/** a bonus level: not in the campaign order, opens when its secret entrance is found */
	bonus?: true;
	/** the HQ's Simulation room: no exit, endless waves of zombies until you die (engine.ts #sim) */
	sim?: true;
	/** The Cave (caveMap.ts / cave.ts): one big connected cave with its own save instead of a level */
	cave?: CaveDef;
	/** Run Home (homeRun.ts): the parkour side job with the bag and the clock */
	home?: HomeDef;
	/**
	 * a speedrun level (2026-12-01, the user: "bygg dem", the ten speedrun ideas): the same run for everyone, so the
	 * squad board is fair. No madness specials, no brawl ambushes, no gates, and everyone plays with the same moves
	 * (`kit`, never the skill tree). Open from the start; not part of the campaign's order.
	 */
	speedrun?: true;
	/** speedrun levels: the moves everyone gets (SPEED_BASE + these) */
	kit?: SkillId[];
	/** speedrun levels: medal times in seconds, [gold, silver, bronze] */
	par?: [number, number, number];
	/** speedrun gear lying in the level (gear.ts): run through it to take it; y = where it floats (default 30 over the ground) */
	gear?: { kind: GearKind; x: number; y?: number }[];
	/** hook rings for the grappling hook (gear.ts): hold E under one to swing */
	rings?: { x: number; y: number }[];
	/** ziplines (gear.ts): cables from (x0, y0) to (x1, y1); touch one with your hands and ride it downhill */
	zips?: { x0: number; y0: number; x1: number; y1: number }[];
	/** Kebabrundan (kebab.ts): you carry Da Jeeven's kebab, its heat drops all the time and good moves keep it warm */
	kebab?: true;
	/** a GPT-painted parallax backdrop instead of the theme's arena picture (backdropPics.ts) */
	backdrop?: string;
	/** the Studio's recording stage (sceneRec.ts): a painting standing still behind it (sceneBackdrops.ts; x from 0, its feet
	    line on FLOOR, `w` × `h` units), and the scene's others standing where they are (drawn, they do not move) */
	scenePic?: { file: string; w: number; h: number; floor: number };
	standIns?: { who: string; x: number; y: number; face: 1 | -1 }[];
	/** a stealth level (stealth.ts): the JAG SER DIG meter, the alarm, hiding spots and searchlights */
	stealth?: StealthDef;
	/** climb surfaces (climb.ts): drainpipes, fences, ladders and ropes; ▲ grabs, ▲ / ▼ climb, jump kicks off */
	climbs?: ClimbDef[];
	/** ledges you catch when you just miss a jump (climb.ts): a top corner, `dir` = the way you face hanging from it */
	ledges?: LedgeDef[];
}

// ---------- helpers ----------
const wall = (id: string, x: number, h: number, w = 26): Block => ({ id, x, y: FLOOR - h, w, h, kind: 'wall' });
const shelf = (id: string, x: number, y: number, w: number, h: number): Block => ({ id, x, y, w, h, kind: 'shelf' });
/** doors and cracked walls go from the ceiling (y 40) to the floor, so nobody jumps over them */
export const CEIL = 40;
/**
 * A door is a solid wall with a doorway in it (2026-11-29, the user: "istället för att alla dörrar ska vara som en
 * stor vägg … gör det till en bastant vägg med en dörr"): only the bottom DOOR_H opens, the wall above stays (a
 * juggernaut is 118 tall, so everyone fits). Doors that aren't ceiling-to-floor (hatches, short gates) open whole.
 */
export const DOOR_H = 132;
export const isWallDoor = (b: Pick<Block, 'kind' | 'y' | 'h'>) => b.kind === 'door' && b.y === CEIL && b.y + b.h === FLOOR;
const door = (id: string, x: number, lock: Block['lock'], ..._ignored: number[]): Block => ({ id, x, y: CEIL, w: 22, h: FLOOR - CEIL, kind: 'door', lock });
const cracked = (id: string, x: number, ..._ignored: number[]): Block => ({ id, x, y: CEIL, w: 34, h: FLOOR - CEIL, kind: 'cracked' });
/** a barricade (2026-11-29, the user: "outdoors or high ceilings … barriers so you can't just jump-dash through the
 * whole level"): sandbags + scrap plates + razor wire from the ceiling to the floor. Shoot it, blow it up or hit it to
 * break through; it's cover both ways (bullets and eyes stop at it) until it's down. */
export const BARRICADE_HP = 450;
export const barricade = (id: string, x: number, hp = BARRICADE_HP): Block => ({ id, x, y: CEIL, w: 30, h: FLOOR - CEIL, kind: 'barricade', hp });
/**
 * A gate (2026-11-29, replaces the barricades, the user: "gör det istället som att man går in i ett nytt rum varje
 * gång"): a solid wall with a glowing doorway; walking into it takes you into a room picked at random (rooms.ts),
 * clearing the room brings you out on the far side and the doorway stays open after that.
 */
const gate = (id: string, x: number): Block => ({ id, x, y: CEIL, w: 30, h: FLOOR - CEIL, kind: 'gate' });
const e = (kind: EnemyKind, x: number, zone?: string, y?: number, gun?: Spawn['gun']): Spawn => ({ kind, x, zone, y, gun });
/** a block anywhere (speedrun levels: walls hanging from above, pillars in pits, hall floors) */
const blk = (id: string, x: number, y: number, w: number, h: number, kind: Block['kind'] = 'wall'): Block => ({ id, x, y, w, h, kind });
const lvl = (l: Partial<Level> & Pick<Level, 'id' | 'name' | 'theme' | 'w' | 'hint'>): Level => ({
	ground: [[0, l.w]],
	platforms: [],
	blocks: [],
	crates: [],
	barrels: [],
	lasers: [],
	switches: [],
	keys: [],
	guns: [],
	burgers: [],
	enemies: [],
	checkpoints: [],
	start: 80,
	exit: l.w - 90,
	...l
});

export const LEVELS: Level[] = [
	// ===================== THE OFFICE =====================
	lvl({
		id: 'o1',
		name: 'Clock In',
		theme: 'office',
		w: 2600,
		hint: 'Fight to the exit. Glowing doorways lead into rooms: clear one and its EXIT takes you on.',
		ground: [[0, 900], [1060, 2600]],
		platforms: [{ x: 520, y: 380, w: 200 }, { x: 1500, y: 382, w: 220 }],
		guns: [{ kind: 'smg', x: 300 }],
		burgers: [{ x: 1240 }],
		enemies: [e('random', 600, undefined, undefined, 'none'), e('random', 760), e('random', 1300, 'a'), e('random', 1560, 'a', 382), e('random', 1700, 'a'), e('random', 2200)],
		blocks: [gate('x1', 1150), door('d1', 1900, { kill: 'a' }), gate('x2', 2350)],
		checkpoints: [1100]
	}),
	lvl({
		id: 'o2',
		name: 'Cubicle Hell',
		theme: 'office',
		w: 3000,
		hint: 'A red key card opens red doors. Look up.',
		platforms: [
			{ x: 600, y: 390, w: 160 },
			{ x: 800, y: 290, w: 180 },
			{ x: 1020, y: 190, w: 160 },
			{ x: 1700, y: 380, w: 240 },
			{ x: 2400, y: 250, w: 150 }
		],
		portals: [
			{ id: 'pa', x: 2300, to: 'pb', style: 'stash' },
			{ id: 'pb', x: 2510, y: 250, to: 'pa', style: 'back' }
		],
		keys: [{ colour: 'red', x: 1100, y: 150 }],
		blocks: [door('dr', 1450, { key: 'red' }), gate('x1', 2050), wall('w1', 2200, 60), door('d2', 2650, { kill: 'b' })],
		guns: [{ kind: 'ar', x: 250 }, { kind: 'lmg', x: 2440, y: 250 }],
		burgers: [{ x: 1550 }, { x: 2470, y: 250 }],
		enemies: [e('random', 500), e('sweat', 900, undefined, 290), e('random', 1250), e('sweat', 1800, 'b', 380), e('random', 1900, 'b'), e('sweat', 2350, 'b'), e('random', 2500, 'b')],
		checkpoints: [1500]
	}),
	lvl({
		id: 'o3',
		name: 'Server Room',
		theme: 'office',
		w: 3200,
		hint: 'Lasers burn. Shoot the switch to turn them off. Crates can be pushed.',
		ground: [[0, 1300], [1450, 3200]],
		lasers: [{ id: 'l1', x: 900, top: 40 }, { id: 'l2', x: 960, top: 40 }],
		switches: [{ id: 's1', x: 1150, y: 300, opens: ['l1', 'l2'] }],
		// the secret: a vent high above the start, only a Triple Jump reaches it (2026-11-29: a held jump ≈ 180 up,
		// a double ≈ 290, a triple ≈ 400; this is 330)
		platforms: [{ x: 1080, y: 330, w: 140 }, { x: 2350, y: 320, w: 200 }, { x: 300, y: 170, w: 70 }],
		secret: { x: 335, y: 170, to: 'b1' },
		crates: [{ x: 2050 }],
		keys: [{ colour: 'blue', x: 2440, y: 280 }],
		blocks: [shelf('sh', 1480, 380, 120, 120), gate('x1', 1800), door('db', 2750, { key: 'blue' })],
		guns: [{ kind: 'shotgun', x: 400 }],
		burgers: [{ x: 1700 }],
		enemies: [e('random', 600), e('sweat', 780), e('sweat', 1150, undefined, 330), e('shotty', 1700), e('random', 1900), e('sweat', 2450, undefined, 320), e('shotty', 2900)],
		checkpoints: [1460]
	}),
	lvl({
		id: 'o4',
		name: 'Corner Office',
		theme: 'office',
		w: 2600,
		hint: 'BOSS: the Juggernaut. Clear the office to get out.',
		platforms: [{ x: 900, y: 380, w: 220 }, { x: 1400, y: 380, w: 220 }, { x: 1150, y: 260, w: 220 }],
		burgers: [{ x: 1250, y: 260 }, { x: 560 }],
		guns: [{ kind: 'lmg', x: 500 }, { kind: 'launcher', x: 1260, y: 260 }],
		barrels: [{ x: 1050 }, { x: 1700 }],
		enemies: [e('sweat', 600), e('jugg', 1500, 'boss'), e('sweat', 1250, 'boss', 260), e('random', 1800, 'boss'), e('shotty', 1900, 'boss')],
		blocks: [gate('x1', 700), door('d1', 2200, { kill: 'boss' }, FLOOR - 160, 160)],
		checkpoints: [800]
	}),
	// ===================== THE DINER =====================
	lvl({
		id: 'd1',
		name: 'Drive-Thru',
		theme: 'diner',
		w: 3000,
		hint: 'Red barrels explode. Cracked walls don’t like explosions.',
		ground: [[0, 1500], [1640, 3000]],
		barrels: [{ x: 1080 }, { x: 2280 }],
		blocks: [cracked('c1', 1120), gate('x1', 1850), cracked('c2', 2320, 160), gate('x2', 2600)],
		platforms: [{ x: 1900, y: 380, w: 200 }, { x: 330, y: 240, w: 150 }],
		portals: [
			{ id: 'pa', x: 520, to: 'pb', style: 'vault' },
			{ id: 'pb', x: 360, y: 240, to: 'pa', style: 'back' }
		],
		guns: [{ kind: 'pistol', x: 250 }, { kind: 'smg', x: 1750 }],
		burgers: [{ x: 1300 }, { x: 2420 }],
		enemies: [e('random', 600), e('random', 800), e('shotty', 1350), e('random', 1450), e('sweat', 2000, undefined, 380), e('shotty', 2500), e('random', 2700)],
		checkpoints: [1660]
	}),
	lvl({
		id: 'd2',
		name: 'Grease Fire',
		theme: 'diner',
		w: 3300,
		hint: 'Push a crate under a ledge to reach higher. Keys hide up high.',
		ground: [[0, 700], [860, 1600], [1740, 3300]],
		platforms: [{ x: 1250, y: 320, w: 180 }, { x: 2200, y: 390, w: 160 }, { x: 2400, y: 290, w: 160 }],
		crates: [{ x: 1000 }],
		keys: [{ colour: 'yellow', x: 1340, y: 280 }],
		blocks: [gate('x1', 620), door('dy', 1520, { key: 'yellow' }), gate('x2', 2000), door('d2', 2950, { kill: 'c' })],
		guns: [{ kind: 'ar', x: 400 }, { kind: 'marksman', x: 2480, y: 290 }],
		burgers: [{ x: 1900 }],
		enemies: [e('random', 500), e('shotty', 1100), e('sweat', 1500), e('sweat', 2280, 'c', 390), e('camper', 2480, 'c', 290), e('shotty', 2700, 'c'), e('random', 2800, 'c')],
		checkpoints: [880, 1760]
	}),
	lvl({
		id: 'd3',
		name: 'Walk-in Freezer',
		theme: 'diner',
		w: 3400,
		hint: 'Two switches, two laser gates. Campers watch from above.',
		lasers: [{ id: 'l1', x: 1000, top: 40 }, { id: 'l2', x: 2100, top: 40 }],
		switches: [
			{ id: 's1', x: 860, y: 240, opens: ['l1'] },
			{ id: 's2', x: 1950, y: 210, opens: ['l2'] }
		],
		platforms: [
			{ x: 650, y: 390, w: 160 },
			{ x: 800, y: 290, w: 160 },
			{ x: 1500, y: 360, w: 200 },
			{ x: 1780, y: 360, w: 120 },
			{ x: 1880, y: 260, w: 140 },
			{ x: 2600, y: 330, w: 220 }
		],
		blocks: [gate('x1', 1420), gate('x2', 2500), gate('x3', 3150)],
		guns: [{ kind: 'smg', x: 300 }, { kind: 'sniper', x: 1600, y: 360 }],
		burgers: [{ x: 1300 }, { x: 2400 }],
		enemies: [e('random', 600), e('camper', 880, undefined, 290), e('sweat', 1300), e('camper', 1600, undefined, 360), e('shotty', 1700), e('sweat', 2400), e('camper', 2700, undefined, 330), e('shotty', 3000)],
		checkpoints: [1100, 2200]
	}),
	lvl({
		id: 'd4',
		name: 'Burger Boss',
		theme: 'diner',
		w: 2800,
		hint: 'BOSS: two Juggernauts guard the kitchen.',
		platforms: [{ x: 700, y: 380, w: 200 }, { x: 1250, y: 300, w: 300 }, { x: 1900, y: 380, w: 200 }],
		barrels: [{ x: 1100 }, { x: 1650 }, { x: 2050 }],
		guns: [{ kind: 'launcher', x: 1400, y: 300 }, { kind: 'shotgun', x: 400 }],
		burgers: [{ x: 820 }, { x: 1400, y: 300 }, { x: 2200 }],
		enemies: [e('shotty', 650), e('jugg', 1300, 'boss'), e('jugg', 2000, 'boss'), e('sweat', 1350, 'boss', 300), e('shotty', 1750, 'boss')],
		blocks: [gate('x1', 1000), door('d1', 2400, { kill: 'boss' }, FLOOR - 160, 160)],
		checkpoints: [900]
	}),
	// ===================== THE WAREHOUSE =====================
	lvl({
		id: 'w1',
		name: 'Loading Dock',
		theme: 'warehouse',
		w: 3600,
		hint: 'Three areas, three locked doors. Clear them all.',
		ground: [[0, 1150], [1300, 2500], [2650, 3600]],
		// the secret: a vent right under the roof by the first door (2026-11-29: Triple Jump only). A held double jump
		// rises ≈ 290, a triple ≈ 400; the vent is 315 above the (lowered) ledge before it and 375 above the floor, and
		// the 1760 ledge sits far enough away. scripts/madness-secrets.test.js tries every spot near it.
		platforms: [{ x: 700, y: 440, w: 180 }, { x: 1760, y: 380, w: 160 }, { x: 1950, y: 290, w: 180 }, { x: 3000, y: 380, w: 200 }, { x: 1090, y: 125, w: 60 }],
		secret: { x: 1120, y: 125, to: 'b2' },
		blocks: [door('da', 1000, { kill: 'a' }), gate('x1', 1600), door('db', 2300, { kill: 'b' }), door('dc', 3300, { kill: 'c' })],
		guns: [{ kind: 'ar', x: 300 }, { kind: 'lmg', x: 2000, y: 290 }],
		burgers: [{ x: 1400 }, { x: 2750 }],
		enemies: [
			e('random', 500, 'a'), e('sweat', 760, 'a', 440), e('shotty', 900, 'a'),
			e('sweat', 1500, 'b'), e('sweat', 1830, 'b', 380), e('camper', 2020, 'b', 290), e('random', 2150, 'b'),
			e('shotty', 2800, 'c'), e('sweat', 3080, 'c', 380), e('random', 3150, 'c'), e('shotty', 3200, 'c')
		],
		checkpoints: [1320, 2680]
	}),
	lvl({
		id: 'w2',
		name: 'Forklift Alley',
		theme: 'warehouse',
		w: 3600,
		hint: 'Chain the barrels. The switch opens the gate.',
		barrels: [{ x: 900 }, { x: 960 }, { x: 2350 }],
		blocks: [cracked('c1', 1010, 160), gate('x1', 1350), cracked('c2', 2400, 160), door('dg', 3000, { sw: 'g' }, FLOOR - 160, 160)],
		switches: [{ id: 'g', x: 2750, y: 250, opens: ['dg'] }],
		platforms: [{ x: 1500, y: 380, w: 200 }, { x: 2600, y: 380, w: 140 }, { x: 2700, y: 290, w: 120 }, { x: 2000, y: 230, w: 150 }],
		portals: [
			{ id: 'pa', x: 2200, to: 'pb', style: 'vault' },
			{ id: 'pb', x: 2030, y: 230, to: 'pa', style: 'back' }
		],
		crates: [{ x: 1800 }],
		guns: [{ kind: 'smg', x: 300 }, { kind: 'launcher', x: 1600, y: 380 }],
		burgers: [{ x: 1300 }, { x: 2900 }],
		enemies: [e('random', 600), e('sweat', 800), e('shotty', 1200), e('sweat', 1580, undefined, 380), e('random', 1900), e('camper', 2760, undefined, 290), e('shotty', 2550), e('sweat', 3200), e('random', 3350)],
		checkpoints: [1150, 2500]
	}),
	lvl({
		id: 'w3',
		name: 'High Shelves',
		theme: 'warehouse',
		w: 3400,
		hint: 'Climb the shelves. The blue key opens the way down.',
		ground: [[0, 800], [1000, 1500], [1700, 3400]],
		platforms: [
			{ x: 820, y: 410, w: 160 },
			{ x: 1050, y: 380, w: 160 },
			{ x: 1250, y: 280, w: 160 },
			{ x: 1450, y: 190, w: 200 },
			{ x: 1700, y: 280, w: 160 },
			{ x: 2500, y: 380, w: 200 }
		],
		keys: [{ colour: 'blue', x: 1550, y: 150 }],
		lasers: [{ id: 'l1', x: 2100, top: 40 }],
		switches: [{ id: 's1', x: 2620, y: 330, opens: ['l1'] }],
		blocks: [gate('x1', 650), door('db', 1950, { key: 'blue' }), door('d2', 3050, { kill: 'z' })],
		guns: [{ kind: 'marksman', x: 400 }],
		burgers: [{ x: 1300, y: 280 }, { x: 2300 }],
		enemies: [e('random', 500), e('camper', 1120, undefined, 380), e('sweat', 1320, undefined, 280), e('camper', 1560, undefined, 190), e('shotty', 1850), e('sweat', 2300, 'z'), e('camper', 2580, 'z', 380), e('shotty', 2800, 'z'), e('sweat', 2900, 'z')],
		checkpoints: [1020, 1980]
	}),
	lvl({
		id: 'w4',
		name: 'Abscar’s Last Stand',
		theme: 'warehouse',
		w: 4000,
		hint: 'FINAL BOSS. Everything you’ve learned, then three Juggernauts.',
		ground: [[0, 1200], [1340, 4000]],
		lasers: [{ id: 'l1', x: 900, top: 40 }],
		switches: [{ id: 's1', x: 700, y: 250, opens: ['l1'] }],
		barrels: [{ x: 1650 }],
		crates: [{ x: 2200 }],
		keys: [{ colour: 'red', x: 2560, y: 280 }],
		platforms: [{ x: 450, y: 400, w: 140 }, { x: 600, y: 300, w: 160 }, { x: 2450, y: 320, w: 200 }, { x: 3200, y: 380, w: 240 }, { x: 3500, y: 290, w: 220 }],
		blocks: [gate('x1', 1400), cracked('c1', 1700, 160), door('dr', 2900, { key: 'red' }), door('dz', 3850, { kill: 'boss' }, FLOOR - 160, 160)],
		guns: [{ kind: 'ar', x: 300 }, { kind: 'launcher', x: 2000 }, { kind: 'lmg', x: 3300, y: 380 }],
		burgers: [{ x: 1500 }, { x: 2700 }, { x: 3600, y: 290 }],
		enemies: [
			e('sweat', 500), e('camper', 680, undefined, 300), e('shotty', 1100),
			e('sweat', 1900), e('random', 2100), e('sweat', 2550, undefined, 320),
			e('jugg', 3150, 'boss'), e('jugg', 3450, 'boss'), e('jugg', 3700, 'boss'), e('camper', 3600, 'boss', 290), e('shotty', 3300, 'boss')
		],
		checkpoints: [1360, 3000]
	}),

	// ===================== CHAPTER 2: GOING VERTICAL =====================
	// (2026-11-23, the user: "banorna är väldigt enformiga, bara från vänster till höger … fler banor där man använder
	// movement … uppåt eller neråt … mer fantasi"). Gaps that need the double jump and the dash, moving platforms,
	// jump pads, wall-jump shafts, climbs up a tower, a fall down into the depths, rising sludge.
	// Reach (measured on the engine, scripts/madness-levels.test.js): one jump ≈ 180 up / 240 across, the double
	// jump ≈ 300 up / 390 across, double jump + dash ≈ 550 across. The levels stay well inside those.
	lvl({
		id: 'v1',
		chapter: 2,
		name: 'Double Trouble',
		theme: 'tower',
		w: 3200,
		hint: 'Too wide for one jump? Jump again in the air.',
		ground: [[0, 700], [960, 1500], [1800, 2300], [2620, 3200]],
		platforms: [{ x: 1220, y: 380, w: 160 }, { x: 2020, y: 370, w: 180 }, { x: 2700, y: 360, w: 160 }],
		spikes: [{ x: 1080, w: 90 }],
		guns: [{ kind: 'smg', x: 300 }],
		burgers: [{ x: 1900 }],
		enemies: [e('random', 520), e('sweat', 1300, undefined, 380), e('random', 1420), e('sweat', 2100, undefined, 370), e('shotty', 2250), e('random', 2780, 'a', 360), e('sweat', 2850, 'a')],
		blocks: [gate('x1', 1950), door('d1', 2980, { kill: 'a' })],
		checkpoints: [980, 1820, 2640]
	}),
	lvl({
		id: 'v2',
		chapter: 2,
		name: 'Mind the Gap',
		theme: 'tower',
		w: 3600,
		hint: 'Jump, jump again, then dash (C) to fly across. Moving platforms carry you.',
		ground: [[0, 600], [1040, 1500], [1950, 2300], [2800, 3600]],
		movers: [
			{ x: 1505, y: 420, w: 120, dx: 325, dy: 0, period: 4.5 },
			{ x: 2490, y: 450, w: 120, dx: 0, dy: -150, period: 3 }
		],
		spikes: [{ x: 1200, w: 100 }, { x: 3000, w: 120 }],
		platforms: [{ x: 1320, y: 380, w: 160 }, { x: 3150, y: 370, w: 200 }],
		guns: [{ kind: 'ar', x: 300 }],
		burgers: [{ x: 2100 }],
		enemies: [e('random', 450), e('sweat', 1100), e('camper', 1400, undefined, 380), e('random', 2100), e('shotty', 2200), e('sweat', 2900), e('sweat', 3250, undefined, 370), e('shotty', 3400)],
		checkpoints: [1060, 1970, 2820]
	}),
	lvl({
		id: 'v3',
		chapter: 2,
		name: 'The Climb',
		theme: 'tower',
		w: 1400,
		top: -1700,
		hint: 'Up is the way out. Springs throw you high.',
		exit: 1220,
		exitY: -1420,
		platforms: [
			{ x: 300, y: 380, w: 200 },
			{ x: 620, y: 260, w: 180 },
			{ x: 300, y: 140, w: 200 },
			{ x: 380, y: -200, w: 220 },
			{ x: 760, y: -330, w: 200 },
			{ x: 1180, y: -450, w: 200 },
			{ x: 820, y: -590, w: 180 },
			{ x: 450, y: -720, w: 200 },
			{ x: 120, y: -860, w: 200 },
			{ x: 260, y: -1280, w: 240 },
			{ x: 640, y: -1420, w: 760 }
		],
		pads: [{ x: 330, y: 140, power: 1350 }, { x: 150, y: -860, power: 1500 }],
		guns: [{ kind: 'smg', x: 180 }],
		burgers: [{ x: 900, y: -590 }, { x: 380, y: -1280 }],
		enemies: [
			e('random', 700, undefined, 260),
			e('sweat', 880, undefined, -330),
			e('camper', 1250, undefined, -450),
			e('sweat', 560, undefined, -720),
			e('random', 440, undefined, -1280),
			e('sweat', 900, undefined, -1420),
			e('camper', 1300, undefined, -1420)
		],
		checkpoints: [[480, -200], [860, -330], [550, -720], [360, -1280]]
	}),
	lvl({
		id: 'v4',
		chapter: 2,
		name: 'Elevator Shaft',
		theme: 'tower',
		w: 1500,
		top: -1900,
		hint: 'Ride the lifts. Jump from wall to wall to climb the shaft.',
		exit: 1300,
		exitY: -1700,
		movers: [
			{ x: 400, y: 470, w: 140, dx: 0, dy: -560, period: 7 },
			{ x: 300, y: -1000, w: 140, dx: 0, dy: -500, period: 6 }
		],
		platforms: [
			{ x: 545, y: -90, w: 475 },
			{ x: 560, y: -960, w: 300 },
			{ x: 0, y: -1540, w: 295 },
			{ x: 480, y: -1620, w: 200 },
			{ x: 880, y: -1700, w: 620 }
		],
		blocks: [
			// the shaft: walk in under the left wall, then wall-jump up between the two
			{ id: 'sl', x: 860, y: -900, w: 40, h: 710, kind: 'wall' },
			{ id: 'sr', x: 1020, y: -1040, w: 40, h: 950, kind: 'wall' }
		],
		spikes: [{ x: 700, w: 60, y: -960 }],
		guns: [{ kind: 'ar', x: 200 }],
		burgers: [{ x: 640, y: -960 }, { x: 1000, y: -1700 }],
		enemies: [
			e('random', 900),
			e('sweat', 760, undefined, -90),
			e('camper', 600, undefined, -960),
			e('sweat', 150, undefined, -1540),
			e('random', 580, undefined, -1620),
			e('shotty', 1100, undefined, -1700),
			e('sweat', 1250, undefined, -1700)
		],
		checkpoints: [[660, -90], [620, -960], [100, -1540]]
	}),
	lvl({
		id: 'v5',
		chapter: 2,
		name: 'Free Fall',
		theme: 'depths',
		w: 1600,
		top: -1800,
		startY: -1500,
		hint: 'Down is the way out. Press S on a ledge to drop. Shoot the barrel on the cracked floor.',
		ground: [[0, 600], [800, 1600]],
		platforms: [
			{ x: 0, y: -1500, w: 500 },
			{ x: 600, y: -1380, w: 200 },
			{ x: 900, y: -1250, w: 240 },
			{ x: 1200, y: -860, w: 200 },
			{ x: 800, y: -760, w: 240 },
			{ x: 350, y: -640, w: 240 },
			{ x: 150, y: -300, w: 260 },
			{ x: 500, y: -140, w: 200 },
			{ x: 850, y: 40, w: 220 },
			{ x: 1150, y: 220, w: 200 }
		],
		blocks: [
			// floor 1: a cracked patch in a solid slab
			{ id: 'f1a', x: 0, y: -1000, w: 1100, h: 30, kind: 'wall' },
			{ id: 'c1', x: 1100, y: -1000, w: 160, h: 30, kind: 'cracked' },
			{ id: 'f1b', x: 1260, y: -1000, w: 340, h: 30, kind: 'wall' },
			// floor 2: a hatch that opens when the floor above it is cleared
			{ id: 'f2a', x: 0, y: -500, w: 200, h: 26, kind: 'wall' },
			{ id: 'h1', x: 200, y: -500, w: 160, h: 26, kind: 'door', lock: { kill: 'b' } },
			{ id: 'f2b', x: 360, y: -500, w: 1240, h: 26, kind: 'wall' }
		],
		barrels: [{ x: 1060, y: -1000 }],
		spikes: [{ x: 1000, w: 140 }],
		guns: [{ kind: 'shotgun', x: 300, y: -1500 }],
		burgers: [{ x: 700, y: -1380 }, { x: 600, y: -140 }],
		enemies: [
			e('random', 1000, undefined, -1250),
			e('sweat', 1300, 'b', -860),
			e('random', 900, 'b', -760),
			e('shotty', 460, 'b', -640),
			e('sweat', 270, undefined, -300),
			e('camper', 950, undefined, 40),
			e('sweat', 1250),
			e('shotty', 1400)
		],
		checkpoints: [[1000, -1250], [450, -640], [280, -300]]
	}),
	lvl({
		id: 'v6',
		chapter: 2,
		name: 'Slam Dunk',
		theme: 'depths',
		w: 3400,
		hint: 'Ground slam (S in the air) knocks everyone flat. Don’t touch the spikes.',
		spikes: [{ x: 500, w: 200 }, { x: 1320, w: 280 }, { x: 2200, w: 360 }],
		movers: [{ x: 2190, y: 400, w: 120, dx: 260, dy: 0, period: 4 }],
		pads: [{ x: 880 }],
		platforms: [{ x: 980, y: 150, w: 300 }, { x: 1750, y: 380, w: 180 }],
		barrels: [{ x: 2640 }],
		blocks: [gate('x1', 2100), cracked('c1', 2700), door('d1', 3150, { kill: 'z' })],
		guns: [{ kind: 'pistol', x: 250 }, { kind: 'shotgun', x: 1200, y: 150 }],
		burgers: [{ x: 1080, y: 150 }, { x: 2000 }],
		enemies: [
			e('random', 1000),
			e('random', 1060),
			e('random', 1120),
			e('sweat', 1700),
			e('camper', 1840, undefined, 380),
			e('shotty', 1950),
			e('jugg', 2950, 'z'),
			e('sweat', 3050, 'z')
		],
		checkpoints: [800, 1680, 2620]
	}),
	lvl({
		id: 'v7',
		chapter: 2,
		name: 'Rising Sludge',
		theme: 'depths',
		w: 1300,
		top: -2000,
		hint: 'The sludge is rising. Climb, and don’t stop.',
		exit: 1150,
		exitY: -1750,
		flood: { speed: 42, delay: 4 },
		movers: [{ x: 70, y: -500, w: 150, dx: 0, dy: -400, period: 5 }],
		pads: [{ x: 980, y: 140, power: 1400 }],
		platforms: [
			{ x: 250, y: 380, w: 200 },
			{ x: 550, y: 260, w: 200 },
			{ x: 850, y: 140, w: 200 },
			{ x: 900, y: -200, w: 250 },
			{ x: 560, y: -330, w: 200 },
			{ x: 220, y: -460, w: 200 },
			{ x: 240, y: -960, w: 200 },
			{ x: 560, y: -1080, w: 200 },
			{ x: 900, y: -1200, w: 250 },
			{ x: 520, y: -1440, w: 200 },
			{ x: 160, y: -1560, w: 220 },
			{ x: 450, y: -1750, w: 850 }
		],
		guns: [{ kind: 'smg', x: 150 }],
		burgers: [{ x: 1050, y: -200 }, { x: 1000, y: -1200 }],
		enemies: [
			e('random', 650, undefined, 260),
			e('sweat', 640, undefined, -330),
			e('camper', 660, undefined, -1080),
			e('random', 600, undefined, -1440),
			e('sweat', 900, undefined, -1750)
		],
		checkpoints: [[1000, -200], [320, -960], [1000, -1200]]
	}),
	lvl({
		id: 'v8',
		chapter: 2,
		name: 'Penthouse',
		theme: 'tower',
		w: 2200,
		top: -1500,
		hint: 'BOSS: climb the tower. Two Juggernauts own the roof.',
		exit: 2090,
		exitY: -1200,
		pads: [{ x: 120, power: 1550 }],
		movers: [{ x: 505, y: -1000, w: 140, dx: 400, dy: -150, period: 5 }],
		platforms: [
			{ x: 150, y: 0, w: 450 },
			{ x: 150, y: -820, w: 240 },
			{ x: 300, y: -960, w: 200 },
			{ x: 1050, y: -1200, w: 1150 },
			{ x: 1600, y: -1330, w: 180 }
		],
		blocks: [
			// the shaft up the side of the tower
			{ id: 'sl', x: 440, y: -760, w: 40, h: 660, kind: 'wall' },
			{ id: 'sr', x: 600, y: -860, w: 40, h: 860, kind: 'wall' },
			{ id: 'd1', x: 1980, y: -1460, w: 22, h: 260, kind: 'door', lock: { kill: 'boss' } }
		],
		barrels: [{ x: 1420, y: -1200 }],
		guns: [{ kind: 'lmg', x: 900 }, { kind: 'launcher', x: 1680, y: -1330 }],
		burgers: [{ x: 250, y: -820 }, { x: 1150, y: -1200 }],
		enemies: [
			e('random', 900),
			e('sweat', 1200),
			e('sweat', 1300, 'boss', -1200),
			e('jugg', 1550, 'boss', -1200),
			e('jugg', 1850, 'boss', -1200),
			e('camper', 1700, 'boss', -1330)
		],
		checkpoints: [[300, 0], [250, -820], [1150, -1200]]
	}),
	// ===================== CHAPTER 3: HOSTILE TAKEOVER (2026-11-29, the user: "Big chapter 3 med ännu mer banor") =====================
	// Burgi Industries' burger factory, then the docks it ships from. New machinery: conveyor belts, rotten planks,
	// hydraulic presses and blinking lasers, on top of everything chapter 2 taught.
	lvl({
		id: 'f1',
		chapter: 3,
		name: 'Night Shift',
		theme: 'factory',
		w: 3000,
		hint: 'Conveyor belts carry you. Fight against them, or ride them.',
		ground: [[0, 1250], [1500, 3000]],
		belts: [{ x: 600, w: 500, speed: -90 }, { x: 1600, y: 380, w: 300, speed: 120 }, { x: 2650, w: 280, speed: 140 }],
		platforms: [{ x: 2100, y: 300, w: 200 }],
		blocks: [door('d1', 2600, { kill: 'a' })],
		guns: [{ kind: 'smg', x: 300 }],
		burgers: [{ x: 1100 }, { x: 2200, y: 300 }],
		enemies: [e('random', 500, undefined, undefined, 'none'), e('random', 850), e('sweat', 1800, 'a'), e('shotty', 2200, 'a', 300), e('random', 2400, 'a'), e('random', 2800)],
		checkpoints: [1550]
	}),
	lvl({
		id: 'f2',
		chapter: 3,
		name: 'Meat Grinder',
		theme: 'factory',
		w: 3200,
		hint: 'Hydraulic presses. Wait for the red light, then run. Enemies squash too.',
		crushers: [
			{ x: 700, w: 90, period: 3 },
			{ x: 1000, w: 90, period: 3, phase: 0.33 },
			{ x: 1300, w: 90, period: 3, phase: 0.66 },
			{ x: 2300, w: 110, period: 2.6 }
		],
		platforms: [{ x: 1500, y: 380, w: 200 }, { x: 2600, y: 360, w: 200 }],
		barrels: [{ x: 1820 }],
		blocks: [cracked('c1', 1900), door('d1', 3000, { kill: 'z' })],
		guns: [{ kind: 'shotgun', x: 300 }],
		burgers: [{ x: 1550, y: 380 }, { x: 2050 }],
		enemies: [e('random', 500), e('sweat', 1150), e('random', 1600, undefined, 380), e('shotty', 2100), e('sweat', 2480), e('camper', 2700, 'z', 360), e('random', 2900, 'z')],
		checkpoints: [1460, 2000]
	}),
	lvl({
		id: 'f3',
		chapter: 3,
		name: 'Assembly Line',
		theme: 'factory',
		w: 3400,
		hint: 'Rotten planks give way. Don’t stand still on them. The red key is up top.',
		ground: [[0, 900], [1700, 3400]],
		belts: [{ x: 950, y: 400, w: 260, speed: -100 }, { x: 2900, w: 300, speed: 140 }],
		crumbles: [{ x: 1290, y: 380, w: 120 }, { x: 1480, y: 400, w: 140 }],
		platforms: [{ x: 2000, y: 380, w: 180 }, { x: 2250, y: 270, w: 160 }, { x: 2480, y: 160, w: 150 }],
		keys: [{ colour: 'red', x: 2560, y: 120 }],
		blocks: [door('dr', 2800, { key: 'red' })],
		guns: [{ kind: 'ar', x: 300 }],
		burgers: [{ x: 2520, y: 160 }, { x: 1900 }],
		enemies: [e('random', 500), e('sweat', 750), e('random', 2100, undefined, 380), e('sweat', 2320, undefined, 270), e('shotty', 2600), e('random', 3000), e('sweat', 3200)],
		checkpoints: [1750]
	}),
	lvl({
		id: 'f4',
		chapter: 3,
		name: 'Quality Control',
		theme: 'factory',
		w: 3200,
		hint: 'Some lasers blink on and off. Watch the rhythm. A switch up high opens the last door.',
		lasers: [
			{ id: 'l1', x: 700, top: 40, cycle: { on: 1.4, off: 1.6 } },
			{ id: 'l2', x: 900, top: 40, cycle: { on: 1.4, off: 1.6, phase: 1.5 } },
			{ id: 'l3', x: 1100, top: 40, cycle: { on: 1.4, off: 1.6, phase: 0.75 } },
			{ id: 'l4', x: 1600, top: 40 }
		],
		switches: [
			{ id: 's0', x: 1500, y: 400, opens: ['l4'] },
			{ id: 's1', x: 2000, y: 250, opens: ['ds'] }
		],
		crates: [{ x: 1750 }],
		platforms: [{ x: 1900, y: 290, w: 200 }],
		blocks: [door('ds', 2400, { sw: 's1' })],
		guns: [{ kind: 'lmg', x: 300 }],
		burgers: [{ x: 1950, y: 290 }, { x: 2600 }],
		enemies: [e('random', 500), e('sweat', 1300), e('shotty', 1850), e('camper', 2050, undefined, 290), e('random', 2250), e('sweat', 2700), e('shotty', 2900)],
		checkpoints: [1250, 1700]
	}),
	lvl({
		id: 'f5',
		chapter: 3,
		name: 'Fryer Vats',
		theme: 'factory',
		w: 1400,
		top: -1700,
		hint: 'The fryer is filling up with hot oil. Climb: belts, rotten planks and a spring.',
		exit: 1250,
		exitY: -1450,
		flood: { speed: 36, delay: 5 },
		belts: [{ x: 500, y: 30, w: 260, speed: -110 }, { x: 100, y: -1070, w: 260, speed: 90 }],
		crumbles: [
			{ x: 550, y: 270, w: 160 },
			{ x: 480, y: -210, w: 140 },
			{ x: 720, y: -330, w: 140 },
			{ x: 750, y: -1310, w: 150 }
		],
		pads: [{ x: 1100, y: -450, power: 1400 }],
		platforms: [
			{ x: 250, y: 380, w: 200 },
			{ x: 850, y: 160, w: 220 },
			{ x: 180, y: -90, w: 220 },
			{ x: 960, y: -450, w: 240 },
			{ x: 800, y: -830, w: 200 },
			{ x: 450, y: -950, w: 220 },
			{ x: 450, y: -1190, w: 200 },
			{ x: 980, y: -1450, w: 420 }
		],
		guns: [{ kind: 'smg', x: 150 }],
		burgers: [{ x: 1040, y: 160 }, { x: 950, y: -830 }],
		enemies: [
			e('random', 350, undefined, 380),
			e('sweat', 960, undefined, 160),
			e('camper', 300, undefined, -90),
			e('sweat', 1000, undefined, -450),
			e('random', 900, undefined, -830),
			e('sweat', 560, undefined, -950),
			e('shotty', 1300, undefined, -1450)
		],
		checkpoints: [[1050, 160], [280, -90], [1050, -450], [540, -950], [540, -1190]]
	}),
	lvl({
		id: 'f6',
		chapter: 3,
		name: 'The Boardroom',
		theme: 'factory',
		w: 2800,
		hint: 'BOSS: Burgi’s board. Two Juggernauts. The presses don’t care who’s under them.',
		crushers: [
			{ x: 1000, w: 120, period: 3.2 },
			{ x: 1600, w: 120, period: 3.2, phase: 0.5 }
		],
		belts: [{ x: 1150, w: 400, speed: -80 }],
		platforms: [{ x: 700, y: 360, w: 200 }, { x: 1250, y: 300, w: 220 }, { x: 1850, y: 360, w: 200 }],
		barrels: [{ x: 1400 }, { x: 2000 }],
		guns: [{ kind: 'lmg', x: 400 }, { kind: 'launcher', x: 1350, y: 300 }],
		burgers: [{ x: 800, y: 360 }, { x: 1900, y: 360 }],
		enemies: [
			e('sweat', 600),
			e('jugg', 1300, 'boss'),
			e('shotty', 1360, 'boss', 300),
			e('jugg', 1900, 'boss'),
			e('camper', 1990, 'boss', 360),
			e('random', 2150, 'boss')
		],
		blocks: [door('d1', 2400, { kill: 'boss' })],
		checkpoints: [550]
	}),
	// ----- the docks -----
	lvl({
		id: 'p1',
		chapter: 3,
		name: 'Shipping Lane',
		theme: 'docks',
		w: 3200,
		hint: 'The docks at night. Mind the water. Containers make good cover.',
		ground: [[0, 800], [1100, 1900], [2200, 3200]],
		blocks: [
			{ id: 'k1', x: 1300, y: 380, w: 120, h: 120, kind: 'wall' },
			{ id: 'k2', x: 1420, y: 260, w: 120, h: 240, kind: 'wall' },
			{ id: 'k3', x: 2600, y: 400, w: 140, h: 100, kind: 'wall' }
		],
		platforms: [{ x: 1600, y: 300, w: 180 }],
		movers: [{ x: 1920, y: 380, w: 120, dx: 150, dy: 0, period: 4 }],
		guns: [{ kind: 'ar', x: 300 }],
		burgers: [{ x: 1700, y: 300 }, { x: 2400 }],
		enemies: [e('random', 500), e('sweat', 700), e('random', 1200), e('sweat', 1680, undefined, 300), e('camper', 2500), e('random', 2850), e('shotty', 3000)],
		checkpoints: [1150, 2250]
	}),
	lvl({
		id: 'p2',
		chapter: 3,
		name: 'Crane Game',
		theme: 'docks',
		w: 3000,
		hint: 'Ride the crane loads across the harbour. Grab the yellow key on the way.',
		ground: [[0, 700], [2400, 3000]],
		movers: [
			{ x: 760, y: 420, w: 140, dx: 300, dy: 0, period: 5 },
			{ x: 1680, y: 300, w: 130, dx: 0, dy: -180, period: 4 }
		],
		crumbles: [{ x: 1480, y: 330, w: 120 }],
		platforms: [{ x: 1280, y: 360, w: 120 }, { x: 1900, y: 160, w: 160 }, { x: 2150, y: 300, w: 180 }],
		keys: [{ colour: 'yellow', x: 1980, y: 120 }],
		blocks: [door('dy', 2700, { key: 'yellow' })],
		guns: [{ kind: 'smg', x: 300 }],
		burgers: [{ x: 1300, y: 360 }, { x: 2250, y: 300 }],
		enemies: [e('random', 500), e('camper', 1360, undefined, 360), e('sweat', 1980, undefined, 160), e('random', 2500), e('shotty', 2650), e('sweat', 2850)],
		checkpoints: [2450]
	}),
	lvl({
		id: 'p3',
		chapter: 3,
		name: 'Container Maze',
		theme: 'docks',
		w: 3400,
		top: -500,
		hint: 'Stacked containers. Walk in under the left one, then jump wall to wall. The blue key is on top.',
		blocks: [
			{ id: 'k1', x: 600, y: 420, w: 120, h: 80, kind: 'wall' },
			// the shaft: walk in under the left container, then wall-jump up between the two
			{ id: 'sl', x: 1100, y: -100, w: 80, h: 500, kind: 'wall' },
			{ id: 'sr', x: 1300, y: -140, w: 80, h: 640, kind: 'wall' },
			{ id: 'k2', x: 2000, y: 400, w: 140, h: 100, kind: 'wall' },
			door('db', 2600, { key: 'blue' })
		],
		platforms: [{ x: 1450, y: -60, w: 200 }],
		keys: [{ colour: 'blue', x: 1140, y: -140 }],
		guns: [{ kind: 'shotgun', x: 300 }, { kind: 'sniper', x: 1600, y: -60 }],
		burgers: [{ x: 1500, y: -60 }, { x: 2300 }],
		enemies: [e('random', 500), e('sweat', 850), e('camper', 1560, undefined, -60), e('shotty', 1900), e('random', 2200), e('sweat', 2450), e('random', 2900), e('shotty', 3100)],
		checkpoints: [[1340, -140], 2050]
	}),
	lvl({
		id: 'p4',
		chapter: 3,
		name: 'Lighthouse',
		theme: 'docks',
		w: 1300,
		top: -1900,
		hint: 'Climb the lighthouse. Its lasers blink; its planks are rotten.',
		exit: 1150,
		exitY: -1470,
		lasers: [
			{ id: 'l1', x: 760, top: 100, bottom: 260, cycle: { on: 1.2, off: 1.8 } },
			{ id: 'l2', x: 560, top: -260, bottom: -90, cycle: { on: 1.2, off: 1.8, phase: 0.9 } },
			{ id: 'l3', x: 700, top: -1160, bottom: -990, cycle: { on: 1.2, off: 1.6, phase: 0.4 } }
		],
		crumbles: [
			{ x: 800, y: 150, w: 140 },
			{ x: 560, y: -330, w: 130 },
			{ x: 780, y: -450, w: 130 },
			{ x: 380, y: -1350, w: 140 }
		],
		pads: [{ x: 1150, y: -570, power: 1450 }],
		platforms: [
			{ x: 200, y: 380, w: 220 },
			{ x: 500, y: 260, w: 200 },
			{ x: 1000, y: 30, w: 260 },
			{ x: 620, y: -90, w: 220 },
			{ x: 250, y: -210, w: 240 },
			{ x: 1000, y: -570, w: 220 },
			{ x: 780, y: -990, w: 200 },
			{ x: 400, y: -1110, w: 220 },
			{ x: 100, y: -1230, w: 200 },
			{ x: 620, y: -1470, w: 680 }
		],
		guns: [{ kind: 'ar', x: 150 }],
		burgers: [{ x: 1230, y: 30 }, { x: 950, y: -990 }],
		enemies: [
			e('random', 300, undefined, 380),
			e('sweat', 600, undefined, 260),
			e('sweat', 1100, undefined, 30),
			e('camper', 330, undefined, -210),
			e('random', 1050, undefined, -570),
			e('sweat', 880, undefined, -990),
			e('random', 500, undefined, -1110),
			e('shotty', 900, undefined, -1470),
			e('sweat', 1150, undefined, -1470)
		],
		checkpoints: [[1100, 30], [350, -210], [1050, -570], [500, -1110]]
	}),
	lvl({
		id: 'p5',
		chapter: 3,
		name: 'Cargo Hold',
		theme: 'docks',
		w: 1600,
		top: -1600,
		startY: -1300,
		hint: 'Down into the cargo hold. Clear the deck to open the hatch, then blow the floor below.',
		ground: [[0, 700], [900, 1600]],
		platforms: [
			{ x: 0, y: -1300, w: 500 },
			{ x: 600, y: -1180, w: 220 },
			{ x: 950, y: -1060, w: 240 },
			{ x: 400, y: -480, w: 300 }
		],
		belts: [{ x: 900, y: -600, w: 500, speed: -120 }],
		crushers: [{ x: 430, w: 80, top: -640, bottom: -480, period: 3 }],
		blocks: [
			// the deck: a hatch that opens when everyone above it is down
			{ id: 'f1a', x: 0, y: -900, w: 1100, h: 30, kind: 'wall' },
			{ id: 'h1', x: 1100, y: -900, w: 160, h: 26, kind: 'door', lock: { kill: 'a' } },
			{ id: 'f1b', x: 1260, y: -900, w: 340, h: 30, kind: 'wall' },
			// the hold's floor: a cracked patch next to a barrel
			{ id: 'f2a', x: 0, y: -200, w: 900, h: 26, kind: 'wall' },
			{ id: 'c1', x: 900, y: -200, w: 160, h: 26, kind: 'cracked' },
			{ id: 'f2b', x: 1060, y: -200, w: 540, h: 26, kind: 'wall' }
		],
		barrels: [{ x: 860, y: -200 }],
		spikes: [{ x: 1200, w: 100 }],
		guns: [{ kind: 'shotgun', x: 300, y: -1300 }],
		burgers: [{ x: 640, y: -1180 }, { x: 600, y: -480 }],
		enemies: [
			e('random', 700, 'a', -1180),
			e('sweat', 1050, 'a', -1060),
			e('camper', 650, undefined, -480),
			e('sweat', 300),
			e('shotty', 1100),
			e('random', 1450)
		],
		checkpoints: [[1000, -1060], [630, -480], [300, 500]]
	}),
	lvl({
		id: 'p6',
		chapter: 3,
		name: 'Final Shipment',
		theme: 'docks',
		w: 3600,
		hint: 'BOSS: the last shipment. Three Juggernauts guard the cargo.',
		ground: [[0, 1000], [1250, 3600]],
		movers: [{ x: 1030, y: 420, w: 120, dx: 0, dy: -120, period: 3 }],
		belts: [{ x: 1300, w: 400, speed: 110 }],
		lasers: [{ id: 'l1', x: 1900, top: 40, cycle: { on: 1.5, off: 1.5 } }],
		crushers: [{ x: 2150, w: 120, period: 3 }],
		platforms: [{ x: 1450, y: 360, w: 200 }, { x: 2500, y: 340, w: 220 }, { x: 2900, y: 360, w: 200 }],
		barrels: [{ x: 2450 }, { x: 2850 }],
		guns: [{ kind: 'lmg', x: 400 }, { kind: 'launcher', x: 2600, y: 340 }],
		burgers: [{ x: 1500, y: 360 }, { x: 3050, y: 360 }],
		enemies: [
			e('random', 500),
			e('sweat', 800),
			e('sweat', 1560, undefined, 360),
			e('shotty', 1750),
			e('jugg', 2400, 'boss'),
			e('camper', 2620, 'boss', 340),
			e('jugg', 2700, 'boss'),
			e('sweat', 2950, 'boss', 360),
			e('jugg', 3050, 'boss')
		],
		blocks: [door('d1', 3300, { kill: 'boss' })],
		checkpoints: [1300, 2000]
	})
];

/** the bonus levels behind the secret entrances: short, silly, full of loot. Never change an id (records use it). */
export const BONUS: Level[] = [
	lvl({
		id: 'b1',
		name: 'The Burger Vault',
		theme: 'diner',
		w: 2400,
		bonus: true,
		hint: 'SECRET: Abscar’s hidden burger vault. Big guns, bigger barrels. Go nuts.',
		platforms: [{ x: 500, y: 380, w: 200 }, { x: 900, y: 300, w: 220 }, { x: 1400, y: 380, w: 200 }, { x: 1700, y: 290, w: 200 }],
		guns: [{ kind: 'launcher', x: 250 }, { kind: 'lmg', x: 1000, y: 300 }, { kind: 'shotgun', x: 1500, y: 380 }],
		burgers: [{ x: 600, y: 380 }, { x: 1010, y: 300 }, { x: 1300 }, { x: 1800, y: 290 }, { x: 2000 }],
		barrels: [{ x: 760 }, { x: 800 }, { x: 1250 }, { x: 1290 }, { x: 1950 }],
		enemies: [e('random', 650), e('random', 820), e('shotty', 1000, undefined, 300), e('random', 1200), e('random', 1330), e('sweat', 1500, undefined, 380), e('shotty', 1800, undefined, 290), e('random', 1900), e('random', 2050)],
		checkpoints: [1150]
	}),
	lvl({
		id: 'b2',
		name: 'Holk Heaven',
		theme: 'warehouse',
		w: 2600,
		bonus: true,
		hint: 'SECRET: a party in the rafters. Springs, barrels and a rocket launcher.',
		ground: [[0, 1100], [1300, 2600]],
		pads: [{ x: 800 }, { x: 1700 }],
		platforms: [{ x: 700, y: 200, w: 220 }, { x: 1000, y: 150, w: 260 }, { x: 1600, y: 210, w: 240 }, { x: 2000, y: 340, w: 200 }],
		guns: [{ kind: 'launcher', x: 300 }, { kind: 'sniper', x: 1100, y: 150 }],
		burgers: [{ x: 800, y: 200 }, { x: 1150, y: 150 }, { x: 1700, y: 210 }, { x: 2100, y: 340 }],
		barrels: [{ x: 1450 }, { x: 1490 }, { x: 2300 }],
		enemies: [e('random', 600), e('camper', 820, undefined, 200), e('sweat', 1150, undefined, 150), e('random', 1450), e('shotty', 1550), e('camper', 1720, undefined, 210), e('sweat', 2100, undefined, 340), e('random', 2350)],
		checkpoints: [1320]
	})
];

/**
 * Speedrun levels (2026-12-01, the user picked all ten ideas from ritningar/speedrun-banor: "riktigt feta idéer,
 * bygg dem"). Short courses, each with a safe way and a faster, riskier way. Everyone plays them with the same moves
 * (SPEED_BASE + the level's `kit`), with no specials, ambushes or gates, so the squad's speedrun board is fair.
 * Ids are sr1 … sr10 and never change (records and the squad's madTimes use them).
 */
export const SPEED_BASE: SkillId[] = ['double', 'dash', 'dashjump', 'wall'];
const sr = (l: Partial<Level> & Pick<Level, 'id' | 'name' | 'theme' | 'w' | 'hint' | 'par'>): Level => lvl({ chapter: 3, speedrun: true, ...l });
export const SPEEDRUN: Level[] = [
	// 1. up two shafts: the slow lift on the left, or kick between the walls of the narrow shaft on the right
	sr({
		id: 'sr1',
		name: 'Elevator Pitch',
		theme: 'tower',
		w: 1400,
		top: -1400,
		hint: 'Up to the top floor. Wait for the lift, or wall-jump the narrow shaft.',
		par: [9, 13, 20],
		start: 120,
		exit: 1260,
		exitY: -1100,
		movers: [{ x: 300, y: 420, w: 140, dx: 0, dy: -1500, period: 16 }],
		platforms: [{ x: 460, y: -1100, w: 900 }, { x: 520, y: 300, w: 120 }],
		blocks: [blk('sa', 700, -1100, 26, 1480), blk('sb', 846, -1100, 26, 1600)],
		enemies: [e('random', 1100, undefined, -1100)]
	}),
	// 2. a hot kitchen: blinking grease over the floor, or run the vent hoods and leap the fryer
	sr({
		id: 'sr2',
		name: 'Fryer Dash',
		theme: 'diner',
		w: 3600,
		hint: 'Duck the blinking grease on the floor, or run the vent hoods and leap the fryer.',
		par: [11, 15, 22],
		start: 80,
		exit: 3500,
		ground: [[0, 1500], [1700, 3600]],
		platforms: [
			{ x: 250, y: 300, w: 400 },
			{ x: 720, y: 300, w: 400 },
			{ x: 1190, y: 300, w: 300 },
			{ x: 1760, y: 300, w: 400 },
			{ x: 2230, y: 300, w: 400 },
			{ x: 2700, y: 300, w: 400 },
			{ x: 3170, y: 300, w: 250 }
		],
		blocks: [wall('c1', 900, 60, 90), wall('c2', 1950, 60, 90), wall('c3', 2850, 60, 90)],
		lasers: [
			{ id: 'g1', x: 620, top: 330, cycle: { on: 1.2, off: 1.2 } },
			{ id: 'g2', x: 1200, top: 330, cycle: { on: 1.2, off: 1.2, phase: 0.6 } },
			{ id: 'g3', x: 2150, top: 330, cycle: { on: 1.2, off: 1.2 } },
			{ id: 'g4', x: 2600, top: 330, cycle: { on: 1.2, off: 1.2, phase: 0.6 } },
			{ id: 'g5', x: 3150, top: 330, cycle: { on: 1.2, off: 1.2, phase: 0.3 } }
		],
		enemies: [e('random', 1350, undefined, undefined, 'none'), e('random', 2400, undefined, undefined, 'none')]
	}),
	// 3. two floors of belts: the low one runs against you, the high one with you under the presses
	sr({
		id: 'sr3',
		name: 'Conveyor Express',
		theme: 'factory',
		w: 4200,
		hint: 'The low belt fights you. Double-jump onto the high belt and fly under the presses.',
		par: [9, 13, 20],
		start: 80,
		exit: 4100,
		belts: [{ x: 300, w: 3600, speed: -140 }, { x: 500, y: 300, w: 3300, speed: 220 }],
		crushers: [
			{ x: 1200, w: 70, top: 40, bottom: 300, period: 2.4 },
			{ x: 2000, w: 70, top: 40, bottom: 300, period: 2.4, phase: 0.8 },
			{ x: 2700, w: 70, top: 40, bottom: 300, period: 2.4, phase: 1.6 },
			{ x: 3400, w: 70, top: 40, bottom: 300, period: 2.4, phase: 0.4 }
		],
		enemies: [e('random', 3950, undefined, undefined, 'none')]
	}),
	// 4. a warehouse of tall shelves: climb each one, or bounce pad to pad and never touch the floor
	sr({
		id: 'sr4',
		name: 'Pad Pinball',
		theme: 'warehouse',
		w: 4000,
		hint: 'Climb the shelves, or bounce pad to pad without touching the floor.',
		par: [12, 17, 24],
		kit: ['flow'],
		start: 80,
		exit: 3900,
		blocks: [shelf('s1', 640, 300, 140, 200), shelf('s2', 1440, 260, 140, 240), shelf('s3', 2240, 270, 140, 230), shelf('s4', 3040, 250, 140, 250)],
		pads: [{ x: 440, power: 1600 }, { x: 1240, power: 1600 }, { x: 2040, power: 1600 }, { x: 2840, power: 1600 }],
		platforms: [{ x: 560, y: 130, w: 200 }, { x: 1360, y: 120, w: 200 }, { x: 2160, y: 130, w: 200 }, { x: 2960, y: 120, w: 200 }],
		crates: [{ x: 1000 }, { x: 2600 }]
	}),
	// 5. a rotten jetty over the water: the planks give way behind you; or a huge leap off the container
	sr({
		id: 'sr5',
		name: 'Crumble Bridge',
		theme: 'docks',
		w: 3400,
		hint: 'The planks give way behind you. Keep moving, or fly from the container.',
		par: [9, 12, 18],
		kit: ['triple', 'airdash'],
		start: 80,
		exit: 3300,
		ground: [[0, 700], [2700, 3400]],
		blocks: [wall('box', 430, 160, 200)],
		crumbles: Array.from({ length: 10 }, (_, i) => ({ x: 760 + i * 195, y: i % 2 ? 400 : 440, w: 110 }))
	}),
	// 6. a hall of lasers blinking in a wave: hit the beat and never stop; or the tight vent underneath
	sr({
		id: 'sr6',
		name: 'Laser Metronome',
		theme: 'tower',
		w: 3600,
		hint: 'The lasers blink in a wave. Run to the beat up top, or brave the quick ones in the vent.',
		par: [11, 14, 20],
		start: 80,
		exit: 3500,
		blocks: [
			blk('hall', 300, 380, 3100, 20, 'shelf'),
			blk('h1', 900, 340, 30, 40),
			blk('h2', 1700, 340, 30, 40),
			blk('h3', 2500, 340, 30, 40)
		],
		lasers: [
			...Array.from({ length: 8 }, (_, i) => ({ id: `w${i}`, x: 520 + i * 350, top: 40, bottom: 380, cycle: { on: 1.5, off: 1.5, phase: (i * 0.95) % 3 } })),
			...Array.from({ length: 6 }, (_, i) => ({ id: `v${i}`, x: 700 + i * 480, top: 400, cycle: { on: 0.5, off: 1, phase: (i * 0.4) % 1.5 } }))
		]
	}),
	// 7. from the roof to the basement: ledge by ledge, or drop straight down the chute past the press
	sr({
		id: 'sr7',
		name: 'The Drop',
		theme: 'tower',
		w: 1400,
		top: -1600,
		hint: 'Roof to basement. Ledge by ledge, or straight down the chute.',
		par: [7, 10, 15],
		kit: ['glide'],
		start: 120,
		startY: -1300,
		exit: 1250,
		platforms: [
			{ x: 40, y: -1300, w: 560 },
			{ x: 300, y: -1050, w: 260 },
			{ x: 60, y: -800, w: 260 },
			{ x: 300, y: -550, w: 260 },
			{ x: 60, y: -300, w: 260 },
			{ x: 300, y: -50, w: 260 },
			{ x: 60, y: 200, w: 260 }
		],
		spikes: [{ x: 420, w: 140, y: -800 }, { x: 60, w: 100, y: -550 }, { x: 420, w: 140, y: -300 }],
		blocks: [blk('ca', 600, -1300, 26, 1680), blk('cb', 690, -1300, 26, 1680)],
		crushers: [{ x: 628, w: 60, top: -760, bottom: -420, period: 2.6 }]
	}),
	// 8. the sludge rises: climb the zigzag before it catches you; or the pad right down by the sludge
	sr({
		id: 'sr8',
		name: 'Sludge Chase',
		theme: 'depths',
		w: 1300,
		top: -1800,
		hint: 'The sludge is rising. Climb, or risk the pad down by it.',
		par: [11, 15, 22],
		start: 120,
		exit: 1100,
		exitY: -1500,
		flood: { speed: 85, delay: 2 },
		pads: [{ x: 860, power: 2000 }, { x: 560, y: -790, power: 1700 }],
		movers: [{ x: 1080, y: 300, w: 140, dx: 0, dy: -800, period: 8 }],
		platforms: [
			{ x: 200, y: 380, w: 200 },
			{ x: 500, y: 250, w: 200 },
			{ x: 800, y: 120, w: 200 },
			{ x: 500, y: -10, w: 200 },
			{ x: 200, y: -140, w: 200 },
			{ x: 500, y: -270, w: 200 },
			{ x: 800, y: -400, w: 200 },
			{ x: 500, y: -530, w: 200 },
			{ x: 200, y: -660, w: 200 },
			{ x: 500, y: -790, w: 200 },
			{ x: 800, y: -920, w: 200 },
			{ x: 500, y: -1050, w: 200 },
			{ x: 200, y: -1180, w: 200 },
			{ x: 500, y: -1310, w: 200 },
			{ x: 700, y: -1500, w: 550 }
		]
	}),
	// 9. three keys, three doors and two portals: pick your own order
	sr({
		id: 'sr9',
		name: 'Key Relay',
		theme: 'docks',
		w: 3200,
		hint: 'Three keys, three doors, two portals. Plan your route.',
		par: [13, 18, 28],
		start: 80,
		exit: 3110,
		keys: [{ colour: 'red', x: 720, y: 330 }, { colour: 'yellow', x: 1860, y: 70 }, { colour: 'blue', x: 2380, y: 60 }],
		blocks: [
			wall('k1', 650, 120, 160),
			wall('k2', 1500, 140, 160),
			wall('k3', 2560, 150, 160),
			door('dr', 2850, { key: 'red' }),
			door('db', 2920, { key: 'blue' }),
			door('dy', 2990, { key: 'yellow' })
		],
		platforms: [
			{ x: 1660, y: 240, w: 140 },
			{ x: 1760, y: 120, w: 200 },
			{ x: 2460, y: 230, w: 160 },
			{ x: 2280, y: 110, w: 200 }
		],
		portals: [
			{ id: 'pa', x: 960, to: 'pb', style: 'back' },
			{ id: 'pb', x: 1800, y: 120, to: 'pa', style: 'back' },
			{ id: 'pc', x: 2320, y: 110, to: 'pd', style: 'back' },
			{ id: 'pd', x: 2780, to: 'pc', style: 'back' }
		]
	}),
	// 10. a pit with guards on pillars: the long way under the roof, or head to head across them
	sr({
		id: 'sr10',
		name: 'Stomp Highway',
		theme: 'factory',
		w: 2600,
		hint: 'Take the long way up top, or cross the pit on their heads.',
		par: [8, 11, 16],
		kit: ['stomp'],
		start: 80,
		exit: 2500,
		ground: [[0, 500], [2100, 2600]],
		pads: [{ x: 410, power: 1300 }],
		platforms: [
			...[640, 890, 1140, 1390, 1640, 1890].map((x) => ({ x: x - 45, y: 380, w: 90 })),
			{ x: 560, y: 140, w: 260 },
			{ x: 900, y: 140, w: 260 },
			{ x: 1240, y: 140, w: 260 },
			{ x: 1580, y: 140, w: 260 },
			{ x: 1920, y: 140, w: 200 }
		],
		blocks: [640, 890, 1140, 1390, 1640, 1890].map((x, i) => blk(`p${i}`, x - 18, 386, 36, 200)),
		enemies: [640, 890, 1140, 1390, 1640, 1890].map((x) => e('camper', x, undefined, 380))
	}),
	// ---- the gear levels (2026-12-01, the user: "saker man kan plocka upp … typ grappling hooks", then "kör nästa
	// bygge"). Each one can be run without its gear the slow way; the gear (gear.ts) is the fast way.
	// 11. a harbour of stepping stones: hop pillar to pillar, or take the hook and swing ring to ring over the water
	sr({
		id: 'sr11',
		name: 'Hook Line',
		theme: 'docks',
		w: 3600,
		hint: 'Hop the pillars, or grab the hook and swing ring to ring (hold E).',
		par: [9, 13, 20],
		start: 80,
		exit: 3480,
		ground: [[0, 620], [3180, 3600]],
		gear: [{ kind: 'hook', x: 330 }],
		rings: [800, 1160, 1520, 1880, 2240, 2600, 2960].map((x) => ({ x, y: 190 })),
		blocks: [800, 1040, 1280, 1520, 1760, 2000, 2240, 2480, 2720, 2960].map((x, i) => blk(`q${i}`, x - 40, 460, 80, 200))
	}),
	// 12. from the roof to the street: the stairs of ledges, or jump for the cables and ride them down
	sr({
		id: 'sr12',
		name: 'Zip City',
		theme: 'tower',
		w: 3600,
		top: -1400,
		hint: 'Jump off the roof for the cable and ride it down. Holk at the bottom.',
		par: [6, 9, 15],
		start: 120,
		startY: -1100,
		exit: 3480,
		platforms: [
			{ x: 40, y: -1100, w: 480 },
			{ x: 640, y: -850, w: 300 },
			{ x: 1040, y: -600, w: 300 },
			{ x: 1440, y: -350, w: 300 },
			{ x: 1840, y: -100, w: 300 },
			{ x: 2240, y: 150, w: 300 }
		],
		zips: [
			{ x0: 540, y0: -1150, x1: 1760, y1: -700 },
			{ x0: 1800, y0: -620, x1: 3000, y1: 280 }
		],
		gear: [{ kind: 'holk', x: 2900 }, { kind: 'holk', x: 1300 }],
		lasers: [0, 1, 2, 3, 4].map((i) => ({ id: `z${i}`, x: 1500 + i * 360, top: 400, cycle: { on: 1.4, off: 1, phase: i * 0.5 } }))
	}),
	// 13. a factory of moving lifts and laser walls: time it, or grab a Freeze Watch and walk through
	sr({
		id: 'sr13',
		name: 'Freeze Frame',
		theme: 'factory',
		w: 3400,
		hint: 'Time the lifts and the lasers, or grab a Freeze Watch and stop them all.',
		par: [8, 12, 18],
		start: 80,
		exit: 3300,
		ground: [[0, 800], [1700, 3400]],
		movers: [
			{ x: 900, y: 440, w: 120, dx: 0, dy: -220, period: 2.2 },
			{ x: 1150, y: 440, w: 120, dx: 0, dy: -220, period: 2.2, phase: 0.33 },
			{ x: 1400, y: 440, w: 120, dx: 0, dy: -220, period: 2.2, phase: 0.66 }
		],
		gear: [{ kind: 'freeze', x: 640 }, { kind: 'freeze', x: 1820 }, { kind: 'freeze', x: 2560 }],
		lasers: Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, x: 1980 + i * 150, top: 40, cycle: { on: 1.3, off: 1, phase: (i * 0.55) % 2.3 } }))
	}),
	// 14. a spiky warehouse: hop the spikes, or put on the Spring Shoes and fly the crystals across
	sr({
		id: 'sr14',
		name: 'Boing Boing',
		theme: 'warehouse',
		w: 3800,
		hint: 'Hop the spikes, or bounce on Spring Shoes and dash through the crystals.',
		par: [8, 11, 17],
		start: 80,
		exit: 3680,
		spikes: [{ x: 700, w: 220 }, { x: 1300, w: 240 }, { x: 2000, w: 240 }, { x: 2700, w: 240 }, { x: 3250, w: 200 }],
		blocks: [wall('b1', 1100, 130, 40), wall('b2', 1750, 140, 40), wall('b3', 2450, 130, 40)],
		gear: [
			{ kind: 'springs', x: 300 },
			{ kind: 'springs', x: 2300 },
			{ kind: 'holk', x: 1600 },
			...[810, 1420, 2120, 2820, 3350].map((x) => ({ kind: 'crystal' as const, x, y: 300 }))
		]
	}),
	// 15. Kebabrundan i Henja (2026-12-08, Idébank): Da Jeeven's kebab across the tower blocks' roofs. The roofs are the
	// fast way (gaps to jump, a pad, a cable down); fall to the street and the balconies take you back up, slowly.
	// The kebab cools all the time (kebab.ts): moves keep it warm, Da Jeeven tips a hot one at his roof door.
	sr({
		id: 'sr15',
		name: 'Kebabrundan',
		theme: 'tower',
		w: 4000,
		top: -300,
		hint: 'Da Jeeven’s kebab, over the roofs. Keep moving: it goes cold.',
		par: [14, 19, 28],
		kebab: true,
		backdrop: 'henja',
		start: 120,
		startY: 200,
		exit: 3780,
		exitY: 160,
		// the tower blocks: solid from the roof down to the street
		blocks: [
			blk('t1', 0, 200, 640, 300),
			blk('t2', 820, 150, 520, 350),
			blk('t3', 1560, 260, 440, 240),
			blk('t4', 2200, 40, 500, 460),
			blk('t5', 2900, 260, 500, 240),
			blk('t6', 3560, 160, 440, 340)
		],
		// balconies up each block's left face (the slow way back from the street)
		platforms: [
			{ x: 750, y: 410, w: 70 },
			{ x: 750, y: 290, w: 70 },
			{ x: 1490, y: 390, w: 70 },
			{ x: 2130, y: 410, w: 70 },
			{ x: 2130, y: 300, w: 70 },
			{ x: 2130, y: 180, w: 70 },
			{ x: 2830, y: 390, w: 70 },
			{ x: 3490, y: 390, w: 70 },
			{ x: 3490, y: 270, w: 70 }
		],
		// a pad on the low roof throws you up to the tall block; a washing-line cable from its roof down to the next one
		pads: [{ x: 1900, y: 260, power: 1500 }],
		zips: [{ x0: 2640, y0: -40, x1: 3260, y1: 200 }]
	})
];
/** every level: campaign, bonus and speedrun */
export const ALL_LEVELS = [...LEVELS, ...BONUS, ...SPEEDRUN];

/**
 * The HQ's Simulation room (2026-11-29, the user: "lägg till simulation room … simulera waves av zombies"): a holo
 * arena with no exit. Zombies come in waves from both sides until you die; the best wave is kept per device. Not a
 * campaign level (no records, points or burgers), so it's not in ALL_LEVELS. Never change its id.
 */
export const SIM_LEVEL: Level = lvl({
	id: 'sim-zombies',
	name: 'Zombie Waves',
	theme: 'sim',
	w: 1600,
	sim: true,
	hint: 'SIMULATION: zombies come from both sides. Survive as many waves as you can.',
	start: 800,
	exit: -9999,
	platforms: [{ x: 230, y: 370, w: 220 }, { x: 690, y: 290, w: 220 }, { x: 1150, y: 370, w: 220 }]
});
/**
 * Testrum: smyg (2026-12-09, Banplan step 1): the stealth half of the test room, before the real infiltration level
 * (Lagret) is drawn. Three rooms in a warehouse, each teaching one thing: a patrol and two hiding spots (sneak up,
 * silent takedown), a searchlight sweeping the floor and a guard who stands looking both ways, then two guards with
 * flashlights and a catwalk over them. Get seen and the alarm doors between the rooms slam shut, backup comes in;
 * the doors open again once the backup is down. Not a campaign level (no records), so it's not in ALL_LEVELS;
 * reached from its own card in the War room. Never change its id.
 */
export const SNEAK_LEVEL: Level = lvl({
	id: 'test-smyg',
	name: 'Testrum: smyg',
	theme: 'warehouse',
	w: 3300,
	hint: 'Sneak through. Hide behind shelves, stay out of the light, take them from behind.',
	start: 90,
	exit: 3180,
	blocks: [door('d1', 1100, undefined), door('d2', 2120, undefined)],
	platforms: [
		{ x: 2330, y: 330, w: 260 },
		{ x: 2700, y: 330, w: 260 }
	],
	enemies: [
		e('random', 760, 'a'),
		e('camper', 1880, 'b'),
		e('random', 1420, 'b'),
		e('random', 2480, 'c'),
		e('sweat', 2860, 'c')
	],
	checkpoints: [1160, 2180],
	stealth: {
		hides: [
			{ x: 430, w: 110, h: 70, look: 'crates' },
			{ x: 900, w: 130, h: 150, look: 'shelf', tall: true },
			{ x: 1290, w: 100, h: 70, look: 'crates' },
			{ x: 1640, w: 140, h: 150, look: 'shelf', tall: true },
			{ x: 2240, w: 100, h: 70, look: 'crates' },
			{ x: 2620, w: 70, h: 70, look: 'crates' },
			{ x: 3000, w: 120, h: 150, look: 'shelf', tall: true }
		],
		lights: [{ x: 1560, y: 70, len: 480, spread: 0.32, from: 1.05, to: 2.1, period: 6 }],
		doors: ['d1', 'd2'],
		backup: [e('random', 1180), e('shotty', 2040), e('random', 2200), e('sweat', 3080)]
	}
});
export const LEVEL_BY_ID = new Map([...ALL_LEVELS, SIM_LEVEL, SNEAK_LEVEL].map((l) => [l.id, l]));
/** the campaign level that hides a bonus level's entrance */
export const secretOf = (bonusId: string) => LEVELS.find((l) => l.secret?.to === bonusId) ?? null;

/** Per-level record on this device: cleared, everyone killed, no deaths, best time (s). */
export interface LevelRecord {
	clear?: 1;
	all?: 1;
	clean?: 1;
	best?: number;
}
export const pointsOf = (r: LevelRecord | undefined) => (r?.clear ? 2 : 0) + (r?.all ? 1 : 0) + (r?.clean ? 1 : 0);
/** A level is open when it starts its chapter or the one before it is cleared. */
export const levelOpen = (i: number, rec: Record<string, LevelRecord>) =>
	i === 0 || (LEVELS[i - 1].chapter ?? 1) !== (LEVELS[i]?.chapter ?? 1) || !!rec[LEVELS[i - 1].id]?.clear;
/** the chapter a level belongs to */
export const chapterOf = (l: Level) => l.chapter ?? 1;
export const CHAPTERS = [
	{ n: 1, name: 'Clocking In' },
	{ n: 2, name: 'Going Vertical' },
	{ n: 3, name: 'Hostile Takeover' }
] as const;
