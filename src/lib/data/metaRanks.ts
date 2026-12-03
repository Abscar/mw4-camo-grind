/**
 * The meta list ("Meta top 5", MetaSection): the best guns per weapon class right now, in
 * Multiplayer, Warzone and DMZ (2026-12-03), plus an overall top 5. The user's ask, 2026-11-10.
 *
 * A dated SNAPSHOT like loadouts.ts and balance.ts: refresh it with them (the meta moves with
 * every balance patch). Research notes: mw4-kunskap/meta.md ("Topp 5 per klass").
 *
 * Each class list ranks EVERY released MW4 gun in that class (a test checks it), best first; the
 * page shows the first META_TOP. Only MW4 guns: Warzone's legacy Black Ops 7 guns are preset builds
 * that can't be changed in the Gunsmith, and all of them sit in B tier or lower. Launchers and melee
 * have no meta class, so they have no list.
 *
 * The ranking is our own weighing of the cited sites (their tiers, ranks and pick rates), not one
 * site's list copied. `verified: false` = the sites disagree a lot about that gun; `note` says how.
 */
import type { LoadoutMode } from './loadouts.ts';
import { CLASSES, WEAPON_BY_ID } from './weapons.ts';

export type MetaTier = 'S' | 'A' | 'B' | 'C' | 'D';

export interface MetaPick {
	/** Weapon id (weapons.ts). */
	id: string;
	tier: MetaTier;
	/** Warzone: what the gun is used for ("Long range", "Close range", "Sniper"). */
	role?: string;
	verified: boolean;
	/** Why it's unconfirmed, or a short caveat. */
	note?: string;
	/**
	 * DMZ only (2026-12-03, the user: "the most value-for-money builds?"): what the gun costs to field.
	 * 'budget' = cheap to build and to lose (common parts, an easy weapon manual); 'premium' = worth it
	 * only when you can afford to lose it. Left out = the sources say nothing either way.
	 */
	cost?: MetaCost;
}

export type MetaCost = 'budget' | 'premium';

export interface MetaBoard {
	/** When the snapshot was taken (YYYY-MM-DD). */
	date: string;
	/** The sites it's weighed from, as shown on the page. */
	sources: string;
	/** The best guns across every class. */
	overall: MetaPick[];
	/** Keyed by class id (weapons.ts); every released gun in the class, best first. */
	classes: Record<string, MetaPick[]>;
}

/** How many guns each list shows. */
export const META_TOP = 5;

/** How many of the overall list "Absolute meta" (MetaPodium) shows, with their meta classes. */
export const META_PODIUM = 3;

type Extras = { role?: string; note?: string; verified?: boolean; cost?: MetaCost };

const p = (id: string, tier: MetaTier, extras: Extras = {}): MetaPick => {
	const { verified = true, role, note, cost } = extras;
	return { id, tier, verified, ...(role ? { role } : {}), ...(note ? { note } : {}), ...(cost ? { cost } : {}) };
};

const LR = { role: 'Long range' };
const CR = { role: 'Close range' };
const SN = { role: 'Sniper' };
const SEC = { role: 'Secondary' };
const PVE = { role: 'Vs AI (PvE)' };

