/*
	The level's opening cutscene (2026-12-03, the user: "När man har valt gubbe och bana så vill jag att man kommer gåendes
	med lite stil och så tar man ett bloss … slänger den på backen och sen kan jag kontrollera gubben"; "första gången du kör
	en map … och varje gång man har valt honom som gubbe", not on a restart / play again).

	Your operator struts in from the left, stops, lifts the holk, the lighter clicks, a long drag (the ember glows), lowers
	it, blows the smoke out, flicks the holk onto the floor (it lies there glowing a while) and draws the gun: then he's
	yours. Any key skips it. Pure timeline: the engine (Mayhem.startIntro / #introStep) moves him, render.ts draws the pose
	and the GPT holk (charselect/holk.webp), the sounds are the recorded rok-* clips via the 'smoke' event.
*/

/** the phases, in seconds from the start */
export const INTRO_T = {
	walk: 1.7,
	lift: 0.45,
	light: 0.55,
	drag: 1.05,
	lower: 0.4,
	blow: 0.85,
	flick: 0.45,
	draw: 0.35
} as const;

/** the whole cutscene's length */
export const INTRO_LEN = Object.values(INTRO_T).reduce((a, b) => a + b, 0);
/** how far left of the level's start he begins his walk (px) */
export const INTRO_DIST = 200;
/** the strut speed that covers it in the walk time (the painter's full swagger needs ≥ 110) */
export const INTRO_SPEED = INTRO_DIST / INTRO_T.walk;

const ends = (() => {
	let a = 0;
	const out = {} as Record<keyof typeof INTRO_T, number>;
	for (const k of Object.keys(INTRO_T) as (keyof typeof INTRO_T)[]) out[k] = a += INTRO_T[k];
	return out;
})();
/** the moment each phase ends */
export const INTRO_END = ends;
const startOf = (k: keyof typeof INTRO_T) => ends[k] - INTRO_T[k];

export type IntroPhase = keyof typeof INTRO_T | 'done';
export function introPhase(t: number): IntroPhase {
	for (const k of Object.keys(INTRO_T) as (keyof typeof INTRO_T)[]) if (t < ends[k]) return k;
	return 'done';
}

/** the sounds, each fired once when the time passes it: [time, smoke event] */
export const INTRO_CUES: readonly [number, 'start' | 'inhale' | 'puff'][] = [
	[startOf('light') + 0.08, 'start'],
	[startOf('drag'), 'inhale'],
	[startOf('blow'), 'puff']
];

const ease = (x: number) => {
	const k = Math.max(0, Math.min(1, x));
	return k * k * (3 - 2 * k);
};
const mix = (a: readonly [number, number], b: readonly [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** the hand spots in the painter's floor coordinates (feet at 0, +x forward; painter Pose.strike) */
const HIP: [number, number] = [8, -48];
const MOUTH: [number, number] = [17, -79];
const OUT: [number, number] = [22, -60];
const FLICK: [number, number] = [30, -50];
const BACK: [number, number] = [-3, -50];

/**
 * the pose at time t: the holding hand (front) and the free hand (back), whether the holk is in the hand, how bright its
 * ember is (0..1) and where the holk points (radians in floor space, 0 = straight ahead; the lit end leads)
 */
export function introPose(t: number): { hf: [number, number]; hb: [number, number]; holk: boolean; ember: number; tilt: number; lighter: number } {
	const ph = introPhase(t);
	const at = (k: keyof typeof INTRO_T) => (t - startOf(k)) / INTRO_T[k];
	let hf = HIP;
	let hb = BACK;
	let ember = 0.25;
	let tilt = 0.5;
	let lighter = 0;
	if (ph === 'walk') return { hf, hb, holk: false, ember: 0, tilt, lighter };
	if (ph === 'lift') {
		hf = mix(HIP, MOUTH, ease(at('lift')));
		hb = mix(BACK, [MOUTH[0] + 4, MOUTH[1] + 7], ease(at('lift')));
		tilt = 0.5 - 0.35 * ease(at('lift'));
	} else if (ph === 'light') {
		hf = MOUTH;
		hb = [MOUTH[0] + 4, MOUTH[1] + 7];
		tilt = 0.15;
		lighter = Math.sin(Math.PI * at('light'));
		ember = 0.25 + 0.5 * ease((at('light') - 0.3) / 0.7);
	} else if (ph === 'drag') {
		hf = MOUTH;
		hb = mix([MOUTH[0] + 4, MOUTH[1] + 7], BACK, ease(at('drag') * 2));
		tilt = 0.15;
		// the ember swells as he pulls on it
		ember = 0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, at('drag') * 1.2));
	} else if (ph === 'lower') {
		hf = mix(MOUTH, OUT, ease(at('lower')));
		tilt = 0.15 + 0.3 * ease(at('lower'));
		ember = 0.7;
	} else if (ph === 'blow') {
		hf = OUT;
		tilt = 0.45;
		ember = 0.6;
	} else if (ph === 'flick') {
		const k = at('flick');
		// a short wind-up back, then a snap forward and down: the holk leaves the hand at 55 %
		hf = k < 0.4 ? mix(OUT, [15, -64], ease(k / 0.4)) : mix([15, -64], FLICK, ease((k - 0.4) / 0.6));
		tilt = k < 0.4 ? 0.45 - 0.5 * ease(k / 0.4) : 0.8;
		ember = 0.6;
	} else {
		// draw: the hand goes back to the hip as the gun comes up (the engine gives the gun back at the end)
		hf = ph === 'draw' ? mix(FLICK, HIP, ease(at('draw'))) : HIP;
		hb = BACK;
	}
	const holk = ph !== 'draw' && ph !== 'done' && !(ph === 'flick' && at('flick') >= 0.55);
	return { hf, hb, holk, ember, tilt, lighter };
}

/** when the holk leaves the hand */
/** a moment in the long drag (the holk at his mouth): "Hitta sativan" borrows this pose for its drag in the air */
export const INTRO_DRAG_T = startOf('drag') + INTRO_T.drag * 0.45;
export const INTRO_TOSS = startOf('flick') + INTRO_T.flick * 0.55;
/** when the smoke comes out of his mouth (a few puffs over the blow) */
export const INTRO_BLOW = { from: startOf('blow'), to: startOf('blow') + INTRO_T.blow * 0.8 } as const;
