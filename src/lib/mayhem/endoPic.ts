/**
 * Abscar's endoskeleton from the user's own picture (2026-11-30, the user: "inte rita om. bara kopiera"). The user
 * made a picture of the new Abscar (a lean chrome robot skeleton) and wanted exactly that one in the game. The parts
 * (skull, torso, pelvis, thigh, shin, foot, upper arm, forearm, hand) were cut out of that picture into one transparent
 * webp (src/lib/assets/mayhem/sprites/abscar-endo.webp) and are hung on the game's skeleton here, so he still walks,
 * jumps, aims and ragdolls. The painter keeps its drawn endoskeleton as a fallback until the picture has loaded, and
 * for a custom metal colour (Customize).
 * PARTS: each part's box in the webp, with two joints in webp pixels (a = the top / inner joint, b = the other end).
 */

type Ctx = CanvasRenderingContext2D;
export type P = [number, number];

interface Part {
	x: number;
	y: number;
	w: number;
	h: number;
	a: P;
	b: P;
}

export const PARTS = {
	head: { x: 2, y: 2, w: 173, h: 184, a: [100, 94], b: [100, 174] },
	torso: { x: 179, y: 2, w: 171, h: 306, a: [258, 53], b: [264, 295] },
	pelvis: { x: 354, y: 2, w: 215, h: 118, a: [459, 3], b: [459, 103] },
	thigh: { x: 573, y: 2, w: 153, h: 335, a: [637, 34], b: [677, 289] },
	shin: { x: 730, y: 2, w: 126, h: 318, a: [812, 11], b: [797, 286] },
	foot: { x: 2, y: 341, w: 252, h: 144, a: [85, 354], b: [235, 469] },
	upper: { x: 258, y: 341, w: 149, h: 242, a: [304, 384], b: [372, 546] },
	fore: { x: 411, y: 341, w: 187, h: 108, a: [428, 423], b: [587, 365] },
	hand: { x: 602, y: 341, w: 135, h: 82, a: [615, 389], b: [723, 380] }
} satisfies Record<string, Part>;
export type PartId = keyof typeof PARTS;

// new URL(…) rather than an import, like sprites.ts: the Node tests load the painter without a .webp loader
const URL_ENDO = new URL('../assets/mayhem/sprites/abscar-endo.webp', import.meta.url).href;

let img: HTMLImageElement | null = null;
let ready = false;
/** the same picture a little darker, for the far arm and leg (made once when the picture has loaded) */
let dark: CanvasImageSource | null = null;

/** true once the picture is ready to draw (starts loading on the first ask; never in Node) */
export function endoPicReady(): boolean {
	if (ready) return true;
	if (img || typeof Image === 'undefined' || typeof document === 'undefined') return false;
	img = new Image();
	img.decoding = 'async';
	img.onload = () => {
		try {
			const cv = document.createElement('canvas');
			cv.width = img!.naturalWidth;
			cv.height = img!.naturalHeight;
			const c = cv.getContext('2d')!;
			c.drawImage(img!, 0, 0);
			c.globalCompositeOperation = 'source-atop';
			c.fillStyle = 'rgba(8,10,14,0.4)';
			c.fillRect(0, 0, cv.width, cv.height);
			dark = cv;
		} catch {
			dark = null;
		}
		ready = true;
	};
	img.src = URL_ENDO;
	return false;
}

function src(dim: number): CanvasImageSource {
	return dim < -0.1 && dark ? dark : img!;
}

function blit(c: Ctx, q: Part, dim: number) {
	c.drawImage(src(dim), q.x, q.y, q.w, q.h, q.x - q.a[0], q.y - q.a[1], q.w, q.h);
}

/**
 * A limb part stretched between two joints: the part's a→b is laid on A→B (its length fitted to the bone), `k` = how
 * wide (game units per picture pixel across the bone).
 */
export function endoBone(c: Ctx, id: PartId, A: P, B: P, k: number, dim = 0) {
	const q: Part = PARTS[id];
	const pa = Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]);
	const pl = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
	const gl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 0.001;
	c.save();
	c.translate(A[0], A[1]);
	c.rotate(Math.atan2(B[1] - A[1], B[0] - A[0]));
	c.scale(gl / pl, k);
	c.rotate(-pa);
	blit(c, q, dim);
	c.restore();
}

/** A rigid part with its joint a at A, turned by `rot` from how it sits in the picture, at scale k. */
export function endoAt(c: Ctx, id: PartId, A: P, rot: number, k: number, dim = 0) {
	const q: Part = PARTS[id];
	c.save();
	c.translate(A[0], A[1]);
	if (rot) c.rotate(rot);
	c.scale(k, k);
	blit(c, q, dim);
	c.restore();
}

/** the angle of a part's a→b in the picture */
export function partAngle(id: PartId): number {
	const q: Part = PARTS[id];
	return Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]);
}
