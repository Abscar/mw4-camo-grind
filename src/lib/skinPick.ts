/**
 * "Choose skins" (2026-11-29, the user: "jämte namnet på kategorierna … en liten flake där det står choose
 * skins. Så kan man få välja själv mellan Counter-Strike skinsen och de skins som man har låst upp själv och
 * sätta på vapnen"). Each weapon's mini picture in the camo list can wear:
 *   - 'orig'     its own look (plain colours, or the CS2 easter-egg skin for the CS2-twin guns), the default
 *   - a camo     one the weapon has unlocked: Gold / Platinum / Harmonic Break as ticked, Divergence once it
 *                is unlocked and the weapon is maxed, the Multiplayer Mastery camos once complete (maxed weapon)
 *   - 'cs2:<key>' any of the CS2 skins drawn for that gun (data/cs2Skins.ts), free to pick
 * A camo that is no longer unlocked (unticked) falls back to the original. Picks are per device
 * (skinPick.svelte.ts). Pure, tested in scripts/skin-pick.test.js.
 */
import { DIVERGENCE, LADDER, MASTERY, type IconCamo } from './data/camos.ts';
import { CS2_SKINS, CS2_WEAPON, cs2Name, type Cs2Skin } from './data/cs2Skins.ts';
import { WEAPON_LOOKS, camoLook, type GunLook } from './data/weaponLooks.ts';

export type SkinKind = 'orig' | 'camo' | 'cs2';

export interface SkinOption {
	/** What's stored: 'orig', a camo id, or `cs2:<key>`. */
	id: string;
	kind: SkinKind;
	label: string;
	look: GunLook;
	camo: IconCamo | null;
	/** A camo the weapon hasn't unlocked yet: shown greyed, can't be picked. */
	locked: boolean;
}

/** The camos a weapon picture can be painted in, in the order they unlock. */
export const PAINT_CAMOS: readonly { id: IconCamo; name: string }[] = [
	...LADDER.map((c) => ({ id: c.id as IconCamo, name: c.name })),
	{ id: 'divergence', name: DIVERGENCE.name },
	...MASTERY.map((m) => ({ id: m.id as IconCamo, name: m.name }))
];
const MASTERY_IDS = new Set<string>(MASTERY.map((m) => m.id));

export const cs2SkinsFor = (weaponId: string): Cs2Skin[] => CS2_SKINS.filter((s) => CS2_WEAPON[s.model] === weaponId);

/**
 * Every option for one weapon. `unlocked` = the camos it has (worked out from progress by the caller).
 * Locked ladder camos and Divergence are listed greyed so you can see what's coming; locked Mastery camos
 * are left out (they'd only add noise before Divergence).
 */
export function skinOptions(weaponId: string, unlocked: ReadonlySet<IconCamo>, origLabel: string): SkinOption[] {
	const orig = WEAPON_LOOKS[weaponId];
	if (!orig) return [];
	const plain = camoLook(weaponId) ?? orig;
	const out: SkinOption[] = [{ id: 'orig', kind: 'orig', label: origLabel, look: orig, camo: null, locked: false }];
	for (const c of PAINT_CAMOS) {
		const has = unlocked.has(c.id);
		if (!has && MASTERY_IDS.has(c.id)) continue;
		out.push({ id: c.id, kind: 'camo', label: c.name, look: plain, camo: c.id, locked: !has });
	}
	for (const s of cs2SkinsFor(weaponId)) {
		// the easter-egg skin the gun already wears is "Original"
		if (orig.kind === 'cs2' && orig.model === s.model && orig.skin === s.art) continue;
		out.push({ id: `cs2:${s.key}`, kind: 'cs2', label: cs2Name(s), look: { kind: 'cs2', model: s.model, skin: s.art }, camo: null, locked: false });
	}
	return out;
}

/** What the weapon's picture wears for a stored pick; anything unknown or locked = the original. */
export function resolveSkin(weaponId: string, pick: string | undefined, unlocked: ReadonlySet<IconCamo>): { look: GunLook; camo: IconCamo | null } | undefined {
	const orig = WEAPON_LOOKS[weaponId];
	if (!orig) return undefined;
	if (pick && pick !== 'orig') {
		const opt = skinOptions(weaponId, unlocked, '').find((o) => o.id === pick);
		if (opt && !opt.locked) return { look: opt.look, camo: opt.camo };
	}
	return { look: orig, camo: null };
}

/** The best unlocked camo (last in unlock order), or null. */
export function bestCamo(unlocked: ReadonlySet<IconCamo>): IconCamo | null {
	for (let i = PAINT_CAMOS.length - 1; i >= 0; i--) if (unlocked.has(PAINT_CAMOS[i].id)) return PAINT_CAMOS[i].id;
	return null;
}

/** Stored picks, cleaned: known weapons, strings only, 'orig' left out. */
export function cleanSkins(raw: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (!raw || typeof raw !== 'object') return out;
	for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
		if (WEAPON_LOOKS[k] && typeof v === 'string' && v !== 'orig' && v.length <= 64) out[k] = v;
	}
	return out;
}
