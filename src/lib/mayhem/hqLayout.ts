/**
 * The HQ's layout as data you can change (2026-12-02, the user: "kan jag få ett eget tool så jag kan ändra om hur HQns
 * layout funkar? tex om jag vill byta plats på 2 rum"). A layout = where every area stands in the world (`place`: the
 * world x of its left side, the world y of its floor) + the ladders (world x, the room at the top and at the foot).
 * The doors are not stored: two areas that meet side by side at the same floor height are joined (`joinsOf`).
 * `problems` lists everything that would break the building (overlaps, rooms you can't reach, a ladder in the air …);
 * hq.ts only uses a saved layout with no problems, else the standard one. `swap` / `snapTo` / `relink` / `addLadder`
 * are the moves of the layout editor. Pure: everything about the areas comes in as `LBox`es, so a test runs it in Node.
 */

/** what the layout needs to know about an area (all sizes relative to its left side and its floor) */
export interface LBox {
	key: string;
	/** a room (a stairwell is not) */
	room: boolean;
	w: number;
	/** how far the area's picture reaches above its floor */
	up: number;
	/** how far the floor drops from the left side to the right side (a stairwell) */
	drop: number;
	/** where its stations stand, from its left side (a ladder must keep clear of them) */
	spots: number[];
}
export type Place = Record<string, [number, number]>;
export interface LLadder {
	top: string;
	bot: string;
	wx: number;
}
/**
 * Building pieces (2026-12-03, Abscar: "fixa trappor uppåt. raka korridorer … lägg till hissar … 'legobitar'"): extra
 * areas you place from the editor's piece box. A `stair` is one more stairwell (like s1–s3), a `hall` a straight
 * corridor, a `bridge` a catwalk over open air. Their key (p1, p2 …) is their name in `place`.
 */
export type PieceKind = 'stair' | 'hall' | 'bridge';
export interface LPiece {
	key: string;
	kind: PieceKind;
	w: number;
	/** a stairwell's size (2026-12-09): how many flights long it is (1 = like s1–s3, 2, 3); none = 1 */
	n?: number;
}
/**
 * Rides between floors: a `lift` stops at every floor its shaft passes (top … bot), a `pole` (a fireman's pole) and a
 * `slide` only take you down. A slide comes out SLIDE_RUN to the side (`dir`).
 */
export type RideKind = 'lift' | 'pole' | 'slide';
export interface LRide {
	kind: RideKind;
	top: string;
	bot: string;
	wx: number;
	dir?: 1 | -1;
}
export interface HqLayout {
	place: Place;
	ladders: LLadder[];
	/** the extra pieces (none = the old layout) */
	pieces?: LPiece[];
	/** stairwells that go UP to the right (their picture mirrored) */
	flip?: string[];
	rides?: LRide[];
	/** doors that look like a wall ("a|b" of a join): push against it or press E to get through */
	secret?: string[];
}

/** the pieces' sizes: a stairwell as hq.ts STAIR_*, a corridor / catwalk as tall as a stairwell over its floor */
export const STAIR = { w: 192, drop: 88, h: 218 } as const;
/** the stairwell sizes in the piece box (flights: S, M, L), each flight one STAIR wide and one STAIR drop down */
export const STAIR_NS = [1, 2, 3] as const;
const flightsOf = (p: Pick<LPiece, 'kind' | 'n'>) => (p.kind === 'stair' ? Math.max(1, Math.min(3, Math.round(p.n ?? 1))) : 1);
export const HALL_WS = [160, 320, 480] as const;
export const BRIDGE_WS = [160, 320] as const;
/** how far a slide comes out to the side of where you get on, how far it may drop */
export const SLIDE_RUN = 240;
export const SLIDE_DROP = [120, 480] as const;
/** a lift shaft keeps this far from a side wall (its half width + a bit); a lift / pole must be this tall */
export const LIFT_WALL = 64;
export const RIDE_MIN_H = 150;
const MAX_PIECES = 24;
const MAX_RIDES = 12;

