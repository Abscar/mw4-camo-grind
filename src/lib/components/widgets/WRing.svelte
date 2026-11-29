<script lang="ts">
	import { progress } from '#lib/progress.svelte.ts';
	import { WEAPONS } from '#lib/data/weapons.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	const total = WEAPONS.length;
	const rings = $derived([
		{ k: W.ring.gold, c: '#ffcc33', v: progress.ladderCounts[0] ?? 0, r: 44 },
		{ k: W.ring.plat, c: '#dfe7ee', v: progress.ladderCounts[1] ?? 0, r: 34 },
		{ k: W.ring.hb, c: '#ff3348', v: progress.ladderCounts[2] ?? 0, r: 24 }
	]);
	const all = $derived(Math.round((rings.reduce((a, x) => a + x.v, 0) / (total * 3)) * 100));
</script>

<WidgetCard title={W.names.ring} kind="ring" width={250}>
	<div class="flex items-center gap-3">
		<svg viewBox="0 0 100 100" class="size-[104px] flex-none" aria-hidden="true">
			{#each rings as x (x.k)}
				{@const len = 2 * Math.PI * x.r}
				<circle cx="50" cy="50" r={x.r} fill="none" stroke="rgb(255 255 255 / 0.1)" stroke-width="8" />
				<circle
					cx="50"
					cy="50"
					r={x.r}
					fill="none"
					stroke={x.c}
					stroke-width="8"
					stroke-linecap="round"
					stroke-dasharray="{(x.v / total) * len} {len}"
					transform="rotate(-90 50 50)"
					style:filter="drop-shadow(0 0 3px {x.c})"
				/>
			{/each}
			<text x="50" y="55" text-anchor="middle" fill="#fff" font-size="15" font-weight="800">{all}%</text>
		</svg>
		<ul class="grid gap-1 text-[12px]">
			{#each rings as x (x.k)}
				<li class="flex items-center gap-1.5"><i class="size-2.5 rounded-full" style:background={x.c}></i>{x.k} <b class="ml-auto pl-2">{x.v}/{total}</b></li>
			{/each}
			<li class="xw-muted">{all}% {W.ring.total}</li>
		</ul>
	</div>
</WidgetCard>
