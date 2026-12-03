/** Abscars Madness: words for the level locks (mayhem/rank.ts) and the Kaka Klicker's orders (burgerClicker.ts orders). */
const n0 = (n: number) => Math.round(n).toLocaleString('en-US');

export const RANK_TEXT = {
	lv: (n: number) => `LV ${n}`,
	/** on a locked buy button */
	need: (n: number) => `🔒 LV ${n}`,
	/** a locked HQ room */
	locked: (what: string, n: number) => `${what} opens at level ${n}. Earn XP: clear levels, win fights, fill Kaka Klicker orders.`,
	opened: (n: number) => `${n} new ${n === 1 ? 'thing' : 'things'} to unlock in the HQ`,
	/** the skill tree's points line */
	points: (lv: number, pts: number, toNext: number) => (toNext ? `Level ${lv} = ${pts} points (one per level, next level in ${n0(toNext)} XP)` : `Level ${lv} = ${pts} points (top level)`),
	knockLocked: (n: number) => `Super Snapa Smash opens at level ${n}.`,
	orders: {
		title: 'Orders',
		label: 'Orders on the counter',
		help: 'Sell burgers for cash and XP. A new order every 15 minutes, at most 4 wait. Deliver fast for a rush bonus, or go big.',
		none: 'No orders right now.',
		next: (t: string) => `Next order in ${t}`,
		full: 'The counter is full: deliver to get new orders.',
		ask: (b: string) => `${b} burgers`,
		pays: (cash: string, xp: string) => `${cash} + ${xp} XP`,
		rush: (t: string) => `RUSH ${t}`,
		deliver: 'Deliver',
		big: 'Go big ×10',
		bigPays: (cash: string, xp: string) => `pays ${cash} + ${xp} XP`,
		short: (b: string) => `${b} more burgers`,
		sold: (cash: string, xp: string, rush: boolean) => `${rush ? 'Rush! ' : ''}Sold: +${cash} and +${xp} XP`
	}
};
