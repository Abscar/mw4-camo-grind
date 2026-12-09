<!--
	Abscars Madness: the desk (2026-12-09, the user: the creator tools in an "adminrum … en efterlikning på min setup
	IRL … foton … och du la in dom i kontrollrummet"). His own photo of his corner, as it is; the three screens are the
	menu: each opens one tool. The photo is PRIVATE (src/lib/local-only/setup, never committed: it is his home), so this
	screen only exists in the desktop game on his machine; without the photo the tools open straight away.
	SCREENS = the monitors' corners in the photo's own pixels (1500 × 2000); BAND = the slice of it the game shows.
-->
<script lang="ts" module>
	const PHOTOS = import.meta.glob<string>('../../local-only/setup/hornet-ljus.jpg', { eager: true, query: '?url', import: 'default' });
	export const DESK_PHOTO: string | null = Object.values(PHOTOS)[0] ?? null;
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import type { CreatorTab } from './MadnessCreator.svelte';

	let { onpick, onclose }: { onpick: (t: CreatorTab) => void; onclose: () => void } = $props();
	const W = 1500, H = 2000;
	/** the top of the slice shown (a 16:9 band of the portrait photo: the wall lights down to the desk and the chair) */
	const BAND_Y = 600;
	const SCREENS: { tab: CreatorTab; pts: [number, number][] }[] = [
		{ tab: 'pose', pts: [[150, 1052], [478, 966], [498, 1160], [204, 1296]] },
		{ tab: 'dir', pts: [[541, 966], [836, 951], [838, 1119], [549, 1131]] },
		{ tab: 'text', pts: [[1096, 946], [1266, 1000], [1256, 1146], [1096, 1086]] }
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
	<div class="dk-photo" style:--band={BAND_Y / H}>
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
				<span class="font-head"><small>{i + 1}</small>{P.tabs[s.tab]}</span>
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
	/* the whole photo, as wide as the window (or wide enough that the band fills it), the band's top at the window's top */
	.dk-photo {
		--w: max(100cqw, 100cqh * 1.7778);
		position: absolute;
		left: 50%;
		top: 0;
		width: var(--w);
		aspect-ratio: 3 / 4;
		transform: translate(-50%, calc(var(--band) * -100%));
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
		background: rgb(255 190 110 / 0.28);
	}
	.dk-screen:active i {
		background: rgb(255 220 170 / 0.45);
	}
	.dk-screen:focus-visible {
		outline: none;
	}
	.dk-screen span {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 6px);
		transform: translateX(-50%);
		display: inline-flex;
		align-items: center;
		gap: 7px;
		white-space: nowrap;
		padding: 5px 12px 5px 6px;
		border-radius: 999px;
		font-size: clamp(12px, 1.5cqw, 17px);
		letter-spacing: 0.05em;
		background: linear-gradient(180deg, rgb(34 28 22 / 0.92), rgb(14 12 10 / 0.92));
		border: 1px solid rgb(255 200 130 / 0.45);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 8px 18px -8px #000;
		transition:
			transform 0.18s,
			border-color 0.18s;
	}
	.dk-screen span small {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		font-size: 11px;
		color: #1a0a02;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
	}
	.dk-screen:hover span,
	.dk-screen:focus-visible span {
		transform: translateX(-50%) translateY(-3px);
		border-color: #f2b45c;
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
