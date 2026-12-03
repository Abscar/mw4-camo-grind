/**
 * The DMZ "keep list" (2026-12-03, the user: "a Keep / Remind me button next to each item, and on the right a list
 * like 'keep 5 of these', so I don't sell what I need for the stash"). Saved on this device only, under
 * `mw4-camo-grind:dmz-keep`. Entries point at item ids (data/dmzItems.ts `slug(name)`): an id that no longer
 * matches an item is KEPT (shown as unknown), never dropped. Counts are clamped, never a reason to drop a row.
 * Pure, so the tests can run it (scripts/dmz-keep.test.js); the page does the storage access in try/catch.
 */

export const DMZ_KEEP_KEY = 'mw4-camo-grind:dmz-keep';
export const KEEP_MAX = 999;

export interface KeepEntry {
	id: string;
	count: number;
}

export interface KeepList {
	v: 1;
	items: KeepEntry[];
	/** unknown top-level fields from a newer page, kept as they are */
	more?: Record<string, unknown>;
}

export const emptyKeep = (): KeepList => ({ v: 1, items: [] });

export function clampCount(n: unknown): number {
	const x = Math.round(Number(n));
	if (!Number.isFinite(x)) return 1;
	return Math.min(KEEP_MAX, Math.max(1, x));
}

/** read whatever was stored; anything unreadable gives an empty list (the page backs the raw text up first) */
export function parseKeep(raw: string | null | undefined): KeepList {
	if (!raw) return emptyKeep();
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return emptyKeep();
	}
	if (!data || typeof data !== 'object' || !Array.isArray((data as { items?: unknown }).items)) return emptyKeep();
	const { items, v: _v, ...rest } = data as { items: unknown[]; v?: unknown };
	const seen = new Set<string>();
	const out: KeepEntry[] = [];
	for (const e of items) {
		if (!e || typeof e !== 'object') continue;
		const id = (e as { id?: unknown }).id;
		if (typeof id !== 'string' || !id || seen.has(id)) continue;
		seen.add(id);
		out.push({ ...(e as object), id, count: clampCount((e as { count?: unknown }).count) });
	}
	return { v: 1, items: out, ...(Object.keys(rest).length ? { more: rest } : {}) };
}

export function serializeKeep(list: KeepList): string {
	return JSON.stringify({ ...(list.more ?? {}), v: 1, items: list.items });
}

export function hasKeep(list: KeepList, id: string): boolean {
	return list.items.some((e) => e.id === id);
}

export function countOf(list: KeepList, id: string): number | undefined {
	return list.items.find((e) => e.id === id)?.count;
}

/** add (newest first) or update the count */
export function setKeep(list: KeepList, id: string, count: number): KeepList {
	const c = clampCount(count);
	const has = hasKeep(list, id);
	return {
		...list,
		items: has ? list.items.map((e) => (e.id === id ? { ...e, count: c } : e)) : [{ id, count: c }, ...list.items]
	};
}

export function removeKeep(list: KeepList, id: string): KeepList {
	return { ...list, items: list.items.filter((e) => e.id !== id) };
}

export function toggleKeep(list: KeepList, id: string, count: number): KeepList {
	return hasKeep(list, id) ? removeKeep(list, id) : setKeep(list, id, count);
}
