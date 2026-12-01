/**
 * The HQ rooms' painted pictures (2026-12-01, the user: "snygga till resten av headquartersen så att den är lite i samma
 * stil" as the Brawl Club). Each room can have a GPT-painted backdrop `assets/mayhem/hq/<roomId>.webp`, cropped so its
 * bottom edge is the room's floor line and its width is the room's width (4 px per world unit). While a room has one,
 * hqRender.ts draws the picture instead of that room's own drawing and only puts the moving / changing bits on top
 * (hqPaintedLive.ts). A missing file just means the old drawing is used. Orders: ritningar/till-designer/21-hq-rum.
 */
import type { RoomId } from './hq.ts';

const FILES = import.meta.glob('../assets/mayhem/hq/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));
const pics = new Map<string, HTMLImageElement>();
const listeners = new Set<(id: RoomId) => void>();

/** this room has a painted picture (it may still be loading) */
export function hasRoomPic(id: RoomId): boolean {
	return URLS.has(id);
}

/** the room's picture once it has loaded, else null (starts loading it the first time it's asked for) */
export function roomPic(id: RoomId | `${RoomId}-${string}`): HTMLImageElement | null {
	const url = URLS.get(id);
	if (!url || typeof Image === 'undefined') return null;
	let img = pics.get(id);
	if (!img) {
		img = new Image();
		img.onload = () => listeners.forEach((f) => f(id as RoomId));
		img.src = url;
		pics.set(id, img);
	}
	return img.complete && img.naturalWidth > 0 ? img : null;
}

/** called when a room's picture has loaded (hqRender redraws that room's cached picture) */
export function onRoomPic(f: (id: RoomId) => void): () => void {
	listeners.add(f);
	return () => listeners.delete(f);
}
