/**
 * Abscars Madness' skill tree.
 *
 * History: 2026-11-23 three branches × 4; 2026-11-29 three straight chains of 32 skills, points from kills.
 *
 * 2026-11-30 (the user: "skill tree är jävligt tråkigt, bara raka vägen uppifrån och ner … 3 dashes, 2 dubbelhopp …
 * lista ut vilka saker som är för overpowered och separera dem … 2 eller 3 olika håll … hur kan jag bygga olika slags
 * gubbar"): a build tree instead of a shopping list.
 * - Basic movement (Double Jump, Dash, Dash Jump, Wall Jump) is learned in chapter 1: each comes with clearing a level
 *   (`BASIC_FROM`), so Chapter 2 (built around them, `CHAPTER_NEEDS`) opens once chapter 1 is beaten.
 * - Three paths = three kinds of operator: Rebirth Demon (air, speed, lands with a 360), Burgi Bulldozer (contact
 *   fighting, tough) and CDL Sweat (guns, gear, prone shots, slow motion). Each path has 3 tiers where you pick ONE of
 *   two, then a capstone that needs all three tiers.
 * - A cap: `MAX_PICKS` path picks (= one whole path + two tiers of another, never two capstones) and one Speedrunner
 *   pick. Points still come from kills; changing your mind is free (refund / swap in the Augment lab).
 * - The things that were too strong together are split up: extra air jumps vs air dashes, health vs damage cut, heal
 *   on takedowns vs burgers, headshot bonus vs ammo, and all the "never die" skills are a single Speedrunner pick.
 *
 * Ids are stored in saves (the picked node ids): never rename or reuse one. A node's id is the first effect it grants.
 * Pure: the engine reads the effect set (`effectsOf`), the page draws the tree.
 */
import { STORY_ON } from './story.ts';
export type SkillId =
	| 'double' | 'dash' | 'wall' | 'dashjump' | 'triple' | 'airdash' | 'flow' | 'stomp' | 'slidekick' | 'dashhit' | 'glide' | 'quake'
	| 'aim' | 'quickthrow' | 'frag' | 'knives' | 'mags' | 'cluster' | 'airace' | 'scav' | 'head' | 'exec'
	| 'skin' | 'burger' | 'marathon' | 'lungs' | 'breath' | 'starter' | 'regen' | 'armor' | 'skull' | 'wind'
	// 2026-11-30: the paths' own new moves
	| 'demon' | 'rebirth' | 'charge' | 'suplex' | 'dropshot' | 'focus';

export type PathId = 'demon' | 'dozer' | 'sweat';
export type Branch = 'basic' | PathId | 'speed';

/** one thing the engine can do (a movement move, a bonus, a new attack) */
export interface Skill {
	id: SkillId;
	name: string;
	what: string;
	/** key hint for actives */
	key?: string;
}

/** one pick in the tree; picking it gives the engine every effect in `grants` */
export interface SkillNode {
	id: SkillId;
	branch: PathId | 'speed';
	/** 1-3 = pick one of two, 4 = the capstone; Speedrunner picks have tier 0 */
	tier: 0 | 1 | 2 | 3 | 4;
	name: string;
	what: string;
	cost: number;
	grants: SkillId[];
	key?: string;
	/** true = a move that didn't exist before 2026-11-30 (the page shows a NEW tag) */
	fresh?: boolean;
}

