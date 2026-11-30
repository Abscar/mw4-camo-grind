/**
 * Abscar's endoskeleton from the user's own parts pictures (2026-11-30). The user had the new Abscar drawn as separate
 * parts (two sheets: skull, upper arm, forearm, fist, thigh / side-view ribcage, pelvis, shin, foot) and wanted exactly
 * those in the game. The parts are scaled to one size (PX atlas pixels per game unit) and packed into one transparent
 * webp (src/lib/assets/mayhem/sprites/abscar-endo.webp); the painter hangs them on the game's skeleton, so he still
 * walks, jumps, aims and ragdolls. The painter keeps its drawn endoskeleton as a fallback until the picture has loaded.
 * Customize's metal and eyes & core colours: a recoloured copy is baked once per colour pair (endoPicSet): the light,
 * scratches and shine stay, the metal takes the colour, and the red glow (eyes, core) takes the core colour.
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

/** webp pixels per game unit */
const PX = 14;
const K = 1 / PX;

export const PARTS = {
	head: { x: 1, y: 1, w: 193, h: 254, a: [103.9, 108.6], b: [78.2, 246.7] },
	upper: { x: 196, y: 1, w: 111, h: 282, a: [241.7, 47.5], b: [274.1, 239.1] },
	fore: { x: 309, y: 1, w: 62, h: 229, a: [337.6, 27.8], b: [342.7, 201.8] },
	hand: { x: 373, y: 1, w: 77, h: 98, a: [403.2, 13.1], b: [410.3, 82.6] },
	thigh: { x: 1, y: 285, w: 106, h: 362, a: [50.7, 340.3], b: [62.6, 611.6] },
	torso: { x: 109, y: 285, w: 193, h: 436, a: [204.1, 362.2], b: [212.5, 703.8] },
	pelvis: { x: 304, y: 285, w: 134, h: 192, a: [344.2, 295.5], b: [400.2, 355.4] },
	shin: { x: 1, y: 723, w: 81, h: 327, a: [41.2, 756.8], b: [48.6, 1013.1] },
	foot: { x: 84, y: 723, w: 173, h: 92, a: [114.5, 755.4], b: [244, 807.8] }
} satisfies Record<string, Part>;
export type PartId = keyof typeof PARTS;

/** how high the ankle joint sits above the sole (game units) */
export const ANKLE_H = (PARTS.foot.b[1] - PARTS.foot.a[1]) / PX;

// new URL(…) rather than an import, like sprites.ts: the Node tests load the painter without a .webp loader
const URL_ENDO = new URL('../assets/mayhem/sprites/abscar-endo.webp', import.meta.url).href;

/** the colours the picture is drawn in (no recolouring needed for these) */
const BASE_METAL = '#aab2bc';
const BASE_CORE = '#ff2a1a';

let img: HTMLImageElement | null = null;
let loaded = false;
interface Baked {
	lit: CanvasImageSource;
	dark: CanvasImageSource;
}
/** recoloured copies by `metal|core` (only a couple are ever in use) */
const BAKED = new Map<string, Baked>();
let cur: Baked | null = null;

