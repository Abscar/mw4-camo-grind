/**
 * The painted pictures of a trip (trips.ts; 2026-12-02): GPT-made (order in ritningar/till-designer/31-gps-resa),
 * in assets/mayhem/trip/: `skylt.webp` (the green exit sign on its posts, no words: the game writes the place on
 * it), `nav.webp` (the navigator's screen in the dashboard) and one arrival picture per place (`<place id>.webp`).
 * Loaded lazily the first time they're asked for; null until loaded (the road then shows a plain sign).
 */
// (carRunArt.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/trip/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	FILES = {};
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();

/** a picture's address (for an <img> or a CSS background), or null if it isn't painted yet */
export function tripUrl(name: string): string | null {
	return URLS.get(name) ?? null;
}

/** a picture by name once it has loaded, else null (starts loading it) */
export function tripPic(name: string): HTMLImageElement | null {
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
