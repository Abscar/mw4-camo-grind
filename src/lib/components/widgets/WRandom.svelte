<script lang="ts">
	import { progress } from '#lib/progress.svelte.ts';
	import { WEAPONS } from '#lib/data/weapons.ts';
	import { MAX_LEVEL, LADDER } from '#lib/data/camos.ts';
	import { WEAPON_LOOKS } from '#lib/data/weaponLooks.ts';
	import { weaponSheet } from '#lib/weaponSheet.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WeaponIcon from '../WeaponIcon.svelte';
	import WidgetCard from './WidgetCard.svelte';

	const pool = $derived(WEAPONS.filter((w) => w.specials.length > 0 && (progress.weapons[w.id] ?? 0) < MAX_LEVEL));
	let shown = $state<string | null>(null);
	let spinning = $state(false);
	const gun = $derived(shown ? (WEAPONS.find((w) => w.id === shown) ?? null) : null);

	function spin() {
		if (!pool.length || spinning) return;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const final = pool[Math.floor(Math.random() * pool.length)].id;
		if (reduce) {
			shown = final;
			return;
		}
		spinning = true;
		let i = 0;
		const steps = 14;
		const go = () => {
			i++;
			shown = i >= steps ? final : pool[Math.floor(Math.random() * pool.length)].id;
			if (i < steps) setTimeout(go, 40 + i * 14);
			else spinning = false;
		};
		go();
	}
</script>

<WidgetCard title={W.names.random} kind="random" width={250}>
	{#if !pool.length}
		<p class="font-semibold">{W.random.allDone}</p>
	{:else}
		<div class="rg" class:spinning>
			{#if gun}
				{#if WEAPON_LOOKS[gun.id]}<span class="rg-gun"><WeaponIcon look={WEAPON_LOOKS[gun.id]} /></span>{/if}
				<p class="font-extrabold text-white">{gun.name}</p>
				{#if !spinning}<p class="xw-muted">{LADDER[progress.weapons[gun.id] ?? 0]?.name ?? ''}</p>{/if}
			{:else}
				<p class="xw-muted py-3">{W.random.pick}</p>
			{/if}
		</div>
		<div class="mt-2 flex gap-1.5">
			<button type="button" class="xw-btn solid" onclick={spin} disabled={spinning}>🎲 {gun ? W.random.again : W.random.spin}</button>
			{#if gun && !spinning}<button type="button" class="xw-btn" onclick={() => weaponSheet.show(gun.id)}>{W.random.open}</button>{/if}
		</div>
	{/if}
</WidgetCard>

<style>
	.rg {
		display: grid;
		justify-items: center;
		min-height: 78px;
		padding: 6px;
		border-radius: 8px;
		background: rgb(0 0 0 / 0.35);
		border: 1px dashed rgb(255 200 60 / 0.4);
		text-align: center;
	}
	.rg p {
		margin: 0;
	}
	.rg.spinning {
		filter: blur(0.6px);
	}
	.rg-gun :global(.weapon-icon) {
		width: 90px;
		height: 36px;
	}
</style>
