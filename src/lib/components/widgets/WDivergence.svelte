<script lang="ts">
	import { progress } from '#lib/progress.svelte.ts';
	import { DIVERGENCE_REQUIRED } from '#lib/data/camos.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	const done = $derived(Math.min(progress.divergenceCount, DIVERGENCE_REQUIRED));
	const left = $derived(DIVERGENCE_REQUIRED - done);
</script>

<WidgetCard title={W.names.divergence} kind="divergence" width={240}>
	{#if progress.divergenceUnlocked}
		<p class="dv-un">{W.divergence.unlocked}</p>
	{:else}
		<div class="flex items-end gap-2.5">
			<span class="xw-big dv-num">{left}</span>
			<span class="pb-1 font-semibold">{W.divergence.left(left)}</span>
		</div>
	{/if}
	<div class="xw-bar mt-2.5"><i class="dv-fill" style:width="{(done / DIVERGENCE_REQUIRED) * 100}%"></i></div>
	<p class="xw-muted mt-1">{W.divergence.done(done, DIVERGENCE_REQUIRED)}</p>
</WidgetCard>

<style>
	.dv-num {
		font-size: 48px;
		background: linear-gradient(100deg, #e9f0ff, #c8d4ff 30%, #ff9ef0 55%, #7ff0ff 80%, #fff);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 2px 0 #000) drop-shadow(0 0 10px rgb(180 140 255 / 0.6));
	}
	.dv-un {
		margin: 4px 0 0;
		font: 800 20px/1.1 var(--font-head, sans-serif);
		background: linear-gradient(100deg, #fff, #ff9ef0, #7ff0ff, #fff);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.dv-fill {
		background: linear-gradient(90deg, #8a7dff, #ff9ef0, #7ff0ff) !important;
	}
</style>
