<script lang="ts">
	import { squad } from '#lib/squad.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	let now = $state(Date.now());
	$effect(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});
	const bank = $derived(squad.code ? squad.myBank : null);
	// the daily bonus counts once per calendar day: the next one comes at local midnight
	const toMidnight = $derived.by(() => {
		const d = new Date(now);
		const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
		const s = Math.max(0, Math.floor((mid - now) / 1000));
		const p = (x: number) => String(x).padStart(2, '0');
		return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
	});
</script>

<WidgetCard title={W.names.burgers} kind="burgers" width={250}>
	{#if bank}
		<p class="flex items-center gap-2"><span class="text-[28px]" aria-hidden="true">🍔</span><span class="xw-big text-[30px]">{W.n(bank.balance)}</span></p>
		<p class="xw-muted mt-1">{W.burgers.next} <b class="font-mono text-[13px] text-[#ffd772]">{toMidnight}</b></p>
	{:else}
		<p class="font-semibold">{W.burgers.join}</p>
		<button type="button" class="xw-btn mt-2" onclick={() => squad.showTab++}>{W.burgers.go}</button>
	{/if}
</WidgetCard>
