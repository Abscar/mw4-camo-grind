/**
 * The minigames' GPT-painted pictures (2026-12-02, the user: "typ alla minigames … vi kan behålla som de är, bara att vi
 * gör dem snyggare"). One file per picture, `assets/mayhem/minis/<name>.webp` (backdrops 16:9, sprites cut out of
 * magenta sheets), orders in ritningar/till-designer/30-minispel (private). Each minigame's art file asks for its
 * pictures by name and keeps its old drawing while a picture is missing or still loading, so nothing ever breaks.
 * Pictures load lazily (the first time a minigame asks), never all at start.
 */
let FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob and gets no pictures)
	FILES = import.meta.glob('../assets/mayhem/minis/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* no pictures */
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();

/** the picture once it has loaded, else null (starts loading it the first time) */
export function miniPic(name: string): HTMLImageElement | null {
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

/** draw a backdrop picture over the whole w × h (cover crop); false = not there (yet) */
export function drawBackdrop(c: CanvasRenderingContext2D, name: string, w: number, h: number): boolean {
	const img = miniPic(name);
	if (!img) return false;
	const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
	const dw = img.naturalWidth * k;
	const dh = img.naturalHeight * k;
	c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
	return true;
}

/**
 * draw a cut-out sprite with its anchor (ax, ay as 0–1 of the picture) at (x, y), `h` tall; false = not there (yet)
 */
export function drawSprite(c: CanvasRenderingContext2D, name: string, x: number, y: number, h: number, ax = 0.5, ay = 1): boolean {
	const img = miniPic(name);
	if (!img) return false;
	const w = (h * img.naturalWidth) / img.naturalHeight;
	c.drawImage(img, x - w * ax, y - h * ay, w, h);
	return true;
}
