/**
 * Kebabrundan i Henja (2026-12-08, Idébank): Da Jeeven has ordered a kebab from across town and you carry it over the
 * rooftops, drainpipes and balconies of the run-down tower blocks. The kebab cools all the time; good movement keeps it
 * warm: every move the flow meter counts (engine #flowAdd: jump, air jump, wall kick, dash, dash-slide, landing in a
 * slide …) puts a little heat back, the same move again does nothing, and a shortcut keeps it warm by saving time.
 * At Da Jeeven's door: hot = a tip, lukewarm = a shrug, cold = he complains. The speedrun board keeps the times.
 *
 * Engine hooks (small): `Mayhem.kebab` (made when the level has `kebab: true`), `step` every frame, `move` from #flowAdd.
 * Pure (no browser); tested in scripts/madness-kebab.test.js.
 */

export const KEBAB = {
	max: 100,
	/** heat lost per second (a full kebab is stone cold after 25 s of standing around) */
	drain: 4,
	/** heat a move puts back (the flow meter's move names) */
	warm: { jump: 1, air: 2, wall: 3, dash: 2, gdash: 1.5, slam: 2, stomp: 3, dashslide: 5, landslide: 4, airkill: 3, catch: 6 } as Record<string, number>,
	/** the verdict's lines: at or over `hot` = hot, at or over `warm` = lukewarm */
	hot: 70,
	warmAt: 40,
	/** Da Jeeven's tip for a hot kebab: base + a bit more the hotter it is */
	tip: 60,
	tipMax: 140
} as const;

export type KebabVerdict = 'hot' | 'warm' | 'cold';

export class KebabRun {
	heat: number = KEBAB.max;
	/** the last two moves: the same again puts no heat back */
	#recent: string[] = [];
	/** how long since the last heat came back (the bag steams less) */
	idle = 0;

	step(dt: number) {
		this.heat = Math.max(0, this.heat - KEBAB.drain * dt);
		this.idle += dt;
	}

	/** a move the flow meter counts; returns the heat it put back */
	move(name: string): number {
		if (this.#recent.includes(name)) {
			this.#recent = [...this.#recent.slice(-1), name];
			return 0;
		}
		this.#recent = [...this.#recent.slice(-1), name];
		const add = KEBAB.warm[name] ?? 1;
		const before = this.heat;
		this.heat = Math.min(KEBAB.max, this.heat + add);
		if (this.heat > before) this.idle = 0;
		return this.heat - before;
	}
}

export function verdictOf(heat: number): KebabVerdict {
	return heat >= KEBAB.hot ? 'hot' : heat >= KEBAB.warmAt ? 'warm' : 'cold';
}

/** Da Jeeven's tip: only a hot kebab gets one, more the hotter it is (whole tens) */
export function tipOf(heat: number): number {
	if (verdictOf(heat) !== 'hot') return 0;
	const k = (Math.min(KEBAB.max, heat) - KEBAB.hot) / (KEBAB.max - KEBAB.hot);
	return Math.round((KEBAB.tip + k * (KEBAB.tipMax - KEBAB.tip)) / 10) * 10;
}

/** what Da Jeeven says at the door (squad banter, the game's rough tone) */
export const KEBAB_LINES: Record<KebabVerdict, readonly string[]> = {
	hot: ['Still steaming! Brollan, you are a legend.', 'Hot as hell. Here, a tip. Don’t tell mum.', 'This is love. Kaka.'],
	warm: ['Lukewarm. Jaja, it’ll do.', 'Half warm. Did you run via Värnamo or what?', 'Okay. Not cold at least.'],
	cold: ['It’s ICE COLD. Sitt ner.', 'Shuno… I could have walked there myself.', 'Cold kebab. This is a hate crime.']
};
export function lineOf(heat: number, seed: number): string {
	const l = KEBAB_LINES[verdictOf(heat)];
	return l[Math.abs(Math.floor(seed)) % l.length];
}

export const KEBAB_TEXT = {
	meter: 'Kebab',
	hot: 'HOT',
	warm: 'LUKEWARM',
	cold: 'COLD',
	/** the HUD bar is narrow: one short word each */
	short: { hot: 'hot', warm: 'warm', cold: 'cold' } as Record<KebabVerdict, string>,
	who: 'Da Jeeven',
	tip: (n: number) => `Tip +$${n}`,
	noTip: 'No tip'
};
