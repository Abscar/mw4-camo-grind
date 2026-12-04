/**
 * The DMZ helper's knowledge (2026-12-04, the user: "our own AI in the app that has read up on everything, it only
 * knows DMZ"). Built from the site's own data files, so the helper learns whatever the data learns:
 * dmzItems.ts (items, keep/sell, recipes, FOB upgrades, keys, manuals), the DMZ meta board + builds and the DMZ
 * Mastery camos. Nothing here is written by hand.
 *
 * The whole thing is far too big for a small model, so each question gets the few pieces that fit it best
 * (word overlap + the item search, which forgives typos and knows nicknames). Swedish words map to the English
 * ones the data uses. Pure module: tested in scripts/dmz-brain.test.js.
 */
import { DMZ_CATEGORIES, DMZ_ITEMS, FOB_UPGRADES, aboutFor, keyWorth, searchItems, usedIn, valueOf, verdictOf, type DmzItem } from './data/dmzItems.ts';
import { META_RANKS, metaName } from './data/metaRanks.ts';
import { LOADOUTS } from './data/loadouts.ts';
import { MASTERY_DMZ } from './data/camos.ts';

export interface Chunk {
	id: string;
	title: string;
	text: string;
	/** the item this piece is about (to boost it when the item search finds it) */
	item?: string;
}

const cash = (n: number) => '$' + n.toLocaleString('en-US');
const ADVICE = { keep: 'KEEP', sell: 'SELL', use: 'USE', extract: 'EXTRACT' } as const;

function itemChunk(i: DmzItem): Chunk {
	const v = verdictOf(i);
	const val = valueOf(i);
	const lines = [
		`${i.name} (${DMZ_CATEGORIES[i.cat].name}${i.rarity ? ', ' + i.rarity : ''}${i.aka?.length ? ', also called ' + i.aka.join(' / ') : ''})`,
		i.use ? `What it does: ${i.use}` : `What it is: ${aboutFor(i)}`,
		`Advice: ${ADVICE[v.advice]}${v.keep ? ' ' + v.keep : ''}. ${v.why.join(' ')}`,
		val ? `Sell value: about ${cash(val.typical)}${val.low !== val.high ? ` (${cash(val.low)} to ${cash(val.high)} across sources)` : ''}.` : '',
		i.recipe ? `3D print recipe: ${i.recipe.ing.map(([n, c]) => `${c} ${n}`).join(' + ')}${i.recipe.unlock ? ` (unlocks at ${i.recipe.unlock})` : ''}.` : '',
		i.printable && !i.recipe ? 'Printable at the FOB 3D printer once you have the recipe (exact ingredients not published).' : '',
		usedIn(i).length ? `Ingredient in: ${usedIn(i).map((x) => x.name).join(', ')}.` : ''
	];
	if (i.cat === 'key') {
		const w = keyWorth(i);
		lines.push(
			i.area || i.grid ? `Where the door is: ${[i.area, i.grid ? 'map square ' + i.grid : ''].filter(Boolean).join(', ')}.` : 'Where the door is: not published yet.',
			i.grids && i.grids.length > 1 ? `Doors in several squares: ${i.grids.join(', ')}.` : '',
			i.spot ? `Opens: ${i.spot}` : '',
			i.route ? `Easiest way there: ${i.route}` : '',
			i.inside ? `Inside (reported, loot is random): ${i.inside}` : '',
			i.drop ? `Where you find the key: ${i.drop}` : '',
			i.threat ? `Threat level: ${i.threat}.` : '',
			i.uses ? (i.uses === 'single' ? 'Single use.' : 'Not used up.') : '',
			`Worth the trip? ${w.says}`
		);
	}
	if (i.note) lines.push(`Note: ${i.note}`);
	if (i.verified === false) lines.push('(Not confirmed by two sources.)');
	return { id: 'item:' + i.id, title: i.name + ' ' + (i.aka ?? []).join(' ') + ' ' + i.cat + ' ' + (i.grid ?? '') + ' ' + (i.area ?? ''), text: lines.filter(Boolean).join('\n'), item: i.id };
}

