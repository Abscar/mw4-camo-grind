/**
 * The DMZ upgrade plan + weapon manual checklist (2026-12-03, the user picked "1 2 4" from a list of ideas:
 * pick the FOB upgrades you are working toward and see every item still missing; tick off the weapon manuals
 * you have extracted). Saved on this device under `mw4-camo-grind:dmz-plan`.
 * Stored ids: upgrade ids (data/dmzItems.ts FOB_UPGRADES `id`, e.g. `stashWeapon3`) and item ids (`slug(name)`).
 * Unknown ids and unknown fields are KEPT (a newer page may know more). Counts clamp, never drop a row.
 * Pure, so the tests can run it (scripts/dmz-plan.test.js); the page does the storage access in try/catch.
 */
import { FOB_UPGRADES, itemByName, slug, type FobUpgrade } from '#lib/data/dmzItems.ts';

export const DMZ_PLAN_KEY = 'mw4-camo-grind:dmz-plan';
export const HAVE_MAX = 999;

export interface DmzPlan {
	v: 1;
	/** FOB upgrade ids the player is working toward */
	goals: string[];
	/** how many of an item (by id) the player already has in the stash */
	have: Record<string, number>;
	/** weapon manual item ids already extracted */
	manuals: string[];
	more?: Record<string, unknown>;
}

export const emptyPlan = (): DmzPlan => ({ v: 1, goals: [], have: {}, manuals: [] });

export function clampHave(n: unknown): number {
	const x = Math.round(Number(n));
	if (!Number.isFinite(x)) return 0;
	return Math.min(HAVE_MAX, Math.max(0, x));
}

const ids = (a: unknown): string[] => {
	if (!Array.isArray(a)) return [];
	const out: string[] = [];
	for (const x of a) if (typeof x === 'string' && x && !out.includes(x)) out.push(x);
	return out;
};

export function parsePlan(raw: string | null | undefined): DmzPlan {
	if (!raw) return emptyPlan();
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return emptyPlan();
	}
	if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyPlan();
	const { v: _v, goals, have, manuals, ...rest } = data as Record<string, unknown>;
	const h: Record<string, number> = {};
	if (have && typeof have === 'object' && !Array.isArray(have)) {
		for (const [k, n] of Object.entries(have as Record<string, unknown>)) if (k) h[k] = clampHave(n);
	}
	return { v: 1, goals: ids(goals), have: h, manuals: ids(manuals), ...(Object.keys(rest).length ? { more: rest } : {}) };
}

export const serializePlan = (p: DmzPlan): string =>
	JSON.stringify({ ...(p.more ?? {}), v: 1, goals: p.goals, have: p.have, manuals: p.manuals });

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const toggleGoal = (p: DmzPlan, id: string): DmzPlan => ({ ...p, goals: flip(p.goals, id) });
export const toggleManual = (p: DmzPlan, id: string): DmzPlan => ({ ...p, manuals: flip(p.manuals, id) });
export const setHave = (p: DmzPlan, id: string, n: number): DmzPlan => ({ ...p, have: { ...p.have, [id]: clampHave(n) } });

export interface PlanNeed {
	/** item id (slug of the name, also when the item is not in our list) */
	id: string;
	name: string;
	need: number;
	have: number;
	missing: number;
	/** the chosen upgrades that need it, with how many each */
	for: { upgrade: FobUpgrade; count: number }[];
}

export interface PlanTotals {
	needs: PlanNeed[];
	cash: number;
	/** some chosen upgrade's cost comes from only one source */
	unsure: boolean;
	done: boolean;
}

/** everything the chosen upgrades cost together, biggest gap first */
export function planTotals(p: DmzPlan, upgrades: readonly FobUpgrade[] = FOB_UPGRADES): PlanTotals {
	const chosen = upgrades.filter((u) => p.goals.includes(u.id));
	const map = new Map<string, PlanNeed>();
	for (const u of chosen) {
		for (const [name, count] of u.cost) {
			const item = itemByName(name);
			const id = item?.id ?? slug(name);
			const row = map.get(id) ?? { id, name: item?.name ?? name, need: 0, have: 0, missing: 0, for: [] };
			row.need += count;
			row.for.push({ upgrade: u, count });
			map.set(id, row);
		}
	}
	const needs = [...map.values()].map((r) => {
		const have = Math.min(r.need, p.have[r.id] ?? 0);
		return { ...r, have, missing: r.need - have };
	});
	needs.sort((a, b) => b.missing - a.missing || a.name.localeCompare(b.name));
	return {
		needs,
		cash: chosen.reduce((s, u) => s + (u.cash ?? 0), 0),
		unsure: chosen.some((u) => !u.sure),
		done: needs.every((r) => r.missing === 0)
	};
}

/** how many of an item the plan says to keep (0 = the plan doesn't need it) */
export function planKeep(totals: PlanTotals, id: string): number {
	return totals.needs.find((r) => r.id === id)?.need ?? 0;
}
