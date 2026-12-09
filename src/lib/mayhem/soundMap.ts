/**
 * Abscars Madness: which recorded sound goes with what (2026-12-01, the user: "koppla in dom"). The user had 103 sounds
 * made (ElevenLabs sound effects, one .mp3 per row of LJUDLISTA.md); 93 of them live in src/lib/assets/mayhem/ljud/
 * (the Drive-Thru Rush, the washing lines and the dropped bag are REMOVED from the game, so their 10 sounds stay out).
 * This file is the pure part: every clip's level and manners (CLIPS), which clips a game event plays (clipsFor), which
 * clips to fetch ahead (GROUPS), and which loops should be running right now (wantedLoops). sound.ts loads and plays
 * them, and keeps its old synth sound as the reserve for a clip that hasn't loaded. scripts/madness-sound.test.js.
 */
import type { GameEvent, Mayhem, SpecialKind } from './engine.ts';
import { V0, VMAX } from './carRun.ts';

export interface Clip {
	/** loudness, 0 … 1 */
	vol: number;
	/** not again within this many seconds */
	gap?: number;
	/** play at most this long (then a quick fade): the generated sounds have long tails */
	max?: number;
	/** a new one cuts the one still playing (rapid presses) */
	solo?: boolean;
	/** starts this many seconds later */
	at?: number;
	/** a looping bed (wantedLoops), not a one-shot */
	loop?: boolean;
	/** playing it cuts these */
	stop?: readonly string[];
	/** a little random pitch, ± this share */
	vary?: number;
}

