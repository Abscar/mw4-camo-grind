<!--
	Abscars Madness: the desk (2026-12-09, the user: the creator tools in an "adminrum … en efterlikning på min setup
	IRL", then "inte exakt min bild, men … baserat på hur mitt rum ser ut"). A GPT painting of his own gaming corner
	(assets/mayhem/admin/desk.webp, order in ritningar/till-designer/38-adminrum; its screens are painted empty) and the
	three screens are the menu: each shows one tool's name and opens it. You get here from the desk in the HQ's Admin room.
	SCREENS = the monitors' corners in the painting's own pixels (1672 × 941) + how much each one leans.
-->
<script lang="ts" module>
	import deskUrl from '#lib/assets/mayhem/admin/desk.webp';
	export const DESK_PHOTO: string | null = deskUrl;
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import type { CreatorTab } from './MadnessCreator.svelte';

	let { onpick, onclose }: { onpick: (t: CreatorTab) => void; onclose: () => void } = $props();
	const W = 1672, H = 941;
	const SCREENS: { tab: CreatorTab; pts: [number, number][]; lean: number }[] = [
		{ tab: 'pose', pts: [[118, 360], [477, 297], [487, 472], [142, 548]], lean: -10 },
		{ tab: 'dir', pts: [[624, 342], [959, 334], [961, 499], [628, 505]], lean: -1.5 },
		{ tab: 'text', pts: [[1375, 314], [1573, 332], [1567, 489], [1370, 475]], lean: 5 }
	];
	const box = (pts: [number, number][]) => {
		const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
		const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
		return { x, y, w, h, clip: `polygon(${pts.map(([px, py]) => `${(((px - x) / w) * 100).toFixed(1)}% ${(((py - y) / h) * 100).toFixed(1)}%`).join(', ')})` };
	};
	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		if (e.code === 'F8') return;
		e.stopPropagation();
		if (e.code === 'Escape') {
			e.preventDefault();
			onclose();
		} else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') onpick(SCREENS[+e.code.slice(5) - 1].tab);
	}
	onMount(() => root?.focus());
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="dk" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={P.desk.title} onkeydown={key}>
	<div class="dk-photo">
		<img src={DESK_PHOTO} alt="" draggable="false" />
		{#each SCREENS as s, i (s.tab)}
			{@const b = box(s.pts)}
			<button
				type="button"
				class="dk-screen"
				data-desk={s.tab}
				style:left="{(b.x / W) * 100}%"
				style:top="{(b.y / H) * 100}%"
				style:width="{(b.w / W) * 100}%"
				style:height="{(b.h / H) * 100}%"
				onclick={() => onpick(s.tab)}
			>
				<i style:clip-path={b.clip}></i>
				<span class="font-head" style:--lean="{s.lean}deg"><small>{i + 1}</small>{P.tabs[s.tab]}</span>
			</button>
		{/each}
	</div>
	<i class="dk-shade"></i>
	<header class="dk-top">
		<div>
			<small>{P.desk.kicker}</small>
			<b class="font-head">{P.desk.title}</b>
		</div>
		<p>{P.desk.how}</p>
		<button type="button" class="mh-btn" onclick={onclose}><span aria-hidden="true">←</span> {P.back}</button>
	</header>
</div>

<style>
	.dk {
		position: absolute;
		inset: 0;
		z-index: 6;
		overflow: hidden;
		background: #07060a;
		outline: none;
		container-type: size;
		animation: dk-in 0.5s ease-out both;
	}
	@keyframes dk-in {
		from {
			opacity: 0;
			filter: brightness(0.3);
		}
	}
	/* the whole painting, covering the window */
	.dk-photo {
		position: absolute;
		left: 50%;
		top: 50%;
		width: max(100cqw, 100cqh * 1.7768);
		aspect-ratio: 1672 / 941;
		transform: translate(-50%, -50%);
	}
	.dk-photo img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		user-select: none;
	}
	.dk-screen {
		position: absolute;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		color: #fff3dc;
	}
	/* the glass itself lights up */
	.dk-screen i {
		position: absolute;
		inset: 0;
		background: rgb(255 190 110 / 0);
		box-shadow: inset 0 0 0 2px rgb(255 200 130 / 0);
		transition: background 0.18s;
	}
	.dk-screen:hover i,
	.dk-screen:focus-visible i {
		background: rgb(255 225 170 / 0.3);
	}
	.dk-screen:active i {
		background: rgb(255 220 170 / 0.45);
	}
	.dk-screen:focus-visible {
		outline: none;
	}
	/* the tool's name, written on the glowing screen */
	.dk-screen span {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%) skewY(var(--lean));
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3em;
		white-space: nowrap;
		font-size: clamp(12px, 1.9cqw, 32px);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #2a1206;
		text-shadow: 0 1px 0 rgb(255 220 170 / 0.45);
		opacity: 0.86;
		transition:
			opacity 0.18s,
			transform 0.18s;
	}
	.dk-screen span small {
		display: grid;
		place-items: center;
		width: 1.7em;
		height: 1.7em;
		border-radius: 50%;
		font-size: 0.5em;
		color: #ffd9a0;
		background: #2a1206;
	}
	.dk-screen:hover span,
	.dk-screen:focus-visible span {
		opacity: 1;
		transform: translate(-50%, -50%) skewY(var(--lean)) scale(1.06);
	}
	.dk-shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			linear-gradient(180deg, rgb(5 4 8 / 0.75), transparent 22%),
			radial-gradient(120% 90% at 50% 45%, transparent 55%, rgb(5 4 8 / 0.6));
	}
	.dk-top {
		position: absolute;
		top: 10px;
		left: 12px;
		right: 12px;
		display: flex;
		align-items: center;
		gap: 16px;
		color: #efe7d3;
	}
	.dk-top div {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.dk-top small {
		font-size: 10px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: rgb(239 231 211 / 0.6);
	}
	.dk-top b {
		font-size: 24px;
		letter-spacing: 0.04em;
	}
	.dk-top p {
		flex: 1;
		margin: 0;
		font-size: 13px;
		color: rgb(239 231 211 / 0.7);
		text-shadow: 0 1px 2px #000;
	}
</style>
