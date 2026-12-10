/**
 * Abscars Madness: the Studio's backgrounds as pictures (2026-12-10). sceneEdit.ts BACKDROPS says which there are; this
 * turns one into a URL (for small pictures and the scene screen) and a loaded picture (the recording stage in render.ts,
 * the scene screen's canvas). A level background is its small mission picture (missionPics.ts).
 */
import { levelPic } from './missionPics.ts';
import type { Backdrop } from './sceneEdit.ts';

// (render.ts is reached from the engine in Node tests, where import.meta.glob doesn't exist: no pictures there)
let FILES: Record<string, string> = {};
try {
	FILES = import.meta.glob(['../assets/mayhem/hq/*.webp', '../assets/mayhem/trip/*.webp', '../assets/mayhem/skeddbar/*.webp'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	// plain Node
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/assets\/mayhem\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();

/** the picture's URL (a painting's file, or a level's small picture) */
export const backdropUrl = (b: Backdrop): string | null => (b.file ? (URLS.get(b.file) ?? null) : b.pic ? levelPic(b.pic) : null);
/** a painting's picture once loaded (starts loading it the first time it's asked for), else null */
export function filePic(file: string): HTMLImageElement | null {
	const url = URLS.get(file);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(file);
	if (!img) {
		img = new Image();
		img.src = url;
		pics.set(file, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}