/** the base areas plus the layout's pieces, with flipped stairwells going up (their floor rises left → right) */
export function boxesOf(base: LBox[], lay: Pick<HqLayout, 'pieces' | 'flip'>): LBox[] {
	const flip = new Set(lay.flip ?? []);
	const out = base.map((b) => (flip.has(b.key) && !b.room && b.drop > 0 ? { ...b, drop: -b.drop, up: b.up + b.drop } : b));
	for (const p of lay.pieces ?? []) {
		if (out.some((b) => b.key === p.key)) continue;
		const st = p.kind === 'stair';
		const n = flightsOf(p);
		const drop = st ? (flip.has(p.key) ? -STAIR.drop : STAIR.drop) * n : 0;
		out.push({ key: p.key, room: false, w: st ? STAIR.w * n : p.w, up: STAIR.h + (drop < 0 ? -drop : 0), drop, spots: [] });
	}
	return out;
}
/** an area you can stand still in (rooms, corridors, catwalks): ladders and rides start and end in these */
export const flatBox = (b: LBox) => b.drop === 0;
/** a stairwell (fixed or a piece) */
export const stairBox = (b: LBox) => b.drop !== 0;
/** the key a secret door / join is known by */
export const joinKey = (j: { a: string; b: string }) => `${j.a}|${j.b}`;
export interface LJoin {
	a: string;
	b: string;
	door: boolean;
}

/** where a layout made in the editor is kept on this device */
export const LAYOUT_KEY = 'mw4-camo-grind:madness-hq-layout';
/** pairs whose paintings run into each other: wide open, no wall with a doorway between them */
export const OPEN_JOINS = new Set(['gym|club', 'dealer|garage']);
/** the room that must stay up on the roof (its painting is open sky) */
export const ROOF_ROOM = 'heli';
/** a ladder keeps this far from a room's side walls, and this far from a station (NEAR + a step) */
export const LADDER_WALL = 30;
export const LADDER_MIN_H = 200;
const MAX_LADDERS = 12;

export function boxAt(b: LBox, p: [number, number]) {
	return { x0: p[0], x1: p[0] + b.w, top: p[1] - b.up, y0: p[1], y1: p[1] + b.drop, bot: Math.max(p[1], p[1] + b.drop) };
}

/** every pair that meets side by side at the same floor height: a's right side opens into b's left side */
export function joinsOf(boxes: LBox[], place: Place): LJoin[] {
	const out: LJoin[] = [];
	for (const a of boxes)
		for (const b of boxes) {
			if (a === b || !place[a.key] || !place[b.key]) continue;
			const pa = place[a.key];
			const pb = place[b.key];
			if (pa[0] + a.w === pb[0] && pa[1] + a.drop === pb[1]) out.push({ a: a.key, b: b.key, door: !OPEN_JOINS.has(`${a.key}|${b.key}`) });
		}
	return out;
}

/** a ladder's x inside its top and its bottom room (from their left sides) and how tall it is */
function ladderFit(B: Map<string, LBox>, place: Place, l: { top: string; bot: string; wx: number }) {
	const t = B.get(l.top);
	const b = B.get(l.bot);
	if (!t || !b || !flatBox(t) || !flatBox(b) || l.top === l.bot || !place[l.top] || !place[l.bot]) return null;
	return { t, b, ot: l.wx - place[l.top][0], ob: l.wx - place[l.bot][0], h: place[l.bot][1] - place[l.top][1] };
}

/**
 * The floors a lift stops at, top to bottom: every flat area its shaft passes from `top` down to `bot` (an area that is
 * in the way but no floor, a stairwell, is `through`). null = its ends are not floors.
 */