function buildChunks(): Chunk[] {
	const out: Chunk[] = DMZ_ITEMS.map(itemChunk);

	for (const u of FOB_UPGRADES)
		out.push({
			id: 'fob:' + u.id,
			title: u.name + ' fob upgrade',
			text: [
				`FOB upgrade ${u.name}: ${u.does}`,
				`Cost: ${[u.cash ? cash(u.cash) + ' DMZ cash' : '', ...u.cost.map(([n, c]) => `${c} ${n}`)].filter(Boolean).join(' + ') || 'not published'}.`,
				u.sure ? '' : '(Community reported, not confirmed by two sources.)',
				u.note ?? ''
			]
				.filter(Boolean)
				.join('\n')
		});
	out.push({
		id: 'fob:all',
		title: 'fob upgrades list all order',
		text: 'All FOB upgrades (bought at the FOB 3D printer from DMZ level 2): ' + FOB_UPGRADES.map((u) => u.name).join(', ') + '.'
	});

	const manuals = DMZ_ITEMS.filter((i) => i.cat === 'manual');
	out.push({
		id: 'manuals',
		title: 'weapon manuals list unlock gun gunsmith',
		text: `Weapon manuals (${manuals.length}): extract one to unlock that gun at the Gunsmith; each pays 5,000 DMZ cash, even a duplicate. In DMZ most guns are locked until you extract with their manual. List: ${manuals.map((m) => m.name.replace(/^Weapon Manual:?\s*/i, '')).join(', ')}.`
	});

	const keys = DMZ_ITEMS.filter((i) => i.cat === 'key');
	out.push({
		id: 'keys:best',
		title: 'best keys worth it loot',
		text: 'Keys whose room is worth the trip (ultra weapons or manuals reported): ' + keys.filter((k) => keyWorth(k).level === 'yes').map((k) => `${k.name}${k.grid ? ' (' + k.grid + ')' : ''}`).join(', ') + '.'
	});

	const board = META_RANKS.dmz;
	out.push({
		id: 'meta:overall',
		title: 'best gun guns meta weapon weapons loadout tier list',
		text: `DMZ meta (${board.date}, from ${board.sources}): ` + board.overall.map((p) => `${metaName(p.id)} ${p.tier}-tier${p.role ? ' ' + p.role.toLowerCase() : ''}${p.cost ? ', ' + p.cost : ''}${p.note ? ' (' + p.note + ')' : ''}`).join('; ') + '.'
	});
	for (const [cls, picks] of Object.entries(board.classes))
		out.push({ id: 'meta:' + cls, title: `best ${cls.replace(/-/g, ' ')} meta`, text: `DMZ ${cls.replace(/-/g, ' ')} ranking: ${picks.map((p) => `${metaName(p.id)} ${p.tier}${p.cost ? ' (' + p.cost + ')' : ''}`).join(', ')}.` });
	out.push({
		id: 'meta:budget',
		title: 'budget cheap gun guns weapon value money premium build',
		text: 'Budget DMZ guns (cheap to build and to lose): ' + board.overall.filter((p) => p.cost === 'budget').map((p) => metaName(p.id)).join(', ') + '. Premium (only when you can afford to lose it): ' + board.overall.filter((p) => p.cost === 'premium').map((p) => metaName(p.id)).join(', ') + '. Every gun, attachment slot and part costs DMZ cash.'
	});
	for (const [id, l] of Object.entries(LOADOUTS)) {
		const b = l.dmz;
		if (!b) continue;
		out.push({
			id: 'build:' + id,
			title: `${metaName(id)} build loadout attachments class`,
			text: `DMZ build for the ${metaName(id)} (${b.role}, ${b.source}): ${b.attachments.map((a) => `${a.slot}: ${a.name}`).join(', ')}.${b.note ? ' ' + b.note : ''}`
		});
	}

	out.push({
		id: 'camos',
		title: 'camo camos mastery chiral ripple helio',
		text: 'DMZ Mastery camos (need Divergence first, then in order): ' + MASTERY_DMZ.map((c) => `${c.name}: ${c.target.toLocaleString('en-US')} ${c.challenge.text}`).join('; ') + '. Base and completionist camos are shared with Multiplayer.'
	});

	out.push({
		id: 'cats',
		title: 'categories what is advice keep sell use extract',
		text: Object.values(DMZ_CATEGORIES).map((c) => `${c.name}: ${c.about}`).join('\n')
	});
	return out;
}

let CHUNKS: Chunk[] | null = null;
export function dmzChunks(): Chunk[] {
	return (CHUNKS ??= buildChunks());
}

