<script lang="ts">
	import { squad } from '#lib/squad.svelte.ts';
	import { floorNews } from '#lib/casinoFloor.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	const best = $derived(squad.code ? floorNews(squad.radio?.msgs, squad.now).biggest : null);
</script>

<WidgetCard title={W.names.jackpot} kind="jackpot" width={250}>
	<div class="jp">
		{#if best}
			<p class="xw-muted">{W.jackpot.won(best.name)}</p>
			<p class="jp-amt">+{W.n(best.amount)} 🍔</p>
		{:else}
			<p class="xw-muted">{squad.code ? W.jackpot.none : W.jackpot.none2}</p>
		{/if}
	</div>
</WidgetCard>

<style>
	.jp {
		padding: 8px 10px;
		border-radius: 8px;
		background: repeating-linear-gradient(90deg, #120600 0 6px, #1c0b02 6px 7px);
		border: 1px solid rgb(255 200 60 / 0.4);
		text-align: center;
	}
	.jp p {
		margin: 0;
	}
	.jp-amt {
		margin-top: 2px !important;
		font:
			800 26px/1.1 'Cascadia Mono',
			Consolas,
			monospace;
		color: #ffd23a;
		text-shadow:
			0 0 8px rgb(255 190 40 / 0.9),
			0 0 18px rgb(255 120 0 / 0.6);
	}
</style>