export const SKILLS: Skill[] = [
	// basic movement (chapter 1 teaches it)
	{ id: 'double', name: 'Double Jump', what: 'A second jump in mid-air.', key: 'Jump twice' },
	{ id: 'dash', name: 'Dash', what: 'A quick burst sideways, on the ground or once in the air. Costs a little stamina.', key: 'C' },
	{ id: 'dashjump', name: 'Dash Jump', what: 'Jump out of a dash and keep its speed: a long jump.', key: 'C, then jump' },
	{ id: 'wall', name: 'Wall Jump', what: 'Kick off a wall. Not off the same wall twice in a row: bounce between two.', key: 'Jump on a wall' },
	// the effects behind the nodes
	{ id: 'triple', name: 'Triple Jump', what: 'A third jump in mid-air.' },
	{ id: 'airdash', name: 'Air Dash', what: 'Dash twice before you land, and dash again sooner.' },
	{ id: 'flow', name: 'Flow State', what: 'Different moves in one air chain add speed.' },
	{ id: 'stomp', name: 'Head Stomp', what: 'Land on a head: it hurts, bounces you and gives an air jump back.' },
	{ id: 'slidekick', name: 'Slide Kick', what: 'Slide into enemies to sweep their legs.' },
	{ id: 'dashhit', name: 'Dash Strike', what: 'Dash straight through enemies.' },
	{ id: 'glide', name: 'Holk Glide', what: 'Hold jump while falling to drift down.' },
	{ id: 'quake', name: 'Earthquake Slam', what: 'A ground slam twice as hard and wide that stuns.' },
	{ id: 'aim', name: 'Steady Aim', what: 'Bullets hit 20 % harder.' },
	{ id: 'quickthrow', name: 'Quick Throw', what: 'Thrown guns fly faster, hit harder and stun longer.' },
	{ id: 'frag', name: 'Frag Grenades', what: '3 grenades, refilled at every checkpoint.' },
	{ id: 'knives', name: 'Knife Belt', what: '2 more throwing knives.' },
	{ id: 'mags', name: 'Extended Mags', what: '50 % more ammo in every gun.' },
	{ id: 'cluster', name: 'Cluster Frags', what: 'Grenades burst into three small blasts as well.' },
	{ id: 'airace', name: 'Air Ace', what: 'Bullets fired in mid-air hit 25 % harder.' },
	{ id: 'scav', name: 'Scavenger', what: 'More cash and ammo from enemies.' },
	{ id: 'head', name: 'Headhunter', what: 'Headshots hit 2.5× and give a bullet back.' },
	{ id: 'exec', name: 'Executioner', what: 'Takedowns, knife kills and tackles heal 25.' },
	{ id: 'skin', name: 'Thick Plating', what: '+40 max health.' },
	{ id: 'burger', name: 'Burger Lover', what: 'Burgers heal twice as much.' },
	{ id: 'marathon', name: 'Marathon', what: '50 % more stamina.' },
	{ id: 'lungs', name: 'Holk Lungs', what: 'Holk Time lasts much longer.' },
	{ id: 'breath', name: 'Second Breath', what: 'Stamina comes back twice as fast.' },
	{ id: 'starter', name: 'Holk Starter', what: 'Start every level and respawn with Holk Time ready.' },
	{ id: 'regen', name: 'Self Repair', what: 'Heal slowly when you haven’t been hit for a while.' },
	{ id: 'armor', name: 'Ketchup Armor', what: 'Take 15 % less damage.' },
	{ id: 'skull', name: 'Thick Skull', what: 'Headshots on you count as body hits.' },
	{ id: 'wind', name: 'Second Wind', what: 'Once per checkpoint, a killing hit leaves you at 1 health.' },
	{ id: 'demon', name: 'Demon Landing', what: 'Every landing from a jump ends in a quick 360.' },
	{ id: 'rebirth', name: 'Rebirth', what: 'A kill in mid-air gives back an air jump and an air dash.' },
	{ id: 'charge', name: 'Shoulder Charge', what: 'Sprint into enemies to bowl them over; a sprint smashes barricades.' },
	{ id: 'suplex', name: 'Suplex Toss', what: 'USE by a stunned or knocked-down enemy hurls them into the others.' },
	{ id: 'dropshot', name: 'Drop Shot', what: 'Dive while crouching to drop flat on the spot; prone shots hit harder.' },
	{ id: 'focus', name: 'Sweat Focus', what: 'Headshots slow the world down for a moment.' }
];

export const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]));

/** chapter 1 teaches the basic movement: clearing these levels gives these moves */
export const BASIC_FROM: Readonly<Record<string, SkillId>> = { o1: 'double', o2: 'dash', o3: 'dashjump', o4: 'wall' };
/** every basic movement move (tests and the HQ, where you always have them) */
export const MOVE_TECH: SkillId[] = ['double', 'dash', 'wall', 'dashjump'];