/** Swedish (and slang) words → the English the data uses. */
const SV: Record<string, string> = {
	nyckel: 'key', nyckeln: 'key', nycklar: 'keys', nycklarna: 'keys', dörr: 'door', dörren: 'door', rum: 'room', rummet: 'room',
	uppgradering: 'upgrade', uppgraderingen: 'upgrade', uppgraderingar: 'upgrade', uppgradera: 'upgrade', kräver: 'cost', krav: 'cost', kostar: 'cost', behöver: 'cost',
	sälja: 'sell', sälj: 'sell', säljer: 'sell', värd: 'value', värt: 'worth', värde: 'value', pengar: 'cash', behålla: 'keep', spara: 'keep',
	recept: 'recipe', skriva: 'print', skrivare: 'printer', vapen: 'weapon', bästa: 'best', bäst: 'best', billig: 'budget', billigt: 'budget', billiga: 'budget',
	manualer: 'manuals', manualerna: 'manuals', karta: 'map', kartan: 'map', ruta: 'square', var: 'where', hittar: 'find', hitta: 'find',
	pansar: 'armor', väst: 'vest', ryggsäck: 'backpack', väska: 'backpack', banken: 'bank', kasino: 'casino', kasinot: 'casino', gevär: 'rifle',
	prickskytte: 'sniper', kamo: 'camo', kamouflage: 'camo', guld: 'gold', bygg: 'build', bygge: 'build', utrustning: 'gear'
};
const ROMAN: Record<string, string> = { '1': 'i', '2': 'ii', '3': 'iii', '4': 'iv', '5': 'v', '6': 'vi', '7': 'vii' };
const STOP = new Set(
	'the a an is are was what where how do does i you it to of in on for and or can my me with at this that which when why who there get got have has be from by about vad hur är jag du den det en ett och eller till på för med att som kan man ska har vilken vilka när varför om av mig min'.split(' ')
);

export function words(text: string): string[] {
	const out: string[] = [];
	for (const raw of text.toLowerCase().split(/[^a-z0-9åäöéü-]+/)) {
		const w = raw.replace(/^-+|-+$/g, '');
		if (!w || STOP.has(w)) continue;
		out.push(SV[w] ?? w);
		if (ROMAN[w]) out.push(ROMAN[w]);
		if (w.endsWith('s') && w.length > 4) out.push(w.slice(0, -1));
	}
	return out;
}

/** The knowledge pieces for one question (and the last thing asked, for follow-ups), best first, within maxChars. */
export function pickChunks(question: string, before = '', maxChars = 6500): Chunk[] {
	const chunks = dmzChunks();
	const q = words(question);
	const prev = words(before);
	const score = new Map<string, number>();
	const add = (id: string, n: number) => score.set(id, (score.get(id) ?? 0) + n);

	// item search on the whole question and on each word: forgives typos, knows nicknames
	const hits = new Map<string, number>();
	const look = (text: string, w: number) => searchItems(text, 4).forEach((it, rank) => hits.set(it.id, (hits.get(it.id) ?? 0) + w * (4 - rank)));
	look(question, 4);
	for (const w of q) if (w.length >= 3 || /^[a-z]\d{1,2}$/.test(w)) look(w, 1);
	for (const w of prev) if (w.length >= 4) look(w, 0.4);

	for (const c of chunks) {
		const title = c.title.toLowerCase();
		const text = c.text.toLowerCase();
		let s = 0;
		for (const w of q) {
			if (w.length < 2) continue;
			const grid = /^[a-z]\d{1,2}$/.test(w);
			const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}`);
			if (re.test(title)) s += grid ? 8 : 4;
			else if (re.test(text)) s += grid ? 3 : 1;
		}
		for (const w of prev) if (w.length >= 4 && title.includes(w)) s += 0.5;
		if (c.item && hits.has(c.item)) s += hits.get(c.item)!;
		if (s > 0) add(c.id, s);
	}

	const ranked = chunks.filter((c) => score.has(c.id)).sort((a, b) => score.get(b.id)! - score.get(a.id)!);
	const out: Chunk[] = [];
	let used = 0;
	for (const c of ranked) {
		if (used + c.text.length > maxChars) continue;
		out.push(c);
		used += c.text.length + 2;
		if (out.length >= 14) break;
	}
	return out;
}

/** The context text sent with a question. */
export function contextFor(question: string, before = '', maxChars = 6500): string {
	const picked = pickChunks(question, before, maxChars);
	return picked.length ? picked.map((c) => c.text).join('\n\n') : '(Nothing in the DMZ notes matches this question.)';
}
