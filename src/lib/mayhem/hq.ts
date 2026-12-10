/**
 * Abscars Madness: the headquarters (2026-11-28, the user: "remove the main menu, you walk around your own
 * headquarters, and picking things on the menu takes you to different places in the HQ", "a bit Metroidvania").
 * The menu is now a small side-view base you walk through: two floors of three rooms, joined by ladders, each room
 * with one station (locker = operator, war room = levels, helipad = deploy, armory = starting gun, lab = skill tree,
 * comms = settings). Pure: no DOM; MadnessHQ.svelte runs it, hqRender.ts draws it, scripts/madness-hq.test.js tests it.
 */

import { boxesOf, cleanLayout, joinKey, joinsOf, LAYOUT_KEY, liftStops, problems, rideX, SLIDE_RUN, type HqLayout, type LBox, type PieceKind, type RideKind } from './hqLayout.ts';

/** the HQ is 3 rooms wide and 2 floors tall; the camera shows one floor (VIEW_H tall) */
export const HQ_W = 1440;
/**
 * The basement goes on past the comms room into the big Simulation room (2026-11-29, the user: "lägg till simulation
 * room … se till att det är ett stort simulationsrum"): two rooms wide. FLOOR_W = how far each floor reaches.
 */
export const SIM_W = 960;
/**
 * The top floor goes on past the helipad into the Workshop (2026-11-29, the user: "ett rum … edit headquarters, där du
 * kommer kunna köpa upgrades"): as wide as the Simulation room under it, the workbench on the left, the vault on the right.
 */
export const FLOOR_W = [HQ_W + SIM_W + 480, HQ_W + SIM_W + 960 + 960 + 480] as const;
/**
 * Your own private garage (2026-11-30, the user: "höger om workshopen … ett litet slitigt garage … vägg i vägg med
 * workshopen", later upgradable): one room past the Workshop's vault. The vault has no back door, so a solid wall stands
 * between them and a ladder comes up through the floor from the gym below. Where it starts.
 */
export const PGARAGE_X = HQ_W + SIM_W;
/** the basement gym past the Simulation room (2026-11-29, gym.ts): where it starts */
export const GYM_X = HQ_W + SIM_W;
/** the Barbershop past the gym, at the far end of the basement (2026-11-29, barberArt.ts / outfit.ts): where it starts */
export const BARBER_X = GYM_X + 480;
/**
 * The car hall past the Barbershop (2026-11-30, garage.ts): the dealer's showroom, then the garage where you style your
 * cars (carModelsArt.ts). Two rooms with no wall between them. Where it starts.
 */
export const CARS_X = BARBER_X + 480;
/**
 * The Brawl Club past the car hall, at the very end of the basement (2026-12-01, the user: "en boxningsring, ett gym eller
 * någonting där man hänger för att göra allt som har med Madness Brawl att göra"): the ring is its station (story mode,
 * fight practice, the brawl settings; brawlStory.ts, brawlClubArt.ts). Where it starts.
 */
export const CLUB_X = CARS_X + 960;
/** the Admin room (2026-12-09): its own stretch of art space past the club; in the building it stands right of the Simulation room */
export const ADMIN_X = CLUB_X + 680;
/** the vault's door in the Workshop: you can't walk past it until the vault is bought (workshop.ts) */
export const VAULT_X = 2040;
/** the gold pile in the vault you can jump onto: its middle and width (its height comes from your wallet) */
export const PILE_X = 2300;
export const PILE_W = 120;
export const ROOM_W = 480;
/** feet height of the two floors, and their ceilings */
export const FLOORS = [250, 500] as const;
export const CEILS = [20, 282] as const;
export const VIEW_H = 270;

export type Station = 'operator' | 'levels' | 'deploy' | 'gun' | 'skills' | 'settings' | 'sim' | 'workshop' | 'cave' | 'gym' | 'barber' | 'dealer' | 'garage' | 'brawl' | 'clicker' | 'drive' | 'maker' | 'pose' | 'chill';
export type RoomId = 'war' | 'heli' | 'armory' | 'lab' | 'sim' | 'workshop' | 'gym' | 'barber' | 'dealer' | 'garage' | 'pgarage' | 'club' | 'admin';

export interface Room {
	id: RoomId;
	floor: 0 | 1;
	x0: number;
	x1: number;
	station: Station | null;
	/** where the station stands (its middle) */
	sx: number;
}

/**
 * The Helipad's landing platform (2026-12-02, the user: "Ställ istället den [helikoptern] på en stor platform på fötter
 * så att en stor skärm med antal burgers man har klickat fram"): the chopper stands up on a steel deck on legs, the
 * Burger Clicker's big screen hangs under it. x0 … x1 = the deck, h = how high its top is over the floor (a double jump
 * gets you up there, PAD_LEDGE). You deploy at the foot of its stairs; the clicker's burger button is its own station.
 */
