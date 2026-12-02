/**
 * Choose a character (2026-12-02, the user: "efter man har tryckt på play i main-menyn så vill jag att man ska komma
 * till choose a character-sida … jävligt ball", then picked ideas 1, 2 and 4 of six: "slumpas det mellan dom 3 sen per
 * gång man startar spelet"). Three GPT-painted scenes (ritningar/till-designer/28-choose-character) with the whole
 * squad in them; CharSelect.svelte moves a camera + spotlight onto the one you point at. Pure data + small helpers,
 * so Node tests can check every operator has a spot in every scene.
 */
import { SQUAD_OPS, type SquadOp } from '#lib/squad-codec.ts';

export const CS_SCENES = ['lineup', 'plane', 'barrel'] as const;
export type CsScene = (typeof CS_SCENES)[number];

/** where an operator is in a scene's picture, as fractions of its width / height: x = body centre, top = head, foot = feet */
export interface CsSpot {
	readonly x: number;
	readonly top: number;
	readonly foot: number;
}

const W = 1536;
const H = 1024;
const s = (x: number, top: number, foot: number): CsSpot => ({ x: x / W, top: top / H, foot: foot / H });

/** measured on the GPT pictures (1536 × 1024), left to right in SQUAD_OPS order */
export const CS_SPOTS: Record<CsScene, Record<SquadOp, CsSpot>> = {
	lineup: {
		abscar: s(115, 308, 768),
		phillestar: s(305, 318, 768),
		lars: s(485, 312, 768),
		jeeven: s(672, 308, 768),
		ingman: s(865, 282, 768),
		aw: s(1040, 310, 768),
		joker: s(1230, 312, 768),
		meili: s(1430, 312, 768)
	},
	plane: {
		abscar: s(150, 322, 815),
		phillestar: s(330, 332, 815),
		lars: s(500, 335, 815),
		jeeven: s(670, 335, 815),
		ingman: s(838, 320, 815),
		aw: s(1000, 330, 815),
		joker: s(1165, 335, 815),
		meili: s(1335, 335, 815)
	},
	barrel: {
		abscar: s(140, 338, 775),
		phillestar: s(310, 360, 735),
		lars: s(480, 355, 720),
		jeeven: s(650, 335, 700),
		ingman: s(890, 345, 700),
		aw: s(1060, 362, 710),
		joker: s(1240, 362, 740),
		meili: s(1430, 362, 790)
	}
};

/**
 * Only the campfire now (user 2026-12-02: "Character selector, så kan vi köra bara den när vi sitter runt elden. Och man
 * passar holken till den som man väljer … holken sitter kanske i deras hand"). The lineup + plane pictures and spots stay
 * (with nextScene) so they can come back; CharSelect.svelte always shows this one.
 */
export const CS_SCENE: CsScene = 'barrel';

/** where each one's hand nearest the fire is in the barrel picture (fractions, measured on the 1536 × 1024 GPT picture):
 * the holk is held there. Left of the fire = right hand, right of it = left hand, so the lit end points at the fire. */
export const CS_HANDS: Record<SquadOp, { readonly x: number; readonly y: number }> = {
	abscar: { x: 228 / W, y: 566 / H },
	phillestar: { x: 364 / W, y: 558 / H },
	lars: { x: 542 / W, y: 556 / H },
	jeeven: { x: 704 / W, y: 538 / H },
	ingman: { x: 883 / W, y: 546 / H },
	aw: { x: 1047 / W, y: 557 / H },
	joker: { x: 1190 / W, y: 556 / H },
	meili: { x: 1342 / W, y: 570 / H }
};

/** who can be played (user 2026-12-02: "Gör då att alla gubbar förutom abscar är låsta"): the rest are shown with a
 * lock and PLAY won't start with them. Unlock one = add him here. */
export const CS_UNLOCKED: readonly SquadOp[] = ['abscar'];
export const isUnlocked = (op: SquadOp): boolean => CS_UNLOCKED.includes(op);
/** a stored pick that is (still) locked falls back to Abscar */
export const playableOp = (v: unknown): SquadOp => {
	const op = cleanOp(v);
	return isUnlocked(op) ? op : 'abscar';
};

/** the words on the screen (English like the rest of the game) */
export const CS_TEXT = {
	title: 'Choose your operator',
	scene: { lineup: 'The lineup', plane: 'Ten minutes to the drop', barrel: 'Pass the holk' } as Record<CsScene, string>,
	play: 'Play',
	locked: 'Locked',
	back: 'Back',
	keys: 'CHOOSE ◀ ▶   ·   ENTER PLAY   ·   ESC BACK',
	/** the lineup placard's line under the name: a made-up "charge" for each of them */
	charge: {
		abscar: 'Illegal holk possession · 33 Harmonic Breaks',
		phillestar: 'Dropping a nuke in a public lobby',
		lars: 'Being held back by idiots',
		jeeven: 'Grinding without a licence',
		ingman: 'Unlicensed wizardry · Jim and Pro player',
		aw: 'Way too many energy drinks',
		joker: 'Laughing at the wrong moment',
		meili: 'Bringing a sword to a gunfight'
	} as Record<SquadOp, string>,
	jumper: (n: number, of: number) => `JUMPER ${String(n).padStart(2, '0')} / ${String(of).padStart(2, '0')}`,
	released: 'Released'
};

/** the next scene for this start: random, but never the same one twice in a row */
export function nextScene(last: unknown, rnd: () => number = Math.random): CsScene {
	const pool = CS_SCENES.filter((c) => c !== last);
	return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

/** step left / right through the squad, wrapping round */
export function stepOp(op: SquadOp, dir: number): SquadOp {
	const i = SQUAD_OPS.indexOf(op);
	const n = SQUAD_OPS.length;
	return SQUAD_OPS[(((i < 0 ? 0 : i) + dir) % n + n) % n];
}

/** a stored pick back to an operator (anything unknown = Abscar) */
export function cleanOp(v: unknown): SquadOp {
	return typeof v === 'string' && (SQUAD_OPS as readonly string[]).includes(v) ? (v as SquadOp) : 'abscar';
}
