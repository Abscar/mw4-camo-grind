/**
 * The plain guns that enemies and squad mates hold (painter.ts gunPaint), as finished pictures (2026-12-01, the
 * user: "skjutvapnen kan vi ju ge en liten upgrade"). Painted in ChatGPT from our prompt, cut out into
 * src/lib/assets/mayhem/sprites/gun-<kind>.webp; the sheet is in ritningar/figurer/vapen/ (private).
 * Pure numbers, no DOM: the engine uses the barrel tip so the shots leave the drawn muzzle.
 *
 * Measured on the full-size cut-outs (px): `g` = where the fist sits (top of the pistol grip), `m` = the muzzle's tip
 * at the bore, `p` = the cut-out's size. `w` = the gun's length in gunPaint's units (the painter draws it 1.25×).
 */
import type { GunKind } from './guns.ts';

type Shot = Exclude<GunKind, 'melee'>;

const RAW: Record<Shot, { w: number; p: [number, number]; g: [number, number]; m: [number, number] }> = {
	pistol: { w: 13, p: [193, 149], g: [52, 78], m: [188, 30] },
	smg: { w: 36, p: [407, 186], g: [138, 95], m: [402, 52] },
	ar: { w: 44, p: [551, 184], g: [152, 92], m: [548, 52] },
	shotgun: { w: 40, p: [465, 153], g: [60, 80], m: [462, 38] },
	lmg: { w: 46, p: [490, 227], g: [145, 110], m: [486, 68] },
	marksman: { w: 44, p: [470, 190], g: [140, 118], m: [465, 82] },
	sniper: { w: 54, p: [645, 193], g: [190, 108], m: [640, 78] },
	launcher: { w: 40, p: [463, 203], g: [140, 122], m: [460, 68] }
};

export interface GunArt {
	/** sprite id (sprites.ts) */
	id: `gun-${Shot}`;
	/** the picture's top-left corner from the fist and its width, in gunPaint's units */
	x: number;
	y: number;
	w: number;
	/** the barrel tip from the fist, [ahead, down], in gunPaint's units */
	tip: [number, number];
}

export const GUN_ART = Object.fromEntries(
	(Object.keys(RAW) as Shot[]).map((k) => {
		const r = RAW[k];
		const s = r.w / r.p[0];
		const art: GunArt = { id: `gun-${k}`, x: -r.g[0] * s, y: -r.g[1] * s, w: r.w, tip: [(r.m[0] - r.g[0]) * s, (r.m[1] - r.g[1]) * s] };
		return [k, art];
	})
) as Record<Shot, GunArt>;