export const META_RANKS: Record<LoadoutMode, MetaBoard> = {
	// Multiplayer, 2026-11-10: codmunity.gg/mw4 (updated 10 Nov, tiers + pick rates), wzstats.gg/mw4/meta
	// (10 Nov, tier + rank per class), Dexerto's tier list (9 Nov). Tie-breakers: GameRant's AR ranking
	// (6 Nov) and metaradar.gg (10 Nov). Scored S/META 3, A 2, B 1 per site; pick rate breaks ties.
	// Re-checked 2026-11-12 (codmunity 11 Nov, wzstats 12 Nov, Dexerto 9 Nov): every tier and class
	// rank the same; no weapon patch since Season 1.
	// Overall re-weighed 2026-11-22 (after the 13 Nov buffs; for "Absolute meta", MetaPodium, which
	// shows the first three): codmunity 21 Nov (S: VEL 46, Hyeon, Osprey, KG-7, M4; ISO down to A),
	// wzstats 22 Nov (META: Osprey, Axion, Hyeon, ISO, M4, Mosin, KG-7), Dexerto 9 Nov (S: Axion, Osprey,
	// Hyeon, ISO, M4, Mosin; KG-7 + VEL A). Osprey, Hyeon and M4 are top tier on all three (9 points),
	// in pick-rate order (codmunity 8.1 %, 6.7 %, M4 below); KG-7 (codmunity S) and ISO follow on 8.
	// Every class's leader was checked against the same pages; the ranks below the leader are from 12 Nov.
	// Re-weighed 2026-12-03 after Season 1 Reloaded (2 Dec patch): codmunity 3 Dec (S: Axion, VEL 46, Hyeon,
	// Osprey, KG-7; A: JAK 12, M4, ISO, Kastov, Patriot, Squall, Striga …) and wzstats 3 Dec (META: Osprey,
	// Axion, ISO, M4, Mosin, KG-7). Dexerto hasn't updated since 9 Nov, so it only breaks ties. Axion,
	// Osprey and KG-7 are top tier on both; Hyeon (codmunity S) and M4 (wzstats META) follow. Striga up to
	// A (both A now). JAK 12 (new 2 Dec): codmunity A, not on wzstats yet.
	mp: {
		date: '2026-12-03',
		sources: 'codmunity.gg, wzstats.gg and Dexerto',
		overall: [
			p('axion', 'S'),
			p('cronen-osprey', 'S'),
			p('hyeon-burst', 'S'),
			p('kg-7-vulcan', 'S'),
			p('m4', 'S')
		],
		classes: {
			'assault-rifles': [
				p('axion', 'S'),
				p('cronen-osprey', 'S'),
				p('hyeon-burst', 'S'),
				p('m4', 'S'),
				p('kastov-762', 'A'),
				p('patriot-xmr', 'A'),
				p('oden', 'A'),
				p('han-86', 'B'),
				p('cronen-squall', 'B', { verified: false, note: 'codmunity rates it A, the other sites B or last.' })
			],
			smgs: [
				p('iso-nightshade', 'S'),
				p('vel-46', 'S'),
				p('ppsh-41', 'A'),
				p('wz-55-striga', 'A'),
				p('x-58-nyx', 'A', { verified: false, note: 'wzstats and Dexerto rate it A, codmunity only C.' }),
				p('csg-35', 'B')
			],
			shotguns: [
				p('jak-12', 'A', { verified: false, note: 'New on 2 Dec: codmunity rates it A (its only A shotgun), wzstats doesn’t list it yet.' }),
				p('rezi-12', 'B'),
				p('warlord', 'C')
			],
			lmgs: [
				p('finn-lmg', 'B'),
				p('type-73', 'B'),
				p('apoc-338', 'C', {
					verified: false,
					note: 'Nerfed in Season 1: codmunity rates it D, but wzstats still puts it first among LMGs.'
				})
			],
			'marksman-rifles': [p('mosin-nagant', 'A'), p('oris-8-6', 'A'), p('mar-9', 'B')],
			'sniper-rifles': [
				p('kg-7-vulcan', 'S'),
				p('astaroth-57', 'B', {
					verified: false,
					note: 'The sites split on the second-best sniper: wzstats puts the Astaroth .57 ahead, codmunity the Signal 50.'
				}),
				p('signal-50', 'B')
			],
			pistols: [p('krait-p68', 'B'), p('sang-9mm', 'C'), p('50-gs', 'C'), p('mojave-357', 'C')]
		}
	},
	// Warzone (Battle Royale; Resurgence is nearly the same on wzstats), 2026-11-10: wzstats.gg (10 Nov,
	// tier + rank per role), codmunity.gg/warzone (10 Nov, tiers + pick rates), wzhub.gg (8 Nov, its two
	// top tiers). Dexerto's Season 1 list (6 Nov, day one) only breaks ties. Same scoring as above;
	// "unconfirmed" where the sites are 3 tiers or more apart. No Warzone weapon tuning since 6 Nov.
	// Re-checked 2026-11-12 (wzstats 12 Nov: unchanged; wzhub 8 Nov; codmunity 11 Nov moved four):
	// ISO S → A on codmunity, so VEL (S on all three) now ranks above ISO; Striga A → S (still #3 SMG,
	// #6 overall on pick rate); FiNN D → B (sites now within one tier); Squall C → B (passes Patriot).
	// Overall + SMGs re-weighed 2026-11-22: codmunity 21 Nov (S: Osprey, Striga 20.2 % pick rate, KG-7;
	// A: VEL, ISO, Mosin, Han 86, M4), wzstats 22 Nov (META: Osprey, ISO, Han 86, Striga, Mosin; VEL and
	// KG-7 A), wzhub still 8 Nov (Absolute: Osprey, ISO, VEL, Astaroth; Meta: Squall, Striga, Han, M4,
	// KG-7, X-58). Osprey 9 points; Striga and ISO 8 (Striga first: top tier on both fresh sites, most
	// picked); Han 86, KG-7 and VEL 7 (VEL's top mark is only wzhub's old one, so it drops to A).
	// Every class's leader was checked against the same pages; the ranks below the leader are from 12 Nov.
	wz: {
		date: '2026-11-22',
		sources: 'wzstats.gg, codmunity.gg and wzhub.gg',
		overall: [
			p('cronen-osprey', 'S', LR),
			p('wz-55-striga', 'S', CR),
			p('iso-nightshade', 'S', CR),
			p('han-86', 'A', LR),
			p('kg-7-vulcan', 'A', SN)
		],
		classes: {
			'assault-rifles': [
				p('cronen-osprey', 'S', LR),
				p('han-86', 'A', LR),
				p('m4', 'A', LR),
				p('kastov-762', 'B', LR),
				p('axion', 'B', LR),
				p('hyeon-burst', 'B', LR),
				p('cronen-squall', 'B', LR),
				p('patriot-xmr', 'B', LR),
				p('oden', 'C', LR)
			],
			smgs: [
				p('wz-55-striga', 'S', CR),
				p('iso-nightshade', 'S', CR),
				p('vel-46', 'A', CR),
				p('x-58-nyx', 'A', CR),
				p('csg-35', 'B', CR),
				p('ppsh-41', 'B', CR)
			],
			shotguns: [
				p('rezi-12', 'B', CR),
				p('warlord', 'C', CR),
				p('jak-12', 'C', { ...CR, verified: false, note: 'New on 2 Dec: no Warzone tier list rates it yet.' })
			],
			lmgs: [
				p('finn-lmg', 'B', LR),
				p('apoc-338', 'C', {
					...LR,
					verified: false,
					note: 'wzstats rates it A, codmunity only D (it was nerfed in Season 1).'
				}),
				p('type-73', 'D', LR)
			],
			'marksman-rifles': [p('mosin-nagant', 'A', SN), p('oris-8-6', 'C', LR), p('mar-9', 'D', LR)],
			'sniper-rifles': [
				p('kg-7-vulcan', 'A', SN),
				p('astaroth-57', 'A', {
					...SN,
					verified: false,
					note: 'wzhub rates it top tier and wzstats A, but codmunity only C.'
				}),
				p('signal-50', 'C', { ...SN, verified: false, note: 'wzstats rates it A, codmunity only D.' })
			],
			pistols: [p('krait-p68', 'B', SEC), p('sang-9mm', 'C', SEC), p('mojave-357', 'D', SEC), p('50-gs', 'D', SEC)]
		}
	},
	// DMZ (2026-12-03, the user's ask: "a DMZ tab on our meta list" + "the most value-for-money builds"):
	// codmunity.gg/tier-list/mw4-dmz (3 Dec, after the 2 Dec patch; pick-rate driven: M4 24.2 %, Patriot XMR,
	// VEL 46, Striga, FiNN on top) and wzstats.gg/mw4/dmz (3 Dec; PvE tiers + "DMZ Meta" list + build prices).
	// The two disagree a lot, so the October guides (dmzradar.com, Playhub, games.gg, Skycoach, NoobFeed)
	// break ties: Han 86, PPSh-41 and ISO Nightshade are top on nearly all of them. No big outlet (Dexerto,
	// GameRant) has a DMZ list. DMZ is AI-heavy (big magazines, LMGs and suppressors do better) and every gun,
	// slot and part costs DMZ Cash; a gun can only be bought again after extracting with its Weapon Manual.
	// cost: wzstats' full-build prices (Season 1): 4 attachments ≈ $75k (Han 86 $74,750, PPSh-41 $76,500),
	// 5 attachments ≈ $135–142k (M4 $141,750, ISO $140,500, KG-7 $136,500). wzstats calls Han 86 its
	// "Budget" kit; Playhub would "spend Cash on the M4 and Nightshade first". Classes hold only what the
	// sources rank (the test allows that for DMZ). Research notes: mw4-kunskap/meta.md ("DMZ").
	dmz: {
		date: '2026-12-03',
		sources: 'codmunity.gg and wzstats.gg (ties: dmzradar.com, Playhub, games.gg)',
		overall: [
			p('m4', 'S', { ...LR, cost: 'premium' }),
			p('han-86', 'S', {
				...LR,
				cost: 'budget',
				verified: false,
				note: 'Top tier on wzstats and every October guide, but only A (#14) on codmunity.'
			}),
			p('ppsh-41', 'S', { ...CR, cost: 'budget' }),
			p('iso-nightshade', 'A', { ...CR, cost: 'premium' }),
			p('vel-46', 'A', {
				...CR,
				verified: false,
				note: 'codmunity rates it Absolute Meta (#3), wzstats D on its PvE list, the guides B or C.'
			}),
			p('patriot-xmr', 'A', {
				...LR,
				verified: false,
				note: 'Only codmunity puts it on top (#2, 10.5 % pick rate); everyone else B.'
			}),
			p('type-73', 'A', { ...PVE, verified: false, note: 'Best LMG for AI on wzstats and Playhub, but C on codmunity.' }),
			p('kastov-762', 'A', LR)
		],
		classes: {
			'assault-rifles': [
				p('m4', 'S', { ...LR, cost: 'premium' }),
				p('han-86', 'S', {
					...LR,
					cost: 'budget',
					verified: false,
					note: 'Top tier on wzstats and every October guide, but only A (#14) on codmunity.'
				}),
				p('patriot-xmr', 'A', {
					...LR,
					verified: false,
					note: 'Only codmunity puts it on top (#2, 10.5 % pick rate); everyone else B.'
				}),
				p('kastov-762', 'A', LR),
				p('hyeon-burst', 'B', LR),
				p('cronen-squall', 'B', LR),
				p('oden', 'B', LR),
				p('axion', 'B', { ...LR, verified: false, note: 'codmunity rates it A, wzstats D on its PvE list.' }),
				p('cronen-osprey', 'B', { ...LR, verified: false, note: 'codmunity rates it A, wzstats D on its PvE list.' })
			],
			smgs: [
				p('ppsh-41', 'S', { ...CR, cost: 'budget' }),
				p('iso-nightshade', 'A', { ...CR, cost: 'premium' }),
				p('vel-46', 'A', {
					...CR,
					verified: false,
					note: 'codmunity rates it Absolute Meta (#3), wzstats D on its PvE list, the guides B or C.'
				}),
				p('x-58-nyx', 'B', CR),
				p('wz-55-striga', 'B', { ...CR, verified: false, note: 'Absolute Meta on codmunity only; the others B to D.' }),
				p('csg-35', 'C', CR)
			],
			shotguns: [
				p('rezi-12', 'A', CR),
				p('warlord', 'A', { ...CR, verified: false, note: 'games.gg calls it the best shotgun, Playhub only C.' }),
				p('jak-12', 'B', { ...CR, verified: false, note: 'New on 2 Dec: only codmunity has rated it yet (A).' })
			],
			lmgs: [
				p('type-73', 'A', { ...PVE, verified: false, note: 'Best LMG for AI on wzstats and Playhub, but C on codmunity.' }),
				p('finn-lmg', 'A', LR),
				p('apoc-338', 'C', LR)
			],
			'marksman-rifles': [p('oris-8-6', 'B', LR), p('mar-9', 'B', LR), p('mosin-nagant', 'C', SN)],
			'sniper-rifles': [
				p('kg-7-vulcan', 'A', { ...SN, cost: 'premium' }),
				p('signal-50', 'A', { ...SN, verified: false, note: 'Best sniper on Skycoach and A on wzstats, but C on codmunity.' }),
				p('astaroth-57', 'C', SN)
			],
			pistols: [
				p('krait-p68', 'C', SEC),
				p('50-gs', 'D', { role: 'Budget main', cost: 'budget' }),
				p('sang-9mm', 'D', SEC),
				p('mojave-357', 'D', SEC)
			]
		}
	}
};

export interface MetaList {
	/** 'overall' or a class id. */
	key: string;
	/** The class name, or null for the overall list. */
	className: string | null;
	/** The first META_TOP picks. */
	picks: MetaPick[];
}

/** The lists the page shows for one mode: overall first, then the classes in weapons.ts order. */
export function metaLists(mode: LoadoutMode): MetaList[] {
	const board = META_RANKS[mode];
	return [
		{ key: 'overall', className: null, picks: board.overall.slice(0, META_TOP) },
		...CLASSES.filter((c) => board.classes[c.id]?.length).map((c) => ({
			key: c.id,
			className: c.name,
			picks: board.classes[c.id].slice(0, META_TOP)
		}))
	];
}

/** The weapon's name, for the page (the data only holds ids). */
export const metaName = (id: string): string => WEAPON_BY_ID.get(id)?.name ?? id;