export const CLIPS = {
	// 1. the drift run
	'drift-motor': { vol: 0.5, loop: true },
	'drift-sladd': { vol: 0.6, loop: true },
	'drift-vagg': { vol: 0.8, gap: 0.3, max: 2.5 },
	'drift-poang': { vol: 0.55, gap: 0.15, max: 1.6 },
	'drift-multi': { vol: 0.5, gap: 0.15, max: 1.4 },
	'drift-slut': { vol: 0.7, max: 3 },
	// 2. the car run
	'bil-start': { vol: 0.7, max: 3.5 },
	'bil-motor': { vol: 0.5, loop: true },
	'bil-forbi': { vol: 0.5, gap: 0.15, vary: 0.08 },
	'bil-krasch': { vol: 0.9, max: 4 },
	'bil-mal': { vol: 0.7 },
	// inside the car in a drive's cutscene (CarCabin, 2026-12-03): the window winding up, the rev as he floors it
	'kupe-ruta': { vol: 0.7 },
	'kupe-gas': { vol: 0.8, max: 2.2 },
	// the navigator's voice on a trip (trips.ts, 2026-12-02): one line at a time, a new one cuts the last
	'polis-siren': { vol: 0.5, loop: true },
	'gps-start': { vol: 0.85, solo: true },
	'gps-soon': { vol: 0.85, solo: true },
	'gps-now': { vol: 0.9, solo: true },
	'gps-miss': { vol: 0.85, solo: true },
	'gps-exit': { vol: 0.85, solo: true },
	// 3. the Showdown
	'showdown-klocka': { vol: 0.6, max: 5 },
	'showdown-vind': { vol: 0.45, loop: true },
	'showdown-nedrakning': { vol: 0.6, at: 0.6 },
	'showdown-skott': { vol: 0.85, gap: 0.05, max: 1.6, vary: 0.05, stop: ['showdown-nedrakning', 'showdown-klocka'] },
	'showdown-traff': { vol: 0.6, gap: 0.2, at: 0.28, max: 2 },
	// 4. the breach
	'breach-pip': { vol: 0.6, max: 1.6 },
	'breach-small': { vol: 0.95, max: 4, stop: ['breach-pip'] },
	'breach-skott': { vol: 0.7, gap: 0.05, max: 1.2, vary: 0.05 },
	'breach-traff': { vol: 0.6, gap: 0.04 },
	'breach-headshot': { vol: 0.65, gap: 0.04 },
	'breach-ont': { vol: 0.7, gap: 0.2 },
	'breach-gisslan': { vol: 0.7, gap: 1.5 },
	'breach-klart': { vol: 0.7 },
	// 5. the loot rush
	'loot-pengar': { vol: 0.5, gap: 0.06, max: 0.9, vary: 0.06 },
	'loot-guld': { vol: 0.6, gap: 0.06, max: 1.5 },
	'loot-larm': { vol: 0.5, gap: 1, max: 2.2 },
	'loot-vinst': { vol: 0.7 },
	'loot-fast': { vol: 0.7, stop: ['loot-larm'] },
	// 6. the smoke-off
	'rok-tandare': { vol: 0.6 },
	'rok-in': { vol: 0.5, solo: true },
	'rok-puff': { vol: 0.5, gap: 0.1, stop: ['rok-in'] },
	'rok-storpuff': { vol: 0.6, stop: ['rok-in'] },
	'rok-hosta': { vol: 0.7, max: 3.5, stop: ['rok-in'] },
	'rok-vinst': { vol: 0.65 },
	'rok-forlust': { vol: 0.65 },
	// 7. the squad drop
	'squad-flyg': { vol: 0.55, max: 6 },
	'squad-skarm': { vol: 0.5, at: 0.9, max: 4 },
	'squad-skott': { vol: 0.3, gap: 1.6, max: 1.8 },
	'squad-radio': { vol: 0.5, gap: 0.5 },
	// 8. Munchies
	'munchies-mage': { vol: 0.7 },
	'munchies-tugga': { vol: 0.5, gap: 0.35, max: 1.1, vary: 0.1 },
	'munchies-kanon': { vol: 0.6, gap: 0.1, max: 1.5, vary: 0.06 },
	// 10. the Madness Slot
	'slot-spak': { vol: 0.7 },
	'slot-rullar': { vol: 0.4, loop: true },
	'slot-stopp': { vol: 0.7, gap: 0.05 },
	'slot-vinst': { vol: 0.7 },
	'slot-jackpot': { vol: 0.75, max: 6 },
	// 11. Who Mekkar Fastest?
	'rulla-grinder': { vol: 0.55, solo: true, max: 0.5 },
	'rulla-papper': { vol: 0.5, max: 2 },
	'rulla-rulla': { vol: 0.5, solo: true, max: 0.6 },
	'rulla-slicka': { vol: 0.6 },
	'rulla-spill': { vol: 0.6, gap: 0.3 },
	'rulla-kompis': { vol: 0.6, at: 0.5 },
	'rulla-vinst': { vol: 0.65 },
	'rulla-forlust': { vol: 0.65 },
	// 12. Run Home
	'hem-hund-skall': { vol: 0.6, gap: 1.5, max: 3 },
	'hem-hund-bett': { vol: 0.7, gap: 0.5, max: 2 },
	'hem-volt': { vol: 0.45, gap: 0.2 },
	'hem-volt-bra': { vol: 0.55 },
	'hem-krafsa': { vol: 0.75 },
	'hem-lego': { vol: 0.7 },
	'hem-skate': { vol: 0.55, max: 1.6 },
	'hem-sprinkler': { vol: 0.4, loop: true },
	'hem-sent': { vol: 0.75 },
	'hem-dorr': { vol: 0.7 },
	// 13. the Cave
	'grotta-hacka': { vol: 0.6, solo: true, max: 1.4, vary: 0.07 },
	'grotta-sten-spricker': { vol: 0.75, max: 4 },
	'grotta-malm': { vol: 0.6 },
	'grotta-svamp': { vol: 0.55 },
	'grotta-lampa': { vol: 0.7 },
	'grotta-stamning': { vol: 0.35, loop: true },
	'grotta-eld': { vol: 0.5, loop: true },
	// low HP (2026-12-08): a heartbeat that grows louder and quicker the closer you are to dying
	'lagt-hp-hjarta': { vol: 0.85, loop: true },
	// 2026-12-08 (ElevenLabs): heavy breathing under the heartbeat, the squad on the radio, a sigh when you heal back up
	'lagt-hp-andning': { vol: 0.9, loop: true },
	'radio-bloder': { vol: 0.55, gap: 3 },
	'radio-bloder-2': { vol: 0.55, gap: 3 },
	'radio-bloder-3': { vol: 0.55, gap: 3 },
	'radio-bloder-4': { vol: 0.55, gap: 3 },
	'hp-suck': { vol: 0.8, gap: 2 },
	// movement + Hitta sativan + catching an empty gun (2026-12-08)
	'smooth-pling': { vol: 0.6, gap: 0.15 },
	'sativa-full': { vol: 0.75 },
	'sativa-slut': { vol: 0.8 },
	'fanga-vapen': { vol: 0.75 },
	'grotta-ugn': { vol: 0.6, solo: true, max: 3.5 },
	'grotta-bank': { vol: 0.65, solo: true, max: 3 },
	'grotta-ata': { vol: 0.6, solo: true },
	'grotta-sack': { vol: 0.6 },
	'grotta-resa': { vol: 0.6 },
	'grotta-jatte': { vol: 0.8, max: 5 },
	'grotta-kristall': { vol: 0.7 },
	// 14. the gym
	'gym-lyft': { vol: 0.5, solo: true, max: 1.3 },
	'gym-ston': { vol: 0.5, gap: 2, max: 1.8 },
	'gym-level': { vol: 0.7 },
	'gym-vikter': { vol: 0.6, gap: 0.5, stop: ['gym-lyft'] },
	// 15. the HQ's rooms
	'hq-rum': { vol: 0.35, solo: true, gap: 0.4, max: 2.2 },
	// the War room's info screen on static (hqTvArt.ts), louder as you walk up to it (MadnessHQ tvHiss)
	'hq-tv-brus': { vol: 1, loop: true },
	// the HQ's own sounds (2026-12-05 ElevenLabs, wired 2026-12-09, hqSound.ts): room beds, the printer, boots, the squad, the rides
	'hq-labb': { vol: 1, loop: true },
	'hq-krigsrum-radio': { vol: 1, loop: true },
	'hq-gym': { vol: 1, loop: true },
	'hq-helipad-vind': { vol: 1, loop: true },
	'hq-pengamaskin': { vol: 1, loop: true },
	'hq-pengamaskin-full': { vol: 0.6, gap: 3 },
	'squad-smaprat': { vol: 1, loop: true },
	'steg-metall': { vol: 1, loop: true },
	'steg-betong': { vol: 1, loop: true },
	'hiss-motor': { vol: 1, loop: true },
	'hiss-galler': { vol: 0.6, gap: 0.5 },
	'stang-glid': { vol: 0.6, gap: 0.5 },
	'customize-byt': { vol: 0.5, solo: true, gap: 0.12 },
	'customize-spara': { vol: 0.55, gap: 0.3 },
	'workshop-uppgradera': { vol: 0.55, solo: true, max: 4 },
	'simlab-knapp': { vol: 0.6, gap: 0.04 },
	'simlab-start': { vol: 0.55, max: 4 },
	'gunsmith-montera': { vol: 0.6, solo: true },
	// 21. the menus (2026-12-09, menuFx.ts): a panel opens / closes, a button goes down, the film strip on big changes.
	// Quiet on purpose (the menus are clicked a lot); the open clip is soft in its file, so it gets a little more
	'meny-oppna': { vol: 0.5, solo: true, gap: 0.08 },
	'meny-stang': { vol: 0.38, solo: true, gap: 0.08, stop: ['meny-oppna'] },
	'meny-klick': { vol: 0.28, gap: 0.04 },
	'meny-film': { vol: 0.42, solo: true, gap: 0.25, stop: ['meny-oppna', 'meny-stang'] },
	// 16. in the levels
	portal: { vol: 0.55, gap: 0.2, max: 2.5 },
	'port-rum': { vol: 0.6, gap: 0.3, max: 3 },
	// 17. the MADNESS BAR FULL card: a short jingle (2026-12-01, ElevenLabs, ritningar/till-designer/26-madness-bar-full jingel-2)
	'madness-full': { vol: 0.75, gap: 1, max: 1.6 },
	// 18. Madness Brawl (2026-12-02, ElevenLabs): the three two-button specials as they start (both punches, both kicks,
	// both heavies), the rising sting while the finisher window is open, and the finisher's blow (which cuts the sting)
	'brawl-special-slag': { vol: 0.7, gap: 0.2, max: 1.2 },
	'brawl-special-spark': { vol: 1, gap: 0.2, max: 1 },
	'brawl-special-tung': { vol: 0.6, gap: 0.2, max: 1.3 },
	'brawl-finisher-fonster': { vol: 1, gap: 1, max: 2 },
	'brawl-finisher-traff': { vol: 0.9, gap: 0.5, max: 2, stop: ['brawl-finisher-fonster'] },
	// 22. Skeddbar's counter (2026-12-09, ElevenLabs, MadnessBarSeat): the drink poured off screen, the glass slid along the
	// counter to you, and your gulps with the glass set down (ljud/varianter-bar has the other variants)
	'bar-hall': { vol: 0.7, solo: true, max: 2 },
	'bar-glid': { vol: 1, solo: true, max: 1.2 },
	'bar-klunk': { vol: 0.9, solo: true, max: 2 }
} as const satisfies Record<string, Clip>;

