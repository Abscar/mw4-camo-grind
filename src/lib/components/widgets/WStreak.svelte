<script lang="ts">
	import { progress } from '#lib/progress.svelte.ts';
	import { streakOf } from '#lib/headerWidgets.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WidgetCard from './WidgetCard.svelte';

	let now = $state(Date.now());
	$effect(() => {
		const id = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(id);
	});
	const s = $derived(streakOf(Object.values(progress.stamps).flat(), now));
	// the flame grows with the streak (capped)
	const k = $derived(Math.min(1.6, 0.7 + s.current * 0.09));
</script>

<WidgetCard title={W.names.streak} kind="streak" width={230}>
	<div class="flex items-center gap-3">
		<svg viewBox="0 0 40 52" class="st-flame" class:out={s.current === 0} style:--k={k} aria-hidden="true">
			<path d="M20 2C24 12 34 18 34 32a14 14 0 0 1-28 0c0-8 5-11 6-17 3 4 4 7 4 10 3-6 4-14 4-23Z" fill="#ff5a14" />
			<path d="M20 20c2 6 8 9 8 17a8 8 0 0 1-16 0c0-4 3-6 3-9 2 2 3 4 3 6 1-4 2-9 2-14Z" fill="#ffc63a" />
			<path d="M20 34c1 3 4 4 4 7a4 4 0 0 1-8 0c0-2 2-4 4-7Z" fill="#fff6c8" />
		</svg>
		<div>
			<p class="flex items-baseline gap-1.5"><span class="xw-big">{s.current}</span><span class="font-semibold">{W.streak.days(s.current)}</span></p>
			<p class="xw-muted">{W.streak.best(s.best)}</p>
		</div>
	</div>
	<p class="mt-1.5 text-[12px] font-semibold {s.today ? 'text-[#7dff9a]' : 'text-[#ffc74a]'}">{s.today ? W.streak.today : W.streak.keep}</p>
</WidgetCard>

<style>
	.st-flame {
		width: calc(40px * var(--k));
		height: calc(52px * var(--k));
		flex: none;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0 8px rgb(255 110 20 / 0.8));
		animation: st-flick 1.2s ease-in-out infinite alternate;
	}
	.st-flame.out {
		filter: grayscale(1) brightness(0.5);
		animation: none;
	}
	@keyframes st-flick {
		to {
			transform: scale(1.06, 0.95) skewX(-3deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.st-flame {
			animation: none;
		}
	}
</style>
