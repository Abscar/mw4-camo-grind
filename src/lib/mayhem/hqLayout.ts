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
export interface HqLayout {
	place: Place;
	ladders: LLadder[];
}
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
			if (a === b || (!a.room && !b.room)) continue;
			const pa = place[a.key];
			const pb = place[b.key];
			if (pa[0] + a.w === pb[0] && pa[1] + a.drop === pb[1]) out.push({ a: a.key, b: b.key, door: !OPEN_JOINS.has(`${a.key}|${b.key}`) });
		}
	return out;
}

/** a ladder's x inside its top and its bottom room (from their left sides) and how tall it is */
function ladderFit(B: Map<string, LBox>, place: Place, l: LLadder) {
	const t = B.get(l.top);
	const b = B.get(l.bot);
	if (!t || !b || !t.room || !b.room || !place[l.top] || !place[l.bot]) return null;
	return { t, b, ot: l.wx - place[l.top][0], ob: l.wx - place[l.bot][0], h: place[l.bot][1] - place[l.top][1] };
}

export type Problem =
	| { k: 'missing' | 'roof' | 'reach' | 'stairs'; keys: [string] }
	| { k: 'overlap'; keys: [string, string] }
	| { k: 'ladderRooms' | 'ladderShort'; keys: string[]; ladder: number }
	| { k: 'ladderOut' | 'ladderNear' | 'ladderThrough'; keys: [string]; ladder: number };

