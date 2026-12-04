/**
 * The casino floor seen from above (2026-11-28, the user: "lobbyn till så man ser den ovanifrån. Typ som man ser på
 * gamla Pokémon-spel … en stor lobby och visualisera kasino-lobbyn"). Our own top-down map in the old handheld-RPG
 * style (not any game's map or tiles): every casino game has its place on the floor (slot machine rows, the
 * roulette and blackjack tables, the Case Battles crates, the bank counter, the donation jar, Abscar's back office),
 * the lobby with its fountain in the middle, and a corridor of hideout doors (one per squad member who owns one).
 * Each player stands at the place they're at (hangout.ts `w`) and walks there when it changes.
 *
 * Since 2026-12-04 the floor is a GPT painting (assets/casino/lobby-floor.webp, 1536 × 1024 = 4.8 px a map unit);
 * the zones, seats and doors below sit where the painting has them.
 *
 * Map units: MAP_W × MAP_H, feet positions. Pure, tested in scripts/floor-map.test.js.
 */

export const MAP_W = 320;
export const MAP_H = 213;
export const SLOT_GAMES = ['slots', 'fortune2', 'book', 'kushburst', 'stash', 'skeddwood'] as const;
export type SlotGame = (typeof SLOT_GAMES)[number];
export const isSlot = (g: string): g is SlotGame => (SLOT_GAMES as readonly string[]).includes(g);

export type ZoneKind = 'slot' | 'roulette' | 'blackjack' | 'cases' | 'bank' | 'donate' | 'admin' | 'lobby' | 'hideout';
export interface Zone {
	/** The casino game id it stands for (what a tap on it opens), or 'lobby' / 'hideout'. */
	id: string;
	kind: ZoneKind;
	/** The area it covers (map units). */
	x: number;
	y: number;
	w: number;
	h: number;
	/** Where people stand (feet). */
	seats: [number, number][];
	/** Its colour on the map (marquee lights, table felt). */
	color: string;
}

/** A row of three slot cabinets with their stools: x = left edge, y = marquee top. */
function island(id: SlotGame, x: number, y: number, color: string): Zone {
	return { id, kind: 'slot', x, y, w: 39, h: 36, color, seats: [0, 1, 2].map((i) => [x + 7 + i * 12.4, y + 39] as [number, number]) };
}

export const ZONES: readonly Zone[] = [
	island('slots', 19, 27, '#ff4a3d'),
	island('fortune2', 70.5, 27, '#43d35e'),
	island('book', 120, 27, '#e0b83a'),
	island('kushburst', 19, 73, '#ff4fd8'),
	island('stash', 70.5, 73, '#a560ff'),
	island('skeddwood', 120, 73, '#e08a3a'),
	{ id: 'roulette', kind: 'roulette', x: 177, y: 31, w: 56, h: 36, color: '#1f8a4a', seats: [[186, 72], [197, 74], [208, 75], [219, 74], [230, 72]] },
	{ id: 'blackjack', kind: 'blackjack', x: 246, y: 31, w: 60, h: 38, color: '#167a6a', seats: [[254, 73], [265, 75], [276, 76], [287, 75], [298, 73]] },
	{ id: 'cases', kind: 'cases', x: 173, y: 85, w: 60, h: 36, color: '#e0a03a', seats: [[184, 128], [196, 129], [208, 129], [220, 128]] },
	{ id: 'bank', kind: 'bank', x: 238, y: 75, w: 70, h: 44, color: '#3a7bd5', seats: [[254, 128], [267, 129], [280, 129], [293, 128]] },
	{ id: 'donate', kind: 'donate', x: 277, y: 143, w: 28, h: 40, color: '#ff5c9a', seats: [[283, 196], [298, 196]] },
	{ id: 'admin', kind: 'admin', x: 283, y: 7, w: 14, h: 21, color: '#ff3030', seats: [[290, 31]] },
	{ id: 'lobby', kind: 'lobby', x: 173, y: 133, w: 88, h: 67, color: '#5ff0ff', seats: [[205, 142], [234, 142], [184, 142], [256, 142], [200, 199], [239, 199], [181, 199], [259, 199]] },
	{ id: 'hideout', kind: 'hideout', x: 8, y: 134, w: 152, h: 66, color: '#ff9a3a', seats: [[30, 154], [55, 160], [80, 154], [105, 160], [130, 154]] }
];
export const ZONE_BY_ID = new Map(ZONES.map((z) => [z.id, z]));

/** Hideout doors along the bottom wall: x centre of door i (up to DOORS). */
export const DOORS = 6;
export const doorX = (i: number) => 23.4 + i * 24.8;
/** The doors' upper panel (name plates); visitors stand just above the door. */
export const DOOR_Y = 182;

/** The zone a place (`hangout.ts` `w`) belongs to; `ho:<id>` = the hideout corridor. */
export function zoneOf(where: string): Zone {
	if (where.startsWith('ho:')) return ZONE_BY_ID.get('hideout')!;
	return ZONE_BY_ID.get(where) ?? ZONE_BY_ID.get('lobby')!;
}

/**
 * Where each person stands: grouped by place, in a fixed order (by id) so every page puts them in the same spot.
 * In someone's hideout = in front of that owner's door; more people than seats stand a little behind.
 */
export function spots(people: readonly { id: string; w: string }[], doors: readonly string[]): Map<string, [number, number]> {
	const out = new Map<string, [number, number]>();
	const groups = new Map<string, string[]>();
	for (const p of [...people].sort((a, b) => (a.id < b.id ? -1 : 1))) {
		const door = p.w.startsWith('ho:') ? doors.indexOf(p.w.slice(3)) : -1;
		const key = door >= 0 ? `door:${door}` : zoneOf(p.w).id;
		const list = groups.get(key) ?? [];
		list.push(p.id);
		groups.set(key, list);
	}
	for (const [key, ids] of groups) {
		ids.forEach((id, i) => {
			if (key.startsWith('door:')) {
				const d = Number(key.slice(5));
				out.set(id, [doorX(d) + (i % 3) * 7 - 7, DOOR_Y - 11 - Math.floor(i / 3) * 6]);
				return;
			}
			const z = ZONE_BY_ID.get(key)!;
			const [x, y] = z.seats[i % z.seats.length];
			const row = Math.floor(i / z.seats.length);
			out.set(id, [x + row * 4, y + row * 7]);
		});
	}
	return out;
}
