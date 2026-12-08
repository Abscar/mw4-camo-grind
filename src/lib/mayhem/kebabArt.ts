/**
 * Kebabrundan (kebab.ts): the kebab bag in your hand and Da Jeeven waiting at his roof door. Nothing is drawn by hand
 * here: the bag is a GPT picture (`assets/mayhem/kebab/kebab-bag.webp`, nothing drawn until it has loaded), its steam is
 * the war-film kit's smoke puff (warfilm.ts) in white, Da Jeeven is the squad's own painted figure (painter.ts).
 */
import type { Fighter } from './engine.ts';
import type { KebabRun } from './kebab.ts';
import { KEBAB } from './kebab.ts';
import { LOOKS, paintFigure } from './painter.ts';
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

/** the bag in your back hand, swinging as you run, steaming while it's warm */
export function drawKebab(c: Ctx, k: KebabRun, p: Fighter, t: number) {
	const x = p.x - p.facing * 11;
	const y = p.y - 30 + Math.sin(p.walk * 3) * 2;
	const img = pic('kebab-bag');
	if (img) {
		const h = BAG_H * p.scale;
		const w = (img.naturalWidth / img.naturalHeight) * h;
		c.save();
		c.translate(x, y);
		c.rotate(Math.sin(p.walk * 3) * 0.12 - p.vx * 0.00008 * p.facing);
		if (p.facing < 0) c.scale(-1, 1);
		c.drawImage(img, -w / 2, -h * 0.25, w, h);
		c.restore();
	}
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
