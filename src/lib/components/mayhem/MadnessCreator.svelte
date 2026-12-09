<!--
	Abscars Madness: the creator tools (2026-12-09), one door for the tools you build the game with yourself: the Posing
	studio (moves), the Director (scenes + the record button) and the Textbook (the game's words). Opens from the HQ's Esc menu (station `pose`); it is
	meant to move into its own room in the HQ once that room is painted. A new tool = a tab here.
-->
<script lang="ts" module>
	export type CreatorTab = 'pose' | 'dir' | 'text';
	let lastTab: CreatorTab = 'pose';
	/** open on this tab next time (the page sets it when a recording ends) */
	let skipDesk = false;
	export function creatorTab(t: CreatorTab) {
		lastTab = t;
		skipDesk = true;
	}
</script>

<script lang="ts">
	import { POSE_TEXT as T } from '#lib/i18n/mayhem.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import MadnessPoseStudio from './MadnessPoseStudio.svelte';
	import MadnessDirector from './MadnessDirector.svelte';
	import MadnessTextbook from './MadnessTextbook.svelte';
	import MadnessDesk, { DESK_PHOTO } from './MadnessDesk.svelte';

	let { look, onclose, onrecord }: { look: Look; onclose: () => void; onrecord: (scene?: string, actor?: number) => void } = $props();
	let tab = $state<CreatorTab>(lastTab);
	/** you start at the desk (his own photo, MadnessDesk) when the photo is on this machine */
	let atDesk = $state(!!DESK_PHOTO && !skipDesk);
	skipDesk = false;
	const TABS: readonly CreatorTab[] = ['pose', 'dir', 'text'];
	function go(t: CreatorTab) {
		tab = t;
		lastTab = t;
	}
</script>

{#snippet nav()}
	<div class="ct-tabs" role="tablist">
		{#if DESK_PHOTO}<button type="button" class="ct-tab" data-creator-desk onclick={() => (atDesk = true)} title={T.desk.title} aria-label={T.desk.title}>⌂</button>{/if}
		{#each TABS as t (t)}
			<button type="button" role="tab" class="ct-tab" class:on={tab === t} aria-selected={tab === t} data-creator-tab={t} onclick={() => go(t)}>{T.tabs[t]}</button>
		{/each}
	</div>
{/snippet}

{#if atDesk}
	<MadnessDesk {onclose} onpick={(t) => (go(t), (atDesk = false))} />
{:else if tab === 'dir'}
	<MadnessDirector {look} {onclose} {onrecord} {nav} />
{:else if tab === 'text'}
	<MadnessTextbook {onclose} {nav} />
{:else}
	<MadnessPoseStudio {look} {onclose} {nav} />
{/if}

<style>
	.ct-tabs {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 999px;
		background: var(--mx-well);
		border: 1px solid var(--mx-line);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.4);
		align-self: center;
	}
	.ct-tab {
		min-height: 32px;
		padding: 4px 14px;
		border-radius: 999px;
		border: 0;
		background: none;
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		letter-spacing: 0.04em;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.ct-tab:hover {
		color: var(--mx-ink);
	}
	.ct-tab.on {
		color: #1a0a02;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 3px 8px -3px rgb(232 137 58 / 0.7);
	}
</style>
