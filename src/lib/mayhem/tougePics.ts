/**
 * The drift run's painted pictures (2026-12-01, the touge rebuild; the user: "använd GPT till allt designvis").
 * GPT-made in ritningar/till-designer/25-touge, cut by .claude/testing/touge/cut.mjs into assets/mayhem/touge/:
 * car-<id>.webp (top views, nose to the RIGHT, transparent), skog / asfalt / grus.webp (seamless tiles), and the
 * props rail / gantry / cone / lantern / tree.webp (top views, transparent). Loaded lazily the first time they're
 * asked for; null until loaded.
 */
// (render.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/touge/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	FILES = {};
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();
let version = 0;

/** a picture by name once it has loaded, else null (starts loading it) */
export function tougePic(name: string): HTMLImageElement | null {
	const url = URLS.get(name);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(name);
	if (!img) {
		img = new Image();
		img.decoding = 'async';
		img.onload = () => version++;
		img.src = url;
		pics.set(name, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}

/** goes up each time a picture finishes loading (cached tiles drawn without it are redrawn) */
export function tougeVersion(): number {
	return version;
}

/** start loading everything (the drift run calls it while the car arrives) */
export function warmTouge() {
	for (const k of URLS.keys()) tougePic(k);
}
