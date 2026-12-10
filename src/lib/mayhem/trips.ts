/**
 * Abscars Madness: where you can drive (2026-12-02, the user: "man ska kunna ta nån av sina bilar, åka ut från HQ:n
 * … man hoppar in i sin bil, går in i sin gps/navigator väljer location. Tex Skeddbar. Man kör ut ur garaget och kör
 * på motorvägen, navigatorn säger åt dig när du ska svänga av").
 *
 * The car in your own garage (HQ station 'drive') opens the navigator (MadnessNavigator.svelte): pick a place and
 * the highway (carRun.ts "A TRIP") takes you there (MadnessTrip.svelte); the place greets you with its painted
 * picture (tripPics.ts) and you drive home the same way. A place you have driven to once can be reached at once from
 * then on (fast travel), so the drive never becomes a chore.
 *
 * Pure (tests: scripts/madness-trip.test.js). Place ids are STORED (the visited list): never rename one.
 * A new place = a row in PLACES + its arrival picture `assets/mayhem/trip/<id>.webp` (GPT) + what you do there.
 */
import type { TripPlan } from './carRun.ts';
import { cleanStage, mateFor, POLAREN_ID, rescuePlan, soppaOpen, type SoppaStage } from './soppa.ts';

export interface Place {
	/** stored: never rename */
	id: string;
	/** on the navigator, the road signs and the arrival card */
	name: string;
	/** one line under the name on the navigator */
	blurb: string;
	/** how far the navigator says it is (only words: every trip is the same short drive) */
	km: number;
	/** what the place says when you get there */
	hello: string;
	/** nothing to do there yet: the arrival card says so plainly */
	soon?: boolean;
	/** you can step inside (Skeddbar: the bar with Abscar's Fortune, MadnessSkeddbar.svelte) */
	inside?: boolean;
	/** a hidden spot: only found by taking its exit on a free drive (carRun FREE_SPOTS); on the navigator once found */
	hidden?: boolean;
	/** its exit leaves the motorway on the LEFT (2026-12-04, the stash: "att man kanske svänger vänster av istället för höger") */
	left?: boolean;
}

/** home: where every trip starts and the way back ends (never listed on the navigator while you are there) */
export const HOME: Place = { id: 'hq', name: 'HQ', blurb: 'Home. The old factory in the industrial park.', km: 0, hello: 'Home again.' };

export const PLACES: readonly Place[] = [
	{
		id: 'skeddbar',
		name: 'Skeddbar',
		blurb: 'The squad’s bar. Green neon, cold ones, bad decisions.',
		km: 4.2,
		hello: 'The neon is on and Abscar’s Fortune is warm.',
		inside: true
	},
	// (2026-12-04, the user: "då kommer man till ett "smokespot" eller "stash" sålänge tills vi har fler destinationer")
	{
		id: 'smokespot',
		name: 'Smokespot',
		blurb: 'A gravel turn-out above the city. A bench, a view, a holk.',
		km: 6.8,
		hello: 'The whole city glitters below. Nobody comes up here.',
		soon: true,
		hidden: true
	},
	{
		id: 'stash',
		// (2026-12-10 the Stash House, the user: "detta blir stash houset": the same red cottage, now on the navigator from
		// the start (no longer hidden; a free drive still finds its exit too), the car painted out of its main picture)
		name: 'Stash House',
		// (2026-12-04 moved: the red cottage by the lake, the user's own pictures; its exit is on the left)
		blurb: 'A red cottage above the lake. The lamp is on. Don’t ask.',
		km: 5.1,
		hello: 'The sun sinks into the lake. The lamp by the door is on. Knock twice.',
		soon: true,
		left: true
	},
	// (2026-12-08, Soppatorsk (soppa.ts): the petrol station where you grab the diesel; on the navigator while the quest
	// is going)
	{
		id: 'macken',
		name: 'Macken',
		blurb: 'The petrol station by the motorway. Diesel, snus and a sad hot dog.',
		km: 2.6,
		hello: 'The pumps hum under the flickering canopy. One hot dog has been turning since noon.'
	}
];
/** the drive to the mate with the diesel (soppa.ts): not a place you can pick, never stored */
export const POLAREN: Place = { id: POLAREN_ID, name: 'Polaren', blurb: 'On the hard shoulder with his hazards on.', km: 3.4, hello: '' };

/** "Just go for a drive" (2026-12-04): no destination, never stored; the exits it finds lead to the hidden spots */
export const CRUISE: Place = { id: 'cruise', name: 'Just driving', blurb: 'No route. Just you, the night and the highway.', km: 0, hello: '' };
export const cruisePlan = (): TripPlan => ({ place: CRUISE.id, name: CRUISE.name, free: true });
/** the places the navigator lists: every open one, and the hidden spots you have found */
export const listed = (s: TripSave) => PLACES.filter((p) => (p.id === 'macken' ? soppaOpen(s.soppa) : !p.hidden || s.seen.includes(p.id)));

export const placeOf = (id: string): Place | null => (id === HOME.id ? HOME : (PLACES.find((p) => p.id === id) ?? null));

/** the highway's plan for a drive to a place (`save`: your trips save, whose Soppatorsk stage puts the mate's car on
 *  the road; left out = no mate) */
export function planTo(p: Place, save?: Pick<TripSave, 'soppa'>): TripPlan {
	if (p.id === POLAREN_ID) return rescuePlan();
	const mate = save ? mateFor(save.soppa) : undefined;
	const plan = p.id === CRUISE.id ? cruisePlan() : { place: p.id, name: p.name, ...(p.left ? { left: true } : {}) };
	return mate ? { ...plan, mate } : plan;
}

/** the places you have driven to (this device): only known ids, each once */
export const TRIPS_KEY = 'mw4-camo-grind:madness-trips';
export interface TripSave {
	v: 1;
	seen: string[];
	/** the Soppatorsk quest (soppa.ts; absent = the call is waiting) */
	soppa?: SoppaStage;
}
export function cleanTrips(raw: unknown): TripSave {
	const seen = raw && typeof raw === 'object' && Array.isArray((raw as { seen?: unknown }).seen) ? (raw as { seen: unknown[] }).seen : [];
	const known = new Set(PLACES.map((p) => p.id));
	const soppa = cleanStage(raw && typeof raw === 'object' ? (raw as { soppa?: unknown }).soppa : undefined);
	return { v: 1, seen: [...new Set(seen.filter((x): x is string => typeof x === 'string' && known.has(x)))], ...(soppa ? { soppa } : {}) };
}
export function markSeen(s: TripSave, id: string): TripSave {
	return s.seen.includes(id) || !PLACES.some((p) => p.id === id) ? s : { ...s, seen: [...s.seen, id] };
}
/** the quest moves on: only forward (call → can → saved / late), never back, never past an ending */
export function setSoppa(s: TripSave, next: SoppaStage): TripSave {
	if (s.soppa === next || !soppaOpen(s.soppa) || (next === 'can' && s.soppa === 'can')) return s;
	return { ...s, soppa: next };
}
/** fast travel is offered once you have driven there yourself */
export const canSkip = (s: TripSave, id: string) => s.seen.includes(id);
