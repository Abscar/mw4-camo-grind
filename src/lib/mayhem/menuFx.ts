/*
 * Menu motion + menu sounds (2026-12-09, Shuno's Idébank ideas 2 + 3: "sounds when menus open and close" and "smooth
 * menu transitions, today everything just jumps"). One place for every menu in the game, so no panel does its own:
 *  - menuOpen / menuClose: the soft open / close clips (meny-oppna / meny-stang, ElevenLabs)
 *  - menuClick: the button tick, wired once on the game's root for every .mh-btn (the press-down itself is CSS)
 *  - menuFilm: the big changes (opening a station, going into a level, back to the HQ): a black film strip sweeps
 *    across the screen with the meny-film swoosh, uncovering the new screen that was switched in under it
 *  - panelOut: a Svelte out-transition, the closing panel sinks and fades instead of vanishing
 * The look lives in madness-ui.css (.mh-filmstrip, motion only, no new art). Reduced motion: no strip, no slide (the
 * sounds stay, they aren't motion). The clips go through sfx.clip, so mute and the volume setting count.
 */
import { madSound as sfx } from './sound.ts';

let reduceQ: MediaQueryList | null | undefined;
/** the player asked the system for less motion */
export function lessMotion(): boolean {
	if (reduceQ === undefined) reduceQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
	return !!reduceQ?.matches;
}

/** fetch the menu clips (once, after the first click has woken the sound) */
export function menuPreload() {
	sfx.preloadGroups('meny');
}
export function menuOpen() {
	sfx.clip('meny-oppna');
}
export function menuClose() {
	sfx.clip('meny-stang');
}
export function menuClick() {
	sfx.clip('meny-klick', false);
}

/** how long the strip takes to cross (ms); keep in step with .mh-filmstrip in madness-ui.css */
export const FILM_MS = 560;

/**
 * The film strip: call it in the same moment the screen switches. It starts covering everything, then sweeps off to
 * the right, so the jump to the new screen is never seen. `root` = the game's .mh element (the strip lives in it, so
 * it is in fullscreen too and wears the menu skin).
 */
export function menuFilm(root: HTMLElement | null | undefined) {
	sfx.clip('meny-film');
	if (!root || lessMotion() || typeof document === 'undefined') return;
	root.querySelector(':scope > .mh-filmstrip')?.remove();
	const strip = document.createElement('div');
	strip.className = 'mh-filmstrip';
	strip.setAttribute('aria-hidden', 'true');
	root.append(strip);
	const done = () => strip.remove();
	strip.addEventListener('animationend', done, { once: true });
	// a hidden tab doesn't run animations: never leave the strip over the game
	setTimeout(done, FILM_MS + 400);
}

/** Svelte out-transition for a closing panel or cover: a short fade, with a small sink unless `sink` is false (a
 *  full-screen dim cover only fades) */
export function panelOut(_node: Element, { ms = 170, sink = true }: { ms?: number; sink?: boolean } = {}) {
	return {
		duration: lessMotion() ? 0 : ms,
		css: (t: number) => {
			const u = 1 - t;
			return sink ? `opacity:${t};transform:translateY(${(u * 10).toFixed(2)}px) scale(${(1 - u * 0.015).toFixed(4)})` : `opacity:${t}`;
		}
	};
}

/** the button tick for every .mh-btn under `root` (one listener for the whole game); returns the unhook */
export function hookMenuClicks(root: HTMLElement) {
	const down = (e: PointerEvent) => {
		if (e.button !== 0) return;
		// any click warms the menu clips (once), so the first panel already has its sound
		menuPreload();
		const b = (e.target as Element | null)?.closest?.('.mh-btn');
		if (!b || (b as HTMLButtonElement).disabled) return;
		menuClick();
	};
	root.addEventListener('pointerdown', down);
	return () => root.removeEventListener('pointerdown', down);
}
