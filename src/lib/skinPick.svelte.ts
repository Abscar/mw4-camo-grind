/**
 * The "Choose skins" picks (skinPick.ts): weapon id → 'camo id' | 'cs2:<key>'. Per device under
 * `mw4-camo-grind:skins` (not in saves, backups, links or sync), like the card looks.
 */
import { LADDER, MASTERY, MAX_LEVEL, type IconCamo } from '#lib/data/camos.ts';
import { progress } from '#lib/progress.svelte.ts';
import { cleanSkins, resolveSkin } from '#lib/skinPick.ts';

export const SKINS_KEY = 'mw4-camo-grind:skins';

class SkinPick {
	picks = $state<Record<string, string>>({});
	#loaded = false;

	load() {
		if (this.#loaded) return;
		this.#loaded = true;
		try {
			this.picks = cleanSkins(JSON.parse(localStorage.getItem(SKINS_KEY) ?? '{}'));
		} catch {
			/* private mode / bad data: everything stays original */
		}
	}

	set(weaponId: string, choice: string) {
		const next = { ...this.picks };
		if (choice === 'orig') delete next[weaponId];
		else next[weaponId] = choice;
		this.picks = next;
		try {
			if (Object.keys(next).length === 0) localStorage.removeItem(SKINS_KEY);
			else localStorage.setItem(SKINS_KEY, JSON.stringify(next));
		} catch {
			/* full / private: the pick still shows until reload */
		}
	}

	setMany(choices: Record<string, string>) {
		const next = { ...this.picks };
		for (const [id, c] of Object.entries(choices)) {
			if (c === 'orig') delete next[id];
			else next[id] = c;
		}
		this.picks = next;
		try {
			if (Object.keys(next).length === 0) localStorage.removeItem(SKINS_KEY);
			else localStorage.setItem(SKINS_KEY, JSON.stringify(next));
		} catch {
			/* see set() */
		}
	}
}

export const skinPick = new SkinPick();

/** The camos a weapon picture may wear, from the tracker's ticks. */
export function unlockedCamos(weaponId: string): Set<IconCamo> {
	const out = new Set<IconCamo>();
	LADDER.forEach((c, i) => {
		if (progress.has(weaponId, i)) out.add(c.id as IconCamo);
	});
	if (progress.level(weaponId) >= MAX_LEVEL && progress.divergenceUnlocked) {
		out.add('divergence');
		progress.masteryByMode.mp.forEach((s, i) => {
			if (s === 'complete') out.add(MASTERY[i].id as IconCamo);
		});
	}
	return out;
}

/** What a weapon's mini picture wears right now. */
export const skinFor = (weaponId: string) => resolveSkin(weaponId, skinPick.picks[weaponId], unlockedCamos(weaponId));
