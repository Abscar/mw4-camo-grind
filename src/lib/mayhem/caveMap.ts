/**
 * The Cave's map (2026-11-29, the user: "en ny värld som inte är banor utan den bara heter typ The Cave …
 * Metroidvania … ett stort cave shaft ihopkopplat och du måste gå först hela vägen ner till höger för att hämta en
 * grej … checkpoints där inne, lite Minecraft-liknande med furnaces och sånt där du kan göra mat").
 * One big connected cave, carved out of solid rock on a 40 px tile grid. The first cave is the Moss Cavern:
 *   start top left (a mine lift) → down the left shafts to the Old Mine, where the PICKAXE lies → break cracked rock
 *   into the middle → climb to the upper right for the HEADLAMP → into the dark tunnels on the right → down to the
 *   Moss Giant's den at the very bottom right, where the CRYSTAL waits behind its door.
 * Camps (campfire + furnace + workbench) save, heal, cook and craft. Pure data: cave.ts runs it, caveArt.ts draws it,
 * scripts/madness-cave.test.js checks that every gate can be reached in order with a plain single jump.
 * Never change an id here (saves keep mined ores, broken rock, found camps and items by id).
 */
import type { EnemyKind } from './engine.ts';
import { FLOOR, type Block, type Level, type Spawn } from './levels.ts';

export const T = 40;
export const COLS = 112;
export const ROWS = 60;
/** row r's top edge is CAVE_Y0 + r·T; the bottom row is the rock under FLOOR */
export const CAVE_Y0 = FLOOR + T - ROWS * T;
export const tx = (c: number) => c * T;
export const ty = (r: number) => CAVE_Y0 + r * T;

export type OreKind = 'iron' | 'gold';
export type CaveItem = 'pick' | 'lamp';
export interface CaveDef {
	id: string;
	name: string;
	cols: number;
	rows: number;
	/** 1 = solid rock (cracked rock is air here: it's a block) */
	rock: Uint8Array;
	/** ore boulders standing on a floor (x = middle, y = the floor) */
	ores: { id: string; kind: OreKind; x: number; y: number }[];
	/** glowing mushrooms to pick (they grow back when you rest) */
	shrooms: { id: string; x: number; y: number }[];
	camps: { id: string; name: string; x: number; y: number }[];
	items: { id: CaveItem; x: number; y: number }[];
	/** pitch-black parts: you can't go in without a headlamp */
	dark: { x0: number; y0: number; x1: number; y1: number }[];
	crystal: { x: number; y: number };
	/** the boss fight's zone (its door opens when they're all down) */
	boss: string;
	/** cracked rock only the Hardened Pickaxe breaks */
	hard: string[];
	/** the lift you arrive by (x middle, y floor) */
	lift: { x: number; y: number };
}

