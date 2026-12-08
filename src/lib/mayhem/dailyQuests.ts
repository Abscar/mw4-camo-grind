/**
 * Daily squad quests in the HQ (2026-12-08, Idébank "Claudes förslag: squaden ger dig dagliga quests i HQ"): every
 * day three squad mates stand in the HQ with a job for you ("beat my time on Conveyor Express", "win a Smash match",
 * "tap the burger 150 times"). The same three all day, new ones at midnight (local time): the day is the seed.
 * Finish the job, walk back to the mate, take the cash.
 *
 * Only things the game already counts are used: speedrun runs (the finish screen), Super Snapa Smash wins + K.O.s
 * (`camp.knock`), Braddah story fights (`camp.brawl`), Burger Clicker taps (`camp.clicker`), ore mined in The Cave
 * (`camp.cave`), gym reps (`camp.gym`) and looted cash (`camp.cash`). Progress is the difference between the save
 * before and after a write (MayhemPage `setCamp`), so the game needs no new counters.
 *
 * Saved as `camp.quests` = { day, prog, got } (optional field; unknown fields kept). Quest ids are STORED: never
 * rename or reuse them. Pure (no browser); tested in scripts/madness-daily-quests.test.js.
 */
import { SPEEDRUN } from './levels.ts';
import type { RoomId } from './hq.ts';
import { FLOORS } from './hq.ts';
import { CLUB_X } from './hq.ts';
import type { SquadOp } from '../squad-codec.ts';

export type QuestKind = 'srBeat' | 'srGold' | 'srRuns' | 'smashWin' | 'smashKos' | 'braddah' | 'clicker' | 'cave' | 'gym' | 'loot';

export interface QuestDef {
	/** STORED id: never rename */
	id: string;
	kind: QuestKind;
	/** the room the mate stands in while it is on (one quest a room a day) */
	room: RoomId;
	/** how many it takes (1 for a run under a time) */
	need: number;
	/** cash when you take it */
	pay: number;
	/** the job, short (the card's title) */
	todo: string;
	/** speedrun quests: the level and the time to beat (s) */
	level?: string;
	time?: number;
	/** who likes to give it (the first one free of the day gets it) */
	who: readonly SquadOp[];
}

/** shown names (the same as the game's operator names) */
export const MATE_NAME: Record<SquadOp, string> = {
	abscar: 'Abscar',
	phillestar: 'Phillestar',
	lars: 'Drängen Lars Åke',
	jeeven: 'Da Jeeven',
	ingman: 'Ingman',
	aw: 'AW',
	joker: 'TheJoker_BPL',
	meili: 'Meili'
};

/** where a quest mate stands in each room (art space x, floor): clear of the room's stations (NEAR 46) and the bunk mates */
export const QUEST_SPOT: Partial<Record<RoomId, { x: number; f: 0 | 1 }>> = {
	war: { x: 930, f: 0 },
	club: { x: CLUB_X + 110, f: 1 },
	heli: { x: 1300, f: 0 },
	sim: { x: 1620, f: 1 },
	gym: { x: 2790, f: 1 },
	workshop: { x: 1760, f: 0 }
};
/** how near you must stand to talk to a quest mate */
export const QUEST_NEAR = 40;

const fmt = (s: number) => `${s}.00 s`;

/** the speedrun jobs: beat the silver time (the mate's own time) or take gold, one pair per speedrun level */
const RUN_QUESTS: QuestDef[] = SPEEDRUN.flatMap((l) => {
	const par = l.par ?? [10, 15, 20];
	return [
		{ id: `beat-${l.id}`, kind: 'srBeat', room: 'war', need: 1, pay: 200, todo: `Beat ${fmt(par[1])} on ${l.name}`, level: l.id, time: par[1], who: ['phillestar', 'meili', 'aw', 'joker'] },
		{ id: `gold-${l.id}`, kind: 'srGold', room: 'war', need: 1, pay: 400, todo: `Gold on ${l.name} (${fmt(par[0])})`, level: l.id, time: par[0], who: ['joker', 'phillestar', 'ingman', 'meili'] }
	] satisfies QuestDef[];
});

export const QUESTS: QuestDef[] = [
	...RUN_QUESTS,
	{ id: 'sr-runs3', kind: 'srRuns', room: 'war', need: 3, pay: 180, todo: 'Finish 3 speedruns', who: ['aw', 'jeeven', 'lars'] },
	{ id: 'smash-win', kind: 'smashWin', room: 'club', need: 1, pay: 250, todo: 'Win a Super Snapa Smash match', who: ['aw', 'ingman', 'joker'] },
	{ id: 'smash-kos', kind: 'smashKos', room: 'club', need: 6, pay: 220, todo: 'Land 6 K.O.s in Super Snapa Smash', who: ['ingman', 'jeeven', 'aw'] },
	{ id: 'braddah-2', kind: 'braddah', room: 'club', need: 2, pay: 200, todo: 'Fight 2 Braddah story fights', who: ['lars', 'joker', 'ingman'] },
	{ id: 'clicker-150', kind: 'clicker', room: 'heli', need: 150, pay: 150, todo: 'Tap the big burger 150 times', who: ['jeeven', 'lars', 'meili'] },
	{ id: 'cave-ore8', kind: 'cave', room: 'sim', need: 8, pay: 260, todo: 'Mine 8 ore in The Cave', who: ['lars', 'ingman', 'phillestar'] },
	{ id: 'gym-10', kind: 'gym', room: 'gym', need: 10, pay: 160, todo: 'Do 10 reps on the gym bench', who: ['ingman', 'phillestar', 'jeeven'] },
	{ id: 'loot-300', kind: 'loot', room: 'workshop', need: 300, pay: 200, todo: 'Loot $300 cash', who: ['meili', 'jeeven', 'aw'] }
];
export const QUEST_BY_ID = new Map(QUESTS.map((q) => [q.id, q]));
/** quests a day */
export const PER_DAY = 3;

