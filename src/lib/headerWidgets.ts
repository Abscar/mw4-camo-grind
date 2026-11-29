/**
 * The Abscar header's parts as widgets (2026-11-29, the user: "allting som är på ovansidan av hemsidan …
 * som widgets … ta loss de här och sätta dem precis så som man vill själv"). On a wide screen (≥ 1140 px,
 * the header's desktop layout) each part can be dragged anywhere in the header and made bigger / smaller.
 * Per device under `mw4-camo-grind:widgets` (not in saves, backups, links or sync); no layout = the normal
 * grid. Narrower screens always use the normal grid and keep the layout for when the window is wide again.
 *
 * Pure: the shape, cleaning and the placement maths (tested in scripts/header-widgets.test.js).
 */
export const WIDGETS = ['squad', 'tv', 'buddy', 'board'] as const;
export type WidgetId = (typeof WIDGETS)[number];

/** Parts with a width of their own (the squad frame lays itself out by its width, a container query). */
export const FIXED_WIDTH: readonly WidgetId[] = ['squad', 'board'];
export const DEFAULT_WIDTH: Record<'squad' | 'board', number> = { squad: 663, board: 380 };

export const WIDGETS_KEY = 'mw4-camo-grind:widgets';
export const S_MIN = 0.4;
export const S_MAX = 2.5;
export const Y_MAX = 4000;
/** a little above the content: the TV's antennas reach into the header's top padding */
export const Y_MIN = -40;
export const W_MIN = 260;
export const W_MAX = 1600;

/** x = share of the free room left of the part (0 = flush left, 1 = flush right), so it stays inside at
 *  any window width; y = px from the top of the header's content; s = size (1 = normal); w = width for
 *  FIXED_WIDTH parts (px at size 1). */
export interface WidgetPos {
	x: number;
	y: number;
	s: number;
	w?: number;
}
export interface WidgetLayout {
	v: 1;
	items: Partial<Record<WidgetId, WidgetPos>>;
}

const num = (v: unknown, lo: number, hi: number): number | null =>
	typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;

export function cleanPos(raw: unknown): WidgetPos | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Record<string, unknown>;
	const x = num(r.x, 0, 1);
	const y = num(r.y, Y_MIN, Y_MAX);
	const s = num(r.s, S_MIN, S_MAX);
	if (x === null || y === null || s === null) return null;
	const pos: WidgetPos = { x, y, s };
	const w = num(r.w, W_MIN, W_MAX);
	if (w !== null) pos.w = Math.round(w);
	return pos;
}

/** Unreadable data → null (= the normal grid); unknown parts are dropped. */
export function cleanLayout(raw: unknown): WidgetLayout | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Record<string, unknown>;
	if (r.v !== 1 || !r.items || typeof r.items !== 'object') return null;
	const items: WidgetLayout['items'] = {};
	for (const id of WIDGETS) {
		const p = cleanPos((r.items as Record<string, unknown>)[id]);
		if (p) items[id] = p;
	}
	return Object.keys(items).length ? { v: 1, items } : null;
}

/** The size actually used: what was picked, but never wider than the header. */
export function fitScale(s: number, natW: number, room: number): number {
	if (natW <= 0 || room <= 0) return s;
	return Math.max(0.1, Math.min(s, room / natW));
}

/** Left edge (px from the content's left) for share x of the free room. */
export function leftOf(x: number, width: number, room: number): number {
	return x * Math.max(0, room - width);
}

/** The share x for a left edge (the inverse of leftOf, clamped). */
export function shareOf(left: number, width: number, room: number): number {
	const free = room - width;
	if (free <= 0) return 0;
	return Math.min(1, Math.max(0, left / free));
}

/** A part's place in the grid turned into a widget position (when arranging starts for the first time). */
export function fromRect(left: number, top: number, width: number, room: number, id: WidgetId): WidgetPos {
	const pos: WidgetPos = { x: shareOf(left, width, room), y: Math.max(Y_MIN, Math.round(top)), s: 1 };
	if (FIXED_WIDTH.includes(id)) pos.w = Math.round(Math.min(W_MAX, Math.max(W_MIN, width)));
	return pos;
}
