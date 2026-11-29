<script lang="ts">
	import { SEASON, SEASON_EVENTS, seasonView, today, dayNumber } from '#lib/data/season.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	let now = $state(Date.now());
	$effect(() => {
		const id = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(id);
	});
	const day = $derived(today(new Date(now)));
	const v = $derived(seasonView(day));
	const next = $derived(SEASON_EVENTS.find((e) => !e.on || dayNumber(e.on) >= day) ?? null);
</script>

<WidgetCard title={W.names.season} kind="season" width={260}>
	<p class="font-bold text-white">{SEASON.name} · {v.ended ? W.season.ended : W.season.day(v.day, v.length)}</p>
	<div class="xw-bar mt-2"><i style:width="{v.share * 100}%"></i></div>
	{#if !v.ended}
		<p class="mt-1 flex items-baseline gap-2"><span class="xw-big text-[26px]">{v.daysLeft}</span><span>{W.season.left(v.daysLeft).replace(/^\d+ /, '')}</span><span class="xw-muted ml-auto">{W.season.estimate}</span></p>
	{/if}
	{#if next}
		<p class="xw-muted mt-1.5">{W.season.next}: <b class="text-[#f4e6d0]">{next.name}</b> · {next.fact.text}</p>
	{/if}
</WidgetCard>
