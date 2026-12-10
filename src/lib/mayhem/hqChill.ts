/**
 * Abscars Madness: SITTING IN THE CHAIR in the Admin room (2026-12-10, the user: "in-game kunna sätta mig i stolen och se
 * exakt den bilden som jag ser när jag står där. Och bara att skärmen sätts på när jag sitter i stolen").
 * hq.ts CHAIR_SPOT is the station; MadnessHQ sits him down (the "Sit down" move held) and hides the buttons; this
 * switches the desk's screens on: GPT "video" stills (assets/mayhem/chill/tv-*.webp) take turns on them, drifting.
 */
type Ctx = CanvasRenderingContext2D;

let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/chill/tv-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	// plain Node
}
const URLS = Object.entries(FILES)
	.sort(([a], [b]) => a.localeCompare(b))
	.map(([, u]) => u);
let pics: HTMLImageElement[] | null = null;
function tv(): HTMLImageElement[] {
	if (!pics) {
		pics = typeof Image === 'undefined' ? [] : URLS.map((u) => Object.assign(new Image(), { src: u }));
	}
	return pics.filter((p) => p.complete && p.naturalWidth > 0);
}
/** the three screens in the Admin room's picture (hq/admin.webp, 1920 x 872 px): x, y, w, h */
export const ADMIN_SCREENS: [number, number, number, number][] = [
	[534, 550, 163, 84],
	[810, 554, 159, 80],
	[1326, 594, 110, 54]
];
const SHOW_S = 7;

/** `x0` the room's left edge, `top`/`bot` its ceiling and floor (art space), `on` 0 … 1 = how far the screens are on */
export function drawAdminScreens(c: Ctx, x0: number, top: number, bot: number, t: number, on: number) {
	const vids = tv();
	if (!vids.length || on <= 0) return;
	const ux = 480 / 1920, uy = (bot - top) / 872;
	ADMIN_SCREENS.forEach(([sx, sy, sw, sh], i) => {
		const x = x0 + sx * ux, y = top + sy * uy, w = sw * ux, h = sh * uy;
		// each screen its own video, each switching at its own moment
		const k = t / SHOW_S + i * 0.37;
		const n = Math.floor(k), f = k - n;
		const a = vids[(n + i) % vids.length], b = vids[(n + i + 1) % vids.length];
		c.save();
		c.beginPath();
		c.rect(x, y, w, h);
		c.clip();
		c.fillStyle = '#05070a';
		c.fillRect(x, y, w, h);
		const flick = 0.9 + 0.1 * Math.sin(t * 9.1 + i * 2) * Math.sin(t * 2.3 + i);
		c.globalAlpha = on * flick;
		pan(c, a, x, y, w, h, f);
		if (f > 0.85) {
			c.globalAlpha = on * flick * ((f - 0.85) / 0.15);
			pan(c, b, x, y, w, h, 0);
		}
		// the screen's lines
		c.globalAlpha = 0.12 * on;
		c.fillStyle = '#000';
		for (let ly = y; ly < y + h; ly += 1) c.fillRect(x, ly, w, 0.35);
		c.restore();
		// its light on the wall and the desk
		c.save();
		c.globalAlpha = 0.22 * on * flick;
		c.globalCompositeOperation = 'screen';
		const g = c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * 1.3);
		g.addColorStop(0, 'rgba(150,180,255,0.9)');
		g.addColorStop(1, 'rgba(150,180,255,0)');
		c.fillStyle = g;
		c.fillRect(x - w * 1.3, y - w * 1.3, w * 3.6, w * 3.6);
		c.restore();
	});
}
/** a still drifting slowly across its screen (f 0 … 1 through its turn) */
function pan(c: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, f: number) {
	const s = 1.12 + f * 0.06;
	const iw = w * s, ih = (iw * img.naturalHeight) / img.naturalWidth;
	const hh = Math.max(ih, h * s), ww = (hh * img.naturalWidth) / img.naturalHeight;
	c.drawImage(img, x - (ww - w) * (0.15 + 0.7 * f), y - (hh - h) / 2, ww, hh);
}