export function liftStops(boxes: LBox[], place: Place, r: LRide): { stops: string[]; through: string[] } | null {
	const B = new Map(boxes.map((b) => [b.key, b]));
	const t = B.get(r.top);
	const b = B.get(r.bot);
	if (!t || !b || !flatBox(t) || !flatBox(b) || r.top === r.bot || !place[r.top] || !place[r.bot]) return null;
	const y0 = place[r.top][1];
	const y1 = place[r.bot][1];
	const stops: string[] = [];
	const through: string[] = [];
	for (const o of boxes) {
		const p = place[o.key];
		if (!p) continue;
		const C = boxAt(o, p);
		if (!(r.wx > C.x0 && r.wx < C.x1)) continue;
		if (o.key === r.top || o.key === r.bot) continue;
		if (flatBox(o) && p[1] > y0 && p[1] < y1) stops.push(o.key);
		else if (C.top < y1 && C.bot > y0) through.push(o.key);
	}
	stops.sort((p, q) => place[p][1] - place[q][1]);
	return { stops: [r.top, ...stops, r.bot], through };
}
/** where a ride stands in an area it stops at (world x): a slide comes out to the side at its foot */
export const rideX = (r: LRide, key: string) => (r.kind === 'slide' && key === r.bot && key !== r.top ? r.wx + (r.dir ?? 1) * SLIDE_RUN : r.wx);

export type Problem =
	| { k: 'missing' | 'roof' | 'reach' | 'stuck' | 'stairs'; keys: [string] }
	| { k: 'overlap'; keys: [string, string] }
	| { k: 'ladderRooms' | 'ladderShort'; keys: string[]; ladder: number }
	| { k: 'ladderOut' | 'ladderNear' | 'ladderThrough'; keys: [string]; ladder: number }
	| { k: 'rideRooms' | 'rideShort' | 'rideLong'; keys: string[]; ride: number }
	| { k: 'rideOut' | 'rideNear' | 'rideThrough'; keys: [string]; ride: number };

