<script lang="ts">
	import { F420, is420, minutesLeft420 } from '#lib/four20.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';
	import { LEAF_PATHS, LEAF_STEM } from '#lib/leaf.ts';

	let now = $state(Date.now());
	$effect(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});
	const d = $derived(new Date(now));
	const p = (x: number) => String(x).padStart(2, '0');
	const clock = $derived(`${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`);
	const live = $derived(is420(d));
	const until = $derived.by(() => {
		const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), F420.hour, F420.minute).getTime();
		const target = t > now ? t : t + 86_400_000;
		const s = Math.floor((target - now) / 1000);
		return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
	});
</script>

<WidgetCard title={W.names.clock420} kind="clock420" width={230}>
	<div class="c4" class:live>
		<p class="c4-time">{clock}</p>
		{#if live}
			<p class="c4-now">
				<svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">{#each LEAF_PATHS as d (d)}<path {d} fill="currentColor" />{/each}<path d={LEAF_STEM} stroke="currentColor" stroke-width="1.4" /></svg>
				{W.clock420.now} · {W.clock420.left(minutesLeft420(d))}
			</p>
		{:else}
			<p class="c4-until"><b>{until}</b> {W.clock420.until}</p>
		{/if}
	</div>
</WidgetCard>

<style>
	.c4 {
		padding: 8px 10px;
		border-radius: 8px;
		background: #050805;
		border: 1px solid rgb(120 255 120 / 0.3);
		text-align: center;
	}
	.c4 p {
		margin: 0;
	}
	.c4-time {
		font:
			800 30px/1.1 'Cascadia Mono',
			Consolas,
			monospace;
		color: #ff5a2a;
		text-shadow: 0 0 10px rgb(255 80 30 / 0.7);
		letter-spacing: 0.04em;
	}
	.c4-until {
		margin-top: 4px !important;
		color: #b7f5b7;
		font-size: 12.5px;
	}
	.c4-until b {
		font-family: 'Cascadia Mono', Consolas, monospace;
		color: #7dff7d;
	}
	.c4.live {
		border-color: #4dff4d;
		box-shadow: 0 0 16px rgb(80 255 80 / 0.45);
	}
	.c4.live .c4-time {
		color: #6dff6d;
		text-shadow: 0 0 12px rgb(80 255 80 / 0.8);
	}
	.c4-now {
		margin-top: 4px !important;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		color: #7dff7d;
		font-weight: 800;
	}
</style>
