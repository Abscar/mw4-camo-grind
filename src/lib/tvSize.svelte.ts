/**
 * How big the old TV (+ PS3 corner) in the Abscar header is on PC (2026-11-29, the user: "make the 4
 * options selectable in the app", everyone picks their own). Only matters from 1140 px, where the TV
 * grows with the screen; phones and narrower screens keep the normal size. 'large' (the default) is
 * the size the user picked on 2026-11-22 ("between C and D"). Per device under `mw4-camo-grind:tv-size`
 * (not in saves, backups, links or sync), shown as `data-tv` on <html> (app.html sets it before the
 * first paint; the zoom per width is in +page.svelte).
 */
export const TV_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export type TvSizeId = (typeof TV_SIZES)[number];

export const TV_SIZE_KEY = 'mw4-camo-grind:tv-size';
const DEFAULT: TvSizeId = 'large';

const isSize = (v: unknown): v is TvSizeId => typeof v === 'string' && (TV_SIZES as readonly string[]).includes(v);

class TvSize {
	current = $state<TvSizeId>(DEFAULT);
	#loaded = false;

	load() {
		if (this.#loaded) return;
		this.#loaded = true;
		let saved: string | null = null;
		try {
			saved = localStorage.getItem(TV_SIZE_KEY);
		} catch {
			/* private mode */
		}
		this.#apply(isSize(saved) ? saved : DEFAULT);
	}

	set(id: TvSizeId) {
		this.#apply(id);
		try {
			if (id === DEFAULT) localStorage.removeItem(TV_SIZE_KEY);
			else localStorage.setItem(TV_SIZE_KEY, id);
		} catch {
			/* full / private: the size still changes until reload */
		}
	}

	#apply(id: TvSizeId) {
		this.current = id;
		if (typeof document === 'undefined') return;
		const html = document.documentElement;
		if (id === DEFAULT) html.removeAttribute('data-tv');
		else html.setAttribute('data-tv', id);
	}
}

export const tvSize = new TvSize();