/** the mate's line when you come to talk (squad banter; `n` = the job's number, e.g. the time) */
const ASK: Record<QuestKind, readonly string[]> = {
	srBeat: ['Bet you can’t beat my time. Go on, I’ll wait.', 'My time on that one is clean. Yours is a crime scene.', 'Beat me there and I’ll stop talking about it. For a day.'],
	srGold: ['Gold or go home, mannen.', 'Gold. Not silver. Silver is for spoons.', 'I did it on a pad with one hand. Your turn.'],
	srRuns: ['Three runs. Warm-up. Don’t cry.', 'Go run something. You’re making the HQ look lazy.'],
	smashWin: ['Go win one in Smash. The bots are talking trash about you.', 'One win in the ring. I put money on you, don’t embarrass me.'],
	smashKos: ['Knock some heads off the stage. Six of them.', 'Six K.O.s. Send them to Värnamo.'],
	braddah: ['Two fights in the Braddah Club. Bring your teeth home.', 'Get in the ring. Twice. Mamma can’t see you.'],
	clicker: ['The burger needs love. Tap it. A lot.', 'Hundred and fifty taps. Your finger will survive. Probably.'],
	cave: ['Go dig in the Cave. I need ore, I’m building… something.', 'Eight pieces of ore. Don’t ask what for.'],
	gym: ['Ten reps. Those arms are a crime against the squad.', 'Hit the bench. Ten reps. I’m counting.'],
	loot: ['Bring in some cash. Rent’s due on the holk.', 'Three hundred in loot. The squad fund is crying.']
};
/** what they say when the job is done and you take the cash */
const PAID: readonly string[] = ['Respect. Here, take the cash before I change my mind.', 'Fine. You’re not completely useless. Cash.', 'Okej okej. Ta pengarna och gå.', 'Squad approved. Don’t spend it all on burgers.'];
/** after you took it */
const THANKS: readonly string[] = ['Same time tomorrow.', 'Come back tomorrow, I’ll think of something worse.', 'Done for today. Go touch grass.'];

// ---------------------------------------------------------------------------------------------------------------------
// the day

/** the local day a time stamp falls on (YYYY-MM-DD): the quests change at local midnight */
export function dayKey(now: number): string {
	const d = new Date(now);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** a small seeded random (mulberry32) from the day */
function rngOf(day: string): () => number {
	let h = 2166136261;
	for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619);
	let a = h >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** the day's quest ids: one speedrun job (the game's main thing) + two from other rooms, never two in one room */
export function questsOf(day: string): QuestDef[] {
	const r = rngOf(day);
	const runs = QUESTS.filter((q) => q.room === 'war');
	const out: QuestDef[] = [runs[Math.floor(r() * runs.length)]];
	const rooms = [...new Set(QUESTS.map((q) => q.room))].filter((x) => x !== 'war');
	while (out.length < PER_DAY && rooms.length) {
		const room = rooms.splice(Math.floor(r() * rooms.length), 1)[0];
		const pool = QUESTS.filter((q) => q.room === room);
		out.push(pool[Math.floor(r() * pool.length)]);
	}
	return out;
}

export interface DailyQuest {
	q: QuestDef;
	/** the mate who gives it */
	who: SquadOp;
	name: string;
	/** where they stand (art space) */
	x: number;
	y: number;
	prog: number;
	done: boolean;
	got: boolean;
	/** what they say right now (asking, paying, thanks) */
	line: string;
}

/** the day's quests with their mates (never you: `me` is the operator you play) and how far you are */
export function dailyQuests(raw: unknown, day: string, me: SquadOp): DailyQuest[] {
	const s = cleanQuests(raw, day);
	const r = rngOf(`${day}/who`);
	const taken = new Set<SquadOp>([me]);
	return questsOf(day).map((q, i) => {
		const free = q.who.filter((w) => !taken.has(w));
		const any = (Object.keys(MATE_NAME) as SquadOp[]).filter((w) => !taken.has(w));
		const who = free[0] ?? any[Math.floor(r() * any.length)] ?? 'phillestar';
		taken.add(who);
		const spot = QUEST_SPOT[q.room] ?? { x: 930, f: 0 as const };
		const prog = Math.min(q.need, s.prog[q.id] ?? 0);
		const got = s.got.includes(q.id);
		const done = prog >= q.need;
		const pick = (l: readonly string[]) => l[(i + day.length + q.id.length) % l.length];
		return { q, who, name: MATE_NAME[who], x: spot.x, y: FLOORS[spot.f], prog, done, got, line: got ? pick(THANKS) : done ? pick(PAID) : pick(ASK[q.kind]) };
	});
}

