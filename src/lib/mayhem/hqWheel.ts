/**
 * The HQ quick wheel (2026-12-09, Idébank "snabbhjul i HQ": "håll en knapp i HQ, välj rum på ett hjul och landa där direkt
 * istället för att gå och klättra"). Hold the wheel key (controls.ts `wheel`, Q), point at a room (mouse, or A / D / arrows
 * step round), let go = Hq.teleport to that room's station. Only rooms you have seen (the map's seen-zones) are on it.
 * Pure: no DOM (tests in scripts/madness-hq-wheel.test.js); MadnessHQ.svelte draws it with the shared menu skin.
 */
import { ROOMS, offOf, tierOf, zoneOf, type RoomId } from './hq.ts';
import type { IconId } from './uiIcons.ts';

/** each room's painted icon on the wheel (uiIcons.ts ICON) */
export const WHEEL_ICON: Record<RoomId, IconId> = {
	heli: 'flag',
	war: 'map',
	barber: 'barber',
	workshop: 'wrench',
	armory: 'target',
	lab: 'grad',
	sim: 'zombie',
	gym: 'bolt',
	club: 'glove',
	dealer: 'cash',
	garage: 'gear',
	pgarage: 'car',
	admin: 'gear'
};

/** the rooms on the wheel, clockwise from the top: roof first, the cellar last, left to right on each level */
export function wheelRooms(seen: Iterable<RoomId>): RoomId[] {
	const known = new Set<RoomId>();
	for (const s of seen) known.add(zoneOf(s));
	return ROOMS.filter((r) => known.has(zoneOf(r.id)))
		.sort((a, b) => tierOf(a.id) - tierOf(b.id) || a.x0 + offOf(a.id).dx - (b.x0 + offOf(b.id).dx))
		.map((r) => r.id);
}

/** inside this share of the wheel's radius nothing is picked (letting go there = stay where you are) */
export const WHEEL_DEAD = 0.3;

/**
 * Which slice the pointer is on: `dx / dy` from the wheel's middle, `r` its radius, `n` slices (slice 0 straight up,
 * then clockwise). -1 in the dead middle or with no slices; past the rim still counts (a quick flick works).
 */
export function wheelPick(dx: number, dy: number, r: number, n: number): number {
	if (n <= 0 || Math.hypot(dx, dy) < r * WHEEL_DEAD) return -1;
	const ang = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 = up, clockwise
	const step = 360 / n;
	return Math.round((((ang % 360) + 360) % 360) / step) % n;
}

/** step round with the keys: +1 clockwise, -1 the other way; from nothing picked, start at the top */
export function wheelStep(i: number, n: number, dir: 1 | -1): number {
	if (n <= 0) return -1;
	if (i < 0) return dir > 0 ? 0 : n - 1;
	return (((i + dir) % n) + n) % n;
}

/** where slice `i` of `n` sits, as a share of the radius from the middle (x right, y down) */
export function slicePos(i: number, n: number): { x: number; y: number } {
	const a = (i / Math.max(1, n)) * Math.PI * 2;
	return { x: Math.sin(a), y: -Math.cos(a) };
}
