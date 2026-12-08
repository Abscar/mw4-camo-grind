/**
 * Painted level backdrops (2026-12-08, Kebabrundan's tower blocks): a level with `backdrop: '<name>'` draws GPT-painted
 * parallax layers `assets/mayhem/backdrops/<name>-1.webp` (far: opaque sky + skyline), `<name>-2.webp` (nearer, cut out
 * from magenta) behind the play area instead of its theme's code-drawn arena. Until layer 1 has loaded (or if the file
 * is missing) the theme's own picture is drawn, so nothing is ever blank.
 */
let FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob and gets no pictures)
	FILES = import.meta.glob('../assets/mayhem/backdrops/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* no pictures */
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();

function pic(key: string): HTMLImageElement | null {
	const url = URLS.get(key);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(key);
	if (!img) {
		img = new Image();
		img.src = url;
		pics.set(key, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}

/** each layer: k = view units per picture pixel, f / fy = how much it follows the camera (0 = pinned to the screen),
 * base = how far below the screen's bottom the picture's bottom edge sits when the camera is at its lowest, tile = repeats sideways
 * (the cut-out layers are cropped on sky gaps so the seams don't show) */
const LAYERS = [
	{ k: 0.6, f: 0.06, fy: 0.05, base: 40, tile: false },
	{ k: 0.4, f: 0.22, fy: 0.1, base: -50, tile: true }
];
/** the dusk haze laid over the far layers so the play area reads in front */
const HAZE = 'rgba(24, 34, 38, 0.28)';

/**
 * Draws the backdrop in view units (the caller's transform = the view scale, no camera offset). False while the far
 * layer hasn't loaded: the caller then draws the theme's arena instead. low = the camera's lowest y (H - VH).
 */
export function drawBackdrop(c: CanvasRenderingContext2D, name: string, cx: number, cy: number, vw: number, vh: number, low: number): boolean {
	const far = pic(`${name}-1`);
	if (!far) return false;
	for (const [i, L] of LAYERS.entries()) {
		const img = i === 0 ? far : pic(`${name}-${i + 1}`);
		if (!img) continue;
		const dw = img.naturalWidth * L.k;
		const dh = img.naturalHeight * L.k;
		const y = vh + L.base + (low - cy) * L.fy - dh;
		if (L.tile) {
			let x = -((((cx * L.f) % dw) + dw) % dw);
			for (; x < vw; x += dw) c.drawImage(img, x, y, dw + 0.5, dh);
		} else {
			// one wide picture: slide it across, never past its edges
			const x = -Math.min(Math.max(0, dw - vw), cx * L.f);
			c.drawImage(img, x, y, dw, dh);
			if (y > 0) {
				// a very tall camera: the sky's top colour goes on up
				c.fillStyle = '#1c262b';
				c.fillRect(0, 0, vw, y + 1);
			}
		}
		c.fillStyle = HAZE;
		c.fillRect(0, 0, vw, vh);
	}
	return true;
}
