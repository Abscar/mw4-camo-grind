/** Which component draws each extra header widget (headerWidgets.ts EXTRA_WIDGETS). */
import type { Component } from 'svelte';
import type { ExtraWidgetId } from '#lib/headerWidgets.ts';
import WDivergence from './WDivergence.svelte';
import WRing from './WRing.svelte';
import WNext from './WNext.svelte';
import WSeason from './WSeason.svelte';
import WBurgers from './WBurgers.svelte';
import WRadar from './WRadar.svelte';
import WRadio from './WRadio.svelte';
import WMeta from './WMeta.svelte';
import WBalance from './WBalance.svelte';
import WJackpot from './WJackpot.svelte';
import WClock420 from './WClock420.svelte';
import WStreak from './WStreak.svelte';
import WRandom from './WRandom.svelte';
import WNote from './WNote.svelte';
import WToy from './WToy.svelte';

export const EXTRA_COMPONENTS: Record<ExtraWidgetId, Component> = {
	divergence: WDivergence,
	ring: WRing,
	next: WNext,
	season: WSeason,
	burgers: WBurgers,
	radar: WRadar,
	radio: WRadio,
	meta: WMeta,
	balance: WBalance,
	jackpot: WJackpot,
	clock420: WClock420,
	streak: WStreak,
	random: WRandom,
	note: WNote,
	toy: WToy
};
