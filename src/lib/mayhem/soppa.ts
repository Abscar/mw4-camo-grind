/*
 * Soppatorsk på motorvägen (2026-12-08, Idébank Storytime, a true Henjaby story: a mate ran out of diesel on the
 * motorway; Abscar was on his way with a can of diesel, but before he got there someone drove into the mate's car where
 * it stood on the hard shoulder). The first trip sidequest:
 * - while it is open, the mate's car stands on the hard shoulder with its hazards on, on every trip (`mateFor`);
 * - the navigator shows the missed call; drive to Macken (trips.ts PLACES 'macken') and grab a can of diesel ('can');
 * - from Macken (or later from home) drive to him (`rescuePlan`, carRun.ts "THE MATE"): stop on the hard shoulder just
 *   behind his car within SOPPA_T seconds of road time = 'saved' (cash); too slow and someone ploughs into it = 'late';
 * - after a late one his car stays on the hard shoulder as a smoking wreck, on every trip (`mateFor`).
 * The stage is STORED in the trips save (trips.ts TripSave.soppa): never rename a stage.
 * Pure (tests: scripts/madness-soppa.test.js).
 */
import { RESCUE_T, type MatePlan, type TripPlan } from './carRun.ts';

/** undefined = the call is waiting · can = you have the diesel · saved / late = done (once) */
export type SoppaStage = 'can' | 'saved' | 'late';
const STAGES: readonly SoppaStage[] = ['can', 'saved', 'late'];
export const cleanStage = (v: unknown): SoppaStage | undefined => (STAGES.includes(v as SoppaStage) ? (v as SoppaStage) : undefined);

/** the quest is still going (Macken is on the navigator, his car on the road with its hazards on) */
export const soppaOpen = (s: SoppaStage | undefined) => s === undefined || s === 'can';

/** where his car stands on an ordinary trip (road units from the start; before any exit's lane opens, also a free
 *  drive's first one) */
export const MATE_PASS_AT = 380;
/** the drive to him: his car this far down the road (about 22 s at cruising speed), and the road time you have before
 *  someone hits it (carRun.ts RESCUE_T) */
export const SOPPA_AT = 1900;
export const SOPPA_T = RESCUE_T;
/** what he pays you for the diesel and the trouble */
export const SOPPA_PAY = 250;

/** his car on an ordinary trip: hazards on while the quest is open, a wreck after a late one, nothing after a save */
export function mateFor(s: SoppaStage | undefined): MatePlan | undefined {
	if (soppaOpen(s)) return { at: MATE_PASS_AT };
	if (s === 'late') return { at: MATE_PASS_AT, wreck: true };
	return undefined;
}

/** the place id the drive to him uses (never stored: it isn't in PLACES) */
export const POLAREN_ID = 'polaren';
// (no police on the way: the clock is the chase, and their banners would cover his)
export const rescuePlan = (): TripPlan => ({ place: POLAREN_ID, name: 'Polaren', police: 'never', mate: { at: SOPPA_AT, rescue: true } });

/** the words (game text is English with Abscar's own slang, like the rest of Madness) */
export const SOPPA_TEXT = {
	title: 'Soppatorsk!',
	call: 'Missed call from Polaren: “Brollan… out of diesel on the motorway. Hazards on. Bring a can, quick, before someone ploughs into me.”',
	canCall: 'You have the diesel. Polaren is on the hard shoulder, hazards on. Get there before someone hits his car.',
	toMacken: 'Drive to Macken',
	toHim: 'Drive to Polaren',
	buy: 'Grab a can of diesel',
	bought: 'A full can of diesel in the boot. It sloshes. Polaren is waiting.',
	hasCan: 'Got the diesel. Now get to Polaren.',
	savedTitle: 'Diesel delivered',
	saved: (n: number) => `Polaren pours it in and the engine coughs back to life. “Säg till dom, brollan.” He gives you $${n}.`,
	lateTitle: 'Too late',
	late: 'Somebody drove straight into his car. Polaren is fine, the car is not. Kaka.',
	wreckNote: 'His car stays on the hard shoulder. A small reminder for those who know.'
} as const;
