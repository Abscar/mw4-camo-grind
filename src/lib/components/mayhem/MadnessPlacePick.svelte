<!--
	Abscars Madness: WHERE A SCENE IS (2026-12-10, the user: "kanske till och med i efterhand ändra bakgrunden och ändra
	vart vi är någonstans"). Three groups (the levels' looks, the HQ rooms, the places), each a row of pictures; a click
	picks one. Used when a new scene is made (MadnessStudio) and to change it afterwards (MadnessTimeline). The list:
	sceneEdit.ts BACKDROPS, the pictures: sceneBackdrops.ts.
-->
<script lang="ts">
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import { BACKDROPS, BACKDROP_BY_ID, type Backdrop } from '#lib/mayhem/sceneEdit.ts';
	import { backdropUrl } from '#lib/mayhem/sceneBackdrops.ts';

	let { value, onpick }: { value: string; onpick: (id: string) => void } = $props();
	const T = P.studio;
	const GROUPS = ['level', 'hq', 'place'] as const;
	// svelte-ignore state_referenced_locally
	let group = $state<Backdrop['group']>(BACKDROP_BY_ID.get(value)?.group ?? 'level');
	const shown = $derived(BACKDROPS.filter((b) => b.group === group));
</script>

<div class="pp">
	<div class="pp-tabs" role="tablist" aria-label={T.place}>
		{#each GROUPS as g (g)}
			<button type="button" role="tab" aria-selected={group === g} class:on={group === g} data-place-group={g} onclick={() => (group = g)}>{T.groups[g]}</button>
		{/each}
	</div>
	<div class="pp-grid" role="radiogroup" aria-label={T.place}>
		{#each shown as b (b.id)}
			{@const url = backdropUrl(b)}
			<button type="button" role="radio" aria-checked={value === b.id} class="pp-pic" class:on={value === b.id} data-studio-place={b.id} onclick={() => onpick(b.id)} style:background-image={url ? `url(${url})` : undefined}>
				<b>{T.places[b.id] ?? b.id}</b>
			</button>
		{/each}
	</div>
</div>

<style>
	.pp {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.pp-tabs {
		display: flex;
		gap: 3px;
		padding: 3px;
		align-self: flex-start;
		border-radius: 999px;
		background: var(--mx-well);
		border: 1px solid var(--mx-line);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.4);
	}
	.pp-tabs button {
		min-height: 36px;
		padding: 4px 16px;
		border-radius: 999px;
		border: 0;
		background: none;
		color: var(--mx-dim);
		font: inherit;
		font-size: 14px;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.pp-tabs button:hover {
		color: var(--mx-ink);
	}
	.pp-tabs button.on {
		color: #1a0a02;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 3px 8px -3px rgb(232 137 58 / 0.7);
	}
	.pp-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
		gap: 8px;
	}
	.pp-pic {
		position: relative;
		aspect-ratio: 16 / 9;
		padding: 0;
		border-radius: 12px;
		border: 2px solid rgb(255 255 255 / 0.12);
		background: #1c1b16 center / cover;
		overflow: hidden;
		cursor: pointer;
		color: #fff3dc;
		font: inherit;
		box-shadow: 0 8px 18px -10px rgb(0 0 0 / 0.9);
		transition:
			transform 0.14s,
			border-color 0.14s,
			filter 0.14s;
		filter: saturate(0.75) brightness(0.8);
	}
	.pp-pic b {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 14px 6px 5px;
		font-size: 13px;
		text-align: center;
		background: linear-gradient(180deg, transparent, rgb(0 0 0 / 0.85));
	}
	.pp-pic:hover,
	.pp-pic:focus-visible {
		transform: translateY(-2px);
		filter: none;
		outline: none;
	}
	.pp-pic.on {
		border-color: #f2b45c;
		filter: none;
		box-shadow:
			0 0 0 3px rgb(242 180 92 / 0.3),
			0 10px 22px -10px rgb(232 137 58 / 0.8);
	}
</style>