/** everything that would break the building with this layout (none = it can be used); `base` = the areas without pieces */
export function problems(base: LBox[], lay: HqLayout, near: number): Problem[] {
	const P: Problem[] = [];
	const boxes = boxesOf(base, lay);
	const B = new Map(boxes.map((b) => [b.key, b]));
	const place = lay.place;
	for (const b of boxes) {
		const p = place[b.key];
		if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) P.push({ k: 'missing', keys: [b.key] });
	}
	if (P.length) return P;
	const box = new Map(boxes.map((b) => [b.key, boxAt(b, place[b.key])]));
	for (const a of boxes)
		for (const b of boxes) {
			if (a.key >= b.key) continue;
			const A = box.get(a.key)!;
			const C = box.get(b.key)!;
			if (A.x0 < C.x1 && C.x0 < A.x1 && A.top < C.bot && C.top < A.bot) P.push({ k: 'overlap', keys: [a.key, b.key] });
		}
	const roof = place[ROOF_ROOM];
	// the Helipad's floor is the roof: nothing may stand higher than it, but rooms, corridors and stairs may stand beside
	// it up there (2026-12-09, the user: "koppla saker på sidorna utav helipaden")
	if (roof && (roof[1] !== 0 || boxes.some((b) => b.key !== ROOF_ROOM && Math.min(box.get(b.key)!.y0, box.get(b.key)!.y1) < roof[1]))) P.push({ k: 'roof', keys: [ROOF_ROOM] });
	const joins = joinsOf(boxes, place);
	for (const b of boxes) if (stairBox(b) && !(joins.some((j) => j.b === b.key) && joins.some((j) => j.a === b.key))) P.push({ k: 'stairs', keys: [b.key] });
	/** a spot (from an area's left side) inside its walls and off its stations */
	const spotOk = (r: LBox, o: number, wall: number): 'out' | 'near' | null => (o < wall || o > r.w - wall ? 'out' : r.spots.some((s) => Math.abs(s - o) <= near + 16) ? 'near' : null);
	/** the areas a straight drop at x from floor y0 down to the top of y1 goes through */
	const across = (x: number, y0: number, y1: number, skip: string[]) =>
		boxes.filter((b) => {
			if (skip.includes(b.key)) return false;
			const C = box.get(b.key)!;
			return x > C.x0 && x < C.x1 && C.top < y1 && C.bot > y0;
		});
	// the ladders
	const good: [string, string][] = [];
	lay.ladders.forEach((l, i) => {
		const f = ladderFit(B, place, l);
		if (!f) return void P.push({ k: 'ladderRooms', keys: [l.top, l.bot].filter((k) => B.has(k)), ladder: i });
		let ok = true;
		for (const [r, o] of [
			[f.t, f.ot],
			[f.b, f.ob]
		] as const) {
			const bad = spotOk(r, o, LADDER_WALL);
			if (bad) {
				P.push({ k: bad === 'out' ? 'ladderOut' : 'ladderNear', keys: [r.key], ladder: i });
				ok = false;
			}
		}
		if (f.h <= LADDER_MIN_H || box.get(l.bot)!.top <= place[l.top][1]) {
			P.push({ k: 'ladderShort', keys: [l.top, l.bot], ladder: i });
			ok = false;
		}
		// nothing in between that the ladder would go straight through
		for (const b of across(l.wx, place[l.top][1], box.get(l.bot)!.top, [l.top, l.bot])) {
			P.push({ k: 'ladderThrough', keys: [b.key], ladder: i });
			ok = false;
		}
		if (ok) good.push([l.top, l.bot], [l.bot, l.top]);
	});
	// the rides
	(lay.rides ?? []).forEach((r, i) => {
		const f = ladderFit(B, place, r);
		if (!f) return void P.push({ k: 'rideRooms', keys: [r.top, r.bot].filter((k) => B.has(k)), ride: i });
		let ok = true;
		const fail = (p: Problem) => (P.push(p), (ok = false));
		const h = f.h;
		if (r.kind === 'slide') {
			if (h < SLIDE_DROP[0] || box.get(r.bot)!.top <= place[r.top][1]) fail({ k: 'rideShort', keys: [r.top, r.bot], ride: i });
			else if (h > SLIDE_DROP[1]) fail({ k: 'rideLong', keys: [r.top, r.bot], ride: i });
			for (const [k, x] of [
				[r.top, r.wx],
				[r.bot, rideX(r, r.bot)]
			] as const) {
				const bad = spotOk(B.get(k)!, x - place[k][0], LADDER_WALL);
				if (bad) fail({ k: bad === 'out' ? 'rideOut' : 'rideNear', keys: [k], ride: i });
			}
			// the tube from the top floor down to the foot: nothing else in its way
			const x1 = rideX(r, r.bot);
			const y0 = place[r.top][1];
			const y1 = place[r.bot][1];
			const hit = new Set<string>();
			for (let s = 1; s < 20; s++) {
				const x = r.wx + ((x1 - r.wx) * s) / 20;
				const y = y0 + ((y1 - y0) * s) / 20;
				for (const b of boxes) {
					if (b.key === r.top || b.key === r.bot) continue;
					const C = box.get(b.key)!;
					if (x > C.x0 - 12 && x < C.x1 + 12 && y > C.top && y < C.bot + 30) hit.add(b.key);
				}
			}
			for (const k of hit) fail({ k: 'rideThrough', keys: [k], ride: i });
			if (ok) good.push([r.top, r.bot]);
			return;
		}
		if (h < RIDE_MIN_H || box.get(r.bot)!.top <= place[r.top][1]) fail({ k: 'rideShort', keys: [r.top, r.bot], ride: i });
		const wall = r.kind === 'lift' ? LIFT_WALL : LADDER_WALL;
		const stops = r.kind === 'lift' ? liftStops(boxes, place, r)! : { stops: [r.top, r.bot], through: across(r.wx, place[r.top][1], box.get(r.bot)!.top, [r.top, r.bot]).map((b) => b.key) };
		for (const k of stops.through) fail({ k: 'rideThrough', keys: [k], ride: i });
		if (r.kind === 'pole')
			for (const k of stops.stops.slice(1, -1)) fail({ k: 'rideThrough', keys: [k], ride: i });
		for (const k of r.kind === 'lift' ? stops.stops : [r.top, r.bot]) {
			const bad = spotOk(B.get(k)!, r.wx - place[k][0], wall);
			if (bad) fail({ k: bad === 'out' ? 'rideOut' : 'rideNear', keys: [k], ride: i });
		}
		if (!ok) return;
		if (r.kind === 'pole') good.push([r.top, r.bot]);
		else for (const a of stops.stops) for (const b of stops.stops) if (a !== b) good.push([a, b]);
	});
	// every area can be reached from the roof (doors, stairs, the ladders and rides that work), and you can get back up
	const edges: [string, string][] = [...joins.flatMap((j) => [[j.a, j.b] as [string, string], [j.b, j.a] as [string, string]]), ...good];
	const walk = (from: string, fwd: boolean) => {
		const seen = new Set([from]);
		for (let edge = [from]; edge.length; ) {
			const next: string[] = [];
			for (const k of edge)
				for (const [a, b] of edges) {
					const [s, t] = fwd ? [a, b] : [b, a];
					if (s === k && !seen.has(t)) (seen.add(t), next.push(t));
				}
			edge = next;
		}
		return seen;
	};
	const there = walk(ROOF_ROOM, true);
	const back = walk(ROOF_ROOM, false);
	for (const b of boxes) {
		if (!there.has(b.key)) P.push({ k: 'reach', keys: [b.key] });
		else if (!back.has(b.key)) P.push({ k: 'stuck', keys: [b.key] });
	}
	return P;
}

