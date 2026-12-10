/**
 * Abscars Madness: THE SCENE CAMERA and effects (2026-12-10, the user: "kunna zooma in på min gubbe … om jag svarar i
 * telefonen så kanske man bara ser från nacken och uppåt"). Pure maths on a scene's `cam` and `efx` rows (scenes.ts
 * Shot / Efx): which shot is on at a moment, how far it has glided, and the view rectangle in world units that every
 * player turns into its own drawing (scenePaint.ts for the Studio and the full-screen scenes, MadnessHQ.svelte in the HQ).
 *
 * A rectangle is { x, y, w, h } in world units, y down, the floor at y 0 (the scene's own units: a figure is ~96 tall).
 */
import type { Efx, Framing, Scene, Shot } from './scenes.ts';

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}
/** how much of a figure each framing shows: the view's height in world units and its middle, from his feet */
export const FRAMES: Record<Exclude<Framing, 'wide'>, { h: number; y: number }> = {
	body: { h: 140, y: -50 },
	close: { h: 56, y: -76 },
	face: { h: 30, y: -84 }
};
/** a glide takes this long (ms); 'slow' takes the whole shot */
export const GLIDE_MS = 600;
const smooth = (k: number) => {
	const e = Math.min(1, Math.max(0, k));
	return e * e * (3 - 2 * e);
};
/** the shot on at `ms` (the latest one that has begun and not ended), or null = the usual wide view */
export function shotAt(s: Scene, ms: number): Shot | null {
	let on: Shot | null = null;
	for (const c of s.cam ?? []) if (ms >= c.at && ms < c.at + c.ms && (!on || c.at >= on.at)) on = c;
	return on;
}
/** what the camera does at `ms`: going from `from` (null = wide) to `to` (null = wide), `k` of the way there */
export function camAt(s: Scene, ms: number): { from: Shot | null; to: Shot | null; k: number } {
	const to = shotAt(s, ms);
	if (!to) return { from: null, to: null, k: 1 };
	const from = to.at > 0 ? shotAt({ ...s, cam: (s.cam ?? []).filter((c) => c !== to) }, to.at - 1) : null;
	const k = to.ease === 'cut' ? 1 : to.ease === 'glide' ? smooth((ms - to.at) / Math.min(GLIDE_MS, to.ms)) : smooth((ms - to.at) / to.ms);
	return { from, to, k };
}
/** the view one shot wants: the actor framed, in the wide view's shape, never bigger than the wide view */
export function rectFor(sh: Shot | null, at: readonly { x: number; y: number }[], wide: Rect): Rect {
	const p = sh ? at[sh.a] : null;
	if (!sh || sh.f === 'wide' || !p) return wide;
	const fr = FRAMES[sh.f];
	const h = Math.min(wide.h, fr.h), w = (h * wide.w) / wide.h;
	return { x: p.x - w / 2, y: p.y + fr.y - h / 2, w, h };
}
/** keep a view inside `b` (no empty edges past the picture); a view bigger than `b` keeps its size and sits in its middle */
export function clampRect(r: Rect, b: Rect): Rect {
	const x = r.w >= b.w ? b.x + (b.w - r.w) / 2 : Math.max(b.x, Math.min(b.x + b.w - r.w, r.x));
	const y = r.h >= b.h ? b.y + (b.h - r.h) / 2 : Math.max(b.y, Math.min(b.y + b.h - r.h, r.y));
	return { x, y, w: r.w, h: r.h };
}
/** between two views: the middle moves straight, the size changes evenly (a zoom that does not rush at the end) */
export function mixRect(a: Rect, b: Rect, k: number): Rect {
	if (k >= 1) return b;
	if (k <= 0) return a;
	const h = a.h * Math.pow(b.h / a.h, k), w = a.w * Math.pow(b.w / a.w, k);
	const cx = a.x + a.w / 2 + (b.x + b.w / 2 - (a.x + a.w / 2)) * k, cy = a.y + a.h / 2 + (b.y + b.h / 2 - (a.y + a.h / 2)) * k;
	return { x: cx - w / 2, y: cy - h / 2, w, h };
}
export interface CamLook {
	/** the view in world units */
	view: Rect;
	/** a white flash over the picture (0 … 1) */
	flash: number;
	/** a freeze frame is on: its caption (may be '') and how far into it (0 … 1) */
	freeze: { text: string; k: number } | null;
}
/**
 * everything the camera and the effects row do at `ms`, for a scene whose actors stand at `at` and whose usual view is
 * `wide`; `bounds` = where there is picture (a painting narrower than the screen: a close-up never shows past its edges)
 */
export function lookAt(s: Scene, ms: number, at: readonly { x: number; y: number }[], wide: Rect, bounds: Rect = wide): CamLook {
	const c = camAt(s, ms);
	const fit = (r: Rect) => (r === wide ? wide : clampRect(clampRect(r, wide), bounds));
	let view = c.k >= 1 && !c.to ? wide : fit(mixRect(fit(rectFor(c.from, at, wide)), fit(rectFor(c.to, at, wide)), c.k));
	let flash = 0, freeze: CamLook['freeze'] = null, shake = 0;
	for (const e of s.efx ?? []) {
		if (ms < e.at || ms >= e.at + e.ms) continue;
		const k = (ms - e.at) / e.ms;
		if (e.k === 'flash') flash = Math.max(flash, k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
		else if (e.k === 'shake') shake = Math.max(shake, 1 - k);
		else freeze = { text: e.text, k };
	}
	if (shake > 0) {
		// (a jolt that dies away: two quick waves that never line up, so it does not look like a wobble)
		const a = view.h * 0.035 * shake, t = ms / 1000;
		const dx = Math.sin(t * 71) * a + Math.sin(t * 43 + 1.3) * a * 0.5, dy = Math.cos(t * 59 + 0.7) * a * 0.8;
		// (a shake never shows past the edges: the view zooms in a hair to have room)
		const z = 1 + (3 * a) / view.h;
		const w = view.w / z, h = view.h / z;
		view = clampRect(clampRect({ x: view.x + (view.w - w) / 2 + dx, y: view.y + (view.h - h) / 2 + dy, w, h }, wide), bounds);
	}
	return { view, flash, freeze };
}
/** the effects that are on at `ms` (the effects row's kinds) */
export const efxOn = (s: Scene, ms: number): Efx[] => (s.efx ?? []).filter((e) => ms >= e.at && ms < e.at + e.ms);