function rgb(h: string): [number, number, number] {
	const n = parseInt(h.replace('#', '').slice(0, 6), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function canvasOf(w: number, h: number) {
	const cv = document.createElement('canvas');
	cv.width = w;
	cv.height = h;
	return cv;
}

/** the far arm / leg: the same picture a little darker */
function darkOf(src: CanvasImageSource, w: number, h: number): CanvasImageSource {
	const cv = canvasOf(w, h);
	const c = cv.getContext('2d')!;
	c.drawImage(src, 0, 0);
	c.globalCompositeOperation = 'source-atop';
	c.fillStyle = 'rgba(8,10,14,0.4)';
	c.fillRect(0, 0, w, h);
	return cv;
}

function bake(metal: string, core: string): Baked {
	const w = img!.naturalWidth, h = img!.naturalHeight;
	const plainMetal = metal === BASE_METAL, plainCore = core === BASE_CORE;
	if (plainMetal && plainCore) return { lit: img!, dark: darkOf(img!, w, h) };
	const cv = canvasOf(w, h);
	const c = cv.getContext('2d', { willReadFrequently: true })!;
	c.drawImage(img!, 0, 0);
	const id = c.getImageData(0, 0, w, h);
	const d = id.data;
	const [mr, mg, mb] = rgb(metal);
	const [cr, cg, cb] = rgb(core);
	for (let i = 0; i < d.length; i += 4) {
		if (d[i + 3] === 0) continue;
		const r = d[i], g = d[i + 1], b = d[i + 2];
		// how much of this pixel is the red glow (eyes, core): strongly red, little green / blue
		const glow = Math.max(0, Math.min(1, (r - Math.max(g, b) - 40) / 110));
		const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
		let or = r, og = g, ob = b;
		if (!plainMetal) {
			// the metal takes the colour by its brightness; the brightest shine goes towards white
			const base = Math.min(1.6, l * 1.9);
			const hi = Math.max(0, l - 0.7) / 0.3;
			or = mr * base + (255 - mr * base) * hi;
			og = mg * base + (255 - mg * base) * hi;
			ob = mb * base + (255 - mb * base) * hi;
		}
		if (glow > 0) {
			// the glow keeps its strength and white-hot centre, in the core colour
			const k = plainCore ? 1 : r / 255;
			const wr = plainCore ? r : Math.min(255, cr * k + Math.max(0, g - 60));
			const wg = plainCore ? g : Math.min(255, cg * k + Math.max(0, g - 60));
			const wb = plainCore ? b : Math.min(255, cb * k + Math.max(0, g - 60));
			or = or + (wr - or) * glow;
			og = og + (wg - og) * glow;
			ob = ob + (wb - ob) * glow;
		}
		d[i] = Math.min(255, or);
		d[i + 1] = Math.min(255, og);
		d[i + 2] = Math.min(255, ob);
	}
	c.putImageData(id, 0, 0);
	return { lit: cv, dark: darkOf(cv, w, h) };
}

/**
 * Pick the picture for these colours (Customize; undefined = the default metal). True once it is ready to draw
 * (starts loading on the first ask; never in Node).
 */
export function endoPicSet(metal: string | undefined, core: string): boolean {
	if (!loaded) {
		if (!img && typeof Image !== 'undefined' && typeof document !== 'undefined') {
			img = new Image();
			img.decoding = 'async';
			img.onload = () => (loaded = true);
			img.src = URL_ENDO;
		}
		return false;
	}
	const m = (metal ?? BASE_METAL).toLowerCase(), k = core.toLowerCase();
	const key = m + '|' + k;
	let b = BAKED.get(key);
	if (!b) {
		try {
			b = bake(m, k);
		} catch {
			return false;
		}
		if (BAKED.size > 3) BAKED.clear();
		BAKED.set(key, b);
	}
	cur = b;
	return true;
}

function blit(c: Ctx, q: Part, dim: number) {
	c.drawImage(dim < -0.1 ? cur!.dark : cur!.lit, q.x, q.y, q.w, q.h, q.x - q.a[0], q.y - q.a[1], q.w, q.h);
}

/** the angle of a part's a→b in the picture */
export function partAngle(id: PartId): number {
	const q: Part = PARTS[id];
	return Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]);
}

/** A limb part laid between two joints: its a→b on A→B (the length fitted to the bone, the width at picture scale). */
export function endoBone(c: Ctx, id: PartId, A: P, B: P, dim = 0) {
	const q: Part = PARTS[id];
	const pl = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
	const gl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 0.001;
	c.save();
	c.translate(A[0], A[1]);
	c.rotate(Math.atan2(B[1] - A[1], B[0] - A[0]));
	c.scale(gl / pl, K);
	c.rotate(-partAngle(id));
	blit(c, q, dim);
	c.restore();
}

/** A rigid part with its joint a at A, turned by `rot` from how it sits in the picture. */
export function endoAt(c: Ctx, id: PartId, A: P, rot: number, dim = 0) {
	const q: Part = PARTS[id];
	c.save();
	c.translate(A[0], A[1]);
	if (rot) c.rotate(rot);
	c.scale(K, K);
	blit(c, q, dim);
	c.restore();
}
