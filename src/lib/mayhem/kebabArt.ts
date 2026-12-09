/**
 * Kebabrundan (kebab.ts): the kebab bag in your hand and Da Jeeven waiting at his roof door. Nothing is drawn by hand
 * here: the bag is a GPT picture (`assets/mayhem/kebab/kebab-bag.webp`, nothing drawn until it has loaded), its steam is
 * the war-film kit's smoke puff (warfilm.ts) in white, Da Jeeven is the squad's own painted figure (painter.ts).
 */
import type { Fighter } from './engine.ts';
import type { KebabRun } from './kebab.ts';
import { KEBAB } from './kebab.ts';
import { BACK_HAND, LOOKS, paintFigure } from './painter.ts';
import { groundShadow, smokeBall } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

// (render.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/kebab/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	FILES = {};
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();
function pic(name: string): HTMLImageElement | null {
	const url = URLS.get(name);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(name);
	if (!img) {
		img = new Image();
		img.decoding = 'async';
		img.src = url;
		pics.set(name, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}

/** how tall the bag is drawn (world px; the operator is 91 tall: a takeaway bag ≈ a quarter of him) */
const BAG_H = 24;

/** the bag hangs from your back hand by its handles (2026-12-09, the user: "hur håller han påsen med sin röv?"): the
 *  hand is where the painter last put it, so the bag swings with the arm instead of sitting on your backside */
export function drawKebab(c: Ctx, k: KebabRun, p: Fighter, t: number) {
	let x = p.x - p.facing * 6 * p.scale;
	let y = p.y - 47 * p.scale;
	if (BACK_HAND.ok && typeof c.getTransform === 'function') {
		const m = c.getTransform().invertSelf();
		x = m.a * BACK_HAND.x + m.c * BACK_HAND.y + m.e;
		y = m.b * BACK_HAND.x + m.d * BACK_HAND.y + m.f;
	}
	const img = pic('kebab-bag');
	if (img) {
		const h = BAG_H * p.scale;
		const w = (img.naturalWidth / img.naturalHeight) * h;
		c.save();
		c.translate(x, y);
		// it hangs straight down from the fist and trails a little behind as you run
		c.rotate(Math.sin(p.walk * 3) * 0.08 + p.vx * 0.00012);
		if (p.facing < 0) c.scale(-1, 1);
		c.drawImage(img, -w / 2, -2 * p.scale, w, h);
		c.restore();
	}
	y += BAG_H * p.scale * 0.35; // the steam comes out of the bag's open top
	// the steam: more and whiter the hotter it is, none when it's cold
	const heat = k.heat / KEBAB.max;
	if (heat > 0.2) {
		const n = heat > 0.7 ? 3 : heat > 0.4 ? 2 : 1;
		for (let i = 0; i < n; i++) {
			const ph = (t * 0.9 + i / n) % 1;
			smokeBall(c, x + Math.sin(t * 2 + i * 2) * 3, y - 4 - ph * 26, 3 + ph * 5, (1 - ph) * 0.32 * heat, [236, 232, 224]);
		}
	}
}

/** Da Jeeven at his roof door next to the exit, facing you, waiting for his food */
export function drawJeeven(c: Ctx, exitX: number, floorY: number, me: { x: number }, t: number) {
	const x = exitX + 46;
	const facing: 1 | -1 = me.x > x ? 1 : -1;
	groundShadow(c, x, floorY, 20, 0.5);
	paintFigure(c, LOOKS.jeeven ?? LOOKS.abscar, x, floorY, 1, { facing, aim: facing > 0 ? 0.9 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t }, 77, null);
}
