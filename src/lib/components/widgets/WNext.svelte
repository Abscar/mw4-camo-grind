<script lang="ts">
	import { progress } from '#lib/progress.svelte.ts';
	import { WEAPONS } from '#lib/data/weapons.ts';
	import { MAX_LEVEL } from '#lib/data/camos.ts';
	import { WEAPON_LOOKS } from '#lib/data/weaponLooks.ts';
	import { nextChallenge } from '#lib/ui.ts';
	import { weaponSheet } from '#lib/weaponSheet.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WeaponIcon from '../WeaponIcon.svelte';
	import WidgetCard from './WidgetCard.svelte';

	// guns that are out and not maxed, closest to their next camo first (most camos done)
	const picks = $derived(
		WEAPONS.map((w, i) => ({ w, i, lv: progress.weapons[w.id] ?? 0 }))
			.filter((x) => x.w.specials.length > 0 && x.lv < MAX_LEVEL)
			.sort((a, b) => b.lv - a.lv || a.i - b.i)
	);
	let skip = $state(0);
	const pick = $derived(picks.length ? picks[skip % picks.length] : null);
	const step = $derived(pick ? nextChallenge(pick.w.classId, pick.lv) : null);

	function tick() {
		if (!pick || !step) return;
		progress.toggle(pick.w.id, pick.lv);
		toast.show(W.next.ticked(pick.w.name, step.camo.name));
	}
</script>

<WidgetCard title={W.names.next} kind="next" width={280}>
	{#if pick && step}
		<div class="flex items-center gap-2.5">
			{#if WEAPON_LOOKS[pick.w.id]}<span class="nx-gun"><WeaponIcon look={WEAPON_LOOKS[pick.w.id]} /></span>{/if}
			<div class="min-w-0">
				<p class="truncate font-bold text-white">{pick.w.name}</p>
				<p class="text-[12px] font-semibold text-[#ffc74a]">{W.next.next(step.camo.name)}</p>
			</div>
		</div>
		<p class="mt-1.5 text-[12.5px]">{step.fact.text}</p>
		<div class="mt-2 flex gap-1.5">
			<button type="button" class="xw-btn solid" onclick={tick}>{W.next.tick}</button>
			<button type="button" class="xw-btn" onclick={() => weaponSheet.show(pick.w.id)}>{W.next.open}</button>
			<button type="button" class="xw-btn ml-auto" onclick={() => skip++}>{W.next.skip}</button>
		</div>
	{:else}
		<p class="font-semibold">{W.next.allDone}</p>
	{/if}
</WidgetCard>

<style>
	.nx-gun :global(.weapon-icon) {
		width: 76px;
		height: 30px;
	}
</style>