export const NODES: SkillNode[] = [
	// ---- Rebirth Demon: up in the air, fast, fragile ----
	{ id: 'triple', branch: 'demon', tier: 1, cost: 2, name: 'Triple Jump', what: 'A third jump in mid-air. Some secret vents sit just out of reach without it…', grants: ['triple'], key: 'Jump three times' },
	{ id: 'airdash', branch: 'demon', tier: 1, cost: 2, name: 'Air Dash', what: 'Dash twice before you land, and dash again sooner.', grants: ['airdash'], key: 'C twice' },
	{ id: 'flow', branch: 'demon', tier: 2, cost: 3, name: 'Flow State', what: 'Chain different moves without landing (jump, dash, wall jump, slam): each adds 7 % speed, up to +28 %.', grants: ['flow'] },
	{ id: 'glide', branch: 'demon', tier: 2, cost: 3, name: 'Holk Glide', what: 'Out of jumps? Hold jump while falling to drift down slowly on a cloud of smoke.', grants: ['glide'], key: 'Hold jump' },
	{ id: 'stomp', branch: 'demon', tier: 3, cost: 4, name: 'Head Stomp', what: 'Land on an enemy’s head: it hurts them, bounces you up and gives back an air jump.', grants: ['stomp'] },
	{ id: 'airace', branch: 'demon', tier: 3, cost: 4, name: 'Air Ace', what: 'Bullets you fire in mid-air hit 25 % harder.', grants: ['airace'] },
	{ id: 'rebirth', branch: 'demon', tier: 4, cost: 6, name: 'Rebirth', what: 'Every kill in mid-air gives back an air jump and an air dash: never touch the floor.', grants: ['rebirth'], fresh: true },
	// ---- Burgi Bulldozer: straight into the crowd, hard to put down ----
	{ id: 'slidekick', branch: 'dozer', tier: 1, cost: 2, name: 'Slide Kick', what: 'Slide into enemies to sweep their legs: they fall over and get hurt.', grants: ['slidekick'], key: 'Slide into them' },
	{ id: 'dashhit', branch: 'dozer', tier: 1, cost: 2, name: 'Dash Strike', what: 'Dash straight through enemies: they get hit and knocked away.', grants: ['dashhit'], key: 'C into enemies' },
	{ id: 'charge', branch: 'dozer', tier: 2, cost: 3, name: 'Shoulder Charge', what: 'Sprint into enemies to bowl them over (and hurt them). A sprint through a barricade smashes it.', grants: ['charge'], key: 'Sprint into them', fresh: true },
	{ id: 'suplex', branch: 'dozer', tier: 2, cost: 3, name: 'Suplex Toss', what: 'Press USE next to a stunned or knocked-down enemy: you hurl them and they bowl the others over.', grants: ['suplex'], key: 'E by a dazed enemy', fresh: true },
	{ id: 'skin', branch: 'dozer', tier: 3, cost: 4, name: 'Ketchup Plating', what: '+40 max health and 15 % less damage.', grants: ['skin', 'armor'] },
	{ id: 'exec', branch: 'dozer', tier: 3, cost: 4, name: 'Burger Feast', what: 'Takedowns, knife kills and tackles heal 25, and burgers heal twice as much.', grants: ['exec', 'burger'] },
	{ id: 'quake', branch: 'dozer', tier: 4, cost: 6, name: 'Earthquake Slam', what: 'Your ground slam hits twice as hard, twice as wide and stuns.', grants: ['quake'], key: 'S in the air' },
	// ---- CDL Sweat: guns, gear, prone shots, slow motion ----
	{ id: 'aim', branch: 'sweat', tier: 1, cost: 2, name: 'Steady Aim', what: 'Your bullets hit 20 % harder.', grants: ['aim'] },
	{ id: 'dropshot', branch: 'sweat', tier: 1, cost: 2, name: 'Drop Shot', what: 'Dive while crouching: you drop flat on the spot and stay down while you hold ▼. Shots lying flat hit 30 % harder and dead straight.', grants: ['dropshot'], key: '▼ + Z', fresh: true },
	{ id: 'frag', branch: 'sweat', tier: 2, cost: 3, name: 'Cluster Frags', what: '3 grenades, refilled at every checkpoint; each bursts into three small blasts as well.', grants: ['frag', 'cluster'], key: 'G' },
	{ id: 'knives', branch: 'sweat', tier: 2, cost: 3, name: 'Knife Belt', what: '2 more throwing knives, and thrown guns fly faster, hit harder and stun longer.', grants: ['knives', 'quickthrow'], key: 'F / Q' },
	{ id: 'head', branch: 'sweat', tier: 3, cost: 4, name: 'Headhunter', what: 'Headshots hit 2.5× and give a bullet back.', grants: ['head'] },
	{ id: 'mags', branch: 'sweat', tier: 3, cost: 4, name: 'Deep Pockets', what: '50 % more ammo in every gun, enemies drop 30 % more cash and their guns more ammo.', grants: ['mags', 'scav'] },
	{ id: 'focus', branch: 'sweat', tier: 4, cost: 6, name: 'Sweat Focus', what: 'Every headshot slows the world down for a moment, and a dive’s slow motion goes deeper and lasts until you hit the floor.', grants: ['focus'], fresh: true },
	// ---- Speedrunner: one pick, whatever path ----
	{ id: 'marathon', branch: 'speed', tier: 0, cost: 3, name: 'Marathon', what: '50 % more stamina for sprints, slides, dashes and dives.', grants: ['marathon'] },
	{ id: 'breath', branch: 'speed', tier: 0, cost: 3, name: 'Second Breath', what: 'Stamina comes back twice as fast.', grants: ['breath'] },
	{ id: 'starter', branch: 'speed', tier: 0, cost: 3, name: 'Holk Stash', what: 'Start every level and respawn with Holk Time ready, and it lasts much longer.', grants: ['starter', 'lungs'] },
	{ id: 'regen', branch: 'speed', tier: 0, cost: 3, name: 'Self Repair', what: 'Heal slowly when you haven’t been hit for a few seconds.', grants: ['regen'] },
	{ id: 'skull', branch: 'speed', tier: 0, cost: 3, name: 'Thick Skull', what: 'Headshots on you only count as body hits.', grants: ['skull'] },
	{ id: 'wind', branch: 'speed', tier: 0, cost: 3, name: 'Second Wind', what: 'Once per checkpoint, a killing hit leaves you at 1 health.', grants: ['wind'] }
];

