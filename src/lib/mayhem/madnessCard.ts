/**
 * The MADNESS BAR FULL title card's look and words, per special (2026-11-29, the user: "varje gång baren blir full så
 * kan vi köra lite olika animationer, lite olika texter, inte bara varje gång let's fucking go och samma bilen … den med
 * bilen kan vi behålla till driftingen och highway run"). Every special belongs to one card style; each style has its
 * own colours, its own thing crossing the screen (madnessCardArt.ts) and a pool of lines. The pick rotates with the
 * number of times the bar has filled (`Mayhem.madnessFills`), so two cards in a row never read the same.
 * Pure: no drawing here, tested in scripts/madness-card.test.js.
 */
export type CardStyle = 'road' | 'west' | 'food' | 'haze' | 'breach' | 'squad' | 'casino' | 'air' | 'hack';

/** special kind → card style. The car only on the driving ones (car run = the highway run, drift). The Drive-Thru Rush and the burger rain were REMOVED 2026-11-29. */
export const CARD_STYLE: Readonly<Record<string, CardStyle>> = {
	car: 'road',
	drift: 'road',
	showdown: 'west',
	duel: 'west',
	munchies: 'food',
	smoke: 'haze',
	trip: 'haze',
	roll: 'haze',
	breach: 'breach',
	squad: 'squad',
	slot: 'casino',
	heli: 'air',
	hack: 'hack'
};

/** the big top line: mostly the classic, now and then something else */
export const CARD_HEADS: readonly string[] = ['MADNESS BAR FULL', 'MADNESS MAXED OUT', 'MADNESS BAR FULL', 'THE BAR IS FULL', 'MADNESS BAR FULL', 'MAXIMUM MADNESS'];

/** the second line per style (≤ 18 characters so it fits the band at 30 px) */
export const CARD_LINES: Readonly<Record<CardStyle, readonly string[]>> = {
	road: ["LET'S FUCKING GO!", 'FULL SEND!', 'FOOT TO THE FLOOR!', 'BURN SOME RUBBER!'],
	west: ['DRAW, PARTNER!', 'REACH FOR IT!', 'FASTEST HAND ALIVE', 'SADDLE UP!'],
	food: ['SNACK ATTACK!', 'FEED ME. NOW.', 'THE MUNCHIES HIT!', 'EXTRA CHEESE!'],
	haze: ["HOLK O'CLOCK!", 'CLOUDS INCOMING!', 'SPARK IT UP!', 'DEEP BREATHS…'],
	breach: ['KICK THE DOOR!', 'KNOCK KNOCK!', 'BREACH AND CLEAR!', 'FIRE IN THE HOLE!'],
	squad: ["THE SQUAD'S HERE!", 'BACKUP INBOUND!', 'BOYS ON THE WAY!', 'CALL IN THE CREW!'],
	casino: ['JACKPOT TIME!', 'SPIN TO WIN!', 'FEELING LUCKY?', 'ALL IN, BABY!'],
	air: ['AIR SUPPORT!', 'GUNSHIP ONLINE!', 'RAIN FROM ABOVE!', 'ROTORS SPINNING!'],
	hack: ['ACCESS GRANTED', 'SYSTEM HACKED', "I'M IN.", 'SUDO MADNESS']
};

export function cardStyle(kind: string | null | undefined): CardStyle {
	return (kind && CARD_STYLE[kind]) || 'road';
}

/** the card for the `n`th time the bar filled (0, 1, 2 …) */
export function cardWords(kind: string | null | undefined, n: number): { style: CardStyle; head: string; line: string } {
	const style = cardStyle(kind);
	const lines = CARD_LINES[style];
	const i = Math.max(0, Math.floor(n));
	return { style, head: CARD_HEADS[i % CARD_HEADS.length], line: lines[i % lines.length] };
}