export type ClipName = keyof typeof CLIPS;
export const CLIP_NAMES = Object.keys(CLIPS) as ClipName[];
export const LOOP_NAMES = CLIP_NAMES.filter((n) => (CLIPS[n] as Clip).loop);
/** a clip's group = the first word of its name ('grotta-hacka' → 'grotta'): fetched together */
export const groupOf = (n: string) => n.split('-')[0];
export function clipsIn(...groups: string[]): ClipName[] {
	return CLIP_NAMES.filter((n) => groups.includes(groupOf(n)));
}

/** what to fetch when a special's title card comes up (its game starts a second or two later) */
export const SPECIAL_GROUPS: Partial<Record<SpecialKind, string[]>> = {
	car: ['bil'],
	drift: ['drift', 'bil'],
	showdown: ['showdown'],
	breach: ['breach', 'loot', 'bil'],
	smoke: ['rok'],
	squad: ['squad'],
	munchies: ['munchies'],
	slot: ['slot'],
	roll: ['rulla']
};
/** the specials that make a sound the moment they start: fetched while the Madness bar fills */
export const STARTERS: ClipName[] = ['madness-full', 'munchies-mage', 'showdown-klocka', 'showdown-nedrakning', 'squad-flyg', 'squad-radio', 'squad-skarm'];

