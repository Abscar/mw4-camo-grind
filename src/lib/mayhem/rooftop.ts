/**
 * The rooftop (an easter egg, 2026-11-30; the user: "a stairwell somewhere, click it and you go up and stand looking
 * out over the city like a caped hero, and it turns into a background you can print"). A narrow fire escape is bolted
 * to the wall at the far left of the Helipad; use it and your operator climbs to the very top of the HQ and stands on
 * the corner ledge over the night city (rooftopArt.ts draws both). The view can be saved as a desktop / phone
 * wallpaper or printed. Nothing to win, nothing saved.
 */
import { FLOORS } from './hq.ts';

/** where you stand to take the stairs (the Helipad, floor 0, left of the ladder at x 1020) */
export const ROOF_STAIRS = { floor: 0 as const, x: 984, y: FLOORS[0] };
/** the fire escape's drawn width, centred on ROOF_STAIRS.x */
export const STAIRS_W = 40;

export function nearRoof(p: { x: number; y: number; onGround: boolean; climbing: number | null }): boolean {
	return p.onGround && p.climbing === null && Math.abs(p.y - ROOF_STAIRS.y) < 3 && Math.abs(p.x - ROOF_STAIRS.x) < 24;
}

/** the wallpaper sizes (px): a wide desktop picture and a tall phone one */
export const WALLPAPERS = {
	desktop: { w: 2560, h: 1440 },
	phone: { w: 1290, h: 2796 }
} as const;
export type WallpaperKind = keyof typeof WALLPAPERS;

export const fileName = (k: WallpaperKind) => `abscars-madness-rooftop-${WALLPAPERS[k].w}x${WALLPAPERS[k].h}.png`;

export const ROOF_TEXT = {
	prompt: 'Take the stairs up',
	climbing: 'Up the fire escape…',
	kicker: 'HQ · The roof',
	title: 'Over the city',
	desktop: 'Save desktop wallpaper',
	phone: 'Save phone wallpaper',
	desktopShort: 'Desktop',
	phoneShort: 'Phone',
	downShort: 'Go down',
	print: 'Print',
	down: 'Head back down',
	hideHint: 'Tap the view to hide the buttons',
	saved: 'Saved to your downloads',
	busy: 'Making the picture…',
	failed: 'Could not make the picture on this device'
} as const;
