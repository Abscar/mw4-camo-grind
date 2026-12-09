<!--
	Abscars Madness: the creator tools (2026-12-09), one door for the tools you build the game with yourself: the Posing
	studio (moves), the Director (scenes + the record button) and the Textbook (the game's words). Opens at the desk in the Admin room (station `pose`)
	on the Studio's first screen (MadnessStudio: Record / Fine-tune / Watch + your latest scenes); the three tools are under its
	"More tools". A new tool = a tab here.
-->
<script lang="ts" module>
	export type CreatorTab = 'pose' | 'dir' | 'text';
	/** 'home' = the Studio's first screen (MadnessStudio), 'edit' / 'watch' = one scene on the timeline (MadnessTimeline) */
	type View = CreatorTab | 'home' | 'edit' | 'watch';
	let next: { view: View; scene: string } | null = null;
	/** open here next time (the page sets it when a recording ends: 'edit' + the scene it went into) */
	export function creatorTab(t: View, scene = '') {
		next = { view: t, scene };
	}
</script>

<script lang="ts">
	import { POSE_TEXT as T } from '#lib/i18n/mayhem.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import MadnessPoseStudio from './MadnessPoseStudio.svelte';
	import MadnessDirector, { directorOpen } from './MadnessDirector.svelte';
	import MadnessTextbook from './MadnessTextbook.svelte';
	import MadnessStudio from './MadnessStudio.svelte';
	import MadnessTimeline from './MadnessTimeline.svelte';

	let { look, onclose, onrecord }: { look: Look; onclose: () => void; onrecord: (scene?: string, actor?: number) => void } = $props();
	// you always sit down at the Studio's first screen (2026-12-09: one big Record, three modes, your latest scenes)
	const first = next && ((next.view !== 'edit' && next.view !== 'watch') || next.scene) ? next : null;
	next = null;
	let view = $state<View>(first?.view ?? 'home');
	let sceneId = $state(first?.scene ?? '');
	const TABS: readonly CreatorTab[] = ['pose', 'dir', 'text'];
	const go = (v: View) => (view = v);
</script>

{#snippet nav()}
	<div class="ct-tabs" role="tablist">
		<button type="button" class="ct-tab" data-creator-home onclick={() => go('home')} title={T.studio.title} aria-label={T.studio.title}>⌂ {T.studio.title}</button>
		{#each TABS as t (t)}
			<button type="button" role="tab" class="ct-tab" class:on={view === t} aria-selected={view === t} data-creator-tab={t} onclick={() => go(t)}>{T.tabs[t]}</button>
		{/each}
	</div>
{/snippet}

{#if view === 'home'}
	<MadnessStudio {look} {onclose} {onrecord} ontool={go} onscene={(id, m) => ((sceneId = id), go(m))} />
{:else if view === 'edit' || view === 'watch'}
	{#key sceneId + view}
		<MadnessTimeline {look} {sceneId} mode={view} onclose={() => go('home')} {onrecord} onall={(id) => (directorOpen(id), go('dir'))} />
	{/key}
{:else if view === 'dir'}
	<MadnessDirector {look} {onclose} {onrecord} {nav} />
{:else if view === 'text'}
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
