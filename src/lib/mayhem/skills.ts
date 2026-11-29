/**
 * Abscars Madness' skill tree (2026-11-23, the user: "skilltree med olika coola abilities man kan låsa upp").
 * Three branches; each skill needs the one before it in its branch. Points come from the levels (levels.ts:
 * 2 for the first clear, +1 for killing everyone, +1 for no deaths), so the total is worked out, never stored.
 *
 * 2026-11-29 (the user: "restrictions och mer flow på movement tech … så att man inte låser upp skill trees
 * alldeles för fort … 20 steg till … bonusbanorna ska kräva trippelhopp"): 32 skills (was 12) costing 82 of the 88
 * points the campaign can give, so a full tree needs nearly every medal. Movement tech is earned now: you start
 * with one jump, a wall slide and the ground slam; Double Jump, Dash and Wall Jump come first in the Movement
 * branch (Chapter 2 needs all three, `CHAPTER_NEEDS`), and Triple Jump is what the secret vents need.
 * Ids are stored in saves: never rename or reuse one. Pure: the engine reads the unlocked set, the page draws it.
 */
export type SkillId =
	| 'double' | 'dash' | 'wall' | 'dashjump' | 'triple' | 'airdash' | 'flow' | 'stomp' | 'slidekick' | 'dashhit' | 'glide' | 'quake'
	| 'aim' | 'quickthrow' | 'frag' | 'knives' | 'mags' | 'cluster' | 'airace' | 'scav' | 'head' | 'exec'
	| 'skin' | 'burger' | 'marathon' | 'lungs' | 'breath' | 'starter' | 'regen' | 'armor' | 'skull' | 'wind';

export interface Skill {
	id: SkillId;
	branch: 'move' | 'gun' | 'holk';
	name: string;
	what: string;
	cost: number;
	/** the skill that has to be unlocked first */
	needs: SkillId | null;
	/** key hint for actives */
	key?: string;
}

const chain = (branch: Skill['branch'], list: Omit<Skill, 'branch' | 'needs'>[]): Skill[] =>
	list.map((s, i) => ({ ...s, branch, needs: i ? list[i - 1].id : null }));

export const SKILLS: Skill[] = [
	...chain('move', [
		{ id: 'double', name: 'Double Jump', what: 'A second jump in mid-air.', cost: 1, key: 'Jump twice' },
		{ id: 'dash', name: 'Dash', what: 'A quick burst sideways, on the ground or once in the air. Costs a little stamina.', cost: 1, key: 'C' },
		{ id: 'wall', name: 'Wall Jump', what: 'Kick off a wall. You can’t kick off the same wall twice in a row: bounce between two.', cost: 2, key: 'Jump on a wall' },
		{ id: 'dashjump', name: 'Dash Jump', what: 'Jump out of a dash and keep its speed: a long jump. Without it, a jump just cuts the dash short.', cost: 2, key: 'C, then jump' },
		{ id: 'triple', name: 'Triple Jump', what: 'A third jump in mid-air. Some secret vents sit just out of reach without it…', cost: 3, key: 'Jump three times' },
		{ id: 'airdash', name: 'Air Dash', what: 'Dash twice before you land, and dash again sooner.', cost: 3, key: 'C' },
		{ id: 'flow', name: 'Flow State', what: 'Chain different moves without landing (jump, dash, wall jump, slam): each one adds 7 % speed, up to +28 %. Land and jump at once to keep it.', cost: 3 },
		{ id: 'stomp', name: 'Head Stomp', what: 'Land on an enemy’s head: it hurts them, bounces you up and gives back an air jump.', cost: 3 },
		{ id: 'slidekick', name: 'Slide Kick', what: 'Slide into enemies to sweep their legs: they fall over and get hurt.', cost: 3, key: 'Slide into them' },
		{ id: 'dashhit', name: 'Dash Strike', what: 'Dash straight through enemies: they get hit and knocked away.', cost: 3, key: 'C into enemies' },
		{ id: 'glide', name: 'Holk Glide', what: 'Out of jumps? Hold jump while falling to drift down slowly on a cloud of smoke.', cost: 3, key: 'Hold jump' },
		{ id: 'quake', name: 'Earthquake Slam', what: 'Your ground slam hits twice as hard, twice as wide and stuns.', cost: 4, key: 'S in the air' }
	]),
	...chain('gun', [
		{ id: 'aim', name: 'Steady Aim', what: 'Your bullets hit 20 % harder.', cost: 1 },
		{ id: 'quickthrow', name: 'Quick Throw', what: 'Thrown guns fly faster, hit harder and stun longer.', cost: 2, key: 'Q' },
		{ id: 'frag', name: 'Frag Grenades', what: '3 grenades, refilled at every checkpoint.', cost: 2, key: 'G' },
		{ id: 'knives', name: 'Knife Belt', what: 'Start with 2 more throwing knives and carry 2 more.', cost: 2, key: 'F' },
		{ id: 'mags', name: 'Extended Mags', what: '50 % more ammo in every gun you pick up.', cost: 3 },
		{ id: 'cluster', name: 'Cluster Frags', what: 'Your grenades burst into three small blasts as well.', cost: 3 },
		{ id: 'airace', name: 'Air Ace', what: 'Bullets you fire in mid-air hit 25 % harder.', cost: 3 },
		{ id: 'scav', name: 'Scavenger', what: 'Enemies drop 30 % more cash, and their guns more ammo.', cost: 3 },
		{ id: 'head', name: 'Headhunter', what: 'Headshots hit 2.5× and give a bullet back.', cost: 3 },
		{ id: 'exec', name: 'Executioner', what: 'Takedowns, knife kills and tackles heal you 25.', cost: 3 }
	]),
	...chain('holk', [
		{ id: 'skin', name: 'Thick Plating', what: '+40 max health.', cost: 1 },
		{ id: 'burger', name: 'Burger Lover', what: 'Burgers heal twice as much.', cost: 2 },
		{ id: 'marathon', name: 'Marathon', what: '50 % more stamina for sprints, slides, dashes and dives.', cost: 2 },
		{ id: 'lungs', name: 'Holk Lungs', what: 'Holk Time lasts much longer.', cost: 2 },
		{ id: 'breath', name: 'Second Breath', what: 'Stamina comes back twice as fast.', cost: 3 },
		{ id: 'starter', name: 'Holk Starter', what: 'Start every level (and every respawn) with Holk Time ready.', cost: 3 },
		{ id: 'regen', name: 'Self Repair', what: 'Heal slowly when you haven’t been hit for a few seconds.', cost: 3 },
		{ id: 'armor', name: 'Ketchup Armor', what: 'Take 15 % less damage.', cost: 3 },
		{ id: 'skull', name: 'Thick Skull', what: 'Headshots on you only count as body hits.', cost: 3 },
		{ id: 'wind', name: 'Second Wind', what: 'Once per checkpoint, a killing hit leaves you at 1 health.', cost: 4 }
	])
];