function build(): { level: Level; def: CaveDef } {
	const rock = new Uint8Array(COLS * ROWS).fill(1);
	const set = (c0: number, r0: number, c1: number, r1: number, v: 0 | 1) => {
		for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) rock[r * COLS + c] = v;
	};
	const air = (c0: number, r0: number, c1: number, r1: number) => set(c0, r0, c1, r1, 0);
	const fill = (c0: number, r0: number, c1: number, r1: number) => set(c0, r0, c1, r1, 1);
	const platforms: Level['platforms'] = [];
	/** a one-way plank: its top at row r's top edge, from column c0 to c1 */
	const plat = (c0: number, r: number, c1: number) => platforms.push({ x: tx(c0), y: ty(r), w: (c1 - c0 + 1) * T });
	const blocks: Block[] = [];
	const crack = (id: string, c0: number, r0: number, c1: number, r1: number) => {
		air(c0, r0, c1, r1);
		blocks.push({ id, x: tx(c0), y: ty(r0), w: (c1 - c0 + 1) * T, h: (r1 - r0 + 1) * T, kind: 'cracked' });
	};
	/** the middle of column c, standing on row r's top */
	const at = (c: number, r: number) => ({ x: tx(c) + T / 2, y: ty(r) });
	const enemies: Spawn[] = [];
	const e = (kind: EnemyKind, c: number, r: number, zone?: string) => enemies.push({ kind, x: tx(c) + T / 2, y: ty(r), zone, gun: kind === 'zombie' ? 'none' : undefined });

	// ---------- the upper band: the entrance hall, the tunnel, the long upper gallery ----------
	air(2, 1, 5, 2); // the lift shaft
	air(1, 3, 30, 11); // the entrance hall (floor row 12)
	air(31, 8, 43, 11); // the tunnel
	crack('g1', 44, 8, 45, 11); // shortcut to the upper gallery (pickaxe)
	air(46, 5, 106, 11); // the upper gallery
	fill(58, 10, 62, 11);
	fill(84, 9, 88, 11);
	fill(95, 10, 97, 11);
	// shaft 1: the hall's floor opens down into the Mushroom Hall
	air(20, 12, 23, 17);
	plat(22, 13, 23);
	plat(20, 16, 21);
	// ---------- the middle band ----------
	air(2, 18, 40, 27); // the Mushroom Hall (floor row 28)
	plat(18, 25, 21);
	plat(21, 22, 23);
	plat(19, 19, 21);
	plat(6, 25, 10);
	plat(28, 25, 32);
	plat(12, 22, 15);
	crack('g2', 41, 23, 42, 27); // shortcut Mushroom Hall ↔ Crossroads (pickaxe)
	air(43, 18, 80, 27); // the Crossroads (floor row 28)
	plat(49, 25, 52);
	plat(53, 22, 55);
	plat(50, 19, 52);
	plat(64, 25, 68);
	// shaft 2: Mushroom Hall → Old Mine
	air(3, 28, 6, 35);
	plat(3, 34, 4);
	plat(5, 31, 6);
	// ---------- the lower band ----------
	air(2, 36, 34, 45); // the Old Mine (floor row 46)
	plat(7, 43, 9);
	plat(4, 40, 6);
	plat(6, 37, 8);
	plat(14, 43, 18);
	plat(24, 43, 27);
	crack('g3', 35, 41, 36, 45); // the Old Mine's way out: the pickaxe's first job
	air(37, 36, 90, 45); // the Long Drift (floor row 46); from column 72 on it's pitch black
	// shaft 3: Long Drift → Crossroads
	air(60, 28, 63, 35);
	plat(57, 43, 59);
	plat(60, 40, 61);
	plat(62, 37, 63);
	plat(60, 34, 61);
	plat(62, 31, 63);
	// shaft 4: Crossroads → upper gallery
	air(76, 12, 79, 17);
	plat(73, 25, 75);
	plat(76, 22, 77);
	plat(78, 19, 79);
	plat(76, 16, 77);
	plat(78, 13, 79);
	// ---------- the deep: shaft 5 down into the Deep Hollow, the Moss Giant's den ----------
	air(86, 46, 89, 48);
	air(60, 49, 94, 58); // the Deep Hollow (floor row 59 = FLOOR)
	plat(83, 56, 85);
	plat(86, 53, 87);
	plat(88, 50, 89);
	plat(86, 47, 87);
	plat(66, 56, 70);
	plat(76, 56, 79);
	air(95, 43, 110, 58); // the den
	plat(97, 55, 99);
	plat(101, 52, 104);
	plat(98, 49, 100);
	// the crystal's door: from the den's ceiling to the floor, opens when the boss zone is down
	blocks.push({ id: 'bd', x: tx(106), y: ty(43), w: 22, h: 16 * T, kind: 'door', lock: { kill: 'boss' } });
	// ---------- secrets ----------
	air(32, 14, 38, 16); // under the tunnel, behind a cracked floor
	crack('x1', 34, 12, 36, 13);
	plat(34, 15, 36);
	crack('x2', 50, 46, 52, 47); // hard rock in the Long Drift's floor (Hardened Pickaxe)
	air(46, 48, 56, 51);
	plat(50, 49, 52);
	air(50, 14, 56, 16); // above the Crossroads' ceiling
	crack('x3', 52, 17, 54, 17);
	air(56, 54, 58, 58); // a nook at the Deep Hollow's far left
	crack('x4', 59, 54, 59, 58);

	// ---------- things in it ----------
	const ores: CaveDef['ores'] = [];
	let oi = 0;
	const ore = (kind: OreKind, c: number, r: number) => ores.push({ id: `o${++oi}`, kind, ...at(c, r) });
	ore('iron', 15, 12);
	ore('iron', 27, 12);
	ore('iron', 40, 12);
	ore('iron', 55, 12);
	ore('gold', 60, 10);
	ore('iron', 70, 12);
	ore('iron', 92, 12);
	ore('gold', 101, 12);
	ore('iron', 8, 28);
	ore('iron', 25, 28);
	ore('iron', 36, 28);
	ore('gold', 13, 22);
	ore('iron', 10, 46);
	ore('iron', 20, 46);
	ore('iron', 30, 46);
	ore('gold', 16, 43);
	ore('iron', 44, 46);
	ore('iron', 56, 46);
	ore('iron', 68, 46);
	ore('iron', 45, 28);
	ore('iron', 72, 28);
	ore('gold', 66, 25);
	ore('iron', 78, 46);
	ore('gold', 84, 46);
	ore('iron', 64, 59);
	ore('iron', 72, 59);
	ore('gold', 68, 56);
	ore('iron', 76, 59);
	ore('gold', 37, 17);
	ore('gold', 33, 17);
	ore('gold', 49, 52);
	ore('gold', 55, 52);
	ore('iron', 53, 52);
	ore('iron', 51, 17);
	ore('iron', 55, 17);
	ore('gold', 57, 59);

	const shrooms: CaveDef['shrooms'] = [];
	let si = 0;
	const shroom = (c: number, r: number) => shrooms.push({ id: `s${++si}`, ...at(c, r) });
	shroom(12, 12);
	shroom(11, 28);
	shroom(20, 28);
	shroom(31, 25);
	shroom(6, 46);
	shroom(26, 46);
	shroom(47, 46);
	shroom(64, 46);
	shroom(56, 28);
	shroom(62, 59);
	shroom(84, 59);
	shroom(50, 17);
	shroom(64, 12);
	shroom(15, 28);
	shroom(70, 46);

	const camps: CaveDef['camps'] = [
		{ id: 'c1', name: 'Entrance Camp', ...at(9, 12) },
		{ id: 'c2', name: 'Mine Camp', ...at(40, 46) },
		{ id: 'c3', name: 'Deep Camp', ...at(81, 59) }
	];
	const items: CaveDef['items'] = [
		{ id: 'pick', ...at(31, 46) },
		{ id: 'lamp', ...at(104, 12) }
	];

	// ---------- who lives here ----------
	e('zombie', 26, 12);
	e('zombie', 29, 12);
	e('random', 38, 12);
	e('zombie', 52, 12);
	e('random', 66, 12);
	e('shotty', 86, 9);
	e('camper', 96, 10);
	e('zombie', 100, 12);
	e('zombie', 102, 12);
	e('zombie', 10, 28);
	e('zombie', 16, 28);
	e('sweat', 26, 28);
	e('zombie', 30, 28);
	e('random', 35, 28);
	e('zombie', 12, 46);
	e('random', 20, 46);
	e('zombie', 23, 46);
	e('shotty', 28, 46);
	e('zombie', 16, 43);
	e('random', 46, 46);
	e('zombie', 54, 46);
	e('zombie', 66, 46);
	e('sweat', 48, 28);
	e('zombie', 58, 28);
	e('shotty', 70, 28);
	e('zombie', 74, 28);
	e('zombie', 76, 46);
	e('zombie', 80, 46);
	e('zombie', 85, 46);
	e('zombie', 65, 59);
	e('zombie', 70, 59);
	e('random', 74, 59);
	e('zombie', 90, 59);
	// the den: the Moss Giant and its guards
	e('jugg', 101, 59, 'boss');
	e('zombie', 98, 59, 'boss');
	e('zombie', 103, 59, 'boss');
	e('sweat', 102, 52, 'boss');

	// ---------- the rock as rectangles (runs per row, grown downwards while the run is the same) ----------
	const used = new Uint8Array(COLS * ROWS);
	let ri = 0;
	for (let r = 0; r < ROWS; r++)
		for (let c = 0; c < COLS; c++) {
			if (!rock[r * COLS + c] || used[r * COLS + c]) continue;
			let c1 = c;
			while (c1 + 1 < COLS && rock[r * COLS + c1 + 1] && !used[r * COLS + c1 + 1]) c1++;
			let r1 = r;
			const rowOk = (rr: number) => {
				for (let k = c; k <= c1; k++) if (!rock[rr * COLS + k] || used[rr * COLS + k]) return false;
				return true;
			};
			while (r1 + 1 < ROWS && rowOk(r1 + 1)) r1++;
			for (let rr = r; rr <= r1; rr++) for (let k = c; k <= c1; k++) used[rr * COLS + k] = 1;
			blocks.push({ id: `r${++ri}`, x: tx(c), y: ty(r), w: (c1 - c + 1) * T, h: (r1 - r + 1) * T, kind: 'wall' });
		}

	const def: CaveDef = {
		id: 'moss',
		name: 'Moss Cavern',
		cols: COLS,
		rows: ROWS,
		rock,
		ores,
		shrooms,
		camps,
		items,
		dark: [{ x0: tx(72), y0: ty(30), x1: tx(COLS), y1: ty(ROWS) }],
		crystal: at(108, 59),
		boss: 'boss',
		hard: ['x2'],
		lift: at(3, 12)
	};
	const level: Level = {
		id: 'cave-moss',
		name: 'The Cave',
		theme: 'cave',
		w: COLS * T,
		top: CAVE_Y0,
		hint: 'THE CAVE: get to the crystal at the very bottom right. E at a campfire: rest, cook and craft. M: map.',
		ground: [],
		platforms,
		blocks,
		crates: [],
		barrels: [],
		lasers: [],
		switches: [],
		keys: [],
		guns: [],
		burgers: [at(35, 17), at(51, 52), at(56, 17), at(58, 59), at(90, 59), at(38, 28)].map((p) => ({ x: p.x, y: p.y })),
		enemies,
		checkpoints: [],
		start: def.lift.x,
		startY: def.lift.y,
		exit: 1e9,
		cave: def
	};
	return { level, def };
}

const built = build();
/** the Moss Cavern as a level the engine plays (not in the campaign: no records, it has its own save) */
export const CAVE_LEVEL: Level = built.level;
export const CAVE: CaveDef = built.def;
export const isRock = (d: CaveDef, c: number, r: number) => c < 0 || r < 0 || c >= d.cols || r >= d.rows || d.rock[r * d.cols + c] === 1;
