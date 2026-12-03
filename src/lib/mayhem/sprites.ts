/**
 * Finished pictures for Abscars Madness (2026-11-29, the user: the drawings Claude found too simple were redrawn by
 * a designer and swapped in). Each is a transparent webp in src/lib/assets/mayhem/sprites/ (hashed on the site,
 * inlined in the offline file). The canvas code keeps its old drawing as a fallback until the picture has loaded.
 * The orders + the delivered sheets are in ritningar/till-designer/ (private).
 */

type Ctx = CanvasRenderingContext2D;

// new URL(…, import.meta.url) rather than an import: Vite still hashes / inlines the files, and the Node tests (which
// load painter.ts through the engine) can read this module without choking on a .webp import
const URLS = {
	revolver: new URL('../assets/mayhem/sprites/revolver.webp', import.meta.url).href,
	// the enemies' / squad mates' guns (gunArt.ts, 2026-12-01; replaced the designer's drum SMG)
	'gun-pistol': new URL('../assets/mayhem/sprites/gun-pistol.webp', import.meta.url).href,
	'gun-smg': new URL('../assets/mayhem/sprites/gun-smg.webp', import.meta.url).href,
	'gun-ar': new URL('../assets/mayhem/sprites/gun-ar.webp', import.meta.url).href,
	'gun-shotgun': new URL('../assets/mayhem/sprites/gun-shotgun.webp', import.meta.url).href,
	'gun-lmg': new URL('../assets/mayhem/sprites/gun-lmg.webp', import.meta.url).href,
	'gun-marksman': new URL('../assets/mayhem/sprites/gun-marksman.webp', import.meta.url).href,
	'gun-sniper': new URL('../assets/mayhem/sprites/gun-sniper.webp', import.meta.url).href,
	'gun-launcher': new URL('../assets/mayhem/sprites/gun-launcher.webp', import.meta.url).href,
	chicken: new URL('../assets/mayhem/sprites/chicken.webp', import.meta.url).href,
	knives: new URL('../assets/mayhem/sprites/knives.webp', import.meta.url).href,
	tesla: new URL('../assets/mayhem/sprites/tesla.webp', import.meta.url).href,
	// the rest of the gadgets, GPT-painted (2026-12-03, ritningar/till-designer/41-prylar-vapen)
	boots: new URL('../assets/mayhem/sprites/gadget-boots.webp', import.meta.url).href,
	boomerang: new URL('../assets/mayhem/sprites/gadget-boomerang.webp', import.meta.url).href,
	disco: new URL('../assets/mayhem/sprites/gadget-disco.webp', import.meta.url).href,
	hole: new URL('../assets/mayhem/sprites/gadget-hole.webp', import.meta.url).href,
	cloud: new URL('../assets/mayhem/sprites/gadget-cloud.webp', import.meta.url).href,
	burger: new URL('../assets/mayhem/sprites/gadget-burger.webp', import.meta.url).href
} as const;
export type SpriteId = keyof typeof URLS;

const pics = new Map<SpriteId, HTMLImageElement>();

/** the picture once it has loaded (starts loading on the first ask), else null */
export function sprite(id: SpriteId): HTMLImageElement | null {
	if (typeof Image === 'undefined') return null;
	let img = pics.get(id);
	if (!img) {
		img = new Image();
		img.decoding = 'async';
		img.src = URLS[id];
		pics.set(id, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Draw a picture `w` units wide (height keeps its shape) with its anchor (ax, ay = shares of the picture, 0..1) on
 * (x, y). Returns false while it hasn't loaded, so the caller can draw its old drawing instead.
 */
export function drawSprite(c: Ctx, id: SpriteId, x: number, y: number, w: number, ax = 0.5, ay = 0.5): boolean {
	const img = sprite(id);
	if (!img) return false;
	const h = (w * img.naturalHeight) / img.naturalWidth;
	c.drawImage(img, x - w * ax, y - h * ay, w, h);
	return true;
}