export const PAD = { x0: 1030, x1: 1365, h: 123 } as const;
export const DEPLOY_X = 1396;
export const ROOMS: Room[] = [
	{ id: 'war', floor: 0, x0: 480, x1: 960, station: 'levels', sx: 735 },
	{ id: 'heli', floor: 0, x0: 960, x1: 1440, station: 'deploy', sx: DEPLOY_X },
	{ id: 'workshop', floor: 0, x0: 1440, x1: 2400, station: 'workshop', sx: 1660 },
	// (2026-12-02: your own car is a station now: get in, the navigator, a drive on the highway; trips.ts)
	{ id: 'pgarage', floor: 0, x0: PGARAGE_X, x1: PGARAGE_X + 480, station: 'drive', sx: 2600 },
	{ id: 'armory', floor: 1, x0: 0, x1: 480, station: 'gun', sx: 230 },
	{ id: 'lab', floor: 1, x0: 480, x1: 960, station: 'skills', sx: 735 },
	{ id: 'sim', floor: 1, x0: 1440, x1: 2400, station: 'sim', sx: 1920 },
	{ id: 'gym', floor: 1, x0: 2400, x1: 2880, station: 'gym', sx: 2650 },
	{ id: 'barber', floor: 1, x0: 2880, x1: 3360, station: 'barber', sx: 3150 },
	{ id: 'dealer', floor: 1, x0: 3360, x1: 3840, station: 'dealer', sx: 3470 },
	{ id: 'garage', floor: 1, x0: 3840, x1: 4320, station: 'garage', sx: 3960 },
	{ id: 'club', floor: 1, x0: CLUB_X, x1: CLUB_X + 480, station: 'brawl', sx: CLUB_X + 250 },
	// the Admin room (2026-12-09): the user's own gaming corner, its desk opens the creator tools (MadnessCreator)
	{ id: 'admin', floor: 1, x0: ADMIN_X, x1: ADMIN_X + 480, station: 'pose', sx: ADMIN_X + 206 }
];
export const roomW = (r: Room) => r.x1 - r.x0;
/** The Cave's way in (2026-11-29): a crack blown open in the Armory floor, a second station in that room */
export const CAVE_DOOR = { station: 'cave' as Station, floor: 1 as const, sx: 84 };
/** The Burger Clicker (burgerClicker.ts): the burger button under the Helipad's platform, a second station in that room */
export const CLICKER_SPOT = { station: 'clicker' as Station, floor: 0 as const, sx: 1092 };
/** The Level maker (levelMaker.ts, 2026-12-02): a drawing board in the War room, left of the mission table */
export const MAKER_SPOT = { station: 'maker' as Station, floor: 0 as const, sx: 625 };
/** The gaming chair in the Admin room (2026-12-10, the user: "trycka E på stolen och sätta mig … kollar på en av skärmarna … min bakgrundsbild när jag är AFK") */
export const CHAIR_SPOT = { station: 'chill' as Station, floor: 1 as const, sx: ADMIN_X + 297 };
/** every station and where it stands (a room's own + the cave's crack + the clicker) */
export const SPOTS: { station: Station; floor: 0 | 1; sx: number; id: RoomId }[] = [
	...ROOMS.filter((r) => r.station).map((r) => ({ station: r.station!, floor: r.floor, sx: r.sx, id: r.id })),
	{ ...CAVE_DOOR, id: 'armory' },
	{ ...CLICKER_SPOT, id: 'heli' },
	{ ...MAKER_SPOT, id: 'war' },
	{ ...CHAIR_SPOT, id: 'admin' }
];
/** how near a station you must stand to use it */
export const NEAR = 46;
export const ROOM_BY_ID = new Map(ROOMS.map((r) => [r.id, r]));

/** one-way ledges you can jump onto (and drop through with down) */
export interface Ledge {
	x: number;
	y: number;
	w: number;
}
export const LEDGES: Ledge[] = [
	{ x: 560, y: 186, w: 104 }, // the war room catwalk
	{ x: 880, y: 140, w: 64 }, // a high vent ledge only a double jump reaches (the secret stash)
	{ x: 290, y: 447, w: 74 }, // ammo crates (the painted AMMO crate's lid)
	{ x: 842, y: 432, w: 96 }, // the lab catwalk
	{ x: 1534, y: 401, w: 130 }, // the simulation room's observation walkways (the painted ones, 2026-12-01)
	{ x: 2220, y: 392, w: 123 },
	{ x: 1768, y: 162, w: 110 }, // the workshop's tool loft (the painted loft shelf)
	{ x: PAD.x0, y: FLOORS[0] - PAD.h, w: PAD.x1 - PAD.x0 } // the Helipad's landing platform (2026-12-02): up beside the chopper
];
/** the landing platform's ledge: no station can be used from up there */
export const PAD_LEDGE = LEDGES.length - 1;
/** the secret: standing on the vent ledge opens the hidden stash (an easter egg, nothing to win) */
export const SECRET_LEDGE = 1;

// ---------------------------------------------------------------------------------------------------------------------
// The layout (2026-12-02, the user: "skala av HQ … lite mer höjdskillnad och randomness, mer intressant att gå mellan
// rummen"). Every room keeps the coordinates its art was made in ("art space": two floors, FLOORS / CEILS, the old
// straight HQ) so nothing that draws or stands in a room had to move. Where a room really is in the building is a
// separate thing: PLACE gives each area's spot in the world, OFF the shift from art space to the world. You are
// always IN one area (Hq.at) with your position in that area's art space; walking through a side of an area that
// joins another one (JOINS) puts you in that one, a ladder (LADDERS) takes you between two areas above each other.
// Short stairwells (STAIRS, areas with a sloping floor) join rooms that sit half a floor apart.

/** somewhere you can walk: a room, or a stairwell between two rooms (room = null, the floor slopes y0 → y1) */
export interface Area {
	key: string;
	room: Room | null;
	floor: 0 | 1;
	x0: number;
	x1: number;
	/** the floor's height at x0 and at x1 (art space) */
	y0: number;
	y1: number;
	/** a building piece from the layout editor (hqLayout.ts LPiece): a stairwell, a corridor or a catwalk */
	piece?: PieceKind;
	/** a stairwell that goes UP to the right (its picture mirrored, the upper landing on the right) */
	flip?: boolean;
}
/**
 * a stairwell: how wide it is, how far its floor drops from left to right, and how wide the flat landings at its upper and lower end are
 * (the steps are the stretch between the landings; the painted picture, roomPics 'stairs', is made to these numbers)
 */
export const STAIR_W = 192;
export const STAIR_LAND = [62, 23] as const;
export const STAIR_DROP = 88;
/** how tall a stairwell is over its floor */
export const STAIR_H = FLOORS[1] - CEILS[1];
const stairArea = (i: number): Area => ({ key: `s${i + 1}`, room: null, floor: 1, x0: 6000 + i * 400, x1: 6000 + i * 400 + STAIR_W, y0: FLOORS[1], y1: FLOORS[1] + STAIR_DROP });
export const STAIRS: Area[] = [stairArea(0), stairArea(1), stairArea(2)];
export const AREAS: Area[] = [...ROOMS.map((r) => ({ key: r.id as string, room: r, floor: r.floor, x0: r.x0, x1: r.x1, y0: FLOORS[r.floor], y1: FLOORS[r.floor] })), ...STAIRS];
export const AREA = new Map(AREAS.map((a) => [a.key, a]));
/** the floor's height under x in an area */
export const groundAt = (a: Area, x: number) => {
	if (a.y0 === a.y1) return a.y0;
	// a long stairwell (2026-12-09) is several flights in a row, each with its own landing (the picture repeated)
	const n = flightsIn(a);
	const fw = (a.x1 - a.x0) / n;
	const k = Math.max(0, Math.min(n - 1, Math.floor((x - a.x0) / fw)));
	const fy = (a.y1 - a.y0) / n;
	// the wide landing is always at the upper end (on the right when the stairwell goes up)
	const [l0, l1] = a.y1 < a.y0 ? [STAIR_LAND[1], STAIR_LAND[0]] : STAIR_LAND;
	return a.y0 + fy * k + fy * Math.max(0, Math.min(1, (x - a.x0 - k * fw - l0) / (fw - l0 - l1)));
};
/** how many flights a stairwell is (one per STAIR_W) */
export const flightsIn = (a: Area) => Math.max(1, Math.round((a.x1 - a.x0) / STAIR_W));
/** the ceiling over x in an area (the Helipad is open sky, but you still can't jump out of the picture) */
export const ceilAt = (a: Area, x: number) => (a.room ? CEILS[a.floor] : groundAt(a, x) - STAIR_H);
/** where an area's picture starts (the Helipad's sky reaches higher than a ceiling) */
export const topOf = (a: Area) => (a.key === 'heli' ? -40 : a.room ? CEILS[a.floor] : Math.min(a.y0, a.y1) - STAIR_H);