/** everything that would break the building with this layout (none = it can be used) */
export function problems(boxes: LBox[], lay: HqLayout, near: number): Problem[] {
	const P: Problem[] = [];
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
	if (roof && (roof[1] !== 0 || boxes.some((b) => b.key !== ROOF_ROOM && box.get(b.key)!.top < roof[1]))) P.push({ k: 'roof', keys: [ROOF_ROOM] });
	const joins = joinsOf(boxes, place);
	for (const b of boxes) if (!b.room && !(joins.some((j) => j.b === b.key) && joins.some((j) => j.a === b.key))) P.push({ k: 'stairs', keys: [b.key] });
	// the ladders
	const good: LLadder[] = [];
	lay.ladders.forEach((l, i) => {
		const f = ladderFit(B, place, l);
		if (!f) return void P.push({ k: 'ladderRooms', keys: [l.top, l.bot].filter((k) => B.has(k)), ladder: i });
		let ok = true;
		for (const [r, o] of [
			[f.t, f.ot],
			[f.b, f.ob]
		] as const) {
			if (o < LADDER_WALL || o > r.w - LADDER_WALL) {
				P.push({ k: 'ladderOut', keys: [r.key], ladder: i });
				ok = false;
			} else if (r.spots.some((s) => Math.abs(s - o) <= near + 16)) {
				P.push({ k: 'ladderNear', keys: [r.key], ladder: i });
				ok = false;
			}
		}
		if (f.h <= LADDER_MIN_H || box.get(l.bot)!.top <= place[l.top][1]) {
			P.push({ k: 'ladderShort', keys: [l.top, l.bot], ladder: i });
			ok = false;
		}
		// nothing in between that the ladder would go straight through
		const y0 = place[l.top][1];
		const y1 = box.get(l.bot)!.top;
		for (const b of boxes) {
			if (b.key === l.top || b.key === l.bot) continue;
			const C = box.get(b.key)!;
			if (l.wx > C.x0 && l.wx < C.x1 && C.top < y1 && C.bot > y0) {
				P.push({ k: 'ladderThrough', keys: [b.key], ladder: i });
				ok = false;
			}
		}
		if (ok) good.push(l);
	});
	// every area can be reached from the roof by doors, stairs and the ladders that work
	const seen = new Set([ROOF_ROOM]);
	for (let edge = [ROOF_ROOM]; edge.length; ) {
		const next: string[] = [];
		for (const k of edge) {
			const to = [...joins.filter((j) => j.a === k).map((j) => j.b), ...joins.filter((j) => j.b === k).map((j) => j.a), ...good.filter((l) => l.top === k).map((l) => l.bot), ...good.filter((l) => l.bot === k).map((l) => l.top)];
			for (const t of to) if (!seen.has(t)) (seen.add(t), next.push(t));
		}
		edge = next;
	}
	for (const b of boxes) if (!seen.has(b.key)) P.push({ k: 'reach', keys: [b.key] });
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
	return { place, ladders: lay.ladders.map((l) => ({ ...l, top: re(l.top), bot: re(l.bot) })) };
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
		if (o.key === key) continue;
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

/**
 * After a room moved: each ladder stays where it stands and joins whichever rooms are at its two ends now (a room at the
 * same floor height as before with the ladder inside it). An end with no room there keeps its old room.
 */
export function relink(boxes: LBox[], before: Place, after: Place, ladders: LLadder[]): LLadder[] {
	const at = (wx: number, y: number, old: string) => boxes.find((b) => b.room && after[b.key][1] === y && wx > after[b.key][0] && wx < after[b.key][0] + b.w)?.key ?? old;
	return ladders.map((l) => (before[l.top] && before[l.bot] ? { wx: l.wx, top: at(l.wx, before[l.top][1], l.top), bot: at(l.wx, before[l.bot][1], l.bot) } : l));
}

/** a new ladder from this room down to the room right under it, at the spot nearest the middle that fits; null = none fits */
export function addLadder(boxes: LBox[], lay: HqLayout, top: string, near: number): HqLayout | null {
	const B = new Map(boxes.map((b) => [b.key, b]));
	const t = B.get(top);
	if (!t?.room || lay.ladders.length >= MAX_LADDERS) return null;
	const [tx] = lay.place[top];
	const cands: number[] = [];
	for (let d = 0; d <= t.w / 2; d += 8) cands.push(tx + Math.round(t.w / 2) + d, tx + Math.round(t.w / 2) - d);
	for (const wx of cands) {
		const below = boxes
			.filter((b) => b.room && b.key !== top && lay.place[b.key][1] > lay.place[top][1] && wx > lay.place[b.key][0] && wx < lay.place[b.key][0] + b.w)
			.sort((p, q) => lay.place[p.key][1] - lay.place[q.key][1])[0];
		if (!below) continue;
		const l = { top, bot: below.key, wx };
		const next = { ...lay, ladders: [...lay.ladders, l] };
		if (!problems(boxes, next, near).some((p) => 'ladder' in p && p.ladder === next.ladders.length - 1)) return next;
	}
	return null;
}

/** a stored layout read back: every area placed with whole numbers, ladders between known areas; null = unusable */
export function cleanLayout(raw: unknown, boxes: LBox[]): HqLayout | null {
	if (!raw || typeof raw !== 'object') return null;
	const o = raw as { place?: unknown; ladders?: unknown };
	if (!o.place || typeof o.place !== 'object' || !Array.isArray(o.ladders)) return null;
	const src = o.place as Record<string, unknown>;
	const place: Place = {};
	for (const b of boxes) {
		const p = src[b.key];
		if (!Array.isArray(p) || p.length !== 2 || !p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5)) return null;
		place[b.key] = [Math.round(p[0]), Math.round(p[1])];
	}
	const keys = new Set(boxes.map((b) => b.key));
	const ladders: LLadder[] = [];
	for (const l of o.ladders.slice(0, MAX_LADDERS)) {
		const v = l as Partial<LLadder>;
		if (v && typeof v.top === 'string' && typeof v.bot === 'string' && keys.has(v.top) && keys.has(v.bot) && typeof v.wx === 'number' && Number.isFinite(v.wx)) ladders.push({ top: v.top, bot: v.bot, wx: Math.round(v.wx) });
	}
	return { place, ladders };
}

const norm = (l: HqLayout) => JSON.stringify([Object.keys(l.place).sort().map((k) => [k, l.place[k]]), l.ladders.map((v) => [v.top, v.bot, v.wx])]);
export const sameLayout = (a: HqLayout, b: HqLayout) => norm(a) === norm(b);
