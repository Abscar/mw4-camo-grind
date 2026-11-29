/**
 * The player's own look in Abscars Madness: the operator's LOOK with the Customize page's outfit on it (outfit.ts).
 * The page (MayhemPage) hands the saved outfits in with setOutfits; the renderers ask myLook(op) for the player.
 */
import { LOOKS, type Look } from './painter.ts';
import { applyOutfit, type OutfitSave } from './outfit.ts';

let made = new Map<string, Look>();

export function setOutfits(save: OutfitSave) {
	const next = new Map<string, Look>();
	for (const [op, o] of Object.entries(save.by)) {
		const base = LOOKS[op];
		if (base) next.set(op, applyOutfit(base, o));
	}
	made = next;
}

export const baseLook = (op: string): Look => LOOKS[op] ?? LOOKS.abscar;
export const myLook = (op: string): Look => made.get(op) ?? baseLook(op);