/**
 * Where each area is in the building: the world x of its left side and the world height of its floor there.
 * Four levels: the Helipad up on the roof; the War room, the Barbershop and (half a floor down) the Workshop; the
 * Armory, the lab and (half a floor down) the Simulation room; in the cellar the Brawl Club with its gym corner and,
 * down a few steps, the car hall (dealer, garage, your own garage).
 */
export const DEFAULT_PLACE: Record<string, [number, number]> = {
	heli: [780, 0],
	war: [0, 270],
	barber: [480, 270],
	s1: [960, 270],
	workshop: [1152, 358],
	armory: [0, 580],
	lab: [480, 580],
	s2: [960, 580],
	sim: [1152, 668],
	admin: [2112, 668],
	gym: [240, 920],
	club: [720, 920],
	s3: [1200, 920],
	dealer: [1392, 1008],
	garage: [1872, 1008],
	pgarage: [2352, 1008]
};
/** the standard layout: the places above and the three ladders (Helipad↔Barbershop, War room↔Armory, lab↔gym corner) */
export const DEFAULT_LAYOUT: HqLayout = {
	place: DEFAULT_PLACE,
	ladders: [
		{ top: 'heli', bot: 'barber', wx: 840 },
		{ top: 'war', bot: 'armory', wx: 392 },
		{ top: 'lab', bot: 'gym', wx: 554 }
	]
};
/** what the layout (hqLayout.ts) needs to know about each area */
export const BOXES: LBox[] = AREAS.map((a) => ({ key: a.key, room: !!a.room, w: a.x1 - a.x0, up: a.y0 - topOf(a), drop: a.y1 - a.y0, spots: SPOTS.filter((s) => s.id === a.key).map((s) => s.sx - a.x0) }));
/**
 * A layout made in the layout editor and kept on this device (hqLayout.ts LAYOUT_KEY), used only when nothing in it
 * would break the building; else the standard one. Read once when the game loads.
 */
export const CUSTOM_LAYOUT: HqLayout | null = (() => {
	try {
		if (typeof localStorage === 'undefined') return null;
		const raw = localStorage.getItem(LAYOUT_KEY);
		const l = raw ? cleanLayout(JSON.parse(raw), BOXES) : null;
		// a layout saved before a room existed: the new room takes its standard spot if that still fits
		if (l) for (const k of Object.keys(DEFAULT_PLACE)) if (!l.place[k]) l.place[k] = DEFAULT_PLACE[k];
		return l && problems(BOXES, l, NEAR).length === 0 ? l : null;
	} catch {
		return null;
	}
})();
export const LAYOUT: HqLayout = CUSTOM_LAYOUT ?? DEFAULT_LAYOUT;
const PLACE = LAYOUT.place;
// the layout's building pieces become areas of their own (each in its own art space, far from the rooms), and the
// stairwells turned round go up to the right
(LAYOUT.pieces ?? []).forEach((p, i) => {
	const x0 = 9000 + i * 1000;
	const st = p.kind === 'stair';
	const n = st ? Math.max(1, Math.min(3, Math.round(p.n ?? 1))) : 1;
	const a: Area = { key: p.key, room: null, floor: 1, x0, x1: x0 + (st ? STAIR_W * n : p.w), y0: FLOORS[1], y1: FLOORS[1] + (st ? STAIR_DROP * n : 0), piece: p.kind };
	AREAS.push(a);
	AREA.set(a.key, a);
});
for (const k of LAYOUT.flip ?? []) {
	const a = AREA.get(k);
	if (a && !a.room && a.y1 > a.y0) Object.assign(a, { y1: a.y0 - (a.y1 - a.y0), flip: true });
}
/** every area's box for the layout (the base ones + the pieces, flipped stairwells) */
export const LAYOUT_BOXES: LBox[] = boxesOf(BOXES, LAYOUT);
/** art space → the world: add this to a position in that area */
export const OFF = new Map(AREAS.map((a) => [a.key, { dx: PLACE[a.key][0] - a.x0, dy: PLACE[a.key][1] - a.y0 }]));
export const offOf = (key: string) => OFF.get(key)!;
/** an area's box in the world (its floor line is the bottom) */
export function worldBox(a: Area) {
	const o = offOf(a.key);
	return { x0: a.x0 + o.dx, x1: a.x1 + o.dx, top: topOf(a) + o.dy, y0: a.y0 + o.dy, y1: a.y1 + o.dy };
}
/** the whole building's box in the world */
export const WORLD = (() => {
	const b = AREAS.map(worldBox);
	return { x0: Math.min(...b.map((v) => v.x0)), x1: Math.max(...b.map((v) => v.x1)), y0: Math.min(...b.map((v) => v.top)), y1: Math.max(...b.map((v) => Math.max(v.y0, v.y1))) };
})();
/** the area under a point in the world (a tap), if any */
export function areaAtWorld(wx: number, wy: number): Area | null {
	for (const a of AREAS) {
		const b = worldBox(a);
		if (wx >= b.x0 && wx < b.x1 && wy >= b.top - (a.room ? 0 : 0) && wy <= Math.max(b.y0, b.y1) + 14) return a;
	}
	return null;
}