export const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
export const BRANCHES = [
	{ id: 'move', name: 'Movement', colour: '#4ad8ff' },
	{ id: 'gun', name: 'Firepower', colour: '#ff7a2a' },
	{ id: 'holk', name: 'Holk & Body', colour: '#9dff2e' }
] as const;

/** the movement a chapter's levels are built around: its first level stays shut until you have them */
export const CHAPTER_NEEDS: Record<number, SkillId[]> = { 2: ['double', 'dash', 'wall'], 3: ['double', 'dash', 'wall'] };
/** every skill that unlocks a movement move (handy for tests and the HQ, where you always have them) */
export const MOVE_TECH: SkillId[] = ['double', 'dash', 'wall', 'dashjump'];

/*
 * 2026-11-29 (the user: "sänk antalet skill points man låser upp per bana … jag hade låst upp alltihop på 5-6 banor"
 * then "skill points är baserade på antal kills istället för hur man klarar banan"): points come from kills now,
 * one per KILLS_PER_POINT enemies killed in campaign / bonus levels (replays count, the Simulation room doesn't).
 * The campaign has ~165 enemies, so a full tree (82 points = 410 kills) takes a few runs through it.
 * MADNESS_RESET: bump it to wipe every device's levels + skills once (the old save is backed up first).
 */
export const KILLS_PER_POINT = 5;
export const MADNESS_RESET = 1;
export const pointsFromKills = (kills: number) => Math.floor(Math.max(0, kills) / KILLS_PER_POINT);
/** kills still needed for the next point */
export const killsToNext = (kills: number) => KILLS_PER_POINT - (Math.max(0, Math.floor(kills)) % KILLS_PER_POINT);

export const skillCost = (ids: Iterable<SkillId>) => [...ids].reduce((n, id) => n + (SKILL_BY_ID.get(id)?.cost ?? 0), 0);
/** what the whole tree costs */
export const TREE_COST = skillCost(SKILLS.map((s) => s.id));

/** Can this skill be bought now? */
export function canBuy(id: SkillId, have: Set<SkillId>, free: number): 'ok' | 'owned' | 'locked' | 'poor' {
	const s = SKILL_BY_ID.get(id);
	if (!s) return 'locked';
	if (have.has(id)) return 'owned';
	if (s.needs && !have.has(s.needs)) return 'locked';
	return s.cost <= free ? 'ok' : 'poor';
}

/** the skills a chapter still needs (empty = open as far as skills go) */
export const chapterMissing = (chapter: number, have: Set<SkillId>) => (CHAPTER_NEEDS[chapter] ?? []).filter((id) => !have.has(id));

/** Keep only known skills whose chain is complete (a saved list from an older page stays valid; a skill whose
 *  chain grew a new step before it is dropped, and its points come back to spend). */
export function cleanSkills(list: unknown): SkillId[] {
	if (!Array.isArray(list)) return [];
	const set = new Set(list.filter((x): x is SkillId => typeof x === 'string' && SKILL_BY_ID.has(x as SkillId)));
	const ok: SkillId[] = [];
	for (const s of SKILLS) if (set.has(s.id) && (!s.needs || ok.includes(s.needs))) ok.push(s.id);
	return ok;
}
