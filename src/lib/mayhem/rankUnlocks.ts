/**
 * What a level opens (rank.ts): the shops' things by price, the HQ rooms, the attachment tiers and Super Snapa Smash.
 * Kept apart from rank.ts so the rules there need no shop catalogues. Pure. Tests: scripts/madness-rank.test.js.
 */
import { CAR_OFFERS, PARTS } from './garage.ts';
import { GEAR } from './outfit.ts';
import { WS_ITEMS } from './workshop.ts';
import { KNOCK_LEVEL, PART_LEVEL, levelForPrice, STATION_LEVEL } from './rank.ts';

/** every lock's level, one entry per thing (a workshop upgrade = one per level) */
export function allLocks(): number[] {
	const out: number[] = [];
	for (const it of WS_ITEMS) if (!it.burgers) for (const c of it.cost) out.push(levelForPrice(c));
	for (const c of CAR_OFFERS) out.push(levelForPrice(c.price));
	for (const p of PARTS) out.push(levelForPrice(p.price));
	for (const g of GEAR) if (g.price) out.push(levelForPrice(g.price));
	for (const lv of Object.values(STATION_LEVEL)) if (lv) out.push(lv);
	out.push(...PART_LEVEL, KNOCK_LEVEL);
	return out;
}

/** how many things open on the way from level `from` (not counted) up to `to` */
export function unlocksBetween(from: number, to: number): number {
	return allLocks().filter((lv) => lv > from && lv <= to).length;
}