// ---------------------------------------------------------------------------------------------------------------------
// the save

export interface QuestSave {
	day: string;
	/** quest id → how far (only today's) */
	prog: Record<string, number>;
	/** quest ids paid out today */
	got: string[];
	[more: string]: unknown;
}

const CAP = 1_000_000;
/** a stored `camp.quests` made safe; another day's (or junk) = a fresh day, unknown fields kept */
export function cleanQuests(raw: unknown, day: string): QuestSave {
	const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
	if (r.day !== day) return { ...r, day, prog: {}, got: [] };
	const prog: Record<string, number> = {};
	if (r.prog && typeof r.prog === 'object' && !Array.isArray(r.prog))
		for (const [k, v] of Object.entries(r.prog as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v) && v > 0 && k.length < 40) prog[k] = Math.min(CAP, Math.floor(v));
	const got = Array.isArray(r.got) ? [...new Set(r.got.filter((x): x is string => typeof x === 'string' && x.length < 40))].slice(0, 20) : [];
	return { ...r, day, prog, got };
}

/** the bits of the save the quests read (MayhemPage's Camp has them all) */
export interface QuestCamp {
	cash?: unknown;
	knock?: unknown;
	brawl?: unknown;
	clicker?: unknown;
	cave?: unknown;
	gym?: unknown;
	[more: string]: unknown;
}
/** a speedrun / level just finished (MayhemPage `finish`) */
export interface QuestRun {
	id: string;
	/** seconds */
	time: number;
}

const field = (o: unknown, k: string): number => {
	const v = o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined;
	return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
};
const listLen = (o: unknown, k: string): number => {
	const v = o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined;
	return Array.isArray(v) ? v.length : 0;
};
const SR_IDS = new Set(SPEEDRUN.map((l) => l.id));

/** how much one write moved a quest on (never below 0) */
export function stepOf(q: QuestDef, prev: QuestCamp, next: QuestCamp, run?: QuestRun | null): number {
	const up = (a: number, b: number) => Math.max(0, Math.floor(b - a));
	switch (q.kind) {
		case 'srBeat':
		case 'srGold':
			return run && run.id === q.level && q.time !== undefined && run.time > 0 && run.time <= q.time ? 1 : 0;
		case 'srRuns':
			return run && SR_IDS.has(run.id) ? 1 : 0;
		case 'smashWin':
			return up(field(prev.knock, 'won'), field(next.knock, 'won'));
		case 'smashKos':
			return up(field(prev.knock, 'kos'), field(next.knock, 'kos'));
		case 'braddah':
			return up(field(prev.brawl, 'played'), field(next.brawl, 'played'));
		case 'clicker':
			return up(field(prev.clicker, 'taps'), field(next.clicker, 'taps'));
		case 'cave':
			return up(listLen(prev.cave, 'mined'), listLen(next.cave, 'mined'));
		case 'gym':
			return up(field(prev.gym, 'reps'), field(next.gym, 'reps'));
		case 'loot':
			return up(field(prev, 'cash'), field(next, 'cash'));
	}
}

/**
 * After a write to the save: today's quests moved on by what changed. Returns the new `camp.quests`, or null when
 * nothing moved (so the page doesn't write for nothing). A day that ended is started fresh.
 */
export function tickQuests(raw: unknown, day: string, prev: QuestCamp, next: QuestCamp, run?: QuestRun | null): QuestSave | null {
	const s = cleanQuests(raw, day);
	let moved = s.day !== (raw as { day?: unknown } | null)?.day;
	const prog = { ...s.prog };
	for (const q of questsOf(day)) {
		const have = prog[q.id] ?? 0;
		if (have >= q.need) continue;
		const n = stepOf(q, prev, next, run);
		if (n > 0) {
			prog[q.id] = Math.min(q.need, have + n);
			moved = true;
		}
	}
	return moved ? { ...s, prog } : null;
}

/** take the cash for a finished quest (once a day each); pay 0 = not done yet, already taken or not today's */
export function claimQuest(raw: unknown, id: string, day: string): { state: QuestSave; pay: number } {
	const s = cleanQuests(raw, day);
	const q = questsOf(day).find((x) => x.id === id);
	if (!q || s.got.includes(id) || (s.prog[id] ?? 0) < q.need) return { state: s, pay: 0 };
	return { state: { ...s, got: [...s.got, id] }, pay: q.pay };
}

/** the card's words */
export const QUEST_TEXT = {
	kicker: 'Daily squad quest',
	talk: (name: string) => `Talk to ${name}`,
	reward: 'Reward',
	progress: 'Progress',
	take: (pay: number) => `Take $${pay}`,
	taken: 'Paid out',
	close: 'Later',
	newAt: 'New quests at midnight',
	padHint: '✕ take · ○ close'
};