/** two areas side by side: a's right side opens into b's left side (door = a wall with a doorway, else wide open) */
export interface Join {
	a: string;
	b: string;
	door: boolean;
}
/** derived from the layout: areas that meet side by side at the same floor height (hqLayout.ts joinsOf) */
export const JOINS: Join[] = joinsOf(LAYOUT_BOXES, PLACE);
/** the doors that look like a wall (hqLayout.ts secret): only the ones that are still a join */
export const SECRETS: Join[] = JOINS.filter((j) => (LAYOUT.secret ?? []).includes(joinKey(j)));
const isSecret = (j: Join | undefined) => !!j && SECRETS.includes(j);

/**
 * A ride between floors (2026-12-03): a lift stops at every floor its shaft passes, a pole and a slide go down only.
 * stops = where you get on / off, top to bottom: the area, x in its art space, its floor in the world.
 */
export interface Ride {
	kind: RideKind;
	wx: number;
	dir: 1 | -1;
	stops: { key: string; x: number; wy: number }[];
}
export const RIDES: Ride[] = (LAYOUT.rides ?? []).map((r) => {
	const keys = r.kind === 'lift' ? (liftStops(LAYOUT_BOXES, PLACE, r)?.stops ?? [r.top, r.bot]) : [r.top, r.bot];
	return { kind: r.kind, wx: r.wx, dir: r.dir ?? 1, stops: keys.map((k) => ({ key: k, x: rideX(r, k) - (PLACE[k][0] - AREA.get(k)!.x0), wy: PLACE[k][1] })) };
});
/** how fast a ride goes (world units a second): the lift car, down the pole, down the slide */
export const LIFT_V = 210;
const POLE_V = 560;
const SLIDE_V = 430;
export { SLIDE_RUN };

/** the stretch of areas joined side by side that an area is part of: its left and right end in the world (the camera stays on it) */
export function rowBox(key: string): { x0: number; x1: number } {
	let l = key;
	let r = key;
	for (let j; (j = JOINS.find((x) => x.b === l)); ) l = j.a;
	for (let j; (j = JOINS.find((x) => x.a === r)); ) r = j.b;
	return { x0: worldBox(AREA.get(l)!).x0, x1: worldBox(AREA.get(r)!).x1 };
}

/** a ladder between a room and the one under it: where it stands in each (art space) and how tall it is */
export interface Ladder {
	top: string;
	bot: string;
	/** its x in the world, in the top room and in the bottom room */
	wx: number;
	tx: number;
	bx: number;
	h: number;
}
const ladder = (top: string, bot: string, wx: number): Ladder => ({ top, bot, wx, tx: wx - offOf(top).dx, bx: wx - offOf(bot).dx, h: PLACE[bot][1] - PLACE[top][1] });
export const LADDERS: Ladder[] = LAYOUT.ladders.map((l) => ladder(l.top, l.bot, l.wx));

/** where the ladders stand in a room (its art space): their tops and their feet */
export const laddersIn = (key: string): number[] => LADDERS.flatMap((l) => [...(l.top === key ? [l.tx] : []), ...(l.bot === key ? [l.bx] : [])]);

/**
 * Rooms that count as one place on the map and in the room banner: the gym corner is part of the Brawl Club, the
 * garage and your own garage are part of the car hall.
 */
const ZONE: Partial<Record<RoomId, RoomId>> = { gym: 'club', garage: 'dealer', pgarage: 'dealer' };
export const zoneOf = (id: RoomId): RoomId => ZONE[id] ?? id;
/** the places on the map (one per zone) */
export const ZONES: Room[] = ROOMS.filter((r) => zoneOf(r.id) === r.id);
/** which level of the building a room is on: 0 the roof, 1 the upper floor, 2 the lower floor, 3 the cellar */
export const tierOf = (id: RoomId): 0 | 1 | 2 | 3 => {
	const y = PLACE[id][1];
	return y < 100 ? 0 : y < 450 ? 1 : y < 800 ? 2 : 3;
};

/** the map's grid: column, row (row = tierOf + 1). A layout of your own gets its columns from left to right per level. */
const MAP_DEFAULT: Partial<Record<RoomId, [number, number]>> = { heli: [2, 1], war: [1, 2], barber: [2, 2], workshop: [3, 2], armory: [1, 3], lab: [2, 3], sim: [3, 3], admin: [4, 3], club: [2, 4], dealer: [3, 4] };
export const MAP_CELL: Partial<Record<RoomId, [number, number]>> = !CUSTOM_LAYOUT
	? MAP_DEFAULT
	: (() => {
			const out: Partial<Record<RoomId, [number, number]>> = {};
			for (const t of [0, 1, 2, 3] as const) {
				const row = ZONES.filter((r) => tierOf(r.id) === t).sort((a, b) => PLACE[a.id][0] - PLACE[b.id][0]);
				const pad = row.length < 3 ? Math.floor((3 - row.length) / 2) : 0;
				row.forEach((r, i) => (out[r.id] = [i + 1 + pad, t + 1]));
			}
			return out;
		})();

// the ways between areas, for walking somewhere by yourself
type Hop = { to: string; side: 1 | -1 } | { to: string; ladder: number; down: boolean } | { to: string; ride: number; from: number; stop: number };
const HOPS = new Map<string, Hop[]>(AREAS.map((a) => [a.key, []]));
for (const j of JOINS) {
	HOPS.get(j.a)!.push({ to: j.b, side: 1 });
	HOPS.get(j.b)!.push({ to: j.a, side: -1 });
}
LADDERS.forEach((l, i) => {
	HOPS.get(l.top)!.push({ to: l.bot, ladder: i, down: true });
	HOPS.get(l.bot)!.push({ to: l.top, ladder: i, down: false });
});
// a lift goes both ways between all its floors, a pole and a slide only down
RIDES.forEach((r, i) =>
	r.stops.forEach((a, ai) =>
		r.stops.forEach((b, bi) => {
			if (ai !== bi && (r.kind === 'lift' || bi > ai)) HOPS.get(a.key)!.push({ to: b.key, ride: i, from: ai, stop: bi });
		})
	)
);
/** the first step of the shortest way from one area to another, and how many steps it is (null = no way) */
export function wayTo(from: string, to: string): { hop: Hop | null; n: number } | null {
	if (from === to) return { hop: null, n: 0 };
	const seen = new Map<string, { first: Hop; n: number }>();
	let edge: { key: string; first: Hop | null; n: number }[] = [{ key: from, first: null, n: 0 }];
	while (edge.length) {
		const next: typeof edge = [];
		for (const e of edge)
			for (const h of HOPS.get(e.key)!) {
				if (h.to === from || seen.has(h.to)) continue;
				const first = e.first ?? h;
				seen.set(h.to, { first, n: e.n + 1 });
				if (h.to === to) return { hop: first, n: e.n + 1 };
				next.push({ key: h.to, first, n: e.n + 1 });
			}
		edge = next;
	}
	return null;
}

