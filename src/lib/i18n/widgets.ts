/** Words for the extra header widgets (headerWidgets.ts, 2026-11-29). */
import type { ExtraWidgetId } from '#lib/headerWidgets.ts';

const n = (v: number) => v.toLocaleString('en-US');

export const W = {
	drawer: {
		open: '+ Add widget',
		title: 'Add widgets',
		sub: 'Pick what you want at the top. It lands under the rest; drag it where you like.',
		add: 'Add',
		added: 'Added ✔',
		remove: 'Remove',
		close: 'Close',
		removeFrame: (name: string) => `Remove ${name}`
	},
	names: {
		divergence: 'Divergence countdown',
		ring: 'Camo ring',
		next: 'Next challenge',
		season: 'Season clock',
		burgers: 'Burger wallet',
		radar: 'Squad radar',
		radio: 'Squad radio',
		meta: 'Meta of the day',
		balance: 'Buffs & nerfs',
		jackpot: 'Casino jackpot',
		clock420: '4:20 clock',
		streak: 'Grind streak',
		random: 'Random gun',
		note: 'Sticky note',
		toy: 'Lava lamp'
	} satisfies Record<ExtraWidgetId, string>,
	blurbs: {
		divergence: 'Harmonic Breaks left until Divergence, big.',
		ring: 'How far you are on Gold, Platinum and Harmonic Break.',
		next: 'A gun close to its next camo and what to do. Tick it off right there.',
		season: 'Days left of the season and the next event.',
		burgers: 'Your burgers and when the next daily bonus lands.',
		radar: 'Who in the squad is online, on a little radar.',
		radio: 'The latest lines on the squad radio.',
		meta: 'The best gun right now, with its build code to copy.',
		balance: 'The latest patch’s buffs and nerfs.',
		jackpot: 'The biggest casino win this week.',
		clock420: 'The time, and how long until 4:20.',
		streak: 'Days in a row you’ve ticked a camo.',
		random: 'Spin for a gun to grind next.',
		note: 'Your own note, saved on this device.',
		toy: 'Just for fun. Tap it.'
	} satisfies Record<ExtraWidgetId, string>,
	divergence: {
		left: (k: number) => (k === 1 ? 'Harmonic Break to go' : 'Harmonic Breaks to go'),
		done: (c: number, of: number) => `${c} of ${of} done`,
		unlocked: 'DIVERGENCE UNLOCKED'
	},
	ring: { total: 'of all camos', gold: 'Gold', plat: 'Platinum', hb: 'Harmonic Break' },
	next: {
		next: (camo: string) => `Next: ${camo}`,
		tick: '✔ Done',
		open: 'Open card',
		skip: 'Another',
		allDone: 'Every gun is maxed. Legend.',
		ticked: (gun: string, camo: string) => `${camo} ticked on ${gun}`
	},
	season: {
		day: (d: number, of: number) => `Day ${d} of ≈ ${of}`,
		left: (k: number) => (k === 1 ? '1 day left' : `${k} days left`),
		ended: 'The season has ended',
		estimate: 'end is an estimate',
		next: 'Next up'
	},
	burgers: {
		unit: 'burgers',
		next: 'Next daily bonus in',
		join: 'Join a squad to earn burgers',
		go: 'Go to Squad'
	},
	radar: { online: (k: number, of: number) => `${k} of ${of} online`, none: 'Not in a squad yet', go: 'Go to Squad' },
	radio: { empty: 'Quiet on the radio.', none: 'Join a squad to hear the radio.', ago: (m: number) => (m < 1 ? 'now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`) },
	meta: { copy: 'Copy code', copied: 'Copied ✔', noCode: 'No code published', tier: (t: string) => `Tier ${t}`, mp: 'Multiplayer #1' },
	balance: { buffs: (k: number) => `▲ ${k} buffs`, nerfs: (k: number) => `▼ ${k} nerfs`, more: (k: number) => `+${k} more` },
	jackpot: { none: 'No big wins this week yet.', none2: 'Join a squad to see the casino’s wins.', won: (who: string) => `${who} won` },
	clock420: { until: 'until 4:20', now: 'IT’S 4:20', left: (m: number) => `${m} min left` },
	streak: {
		days: (k: number) => (k === 1 ? 'day in a row' : 'days in a row'),
		best: (k: number) => `Best: ${k}`,
		today: 'Ticked today ✔',
		keep: 'Tick a camo today to keep it'
	},
	random: { spin: 'Spin', again: 'Spin again', open: 'Open card', pick: 'Spin for a gun to grind', allDone: 'Every gun is maxed.' },
	note: { placeholder: 'Write anything…', label: 'Sticky note' },
	toy: { tap: 'Tap the lamp', label: 'Lava lamp: tap to change colour' },
	n
};