/** the areas joined side by side with this one, left to right */
export function rowOf(boxes: LBox[], place: Place, key: string): string[] {
	const joins = joinsOf(boxes, place);
	let l = key;
	for (let j, n = 0; (j = joins.find((x) => x.b === l)) && n < 50; n++) l = j.a;
	const row = [l];
	for (let j, n = 0; (j = joins.find((x) => x.a === row[row.length - 1])) && n < 50; n++) row.push(j.b);
	return row;
}

/**
 * Two rooms change places: each takes the other's spot in its row (same floor height); when they are not as wide, the
 * rest of that row moves along so the doors still meet. Ladders stay where they stand and now join whichever rooms
 * took those spots. null when one of them can't move (a stairwell, the roof).
 */
export function swap(boxes: LBox[], lay: HqLayout, a: string, b: string): HqLayout | null {
	const B = new Map(boxes.map((x) => [x.key, x]));
	if (a === b || !B.get(a)?.room || !B.get(b)?.room || a === ROOF_ROOM || b === ROOF_ROOM) return null;
	const place: Place = { ...lay.place };
	const lay1 = (row: string[], to: Map<string, string>) => {
		let x = lay.place[row[0]][0];
		let y = lay.place[row[0]][1];
		for (const k0 of row) {
			const k = to.get(k0) ?? k0;
			place[k] = [x, y];
			x += B.get(k)!.w;
			y += B.get(k)!.drop;
		}
	};
	const ra = rowOf(boxes, lay.place, a);
	const rb = rowOf(boxes, lay.place, b);
	if (ra.includes(b))
		lay1(
			ra,
			new Map([
				[a, b],
				[b, a]
			])
		);
	else {
		lay1(ra, new Map([[a, b]]));
		lay1(rb, new Map([[b, a]]));
	}
	const re = (k: string) => (k === a ? b : k === b ? a : k);
	return { ...lay, place, ladders: lay.ladders.map((l) => ({ ...l, top: re(l.top), bot: re(l.bot) })), rides: lay.rides?.map((r) => ({ ...r, top: re(r.top), bot: re(r.bot) })) };
}

/**
 * Where a dragged area lands: it snaps to the sides and floor heights of the others (so doors meet and stairs fit),
 * else to an 8 px grid. The roof room only slides sideways.
 */