const GRAV = 1500;
const WALK = 150;
const JUMP = 520;
const JUMP2 = 470;
const CLIMB = 120;
const DASH_V = 420;
const DASH_T = 0.16;
/** body height (head top above the feet), like the game's BODY.top */
const BODY_TOP = 92;

export interface HqInput {
	left: boolean;
	right: boolean;
	jump: boolean;
	down: boolean;
	dash: boolean;
}
export const HQ_NO_INPUT: HqInput = { left: false, right: false, jump: false, down: false, dash: false };

export type HqEvent = { t: 'ride'; kind: RideKind; on: boolean } | { t: 'secretDoor' } | { t: 'jump'; n: number } | { t: 'land' } | { t: 'step' } | { t: 'room'; id: RoomId } | { t: 'arrive'; station: Station } | { t: 'secret' } | { t: 'dash' } | { t: 'rep'; n: number } | { t: 'liftEnd' };

export interface Walker {
	/** where you are, in the art space of the area you are in (Hq.at) */
	x: number;
	y: number;
	vx: number;
	vy: number;
	facing: 1 | -1;
	onGround: boolean;
	/** standing on ledge i (-1 = a floor) */
	ledge: number;
	/** on ladder i (LADDERS), else null. While climbing you count as in the ladder's bottom room. */
	climbing: number | null;
	jumps: number;
	drop: number;
	dashT: number;
	dashCool: number;
	walk: number;
	stepAt: number;
	/** riding a lift / pole / slide (RIDES[i]) from stop a to stop b: t seconds of dur; you count as in stop a's area until you get off */
	ride?: { i: number; a: number; b: number; t: number; dur: number } | null;
}

/** which art-space floor a height is on */
export const floorOf = (y: number): 0 | 1 => (y > FLOORS[0] + 10 ? 1 : 0);
/** the room at a spot in art space */
export function roomAt(x: number, y: number): Room {
	const f = floorOf(y);
	return ROOMS.find((r) => r.floor === f && x >= r.x0 && x < r.x1) ?? ROOMS.find((r) => r.floor === f)!;
}
/** the area a fixed ledge is in */
const LEDGE_KEY: string[] = LEDGES.map((l) => roomAt(l.x + l.w / 2, l.y + 20).id);

export class Hq {
	p: Walker;
	events: HqEvent[] = [];
	t = 0;
	/** the place you are in, as the map and the banner name it (zoneOf) */
	room: RoomId;
	/** the area you are in */
	at: Area;
	/** walking somewhere by itself (a tap on a station): x in the art space of area `key` */
	target: { x: number; key: string; station: Station | null } | null = null;
	secretFound = false;
	/** the vault is bought: its door is open (workshop.ts) */
	vaultOpen = false;
	/** the gold pile in the vault, 0 (none) … 1 (a mountain): a ledge you can jump onto */
	pile = 0;
	/** training at the gym bench (gym.ts): seconds in, reps done; null = not training */
	lift: { t: number; n: number } | null = null;
	/** seconds per rep (gym.ts REP_T; set by the page) */
	repT = 1.5;
	/**
	 * Posing (2026-11-30, the user: "en knapp i headquartersen som gör att jag … ställer mig raklång … med vapnet neråt"):
	 * `posing` = you asked for it, `pose` eases 0 … 1 so the body glides into it and back. Any move key or a tap to walk ends it.
	 */
	posing = false;
	pose = 0;
	/** each lift's car: the world height of its floor (it comes to the floor you wait at) */
	cars: number[] = RIDES.map((r) => r.stops[0]?.wy ?? 0);
	/** each secret door (SECRETS): 0 shut … 1 open */
	doors: number[] = SECRETS.map(() => 0);
	#openDoors = new Set<number>();
	#push = 0;
	#prev: HqInput = { ...HQ_NO_INPUT };

	constructor(at: RoomId = 'war') {
		const r = ROOM_BY_ID.get(at) ?? ROOM_BY_ID.get('war')!;
		this.at = AREA.get(r.id)!;
		this.p = { x: r.sx - 60, y: FLOORS[r.floor], vx: 0, vy: 0, facing: 1, onGround: true, ledge: -1, climbing: null, jumps: 0, drop: 0, dashT: 0, dashCool: 0, walk: 0, stepAt: 0 };
		this.room = zoneOf(r.id);
	}

	/** the art-space floor of the area you are in */
	get floor(): 0 | 1 {
		return this.at.floor;
	}
	/** where you are in the world (the camera, the drawing) */
	get wx() {
		return this.p.x + offOf(this.at.key).dx;
	}
	get wy() {
		return this.p.y + offOf(this.at.key).dy;
	}
	/** the world height of the floor of the place you are in (while climbing: between the two rooms) */
	get wFloor() {
		const o = offOf(this.at.key);
		const p = this.p;
		if (p.ride) return this.wy;
		if (p.climbing === null) return groundAt(this.at, p.x) + o.dy;
		const L = LADDERS[p.climbing];
		const k = Math.max(0, Math.min(1, (this.at.y0 - p.y) / L.h));
		return this.at.y0 + o.dy - L.h * k;
	}

	/** the station you stand at, if any */
	near(): Room | null {
		const p = this.p;
		const r = this.at.room;
		if (!r || p.climbing !== null || p.ride || !p.onGround || p.ledge === PAD_LEDGE) return null;
		for (const s of SPOTS) if (s.id === r.id && Math.abs(p.x - s.sx) < NEAR) return s.station === r.station ? r : { ...r, station: s.station, sx: s.sx };
		return null;
	}