export const NODE_BY_ID = new Map(NODES.map((n) => [n.id, n]));

export const PATHS = [
	{ id: 'demon', name: 'Rebirth Demon', colour: '#4ad8ff', tag: 'Air, speed, style', trait: 'Lands every jump with a quick 360' },
	{ id: 'dozer', name: 'Burgi Bulldozer', colour: '#ff7a2a', tag: 'Into the crowd, hard to drop', trait: 'Takes hits, deals them up close' },
	{ id: 'sweat', name: 'CDL Sweat', colour: '#c48cff', tag: 'Guns, gear, prone shots', trait: 'Slow motion and headshots' }
] as const;
export const SPEEDRUNNER = { id: 'speed', name: 'Speedrunner', colour: '#9dff2e', tag: 'One pick, any path' } as const;

/** path picks you may hold at once (one whole path = 4, so two capstones never fit) */
export const MAX_PICKS = 6;
/** Speedrunner picks you may hold */
export const MAX_SPEED = 1;
/** bump when the tree's rules change so much that old picks must be chosen again (MayhemPage refunds them once) */
export const TREE_VERSION = 2;

/** the movement a chapter's levels are built around: its first level stays shut until you have them */
export const CHAPTER_NEEDS: Record<number, SkillId[]> = { 2: ['double', 'dash', 'wall'], 3: ['double', 'dash', 'wall'] };

/*
 * Points come from kills, one per KILLS_PER_POINT enemies killed in campaign / bonus levels (replays count, the
 * Simulation room doesn't). The biggest build costs MAX_BUILD_COST points (~115 kills), so it's done in chapter 2.
 * MADNESS_RESET: bump it to wipe every device's levels + skills once (the old save is backed up first).
 */
export const KILLS_PER_POINT = 5;
export const MADNESS_RESET = 1;
export const pointsFromKills = (kills: number) => Math.floor(Math.max(0, kills) / KILLS_PER_POINT);
/** kills still needed for the next point */
export const killsToNext = (kills: number) => KILLS_PER_POINT - (Math.max(0, Math.floor(kills)) % KILLS_PER_POINT);

export const skillCost = (ids: Iterable<SkillId>) => [...ids].reduce((n, id) => n + (NODE_BY_ID.get(id)?.cost ?? 0), 0);

/** the dearest build the rules allow: a whole path + tiers 1-2 of another (the next tier needs both) + a Speedrunner pick */
export const MAX_BUILD_COST = (() => {
	const tier = (t: number) => Math.max(...NODES.filter((n) => n.tier === t).map((n) => n.cost));
	const whole = tier(1) + tier(2) + tier(3) + tier(4);
	return whole + tier(1) + tier(2) + Math.max(...NODES.filter((n) => n.branch === 'speed').map((n) => n.cost));
})();

const pathPicks = (picks: SkillId[]) => picks.filter((id) => NODE_BY_ID.get(id)?.branch !== 'speed' && NODE_BY_ID.has(id)).length;
const tierOf = (picks: SkillId[], branch: string, tier: number) => picks.find((id) => { const n = NODE_BY_ID.get(id); return n && n.branch === branch && n.tier === tier; });
/** the other node a pick would replace (the other option of the same tier, or the Speedrunner pick you have) */
export function siblingOf(id: SkillId, picks: SkillId[]): SkillId | undefined {
	const n = NODE_BY_ID.get(id);
	if (!n) return undefined;
	const s = tierOf(picks, n.branch, n.tier);
	return s && s !== id ? s : undefined;
}

export type PickState = 'owned' | 'ok' | 'swap' | 'locked' | 'full' | 'poor';

