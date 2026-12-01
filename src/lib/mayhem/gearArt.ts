/**
 * Draws the speedrun gear (gear.ts): the things lying in a level, the hook rings, the zipline cables and the rope.
 * The pictures are GPT-painted (ritningar/till-designer/26-speedrun-prylar), cut by
 * .claude/testing/speedrun-gear/gear-cut.mjs into assets/mayhem/gear/gear-<name>.webp (transparent). Loaded lazily;
 * until a picture has loaded nothing is drawn for it (only the glow).
 */
import type { Gear, GearKind } from './gear.ts';
import { GEAR, zipYAt } from './gear.ts';
import type { Fighter } from './engine.ts';
import { glow, hintText } from './levelPropsArt.ts';
import { alpha } from './warfilm.ts';

type Ctx = CanvasRenderingContext2D;

// (render.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/gear/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	FILES = {};
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/gear-(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();

/** a gear picture by name once it has loaded, else null (starts loading it) */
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

/** each thing's glow and how tall it's drawn (world px) */
const LOOK: Record<GearKind, { col: string; h: number }> = {
	hook: { col: '#ffb040', h: 22 },
	springs: { col: '#c8d4dc', h: 28 },
	crystal: { col: '#3ff0e0', h: 30 },
	holk: { col: '#8cff6a', h: 28 },
	freeze: { col: '#9fd8ff', h: 28 }
};

/** draw a picture by its height, centred on (x, y) */
function drawPic(c: Ctx, img: HTMLImageElement, x: number, y: number, h: number, a = 1) {
	const w = (img.naturalWidth / img.naturalHeight) * h;
	if (a < 1) c.globalAlpha = a;
	c.drawImage(img, x - w / 2, y - h / 2, w, h);
	if (a < 1) c.globalAlpha = 1;
}

/** the cables, the rings, the things lying around and the rope (in world space, after the level props) */
export function drawGear(c: Ctx, gear: Gear, p: Fighter, t: number, inView: (x0: number, x1: number) => boolean, grabKey: string) {
	// zipline cables: a dark steel line with a lit top edge, a post plate at each end
	for (const z of gear.zips) {
		if (!inView(Math.min(z.x0, z.x1), Math.max(z.x0, z.x1))) continue;
		c.lineCap = 'round';
		c.strokeStyle = '#1b1f20';
		c.lineWidth = 2.4;
		c.beginPath();
		c.moveTo(z.x0, z.y0);
		c.lineTo(z.x1, z.y1);
		c.stroke();
		c.strokeStyle = 'rgba(214,200,170,0.55)';
		c.lineWidth = 0.8;
		c.beginPath();
		c.moveTo(z.x0, z.y0 - 0.8);
		c.lineTo(z.x1, z.y1 - 0.8);
		c.stroke();
		for (const [x, y] of [[z.x0, z.y0], [z.x1, z.y1]]) {
			c.fillStyle = '#2a2f30';
			c.fillRect(x - 3, y - 4, 6, 8);
			c.fillStyle = 'rgba(255,207,150,0.35)';
			c.fillRect(x - 3, y - 4, 2, 8);
		}
		// the handle waits at the top end (it rides with you while you're on the cable)
		const riding = gear.zip?.z === z;
		const img = pic('zip');
		if (img && !riding) {
			const top = z.y0 < z.y1 ? { x: z.x0 + Math.sign(z.x1 - z.x0) * 14, y: 0 } : { x: z.x1 - Math.sign(z.x1 - z.x0) * 14, y: 0 };
			top.y = zipYAt(z, top.x) ?? Math.min(z.y0, z.y1);
			glow(c, top.x, top.y + 8, 16, 14, '#ffcf96', 0.18 + Math.sin(t * 3) * 0.06);
			drawPic(c, img, top.x, top.y + 9, 20);
		}
	}
	// hook rings: the bracket plate on top, the ring hanging under the point the rope ties to
	const ringPic = pic('ring');
	for (const r of gear.rings) {
		if (!inView(r.x - 20, r.x + 20)) continue;
		const near = gear.near === r;
		const live = gear.hook;
		glow(c, r.x, r.y, near ? 20 : 13, near ? 20 : 13, near ? '#ffb040' : '#ffcf96', near ? 0.45 + Math.sin(t * 8) * 0.1 : live ? 0.2 : 0.08);
		if (ringPic) drawPic(c, ringPic, r.x, r.y - 6, 30);
		if (near) hintText(c, `${grabKey}: HOOK`, r.x, r.y - 26, '#ffd27a');
	}
	// the things lying around: a slow bob and a soft glow; a taken one comes back as a faint outline first
	for (const it of gear.items) {
		if (!inView(it.x - 20, it.x + 20)) continue;
		if (it.kind === 'hook' && gear.hook) continue;
		const look = LOOK[it.kind];
		const back = it.back > 0;
		const by = it.y + Math.sin(t * 2.6 + it.x * 0.05) * 2.5;
		const a = back ? 0.18 : 1;
		glow(c, it.x, by, look.h * 0.8, look.h * 0.8, look.col, (back ? 0.08 : 0.32) + Math.sin(t * 4 + it.x) * 0.06);
		const img = pic(it.kind);
		if (img) drawPic(c, img, it.x, by, look.h, a);
	}
	// the rope: from your hands to the ring, a little sag when it's slack
	if (gear.rope && p.hp > 0) {
		const r = gear.rope.r;
		const hx = p.x, hy = p.y - GEAR.hands;
		const slack = Math.max(0, gear.rope.len - Math.hypot(hx - r.x, hy - r.y));
		c.strokeStyle = '#3a3226';
		c.lineWidth = 1.6;
		c.beginPath();
		c.moveTo(hx, hy);
		c.quadraticCurveTo((hx + r.x) / 2, (hy + r.y) / 2 + slack * 0.6, r.x, r.y);
		c.stroke();
		c.strokeStyle = alpha('#ffcf96', 0.35);
		c.lineWidth = 0.6;
		c.stroke();
	}
	// riding a cable: the handle over your hands
	if (gear.zip && p.hp > 0) {
		const img = pic('zip');
		const ly = zipYAt(gear.zip.z, p.x) ?? p.y - GEAR.hands;
		if (img) drawPic(c, img, p.x, ly + 9, 20);
	}
}

/** the Freeze Watch's look over the whole view: a cold blue cast that fades out at the end */
export function drawFreeze(c: Ctx, gear: Gear, x: number, y: number, w: number, h: number) {
	if (gear.freezeT <= 0) return;
	const k = Math.min(1, gear.freezeT / 0.4) * Math.min(1, (GEAR.freezeT - gear.freezeT) / 0.15 + 0.3);
	c.fillStyle = `rgba(150,210,255,${0.13 * k})`;
	c.fillRect(x, y, w, h);
}