export function snapTo(boxes: LBox[], place: Place, key: string, x: number, y: number): [number, number] {
	const me = boxes.find((b) => b.key === key)!;
	const xs: number[] = [];
	const ys: number[] = [];
	for (const o of boxes) {
		if (o.key === key || !place[o.key]) continue;
		const [ox, oy] = place[o.key];
		xs.push(ox + o.w, ox - me.w, ox);
		// beside it: my floor meets its floor on that side (its right side is lower on a stairwell)
		ys.push(oy + o.drop, oy - me.drop, oy);
	}
	const near = (v: number, list: number[], d: number) => {
		let best = Math.round(v / 8) * 8;
		let bd = d;
		for (const c of list)
			if (Math.abs(c - v) < bd) {
				bd = Math.abs(c - v);
				best = c;
			}
		return best;
	};
	const nx = near(x, xs, 28);
	return key === ROOF_ROOM ? [nx, 0] : [nx, near(y, ys, 34)];
}

/** the floor (a room, corridor or catwalk) at a world x and floor height, if any */
const floorAt = (boxes: LBox[], place: Place, wx: number, y: number) => boxes.find((b) => flatBox(b) && place[b.key] && place[b.key][1] === y && wx > place[b.key][0] && wx < place[b.key][0] + b.w)?.key;

/**
 * After a room moved: each ladder stays where it stands and joins whichever rooms are at its two ends now (a room at the
 * same floor height as before with the ladder inside it). An end with no room there keeps its old room.
 */
export function relink<T extends LLadder>(boxes: LBox[], before: Place, after: Place, ladders: T[]): T[] {
	return ladders.map((l) => {
		if (!before[l.top] || !before[l.bot]) return l;
		const bx = 'kind' in l ? rideX(l as unknown as LRide, l.bot) : l.wx;
		return { ...l, top: floorAt(boxes, after, l.wx, before[l.top][1]) ?? l.top, bot: floorAt(boxes, after, bx, before[l.bot][1]) ?? l.bot };
	});
}
/** relink the ladders and the rides after a move */
export function relinkAll(boxes: LBox[], before: Place, lay: HqLayout): HqLayout {
	return { ...lay, ladders: relink(boxes, before, lay.place, lay.ladders), rides: lay.rides && relink(boxes, before, lay.place, lay.rides) };
}

/** a new ladder from this room down to the room right under it, at the spot nearest the middle that fits; null = none fits */
export function addLadder(base: LBox[], lay: HqLayout, top: string, near: number): HqLayout | null {
	if (lay.ladders.length >= MAX_LADDERS) return null;
	return tryDown(base, lay, top, near, (wx, bot) => ({ ...lay, ladders: [...lay.ladders, { top, bot, wx }] }), (next) => (p) => 'ladder' in p && p.ladder === next.ladders.length - 1);
}
/** a new lift / pole / slide down from this floor, at the first spot that fits; null = none fits */
export function addRide(base: LBox[], lay: HqLayout, top: string, kind: RideKind, near: number): HqLayout | null {
	const rides = lay.rides ?? [];
	if (rides.length >= MAX_RIDES) return null;
	const n = rides.length;
	const mk = (wx: number, bot: string, dir: 1 | -1): HqLayout => ({ ...lay, rides: [...rides, kind === 'slide' ? { kind, top, bot, wx, dir } : { kind, top, bot, wx }] });
	const mine = () => (p: Problem) => 'ride' in p && p.ride === n;
	if (kind !== 'slide') return tryDown(base, lay, top, near, (wx, bot) => mk(wx, bot, 1), mine);
	for (const dir of [1, -1] as const) {
		const got = tryDown(base, lay, top, near, (wx, bot) => mk(wx, bot, dir), mine, dir * SLIDE_RUN);
		if (got) return got;
	}
	return null;
}
/** try spots in `top` from its middle outwards with the floor right under (at x + reach): the first whose new part has no problem */
function tryDown(base: LBox[], lay: HqLayout, top: string, near: number, make: (wx: number, bot: string) => HqLayout, mine: (next: HqLayout) => (p: Problem) => boolean, reach = 0): HqLayout | null {
	const boxes = boxesOf(base, lay);
	const t = boxes.find((b) => b.key === top);
	if (!t || !flatBox(t) || !lay.place[top]) return null;
	const [tx, ty] = lay.place[top];
	const cands: number[] = [];
	for (let d = 0; d <= t.w / 2; d += 8) cands.push(tx + Math.round(t.w / 2) + d, tx + Math.round(t.w / 2) - d);
	for (const wx of cands) {
		const bx = wx + reach;
		const below = boxes
			.filter((b) => flatBox(b) && b.key !== top && lay.place[b.key] && lay.place[b.key][1] > ty && bx > lay.place[b.key][0] && bx < lay.place[b.key][0] + b.w)
			.sort((p, q) => lay.place[p.key][1] - lay.place[q.key][1]);
		for (const bot of reach ? below : below.slice(0, 1)) {
			const next = make(wx, bot.key);
			if (!problems(base, next, near).some(mine(next))) return next;
		}
	}
	return null;
}