/** Can this node be picked now? 'swap' = yes, in place of the other option of its tier. */
export function canPick(id: SkillId, picks: SkillId[], free: number): PickState {
	const n = NODE_BY_ID.get(id);
	if (!n) return 'locked';
	if (picks.includes(id)) return 'owned';
	if (n.tier > 1) for (let t = 1; t < n.tier; t++) if (!tierOf(picks, n.branch, t)) return 'locked';
	const sib = siblingOf(id, picks);
	if (!sib && n.branch !== 'speed' && pathPicks(picks) >= MAX_PICKS) return 'full';
	const refund = sib ? (NODE_BY_ID.get(sib)?.cost ?? 0) : 0;
	if (n.cost > free + refund) return 'poor';
	return sib ? 'swap' : 'ok';
}

/** Pick a node (replacing the other option of its tier). Picks above a swapped tier stay: the chain is still whole. */
export function pick(id: SkillId, picks: SkillId[], free: number): SkillId[] {
	const st = canPick(id, picks, free);
	if (st !== 'ok' && st !== 'swap') return picks;
	const sib = siblingOf(id, picks);
	return [...picks.filter((x) => x !== sib), id];
}

/** Take a pick back (and everything above it in its path, which needed it). */
export function unpick(id: SkillId, picks: SkillId[]): SkillId[] {
	const n = NODE_BY_ID.get(id);
	if (!n || !picks.includes(id)) return picks;
	if (n.branch === 'speed') return picks.filter((x) => x !== id);
	return picks.filter((x) => {
		const m = NODE_BY_ID.get(x);
		return x !== id && !(m && m.branch === n.branch && m.tier > n.tier);
	});
}

/** Taking skills back costs a little looted cash (user, 2026-11-30): $100 a skill taken back or swapped out,
    never more than $300 at once (so "Refund all" tops out there). Picking new skills stays free. */
export const RESPEC_EACH = 100;
export const RESPEC_MAX = 300;
/** what going from `prev` to `next` costs: one fee per skill that drops out, capped */
export function respecFee(prev: SkillId[], next: SkillId[]): number {
	const gone = prev.filter((id) => !next.includes(id)).length;
	return Math.min(gone * RESPEC_EACH, RESPEC_MAX);
}

/** Keep only known picks that obey the rules, in order (one per tier, whole chains, the caps). */
export function cleanPicks(list: unknown): SkillId[] {
	if (!Array.isArray(list)) return [];
	const want = new Set(list.filter((x): x is SkillId => typeof x === 'string' && NODE_BY_ID.has(x as SkillId)));
	const ok: SkillId[] = [];
	for (const n of [...NODES].sort((a, b) => a.tier - b.tier)) {
		if (!want.has(n.id)) continue;
		if (tierOf(ok, n.branch, n.tier)) continue;
		if (n.tier > 1 && !tierOf(ok, n.branch, n.tier - 1)) continue;
		if (n.branch === 'speed' ? ok.some((x) => NODE_BY_ID.get(x)?.branch === 'speed') : pathPicks(ok) >= MAX_PICKS) continue;
		ok.push(n.id);
	}
	return ok;
}
/** old name, kept for callers */
export const cleanSkills = cleanPicks;

/** the basic movement the cleared levels have taught */
export const basicFrom = (done: Record<string, { clear?: unknown } | undefined> | null | undefined, story = STORY_ON): SkillId[] =>
	story ? Object.entries(BASIC_FROM).filter(([lvl]) => done?.[lvl]?.clear).map(([, id]) => id) : Object.values(BASIC_FROM);

/** the path a set of picks leans on most (null = none yet) */
export function mainPath(picks: SkillId[]): PathId | null {
	let best: PathId | null = null, most = 0;
	for (const p of PATHS) {
		const n = picks.filter((id) => NODE_BY_ID.get(id)?.branch === p.id).length;
		if (n > most) (best = p.id), (most = n);
	}
	return best;
}

/** everything the engine should be able to do: the taught basics + every effect the picks grant + path traits */
export function effectsOf(picks: SkillId[], done?: Record<string, { clear?: unknown } | undefined> | null, story = STORY_ON): SkillId[] {
	const out = new Set<SkillId>(basicFrom(done, story));
	for (const id of cleanPicks(picks)) for (const g of NODE_BY_ID.get(id)!.grants) out.add(g);
	if (cleanPicks(picks).some((id) => NODE_BY_ID.get(id)?.branch === 'demon')) out.add('demon');
	return [...out];
}

/** the skills a chapter still needs (empty = open as far as skills go) */
export const chapterMissing = (chapter: number, have: Set<SkillId>) => (CHAPTER_NEEDS[chapter] ?? []).filter((id) => !have.has(id));