	/** ledge i: the fixed ones, then the gold pile (index LEDGES.length) while there is one */
	ledgeAt(i: number): Ledge | null {
		if (i < LEDGES.length) return LEDGES[i] ?? null;
		if (i === LEDGES.length && this.vaultOpen && this.pile > 0.12) return { x: PILE_X - PILE_W / 2, y: Math.round(FLOORS[0] - 12 - this.pile * 78), w: PILE_W };
		return null;
	}

	/** walk to a station by yourself (through the doors, up or down the ladders) */
	goTo(station: Station) {
		this.lift = null;
		const r = SPOTS.find((x) => x.station === station);
		if (r) this.target = { x: r.sx, key: r.id, station };
	}
	/** walk to a spot in an area by yourself (a tap) */
	walkTo(key: string, x: number) {
		const a = AREA.get(key);
		if (a) this.target = { x: this.clampIn(a, x), key, station: null };
	}
	/** fast travel (the map): stand in front of a room's station at once */
	teleport(id: RoomId) {
		const r = ROOM_BY_ID.get(id);
		if (!r) return;
		this.lift = null;
		const p = this.p;
		this.at = AREA.get(r.id)!;
		p.x = r.sx - 34;
		p.y = FLOORS[r.floor];
		p.vx = p.vy = 0;
		p.onGround = true;
		p.ledge = -1;
		p.climbing = null;
		p.ride = null;
		p.facing = 1;
		this.target = null;
		// the room change shows on the next step (step() starts a fresh event list)
		const before = this.events.length;
		this.#roomCheck();
		this.#later.push(...this.events.splice(before));
	}
	#later: HqEvent[] = [];