/** a new piece, parked to the right of the building (drag it into place); null = too many */
export function addPiece(base: LBox[], lay: HqLayout, kind: PieceKind, w: number, opt: { n?: number; up?: boolean } = {}): { lay: HqLayout; key: string } | null {
	const pieces = lay.pieces ?? [];
	if (pieces.length >= MAX_PIECES) return null;
	let n = 1;
	while (lay.place[`p${n}`] || pieces.some((p) => p.key === `p${n}`)) n++;
	const key = `p${n}`;
	const boxes = boxesOf(base, lay);
	const right = Math.max(...boxes.filter((b) => lay.place[b.key]).map((b) => lay.place[b.key][0] + b.w));
	const low = Math.max(...boxes.filter((b) => lay.place[b.key]).map((b) => boxAt(b, lay.place[b.key]).bot));
	const fl = kind === 'stair' ? flightsOf({ kind, n: opt.n }) : 1;
	const piece: LPiece = kind === 'stair' ? { key, kind, w: STAIR.w * fl, ...(fl > 1 ? { n: fl } : {}) } : { key, kind, w };
	// a stair going up stands with its lower (left) end on the lowest floor
	const flip = kind === 'stair' && opt.up ? { flip: [...(lay.flip ?? []), key] } : {};
	return { key, lay: { ...lay, ...flip, pieces: [...pieces, piece], place: { ...lay.place, [key]: [Math.ceil((right + 120) / 8) * 8, low] } } };
}
/** take a piece away (and the ladders / rides that end in it) */
export function removePiece(lay: HqLayout, key: string): HqLayout {
	const place = { ...lay.place };
	delete place[key];
	const keep = (l: { top: string; bot: string }) => l.top !== key && l.bot !== key;
	return { ...lay, place, pieces: (lay.pieces ?? []).filter((p) => p.key !== key), flip: lay.flip?.filter((k) => k !== key), ladders: lay.ladders.filter(keep), rides: lay.rides?.filter(keep), secret: lay.secret?.filter((s) => !s.split('|').includes(key)) };
}
/** turn a stairwell round (up to the right ⇄ down to the right) */
export function flipStair(lay: HqLayout, key: string): HqLayout {
	const f = new Set(lay.flip ?? []);
	if (f.has(key)) f.delete(key);
	else f.add(key);
	return { ...lay, flip: [...f] };
}
/** a door between two areas becomes a secret door, or a normal one again */
export function toggleSecret(lay: HqLayout, key: string): HqLayout {
	const s = new Set(lay.secret ?? []);
	if (s.has(key)) s.delete(key);
	else s.add(key);
	return { ...lay, secret: [...s] };
}