/** the squad radio calls when you bleed, in the order of engine BLEED_CALLS (PHILLESTAR, DA JEEVEN, INGMAN, AW) */
export const BLEED_CLIPS: ClipName[] = ['radio-bloder', 'radio-bloder-2', 'radio-bloder-3', 'radio-bloder-4'];

/** every level fetches these at the start: they are short and the first one must not be lost (a clip that
 * isn't loaded yet is only fetched, not played) */
export const PLAY_CLIPS: ClipName[] = ['smooth-pling', 'sativa-full', 'sativa-slut', 'fanga-vapen', 'hp-suck', 'lagt-hp-hjarta', 'lagt-hp-andning', ...BLEED_CLIPS];

/** the recorded sound(s) a game event plays; null = it has none (the synth sound plays as before) */
export function clipsFor(e: GameEvent): ClipName[] | null {
	switch (e.t) {
		case 'madness':
			return ['madness-full'];
		case 'special':
			return e.k === 'munchies' ? ['munchies-mage'] : e.k === 'showdown' ? ['showdown-klocka', 'showdown-nedrakning'] : null;
		case 'car':
			return [e.e === 'start' ? 'bil-start' : e.e === 'crash' ? 'bil-krasch' : e.e === 'win' ? 'bil-mal' : 'bil-forbi'];
		case 'breach':
			switch (e.e) {
				case 'charge':
					return ['breach-pip'];
				case 'boom':
					return ['breach-small'];
				case 'shot':
					return ['breach-skott'];
				case 'kill':
					return ['breach-traff'];
				case 'head':
					return ['breach-headshot'];
				case 'hurt':
					return ['breach-ont'];
				case 'hostage':
				case 'fail':
					return ['breach-gisslan'];
				case 'clear':
					return ['breach-klart'];
				default:
					return null;
			}
		case 'loot':
			return e.e === 'cash' ? ['loot-pengar'] : e.e === 'gold' ? ['loot-guld'] : e.e === 'alarm' ? ['loot-larm'] : e.e === 'win' ? ['loot-vinst'] : e.e === 'bust' ? ['loot-fast'] : null;
		case 'smoke':
			switch (e.e) {
				case 'start':
					return ['rok-tandare'];
				case 'inhale':
					return ['rok-in'];
				case 'puff':
					return ['rok-puff'];
				case 'big':
					return ['rok-storpuff'];
				case 'cough':
					return ['rok-hosta'];
				case 'win':
					return ['rok-vinst'];
				default:
					return ['rok-forlust'];
			}
		case 'squad':
			return e.e === 'drop' ? ['squad-radio', 'squad-flyg', 'squad-skarm'] : e.e === 'shot' ? ['squad-skott'] : ['squad-radio'];
		case 'mini':
			if (e.k === 'slot') return e.e === 'pull' ? ['slot-spak'] : e.e === 'stop' ? ['slot-stopp'] : e.e === 'win' ? ['slot-vinst'] : e.e === 'jackpot' ? ['slot-jackpot'] : null;
			switch (e.e) {
				case 'grind':
					return ['rulla-grinder'];
				case 'paper':
					return ['rulla-papper'];
				case 'good':
					return ['rulla-rulla'];
				case 'lick':
					return ['rulla-slicka'];
				case 'spill':
					return ['rulla-spill'];
				case 'win':
					return ['rulla-vinst'];
				case 'lose':
					return ['rulla-forlust', 'rulla-kompis'];
				default:
					return null;
			}
		case 'portal':
			return e.soft ? null : ['portal'];
		case 'smooth':
			return ['smooth-pling'];
		case 'sativa':
			// the start already plays the holk inhale (smoke inhale)
			return e.e === 'full' ? ['sativa-full'] : e.e === 'end' ? ['sativa-slut'] : null;
		case 'bleed':
			return [BLEED_CLIPS[e.i] ?? 'radio-bloder'];
		default:
			return null;
	}
}

