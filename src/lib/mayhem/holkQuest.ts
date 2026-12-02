/**
 * Abscars Madness: Operation Holk, a hidden side quest in the HQ (2026-11-29, the user: "en liten hashbit i en
 * zipbag som ligger gömd någonstans i headquarters", find it → a cutscene starts the side quest, it goes step by step
 * through what we need to put a holk together (buy papers, buy cigs, …), and when it's finally rolled and we light
 * it, the whole site is invaded by police).
 * Pure: no DOM. MadnessHQ.svelte runs it, holkQuestArt.ts draws the props, holkRaid.ts is the police finale,
 * scripts/holk-quest.test.js tests it. Progress per device under QUEST_KEY (a number = the step you're on).
 */
import { FLOORS, ROOM_BY_ID, type RoomId } from './hq.ts';

export const QUEST_KEY = 'mw4-camo-grind:holk-quest';

/** what a step needs you to do: walk up and press use, or press use a few times (rolling) */
export type StepId = 'bag' | 'papers' | 'cigs' | 'crutch' | 'lighter' | 'roll' | 'light';

export interface Step {
	id: StepId;
	room: RoomId;
	/** where to stand: x, the floor and the feet height (the bag lies up on the Workshop's tool loft) */
	x: number;
	floor: 0 | 1;
	y: number;
	/** who is there (a squad op id, drawn next to the prop) */
	who: string | null;
	/** how many presses it takes (rolling); 1 for the rest */
	taps: number;
	/** the list line, the use prompt, and what is said when it's done */
	todo: string;
	prompt: string;
	done: { who: string; line: string };
}

const F0 = FLOORS[0];
const F1 = FLOORS[1];

/**
 * The steps in order. Spots keep clear of the stations (NEAR 46), the ladders (hq.ts LADDERS) and the squad mates'
 * bunks (MATE_SPOTS in hqWorkshopArt.ts). The bag is the only one with no marker: you have to find it.
 */
export const STEPS: Step[] = [
	{
		id: 'bag',
		room: 'workshop',
		// on the painted tool loft, next to the small crate (2026-12-01)
		x: 1864,
		floor: 0,
		y: 162,
		who: null,
		taps: 1,
		todo: 'Find something in the HQ',
		prompt: 'Pick it up',
		done: { who: 'Abscar', line: 'Hold up. A zipbag?' }
	},
	{
		id: 'papers',
		room: 'armory',
		x: 330,
		floor: 1,
		y: F1,
		who: 'jeeven',
		taps: 1,
		todo: 'Buy long papers from Da Jeeven (Armory)',
		prompt: 'Buy long papers',
		done: { who: 'Da Jeeven', line: 'Long papers. Normal price 20. Squad price 25.' }
	},
	{
		id: 'cigs',
		room: 'sim',
		x: 1790,
		floor: 1,
		y: F1,
		who: 'ingman',
		taps: 1,
		todo: 'Buy a pack of cigs from the machine (Simulation room)',
		prompt: 'Buy cigs',
		done: { who: 'Ingman', line: 'Machine only has menthol. Take it or leave it.' }
	},
	{
		id: 'crutch',
		room: 'war',
		x: 524,
		floor: 0,
		y: F0,
		who: 'lars',
		taps: 1,
		todo: 'Tear a crutch off a pizza box (War room)',
		prompt: 'Tear off a crutch',
		done: { who: 'Drängen Lars Åke', line: 'Not the greasy lid! …Fine. The greasy lid.' }
	},
	{
		id: 'lighter',
		room: 'gym',
		x: 2500,
		floor: 1,
		y: F1,
		who: 'aw',
		taps: 1,
		todo: 'Borrow a lighter from AW (Braddah Club)',
		prompt: 'Borrow the lighter',
		done: { who: 'AW', line: 'My lucky lighter. I want it back. I never get it back.' }
	},
	{
		id: 'roll',
		room: 'workshop',
		x: 1530,
		floor: 0,
		y: F0,
		who: 'phillestar',
		taps: 6,
		todo: 'Roll it together at the workbench (Workshop)',
		prompt: 'Roll it',
		done: { who: 'Phillestar', line: 'Now THAT is a holk. Frame it. Actually, don’t.' }
	},
	{
		id: 'light',
		room: 'heli',
		x: 1240, // (2026-12-02: was 1356, where you deploy now; under the landing platform, in front of the big screen)
		floor: 0,
		y: F0,
		who: null,
		taps: 1,
		todo: 'Light it up on the helipad',
		prompt: 'Light the holk',
		done: { who: 'Abscar', line: 'Finally. Peace and qui—' }
	}
];

/** the cutscene when the bag is found: who says what, one line per tap */
export const INTRO: { who: string; op: string; line: string }[] = [
	{ who: 'Abscar', op: 'abscar', line: 'Hold up. A zipbag, hidden up on the tool loft?' },
	{ who: 'Abscar', op: 'abscar', line: '…There’s a little hash bit in it.' },
	{ who: 'Phillestar', op: 'phillestar', line: 'Bro. We’ve got everything we need.' },
	{ who: 'Phillestar', op: 'phillestar', line: 'Except, you know. Everything else.' },
	{ who: 'Drängen Lars Åke', op: 'lars', line: 'Papers. Cigs. A crutch. A lighter. I’ve made a list.' },
	{ who: 'Da Jeeven', op: 'jeeven', line: 'I sell papers. Totally legit papers. From my jacket.' },
	{ who: 'Abscar', op: 'abscar', line: 'Squad. New mission. Operation Holk.' }
];

export const HOLK_TEXT = {
	kicker: 'SIDE QUEST',
	title: 'Operation Holk',
	next: 'Next',
	skip: 'Skip',
	start: 'Let’s go',
	tapHint: 'Tap, E or Enter for the next line',
	list: 'Shopping list',
	rolled: (n: number, of: number) => `${n} / ${of}`,
	sirens: 'POLICE! NOBODY MOVE!'
};

/** the step you're on (0 … STEPS.length; STEPS.length = done, the raid is on) */
export function parseStep(raw: string | null): number {
	const n = Number(raw);
	return Number.isInteger(n) && n >= 0 && n < STEPS.length ? n : 0;
}

/** standing close enough to a step's spot to use it */
export function nearStep(s: Step, p: { x: number; y: number; onGround: boolean; climbing: number | null }): boolean {
	return p.onGround && p.climbing === null && Math.abs(p.y - s.y) < 3 && Math.abs(p.x - s.x) < (s.id === 'bag' ? 34 : 40);
}

/** the room a step is in (for the list) */
export const stepRoom = (s: Step) => ROOM_BY_ID.get(s.room)!;