const isKey = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{1,16}$/.test(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5;
/** a stored layout read back: every area placed with whole numbers, ladders between known areas; null = unusable */
export function cleanLayout(raw: unknown, base: LBox[]): HqLayout | null {
	if (!raw || typeof raw !== 'object') return null;
	const o = raw as { place?: unknown; ladders?: unknown; pieces?: unknown; flip?: unknown; rides?: unknown; secret?: unknown };
	if (!o.place || typeof o.place !== 'object' || !Array.isArray(o.ladders)) return null;
	const src = o.place as Record<string, unknown>;
	const pieces: LPiece[] = [];
	const baseKeys = new Set(base.map((b) => b.key));
	if (Array.isArray(o.pieces))
		for (const v of o.pieces.slice(0, MAX_PIECES) as Partial<LPiece>[]) {
			if (!v || !isKey(v.key) || baseKeys.has(v.key) || pieces.some((p) => p.key === v.key)) continue;
			if (v.kind === 'stair') {
				const n = flightsOf({ kind: 'stair', n: isNum(v.n) ? v.n : 1 });
				pieces.push(n > 1 ? { key: v.key, kind: 'stair', w: STAIR.w * n, n } : { key: v.key, kind: 'stair', w: STAIR.w });
			}
			else if ((v.kind === 'hall' || v.kind === 'bridge') && isNum(v.w)) pieces.push({ key: v.key, kind: v.kind, w: Math.max(96, Math.min(960, Math.round(v.w))) });
		}
	const flip = Array.isArray(o.flip) ? (o.flip as unknown[]).filter(isKey) : [];
	const boxes = boxesOf(base, { pieces, flip });
	const place: Place = {};
	for (const b of boxes) {
		const p = src[b.key];
		if (!Array.isArray(p) || p.length !== 2 || !p.every(isNum)) return null;
		place[b.key] = [Math.round(p[0]), Math.round(p[1])];
	}
	const keys = new Set(boxes.map((b) => b.key));
	const ladders: LLadder[] = [];
	for (const l of o.ladders.slice(0, MAX_LADDERS)) {
		const v = l as Partial<LLadder>;
		if (v && isKey(v.top) && isKey(v.bot) && keys.has(v.top) && keys.has(v.bot) && isNum(v.wx)) ladders.push({ top: v.top, bot: v.bot, wx: Math.round(v.wx) });
	}
	const out: HqLayout = { place, ladders };
	if (pieces.length) out.pieces = pieces;
	const fl = flip.filter((k) => keys.has(k));
	if (fl.length) out.flip = fl;
	if (Array.isArray(o.rides)) {
		const rides: LRide[] = [];
		for (const v of o.rides.slice(0, MAX_RIDES) as Partial<LRide>[]) {
			if (!v || !(v.kind === 'lift' || v.kind === 'pole' || v.kind === 'slide') || !isKey(v.top) || !isKey(v.bot) || !keys.has(v.top) || !keys.has(v.bot) || !isNum(v.wx)) continue;
			rides.push(v.kind === 'slide' ? { kind: v.kind, top: v.top, bot: v.bot, wx: Math.round(v.wx), dir: v.dir === -1 ? -1 : 1 } : { kind: v.kind, top: v.top, bot: v.bot, wx: Math.round(v.wx) });
		}
		if (rides.length) out.rides = rides;
	}
	if (Array.isArray(o.secret)) {
		const s = (o.secret as unknown[]).filter((v): v is string => typeof v === 'string' && v.split('|').length === 2 && v.split('|').every((k) => keys.has(k)));
		if (s.length) out.secret = [...new Set(s)];
	}
	return out;
}

const norm = (l: HqLayout) =>
	JSON.stringify([
		Object.keys(l.place).sort().map((k) => [k, l.place[k]]),
		l.ladders.map((v) => [v.top, v.bot, v.wx]),
		(l.pieces ?? []).map((p) => [p.key, p.kind, p.w, p.n ?? 1]),
		[...(l.flip ?? [])].sort(),
		(l.rides ?? []).map((r) => [r.kind, r.top, r.bot, r.wx, r.dir ?? 0]),
		[...(l.secret ?? [])].sort()
	]);
export const sameLayout = (a: HqLayout, b: HqLayout) => norm(a) === norm(b);
