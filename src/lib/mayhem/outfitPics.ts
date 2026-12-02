/**
 * The Barbershop gear as GPT-painted pictures (2026-12-02, the user: "alla cosmeticsen sitter konstigt på gubben och
 * de ser förjävliga ut … nu när du är ihopkopplad med GPT"). Each piece is a cut-out `assets/mayhem/outfit/<gear id>.webp`
 * (side profile facing right), cut from the sheets in ritningar/till-designer/28-cosmetics (private). outfitArt.ts
 * draws the picture instead of the old drawing once it has loaded; a missing file keeps the old drawing.
 *
 * PLACE says where a piece sits in the OLD head's frame (middle (1.2, -82), top -91, chin -74.4, width 15.2; outfitArt's
 * fitTo moves that frame onto each painted head) or, for neck / back pieces, in the body's frame (collar about y -71):
 * `w` = the picture's width in world units, (`x`, `y`) = where its anchor goes, `ax` / `ay` = the anchor in the picture
 * (0–1 of its width / height; hats default to the bottom middle). Recolouring turns the hue from the piece's own
 * colour to the picked one (a cached tinted copy).
 */
import { GEAR } from './outfit.ts';

let FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob and gets no pictures)
	FILES = import.meta.glob('../assets/mayhem/outfit/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* no pictures */
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));

interface Place {
	w: number;
	x: number;
	y: number;
	ax?: number;
	ay?: number;
	/** drawn mirrored (a piece painted facing the wrong way) */
	flip?: boolean;
}

// hats: the brim's middle a little below the head's top (they sit down over the crown)
const HAT = (w: number, sink = 3, x = 1.2): Place => ({ w, x, y: -91 + sink, ax: 0.5, ay: 1 });
export const PLACE: Record<string, Place> = {
	'o-hat-burger': HAT(16, 4.5),
	'o-hat-snap': HAT(19, 4.5, 3),
	'o-hat-beanie': HAT(16.5, 5.5),
	'o-hat-chef': HAT(15, 3.5),
	'o-hat-crown': HAT(14, 2.5),
	'o-hat-fries': HAT(14, 3),
	'o-hat-bucket': HAT(19, 4.5),
	'o-hat-ranch': HAT(24, 3.5),
	'o-hat-halo': { w: 13, x: 1.2, y: -95, ax: 0.5, ay: 0.5 },
	'o-hat-top': HAT(15, 3),
	// face pieces: on the eye line (-82.8), towards the front of the face
	'o-face-shades': { w: 9, x: 5.4, y: -82.8, ax: 0.6, ay: 0.4 },
	'o-face-pixel': { w: 9.5, x: 5.4, y: -82.8, ax: 0.6, ay: 0.4 },
	'o-face-visor': { w: 11, x: 4.6, y: -83, ax: 0.6, ay: 0.5 },
	'o-face-bandana': { w: 14, x: 2.6, y: -77.6, ax: 0.55, ay: 0.45 },
	'o-face-mask': { w: 12, x: 4.6, y: -78.6, ax: 0.55, ay: 0.5 },
	'o-face-clown': { w: 3.4, x: 8.4, y: -80.2, ax: 0.5, ay: 0.5 },
	'o-face-stache': { w: 7, x: 7, y: -78.6, ax: 0.5, ay: 0.4 },
	'o-face-monocle': { w: 5.6, x: 6.2, y: -82.6, ax: 0.5, ay: 0.3 },
	'o-face-beard': { w: 13, x: 3.6, y: -79, ax: 0.5, ay: 0.12 },
	// hair: like a hat but sitting further down over the head
	'o-hair-buzz': HAT(15.5, 7),
	'o-hair-fade': HAT(15.5, 7),
	'o-hair-slick': HAT(16, 7),
	'o-hair-mohawk': HAT(14, 6),
	'o-hair-spikes': HAT(16, 6),
	'o-hair-bun': HAT(15.5, 7),
	'o-hair-afro': HAT(21, 9),
	'o-hair-mullet': { w: 17, x: 0, y: -91 + 2, ax: 0.5, ay: 0 },
	'o-hair-dreads': { w: 18, x: 0, y: -91 + 1, ax: 0.5, ay: 0 },
	'o-hair-gold': HAT(15.5, 6),
	// neck: round the collar
	'o-neck-burger': { w: 13, x: 1, y: -71, ax: 0.5, ay: 0.1 },
	'o-neck-cuban': { w: 13, x: 1, y: -71, ax: 0.5, ay: 0.1 },
	'o-neck-leaf': { w: 13, x: 1, y: -71, ax: 0.5, ay: 0.1 },
	'o-neck-kicks': { w: 14, x: 1, y: -71, ax: 0.5, ay: 0.08 },
	'o-neck-scarf': { w: 15, x: 0.5, y: -72, ax: 0.5, ay: 0.15 },
	'o-neck-ice': { w: 13, x: 1, y: -71, ax: 0.5, ay: 0.1 },
	// back: behind the body, hanging from the shoulders
	'o-back-cape': { w: 36, x: -1, y: -72, ax: 0.82, ay: 0.06 },
	'o-back-pack': { w: 17, x: -10, y: -56, ax: 0.5, ay: 0.5, flip: true },
	'o-back-jet': { w: 15, x: -10, y: -56, ax: 0.5, ay: 0.4 },
	'o-back-wings': { w: 30, x: -6, y: -62, ax: 0.75, ay: 0.55 },
	'o-back-sword': { w: 26, x: -5, y: -58, ax: 0.5, ay: 0.5 },
	'o-back-quiver': { w: 14, x: -10, y: -60, ax: 0.5, ay: 0.5, flip: true },
	'o-back-grill': { w: 18, x: -11, y: -55, ax: 0.5, ay: 0.5, flip: true }
};

