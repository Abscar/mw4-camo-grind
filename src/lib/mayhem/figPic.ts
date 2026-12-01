/**
 * The squad operators and the enemies from their GPT part pictures (2026-12-01, the user: "börja" = put the new
 * characters in the game). Like Abscar's endoPic.ts: each figure's parts (head, torso, upper arm, forearm with fist,
 * thigh, shin, boot, coat pieces) are packed into one transparent webp (src/lib/assets/mayhem/figures/<look>.webp,
 * built by .claude/testing/figures/parts-build.mjs from ritningar/figurer/gpt), and the painter hangs them on the
 * game's skeleton, so they still walk, jump, aim and ragdoll. Until a picture has loaded (and in Node) the painter
 * keeps drawing the old figure.
 */
import { FIG_PARTS, FIG_PX } from './figParts.ts';

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

export type FigId = keyof typeof FIG_PARTS;
type Role = 'head' | 'torso' | 'upper' | 'upperB' | 'fore' | 'foreB' | 'thigh' | 'shin' | 'shinboot' | 'boot' | 'coatB' | 'coatF' | 'pad';
interface Part {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
	readonly a: readonly [number, number];
	readonly b: readonly [number, number];
}

// new URL(…) with a literal per file (Vite hashes / inlines them; the Node tests never load them)
const URLS: Record<FigId, string> = {
	phillestar: new URL('../assets/mayhem/figures/phillestar.webp', import.meta.url).href,
	lars: new URL('../assets/mayhem/figures/lars.webp', import.meta.url).href,
	jeeven: new URL('../assets/mayhem/figures/jeeven.webp', import.meta.url).href,
	ingman: new URL('../assets/mayhem/figures/ingman.webp', import.meta.url).href,
	aw: new URL('../assets/mayhem/figures/aw.webp', import.meta.url).href,
	joker: new URL('../assets/mayhem/figures/joker.webp', import.meta.url).href,
	meili: new URL('../assets/mayhem/figures/meili.webp', import.meta.url).href,
	random: new URL('../assets/mayhem/figures/random.webp', import.meta.url).href,
	sweat: new URL('../assets/mayhem/figures/sweat.webp', import.meta.url).href,
	shotty: new URL('../assets/mayhem/figures/shotty.webp', import.meta.url).href,
	camper: new URL('../assets/mayhem/figures/camper.webp', import.meta.url).href,
	jugg: new URL('../assets/mayhem/figures/jugg.webp', import.meta.url).href,
	zombie: new URL('../assets/mayhem/figures/zombie.webp', import.meta.url).href
};

const K = 1 / FIG_PX;

interface Loaded {
	img: HTMLImageElement;
	ok: boolean;
	lit?: CanvasImageSource;
	dark?: CanvasImageSource;
}
const STORE = new Map<FigId, Loaded>();
let cur: Loaded | null = null;
let curParts: Record<string, Part> = {};
let curId: FigId | null = null;

/** the far arm / leg: the same picture a little darker */
function darkOf(img: HTMLImageElement): CanvasImageSource {
	const cv = document.createElement('canvas');
	cv.width = img.naturalWidth;
	cv.height = img.naturalHeight;
	const c = cv.getContext('2d')!;
	c.drawImage(img, 0, 0);
	c.globalCompositeOperation = 'source-atop';
	c.fillStyle = 'rgba(8,10,14,0.38)';
	c.fillRect(0, 0, cv.width, cv.height);
	return cv;
}

/** Pick this figure's picture for the figure about to be painted. True once it's ready (starts loading on the first ask). */
export function figSet(id: FigId): boolean {
	if (!(id in URLS)) return false;
	let s = STORE.get(id);
	if (!s) {
		if (typeof Image === 'undefined' || typeof document === 'undefined') return false;
		const img = new Image();
		img.decoding = 'async';
		const entry: Loaded = { img, ok: false };
		img.onload = () => {
			try {
				entry.lit = img;
				entry.dark = darkOf(img);
				entry.ok = true;
			} catch {
				/* keep the drawn figure */
			}
		};
		img.src = URLS[id];
		STORE.set(id, (s = entry));
	}
	if (!s.ok) return false;
	cur = s;
	curId = id;
	curParts = FIG_PARTS[id].parts as unknown as Record<string, Part>;
	return true;
}

export function figHas(role: Role): boolean {
	return role in curParts;
}

/** where the coat pieces hang from: the neck (a long coat from the shoulders) or the waist */
export function figCoatTop(): 'neck' | 'waist' {
	return curId ? (FIG_PARTS[curId].coatTop as 'neck' | 'waist') : 'waist';
}

/** a boot's ankle height above its sole (game units) */
export function figAnkle(): number {
	const q = curParts.boot;
	return q ? (q.b[1] - q.a[1]) * K : 0;
}

function blit(c: Ctx, q: Part, dim: number) {
	c.drawImage(dim < -0.1 ? cur!.dark! : cur!.lit!, q.x, q.y, q.w, q.h, q.x - q.a[0], q.y - q.a[1], q.w, q.h);
}

function angleOf(q: Part) {
	return Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]);
}

/** A part laid between two joints: its a→b on A→B (length fitted to the bone, width at picture scale). */
export function figBone(c: Ctx, role: Role, A: P, B: P, dim = 0) {
	const q = curParts[role];
	if (!q) return;
	const pl = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1;
	const gl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 0.001;
	c.save();
	c.translate(A[0], A[1]);
	c.rotate(Math.atan2(B[1] - A[1], B[0] - A[0]));
	c.scale(gl / pl, K);
	c.rotate(-angleOf(q));
	blit(c, q, dim);
	c.restore();
}

/** A rigid part with its joint a at A, turned by `rot`. */
export function figAt(c: Ctx, role: Role, A: P, rot = 0, dim = 0) {
	const q = curParts[role];
	if (!q) return;
	c.save();
	c.translate(A[0], A[1]);
	if (rot) c.rotate(rot);
	c.scale(K, K);
	blit(c, q, dim);
	c.restore();
}