	/** start training at the gym bench (only while standing at it) */
	startLift(): boolean {
		const n = this.near();
		if (n?.station !== 'gym' || this.lift) return false;
		const p = this.p;
		p.x = n.sx;
		p.vx = 0;
		p.facing = 1;
		this.target = null;
		this.lift = { t: 0, n: 0 };
		return true;
	}
	/** start / stop posing (only standing on the ground, not training or on a ladder) */
	togglePose(): boolean {
		const p = this.p;
		if (this.posing) this.posing = false;
		else if (p.onGround && p.climbing === null && !this.lift) {
			this.posing = true;
			this.target = null;
			p.dashT = 0;
		}
		return this.posing;
	}
	/** the ride stop you stand at (a lift's door, the top of a pole or slide): ride i, stop s */
	rideHere(): { i: number; s: number } | null {
		const p = this.p;
		if (!p.onGround || p.ledge >= 0 || p.climbing !== null || p.ride) return null;
		for (let i = 0; i < RIDES.length; i++) {
			const s = RIDES[i].stops.findIndex((st) => st.key === this.at.key && Math.abs(st.x - p.x) < 20);
			if (s >= 0) return { i, s };
		}
		return null;
	}
	/** the lift's car is at stop s (you can get in) */
	carAt(i: number, s: number) {
		return Math.abs(this.cars[i] - RIDES[i].stops[s].wy) < 1;
	}
	/** E at a secret door: it opens (true = there was one) */
	useSecret(): boolean {
		const i = this.#secretBeside(60);
		if (i < 0) return false;
		this.#openSecret(i);
		return true;
	}
	/** the secret door next to you (within d of it, in one of its two areas) */
	#secretBeside(d: number): number {
		const p = this.p;
		return SECRETS.findIndex((j) => (j.a === this.at.key && this.at.x1 - p.x < d) || (j.b === this.at.key && p.x - this.at.x0 < d));
	}
	#openSecret(i: number) {
		if (this.#openDoors.has(i)) return;
		this.#openDoors.add(i);
		this.events.push({ t: 'secretDoor' });
	}
	#passable(j: Join) {
		return !isSecret(j) || this.doors[SECRETS.indexOf(j)] > 0.85;
	}
	#startRide(i: number, a: number, b: number) {
		const p = this.p;
		const r = RIDES[i];
		const A = r.stops[a];
		const B = r.stops[b];
		this.at = AREA.get(A.key)!;
		p.x = A.x;
		p.vx = p.vy = 0;
		p.dashT = 0;
		this.posing = false;
		const dy = Math.abs(B.wy - A.wy);
		const dur = r.kind === 'lift' ? dy / LIFT_V + 0.35 : r.kind === 'pole' ? Math.sqrt((2 * dy) / POLE_V) * 0.9 + 0.1 : Math.hypot(dy, SLIDE_RUN) / SLIDE_V;
		p.ride = { i, a, b, t: 0, dur };
		if (r.kind === 'slide') p.facing = r.dir;
		this.events.push({ t: 'ride', kind: r.kind, on: true });
	}
	/** a ride going on: where you are along it (world), and getting off at the end */
	#riding(dt: number) {
		const p = this.p;
		const R = p.ride!;
		const r = RIDES[R.i];
		const A = r.stops[R.a];
		const B = r.stops[R.b];
		R.t = Math.min(R.dur, R.t + dt);
		const k = R.t / R.dur;
		const e = r.kind === 'lift' ? k * k * (3 - 2 * k) : r.kind === 'pole' ? k * k : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
		const ax = r.wx;
		const bx = r.kind === 'slide' ? r.wx + r.dir * SLIDE_RUN : r.wx;
		const wx = ax + (bx - ax) * (r.kind === 'slide' ? k : 1);
		const wy = A.wy + (B.wy - A.wy) * e;
		const o = offOf(this.at.key);
		p.x = (r.kind === 'slide' ? wx : ax) - o.dx;
		p.y = wy - o.dy;
		p.walk += dt * 2;
		if (r.kind === 'lift') this.cars[R.i] = wy;
		if (R.t >= R.dur) {
			this.at = AREA.get(B.key)!;
			p.x = B.x;
			p.ride = null;
			this.#standOn(groundAt(this.at, p.x));
			this.events.push({ t: 'ride', kind: r.kind, on: false });
			if (r.kind !== 'lift') this.events.push({ t: 'land' });
		}
	}
	stopLift() {
		if (!this.lift) return;
		this.lift = null;
		this.events.push({ t: 'liftEnd' });
	}

	step(dt: number, inp: HqInput) {
		dt = Math.min(dt, 0.05);
		this.events = this.#later.splice(0);
		this.t += dt;
		const p = this.p;
		const press = (k: keyof HqInput) => inp[k] && !this.#prev[k];
		const manual = inp.left || inp.right || inp.jump || inp.down || inp.dash;
		if (manual) this.target = null;
		if (this.posing && (manual || this.target || this.lift || !p.onGround)) this.posing = false;
		this.pose = this.posing ? Math.min(1, this.pose + dt * 4) : Math.max(0, this.pose - dt * 6);
		// training: any move key puts the bar down, else a rep every repT seconds
		if (this.lift) {
			if (press('left') || press('right') || press('jump') || press('down') || press('dash')) this.stopLift();
			else {
				p.vx = 0;
				this.lift.t += dt;
				if (this.lift.t >= this.repT * (this.lift.n + 1)) this.events.push({ t: 'rep', n: ++this.lift.n });
				this.#prev = { ...inp };
				return;
			}
		}
		let want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		let up = inp.jump;
		let downHeld = inp.down;

		// walking by itself: through the doors and along the ladders that lead to the target's area
		if (this.target) {
			const tg = this.target;
			if (p.ride) {
				// on a ride: it takes you
			} else if (p.climbing !== null) {
				const L = LADDERS[p.climbing];
				up = (wayTo(L.top, tg.key)?.n ?? 99) < (wayTo(L.bot, tg.key)?.n ?? 99);
				downHeld = !up;
			} else if (tg.key !== this.at.key) {
				const hop = wayTo(this.at.key, tg.key)?.hop;
				if (!hop) this.target = null;
				else if ('side' in hop) want = hop.side;
				else if ('ride' in hop) {
					const st = RIDES[hop.ride].stops[hop.from];
					if (Math.abs(st.x - p.x) > 6 || !p.onGround || p.ledge >= 0) want = Math.sign(st.x - p.x);
					else if (RIDES[hop.ride].kind !== 'lift' || this.carAt(hop.ride, hop.from)) this.#startRide(hop.ride, hop.from, hop.stop);
				} else {
					const L = LADDERS[hop.ladder];
					const lx = hop.down ? L.tx : L.bx;
					if (Math.abs(lx - p.x) > 6 || !p.onGround || p.ledge >= 0) want = Math.sign(lx - p.x);
					else this.#climb(hop.ladder, hop.down ? 1 : -1);
				}
			} else if (Math.abs(tg.x - p.x) > 5) want = Math.sign(tg.x - p.x);
			else {
				this.target = null;
				p.vx = 0;
				if (tg.station) this.events.push({ t: 'arrive', station: tg.station });
			}
		}

		p.dashCool -= dt;
		p.drop -= dt;

		// the lift cars come to the floor you wait at; the secret doors swing open / shut
		const here = this.rideHere();
		RIDES.forEach((r, i) => {
			if (r.kind !== 'lift' || p.ride?.i === i || here?.i !== i) return;
			const want = r.stops[here.s].wy;
			const d = want - this.cars[i];
			this.cars[i] += Math.sign(d) * Math.min(Math.abs(d), LIFT_V * dt);
		});
		for (const i of [...this.#openDoors]) {
			const j = SECRETS[i];
			if (this.at.key !== j.a && this.at.key !== j.b && !p.ride) this.#openDoors.delete(i);
		}
		this.doors = this.doors.map((v, i) => Math.max(0, Math.min(1, v + (this.#openDoors.has(i) ? 2.6 : -2) * dt)));

		if (p.ride) {
			this.#riding(dt);
			this.#roomCheck();
			this.#prev = { ...inp };
			return;
		}
		// get on: up / down at a lift's door (its car here), down at the top of a pole or a slide
		if (here && !this.target) {
			const r = RIDES[here.i];
			const upTo = r.kind === 'lift' && here.s > 0 ? here.s - 1 : -1;
			const downTo = here.s < r.stops.length - 1 ? here.s + 1 : -1;
			const ok = r.kind !== 'lift' || this.carAt(here.i, here.s);
			if (press('down') && downTo >= 0 && ok) {
				this.#startRide(here.i, here.s, downTo);
				this.#prev = { ...inp };
				return;
			}
			if (press('jump') && upTo >= 0 && !manualJumpWanted(inp)) {
				if (ok) this.#startRide(here.i, here.s, upTo);
				this.#prev = { ...inp };
				return;
			}
		}

		if (p.climbing !== null) {
			const L = LADDERS[p.climbing];
			const bot = this.at;
			p.vx = 0;
			p.vy = up ? -CLIMB : downHeld ? CLIMB : 0;
			p.y += p.vy * dt;
			p.walk += Math.abs(p.vy) * dt * 0.05;
			const h = bot.y0 - p.y;
			if (h >= L.h && p.vy < 0) {
				// out at the top: you are in the upper room now
				this.at = AREA.get(L.top)!;
				p.x = L.tx;
				this.#standOn(this.at.y0);
			} else if (h <= 0) this.#standOn(bot.y0);
			else if (want && h < FLOORS[bot.floor] - CEILS[bot.floor] - BODY_TOP) {
				// let go in the bottom room: drop to its floor
				p.climbing = null;
				p.onGround = false;
				p.facing = want > 0 ? 1 : -1;
			}
			this.#roomCheck();
			this.#prev = { ...inp };
			return;
		}

		// start climbing: down at a ladder's top, up at its foot
		if (p.onGround && p.ledge < 0) {
			const k = this.at.key;
			const i = LADDERS.findIndex((L) => (L.top === k && Math.abs(L.tx - p.x) < 16) || (L.bot === k && Math.abs(L.bx - p.x) < 16));
			if (i >= 0) {
				const top = LADDERS[i].top === k;
				if (top ? press('down') : press('jump') && !manualJumpWanted(inp)) {
					this.#climb(i, top ? 1 : -1);
					this.#prev = { ...inp };
					return;
				}
			}
		}

		if (want) p.facing = want > 0 ? 1 : -1;
		if (p.dashT > 0) {
			p.dashT -= dt;
			p.vx = p.facing * DASH_V;
		} else {
			const acc = p.onGround ? 1400 : 900;
			p.vx += Math.max(-acc * dt, Math.min(acc * dt, want * WALK - p.vx));
		}
		if (press('dash') && p.dashCool <= 0) {
			p.dashT = DASH_T;
			p.dashCool = 0.55;
			this.events.push({ t: 'dash' });
		}

		if (press('jump')) {
			if (p.onGround) {
				p.vy = -JUMP;
				p.onGround = false;
				p.jumps = 1;
				this.events.push({ t: 'jump', n: 1 });
			} else if (p.jumps < 2) {
				p.vy = -JUMP2;
				p.jumps = 2;
				this.events.push({ t: 'jump', n: 2 });
			}
		}
		if (press('down') && p.onGround && p.ledge >= 0) {
			p.drop = 0.2;
			p.onGround = false;
			p.ledge = -1;
		}

		// move (through a side that joins another area: you are in that one now) + land
		let py = p.y;
		if (!p.onGround) p.vy = Math.min(900, p.vy + GRAV * (p.vy < 0 && !inp.jump && !this.target ? 1.8 : 1) * dt);
		const nx = p.x + p.vx * dt;
		const yWas = p.y;
		const from = this.at;
		const jl = JOINS.find((j) => j.b === from.key);
		const jr = JOINS.find((j) => j.a === from.key);
		if (nx < from.x0 && jl && this.#passable(jl)) this.#enter(AREA.get(jl.a)!, nx - from.x0, -1);
		else if (nx >= from.x1 && jr && this.#passable(jr)) this.#enter(AREA.get(jr.b)!, nx - from.x1, 1);
		else {
			p.x = this.clampIn(from, nx);
			// pushing against a wall that is a secret door: it gives way
			const sj = want > 0 ? jr : want < 0 ? jl : undefined;
			if (sj && isSecret(sj) && p.x !== nx && p.onGround) {
				this.#push += dt;
				if (this.#push > 0.45) this.#openSecret(SECRETS.indexOf(sj));
			} else this.#push = 0;
		}
		py += p.y - yWas;
		const a = this.at;
		const g = groundAt(a, p.x);
		if (!p.onGround) {
			p.y += p.vy * dt;
			// head against the ceiling
			const top = ceilAt(a, p.x);
			if (p.y - BODY_TOP < top && p.vy < 0) {
				p.y = top + BODY_TOP;
				p.vy = 0;
			}
			let land: number | null = null;
			let li = -1;
			if (p.vy >= 0) {
				if (p.drop <= 0)
					for (let i = 0; i <= LEDGES.length; i++) {
						if ((LEDGE_KEY[i] ?? 'workshop') !== a.key) continue;
						const l = this.ledgeAt(i);
						if (l && py <= l.y && p.y >= l.y && p.x > l.x && p.x < l.x + l.w && (land === null || l.y < land)) {
							land = l.y;
							li = i;
						}
					}
				if (land === null && p.y >= g) land = g;
			}
			if (land !== null) {
				const hard = p.vy > 380;
				this.#standOn(land, li);
				if (hard) this.events.push({ t: 'land' });
				if (li === SECRET_LEDGE && !this.secretFound) {
					this.secretFound = true;
					this.events.push({ t: 'secret' });
				}
			}
		} else if (p.ledge >= 0) {
			const l = this.ledgeAt(p.ledge);
			if (!l) {
				p.onGround = false;
				p.ledge = -1;
			} else if (p.y !== l.y) {
				// the gold pile grew or shrank under you
				p.y = l.y;
			}
			if (l && (p.x < l.x || p.x > l.x + l.w)) {
				p.onGround = false;
				p.ledge = -1;
			}
		} else p.y = g; // the floor (a stairwell's slopes)
		if (p.onGround && Math.abs(p.vx) > 40) {
			p.walk += Math.abs(p.vx) * dt * 0.05;
			if (p.walk - p.stepAt > 1.45) {
				p.stepAt = p.walk;
				this.events.push({ t: 'step' });
			}
		}
		this.#roomCheck();
		this.#prev = { ...inp };
	}

	/**
	 * keep x inside an area: a side with a wall stops you 14 in from it, a side that joins another area is open
	 * (the vault's door stops you in the Workshop until the vault is bought)
	 */
	clampIn(a: Area, x: number) {
		const open = (side: 'a' | 'b') => JOINS.some((j) => j[side] === a.key && this.#passable(j));
		let hi = open('a') ? a.x1 - 0.01 : a.x1 - 14;
		if (a.key === 'workshop' && !this.vaultOpen) hi = VAULT_X - 16;
		return Math.max(open('b') ? a.x0 : a.x0 + 14, Math.min(hi, x));
	}

	/** step through a side into the next area: `over` = how far past the side you got, dir = which way you walk */
	#enter(n: Area, over: number, dir: 1 | -1) {
		const p = this.p;
		const from = this.at;
		// the two floors meet at the side you walk through
		const dy = dir > 0 ? n.y0 - from.y1 : n.y1 - from.y0;
		p.x = dir > 0 ? n.x0 + over : n.x1 + over;
		p.y += dy;
		if (p.ledge >= 0) {
			p.ledge = -1;
			p.onGround = false;
		}
		this.at = n;
	}
	#climb(i: number, dir: 1 | -1) {
		const p = this.p;
		const L = LADDERS[i];
		// on a ladder you count as in its bottom room, however high up you are
		if (dir > 0) {
			this.at = AREA.get(L.bot)!;
			p.y = this.at.y0 - L.h;
		}
		p.climbing = i;
		p.x = L.bx;
		p.vx = 0;
		p.vy = dir * CLIMB;
		p.onGround = false;
		p.ledge = -1;
		p.y += dir * 2;
	}
	#standOn(y: number, ledge = -1) {
		const p = this.p;
		p.y = y;
		p.vy = 0;
		p.onGround = true;
		p.climbing = null;
		p.jumps = 0;
		p.ledge = ledge;
	}
	#roomCheck() {
		const r = this.at.room;
		if (!r) return; // a stairwell: still the room you came from
		// on a ladder: the upper room until you are well down it
		let id = zoneOf(r.id);
		const p = this.p;
		if (p.climbing !== null) {
			const L = LADDERS[p.climbing];
			if (this.at.y0 - p.y > L.h - 60) id = zoneOf(L.top as RoomId);
		}
		if (id !== this.room) {
			this.room = id;
			this.events.push({ t: 'room', id });
		}
	}
}

/** at a ladder's foot, jump climbs instead of jumping, unless you also steer sideways */
function manualJumpWanted(inp: HqInput) {
	return inp.left || inp.right;
}
