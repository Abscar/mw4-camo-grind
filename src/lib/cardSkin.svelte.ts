/**
 * Which look the weapon-class cards wear in the Abscar theme (2026-11-28, the user's pick from three
 * sketches + the original): gunmetal (default), ghillie moss, Terminator vision or ammo crate.
 * Per device under `mw4-camo-grind:card` (not in saves, backups, links or sync), shown as
 * `data-card` on <html> (app.html sets it before the first paint). The pictures are built in the
 * browser only once a look needs them (cardSkinArt.ts) and set as CSS variables on <html>.
 */
import { cardSkinVars } from '#lib/cardSkinArt.ts';

export const CARD_SKINS = ['metal', 'ghillie', 't800', 'crate'] as const;
export type CardSkinId = (typeof CARD_SKINS)[number];

export const CARD_KEY = 'mw4-camo-grind:card';

const isSkin = (v: unknown): v is CardSkinId => typeof v === 'string' && (CARD_SKINS as readonly string[]).includes(v);

class CardSkin {
	current = $state<CardSkinId>('metal');
	#loaded = false;

	load() {
		if (this.#loaded) return;
		this.#loaded = true;
		let saved: string | null = null;
		try {
			saved = localStorage.getItem(CARD_KEY);
		} catch {
			/* private mode */
		}
		this.#apply(isSkin(saved) ? saved : 'metal');
	}

	set(id: CardSkinId) {
		this.#apply(id);
		try {
			if (id === 'metal') localStorage.removeItem(CARD_KEY);
			else localStorage.setItem(CARD_KEY, id);
		} catch {
			/* full / private: the look still changes until reload */
		}
	}

	#apply(id: CardSkinId) {
		this.current = id;
		if (typeof document === 'undefined') return;
		const html = document.documentElement;
		if (id === 'metal') html.removeAttribute('data-card');
		else {
			if (id !== 't800') for (const [k, v] of Object.entries(cardSkinVars())) html.style.setProperty(k, v);
			html.setAttribute('data-card', id);
		}
	}
}

export const cardSkin = new CardSkin();
