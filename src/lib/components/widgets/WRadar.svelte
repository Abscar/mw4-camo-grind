<script lang="ts">
	import { squad } from '#lib/squad.svelte.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import SquadAvatar from '../SquadAvatar.svelte';
	import WidgetCard from './WidgetCard.svelte';

	const uid = $props.id();
	const people = $derived(squad.code ? squad.entries.slice(0, 12) : []);
	const online = $derived(people.filter((e) => e.online).length);
	// everyone gets a spot on a ring; online people sit closer to the middle
	const spots = $derived(
		people.map((e, i) => {
			const a = (i / Math.max(1, people.length)) * Math.PI * 2 - Math.PI / 2;
			const r = e.online ? 30 : 42;
			return { e, x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r };
		})
	);
</script>

<WidgetCard title={W.names.radar} kind="radar" width={230}>
	{#if people.length}
		<div class="rd">
			<svg viewBox="0 0 100 100" class="rd-bg" aria-hidden="true">
				<defs>
					<linearGradient id="rdg-{uid}" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stop-color="#2fdc6a" stop-opacity="0" />
						<stop offset="1" stop-color="#2fdc6a" stop-opacity="0.45" />
					</linearGradient>
				</defs>
				<circle cx="50" cy="50" r="48" fill="#03140a" stroke="#2fdc6a" stroke-opacity="0.5" />
				<circle cx="50" cy="50" r="32" fill="none" stroke="#2fdc6a" stroke-opacity="0.25" />
				<circle cx="50" cy="50" r="16" fill="none" stroke="#2fdc6a" stroke-opacity="0.25" />
				<path d="M50 2V98M2 50H98" stroke="#2fdc6a" stroke-opacity="0.18" />
				<g class="rd-sweep"><path d="M50 50 L50 2 A48 48 0 0 1 84 16 Z" fill="url(#rdg-{uid})" /></g>
			</svg>
			{#each spots as s (s.e.id)}
				<span class="rd-dot" class:on={s.e.online} style:left="{s.x}%" style:top="{s.y}%" title={s.e.member.name}>
					<SquadAvatar name={s.e.member.name} op={s.e.member.op} size={30} />
				</span>
			{/each}
		</div>
		<p class="mt-1.5 text-center font-semibold text-[#7dffa8]">{W.radar.online(online, people.length)}</p>
	{:else}
		<p class="font-semibold">{W.radar.none}</p>
		<button type="button" class="xw-btn mt-2" onclick={() => squad.showTab++}>{W.radar.go}</button>
	{/if}
</WidgetCard>

<style>
	.rd {
		position: relative;
		width: 200px;
		height: 200px;
		margin: 0 auto;
	}
	.rd-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.rd-sweep {
		transform-origin: 50px 50px;
		animation: rd-turn 4s linear infinite;
	}
	@keyframes rd-turn {
		to {
			transform: rotate(360deg);
		}
	}
	.rd-dot {
		position: absolute;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		filter: grayscale(1) brightness(0.6);
	}
	.rd-dot.on {
		filter: drop-shadow(0 0 6px #2fdc6a);
	}
	@media (prefers-reduced-motion: reduce) {
		.rd-sweep {
			animation: none;
		}
	}
</style>