export interface LoopWant {
	vol: number;
	rate: number;
}
const near = (d: number, reach: number) => Math.max(0, 1 - Math.abs(d) / reach);

/**
 * The loops that should be running this frame, each with its level (a share of the clip's own) and speed. The drift
 * car's two are left to sound.ts' drift() (they follow the car every frame and fall back on the synth engine).
 */
export function wantedLoops(g: Mayhem): Partial<Record<ClipName, LoopWant>> {
	const out: Partial<Record<ClipName, LoopWant>> = {};
	const s = g.special;
	if (s?.run && !s.run.ended) {
		const run = s.run;
		// the engine climbs with the speed; a crash kills it, past the line it eases off
		const k = Math.max(0, Math.min(1, (run.v - V0) / (VMAX - V0)));
		if (!run.crashed) out['bil-motor'] = { vol: run.finished ? 0.6 : 0.8 + 0.2 * k, rate: 0.85 + 0.3 * k };
	}
	if (s?.kind === 'showdown' && s.phase === 'aim') out['showdown-vind'] = { vol: 1, rate: 1 };
	const mini = s?.mini;
	// (the Madness Slot's free spins run in their own casino window with its own sounds: only the old reel game here)
	if (mini && mini.kind === 'slot' && 'phase' in mini && mini.phase === 'spin') {
		// quieter and a touch slower for every reel that has stopped
		const left = mini.stopped.filter((x) => !x).length;
		if (left) out['slot-rullar'] = { vol: 0.4 + 0.2 * left, rate: 0.9 + 0.05 * left };
	}
	if (g.home && !g.over && !g.complete) {
		const p = g.player;
		let best = 0;
		for (const t of g.home.def.traps) if (t.kind === 'sprinkler') best = Math.max(best, near(t.x - p.x, 420));
		if (best > 0) out['hem-sprinkler'] = { vol: best, rate: 1 };
	}
	if (g.cave) {
		out['grotta-stamning'] = { vol: 1, rate: 1 };
		const p = g.player;
		let best = 0;
		for (const c of g.cave.def.camps) if (g.cave.camps.has(c.id) || Math.abs(c.x - p.x) < 300) best = Math.max(best, near(Math.hypot(c.x - p.x, c.y - p.y), 340));
		if (best > 0) out['grotta-eld'] = { vol: best, rate: 1 };
	}
	// low HP: the heartbeat (LOW_HP share of your health and below), louder and a bit quicker the lower it gets
	const p = g.player;
	const low = lowHp(g);
	if (low > 0 && p.hp > 0) {
		out['lagt-hp-hjarta'] = { vol: 0.35 + 0.65 * low, rate: 1 + 0.25 * low };
		// the breathing comes in a little after the heartbeat
		if (low > 0.25) out['lagt-hp-andning'] = { vol: Math.min(1, (low - 0.25) / 0.6), rate: 1 };
	}
	return out;
}

/** below this share of your health the screen and the sound start to warn you */
export const LOW_HP = 0.35;
/** how deep in the danger zone you are: 0 = fine (or dead, or the level is over), 1 = one hit from dying */
export function lowHp(g: Mayhem): number {
	const p = g.player;
	if (p.hp <= 0 || g.over || g.complete || !p.maxHp) return 0;
	return Math.max(0, Math.min(1, (LOW_HP - p.hp / p.maxHp) / LOW_HP));
}
