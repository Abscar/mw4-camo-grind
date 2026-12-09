/**
 * The Cave's painted pictures (2026-12-09, Shuno: "kör igång att rita om the cave, även stenhindret som skulle fräshas upp").
 * GPT-made in ritningar/till-designer/54-grottan (orders in beställning.txt), cut by its verktyg/cut-cave.mjs into
 * assets/mayhem/cave/: rock / wall (seamless tiles: the rock mass and the back wall), far (the far cavern, repeats
 * sideways), moss / ceil (strips along floors and ceilings, transparent, repeat sideways), crack / hard (seamless tiles:
 * the cracked rock the pickaxe breaks and the hard rock of the Hardened Pickaxe), plus the props (see CaveProp). caveArt.ts draws them; its old
 * drawings stay as the fallback while a picture loads (and in Node tests). Loaded lazily, null until loaded.
 */
// (render.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob('../assets/mayhem/cave/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	FILES = {};
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();
let version = 0;

export type CavePic = 'rock' | 'wall' | 'far' | 'moss' | 'ceil' | 'crack' | 'hard' | CaveProp;
/** the props (2026-12-09, second round): side views, transparent, base at the bottom */
export type CaveProp = 'furnace' | 'furnace-lit' | 'bench' | 'fire' | 'lift' | 'ore-iron' | 'ore-gold' | 'shroom' | 'crystal' | 'pick' | 'lamp' | 'pedestal' | 'sack';

/** a picture by name once it has loaded, else null (starts loading it) */
export function cavePic(name: CavePic): HTMLImageElement | null {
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

/** goes up each time a picture finishes loading (cached rock squares drawn without it are redrawn) */
export function caveVersion(): number {
	return version;
}

/** start loading everything (the cave calls it on its first frame) */
export function warmCave() {
	for (const k of URLS.keys()) cavePic(k as CavePic);
}