const COL = new Map(GEAR.map((g) => [g.id, g.col]));
const pics = new Map<string, HTMLImageElement>();
const tinted = new Map<string, HTMLCanvasElement>();

function hsl(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	const r = ((n >> 16) & 255) / 255;
	const g = ((n >> 8) & 255) / 255;
	const b = (n & 255) / 255;
	const mx = Math.max(r, g, b);
	const mn = Math.min(r, g, b);
	const l = (mx + mn) / 2;
	const d = mx - mn;
	if (!d) return [0, 0, l];
	const s = d / (1 - Math.abs(2 * l - 1));
	const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [((h * 60) + 360) % 360, s, l];
}

/** the piece's picture (tinted to `col` when that differs from its own colour), or null until it has loaded */
export function gearPic(id: string, col: string | undefined): CanvasImageSource | null {
	const url = URLS.get(id);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(id);
	if (!img) {
		img = new Image();
		img.src = url;
		pics.set(id, img);
	}
	if (!img.complete || !img.naturalWidth) return null;
	const own = COL.get(id);
	if (!col || !own || col.toLowerCase() === own.toLowerCase()) return img;
	const key = id + col;
	let cv = tinted.get(key);
	if (!cv) {
		const [h0, s0, l0] = hsl(own);
		const [h1, s1, l1] = hsl(col);
		cv = document.createElement('canvas');
		cv.width = img.naturalWidth;
		cv.height = img.naturalHeight;
		const c = cv.getContext('2d')!;
		const sat = s0 > 0.05 ? Math.max(0, Math.min(3, s1 / s0)) : 1;
		const bri = Math.max(0.35, Math.min(2.2, (l1 + 0.05) / (l0 + 0.05)));
		c.filter = `hue-rotate(${Math.round(h1 - h0)}deg) saturate(${sat.toFixed(2)}) brightness(${bri.toFixed(2)})`;
		c.drawImage(img, 0, 0);
		tinted.set(key, cv);
	}
	return cv;
}

/** draw a piece's picture at its place (the frame is already the old head's / the body's); false = no picture yet */
export function drawGearPic(c: CanvasRenderingContext2D, id: string, col: string | undefined): boolean {
	const p = PLACE[id];
	const img = p && gearPic(id, col);
	if (!img) return false;
	const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
	const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
	const w = p.w;
	const h = (w * ih) / iw;
	c.save();
	c.translate(p.x, p.y);
	// mirrored round its anchor (ax stays where it is on screen)
	if (p.flip) c.scale(-1, 1);
	c.drawImage(img, -w * (p.flip ? 1 - (p.ax ?? 0.5) : (p.ax ?? 0.5)), -h * (p.ay ?? 1), w, h);
	c.restore();
	return true;
}
