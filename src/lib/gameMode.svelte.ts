/**
 * Game mode (2026-11-29, the user: "when you start Abscars Madness nothing else should be running in the
 * background, nothing that draws on the website, and the game shouldn't draw anything on the website").
 * While the game is open the rest of the page sleeps: it is display: none (app.css, html[data-madness]), so no
 * animation, layout or painting runs, and every timer that reads the network or plays something checks
 * `pageAwake()` instead of only "is the tab visible". The game itself is loaded on the first tap
 * (MadnessLauncher.svelte) and fully closed again when you leave it.
 * Browser only (the page's code calls these from effects and handlers).
 */

import { untrack } from 'svelte';

export const gameMode = $state({ on: false });

/** The site is on screen: the tab is visible and the game isn't open over it. */
export function pageAwake(): boolean {
	return !gameMode.on && document.visibilityState === 'visible';
}

/**
 * Turn game mode on / off. The site's visibility handlers check `pageAwake()`, so they are nudged with a
 * visibilitychange event, as if the tab had been hidden / shown (the game's own handlers read document.hidden,
 * which this doesn't change, so they don't pause the game).
 */
export function setGameMode(on: boolean): void {
	// untracked: called from an effect, which must not start depending on the flag it sets or on anything the
	// visibility handlers read
	untrack(() => {
		if (gameMode.on === on) return;
		gameMode.on = on;
		document.documentElement.toggleAttribute('data-madness', on);
		document.dispatchEvent(new Event('visibilitychange'));
	});
}
