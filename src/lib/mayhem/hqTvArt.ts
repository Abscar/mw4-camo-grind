/**
 * The War room's info screen (2026-12-02, the user: "bygg en infoskärm i HQn vi kan använda till vadsom, änsålänge kan
 * den stå på prasslande 'myrornas krig' … sen när vi har en storyline kommer den vara till hjälp").
 * The set is one GPT picture (`assets/mayhem/hq/war-tv.webp`, order in ritningar/till-designer/35-infoskarm) whose glass
 * was made see-through (.claude/testing/war-tv/glass.mjs), so whatever the screen shows is drawn BEHIND it and the
 * painted bezel frames it. For now it shows static; `TvShow` is where the storyline's pictures / words will go later.
 * Coordinates are the War room's art space (hq.ts ROOMS 'war').
 */
import { FLOORS } from './hq.ts';
import { roomPic } from './roomPics.ts';

type Ctx = CanvasRenderingContext2D;

/** what the screen shows (only static so far; the storyline adds its own kinds here) */
export type TvShow = { t: 'static' };

/** world units per picture pixel, and where the picture's top-left corner hangs (under the vent, right of the table) */
const U = 0.068;
const PIC_X = 847;
const PIC_Y = FLOORS[0] - 100;
/** the glass inside the picture (picture pixels, measured by glass.mjs) */
const GLASS_PX = { x0: 149, x1: 888, y0: 259, y1: 804 } as const;
/** the glass in the room (art units) */
export const TV_GLASS = {
	x0: PIC_X + GLASS_PX.x0 * U,
	x1: PIC_X + GLASS_PX.x1 * U,
	y0: PIC_Y + GLASS_PX.y0 * U,
	y1: PIC_Y + GLASS_PX.y1 * U
} as const;
/** the screen's middle (for the hiss getting louder as you walk up to it) */
export const TV_X = (TV_GLASS.x0 + TV_GLASS.x1) / 2;

// the static is a tiny picture refilled ~24 times a second and blown up without smoothing
const NW = 96;
const NH = 68;
let noise: HTMLCanvasElement | null = null;
let noiseData: ImageData | null = null;
let noiseAt = -1;
let seed = 1;
function rand() {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
}
function refill(t: number) {
	if (typeof document === 'undefined') return null;
	if (!noise) {
		noise = document.createElement('canvas');
		noise.width = NW;
		noise.height = NH;
	}
	const g = noise.getContext('2d');
	if (!g) return null;
	noiseData ??= g.createImageData(NW, NH);
	const a = noiseData.data;
	// a brighter band rolls slowly down the picture, the way a lost signal does
	const band = (t * 0.35) % 1.4 - 0.2;
	for (let y = 0; y < NH; y++) {
		const fy = y / NH;
		const lift = Math.max(0, 1 - Math.abs(fy - band) * 9) * 55;
		// a few rows tear a little brighter or darker
		const row = rand() < 0.06 ? (rand() - 0.5) * 70 : 0;
		for (let x = 0; x < NW; x++) {
			const v = Math.max(0, Math.min(255, rand() * 205 + 18 + lift + row));
			const i = (y * NW + x) * 4;
			a[i] = v * 0.93;
			a[i + 1] = v;
			a[i + 2] = v * 0.97;
			a[i + 3] = 255;
		}
	}
	g.putImageData(noiseData, 0, 0);
	noiseAt = t;
	return noise;
}

/** the screen: what it shows behind the glass, then the painted set on top, then a little light on the wall */
export function infoScreen(c: Ctx, t: number, reduce: boolean, show: TvShow = { t: 'static' }) {
	const pic = roomPic('war-tv');
	if (!pic) return;
	const G = TV_GLASS;
	const gw = G.x1 - G.x0;
	const gh = G.y1 - G.y0;
	const flick = reduce ? 0.9 : 0.86 + 0.08 * Math.sin(t * 17) * Math.sin(t * 5.3) + (Math.random() < 0.03 ? 0.08 : 0);

	if (show.t === 'static') {
		const src = noise && (reduce || t - noiseAt < 1 / 24) && noiseAt >= 0 ? noise : refill(t);
		c.save();
		c.beginPath();
		c.rect(G.x0, G.y0, gw, gh);
		c.clip();
		c.fillStyle = '#0b0d0c';
		c.fillRect(G.x0, G.y0, gw, gh);
		if (src) {
			c.globalAlpha = flick;
			c.imageSmoothingEnabled = false;
			// the picture jitters sideways a hair now and then
			const jx = reduce || Math.random() > 0.08 ? 0 : (Math.random() - 0.5) * 1.2;
			c.drawImage(src, G.x0 + jx, G.y0, gw, gh);
			c.imageSmoothingEnabled = true;
			c.globalAlpha = 1;
		}
		// scan lines
		c.fillStyle = 'rgba(0,0,0,0.22)';
		for (let y = G.y0; y < G.y1; y += 1.2) c.fillRect(G.x0, y, gw, 0.5);
		// the tube is darker at its corners
		const v = c.createRadialGradient((G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2, gh * 0.25, (G.x0 + G.x1) / 2, (G.y0 + G.y1) / 2, gw * 0.62);
		v.addColorStop(0, 'rgba(0,0,0,0)');
		v.addColorStop(1, 'rgba(0,0,0,0.6)');
		c.fillStyle = v;
		c.fillRect(G.x0, G.y0, gw, gh);
		c.restore();
	}

	c.drawImage(pic, PIC_X, PIC_Y, pic.naturalWidth * U, pic.naturalHeight * U);

	// the screen's cold light spills onto the wall and the floor under it
	c.save();
	c.globalCompositeOperation = 'lighter';
	const cx = (G.x0 + G.x1) / 2;
	const cy = (G.y0 + G.y1) / 2;
	const r = gw * 1.15;
	const l = c.createRadialGradient(cx, cy, gw * 0.3, cx, cy, r);
	l.addColorStop(0, `rgba(170,190,200,${0.1 * flick})`);
	l.addColorStop(1, 'rgba(170,190,200,0)');
	c.fillStyle = l;
	c.fillRect(cx - r, cy - r, r * 2, r * 2);
	c.restore();
}
