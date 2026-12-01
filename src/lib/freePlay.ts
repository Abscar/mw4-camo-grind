/**
 * A BurgiCasino slot machine played for free (2026-12-01): the Madness Slot in Abscars Madness spins a wheel, then
 * gives 10 free spins on the machine it lands on (MadnessFreeSpins.svelte). Passed to the machine as its `free`
 * prop: nothing is booked or taken from the burger balance, no news, no luck / control room, no auto spin, no buys,
 * the bet is fixed; each spin's win goes to `onWin`, and `onDone` gets the total when the last spin is shown.
 */
export interface FreePlay {
	/** how many free spins */
	spins: number;
	/** the bet each spin is played at (burgers; Book Of Skedd splits it over all its lines) */
	bet: number;
	onWin?: (burgers: number) => void;
	onDone: (total: number) => void;
}
