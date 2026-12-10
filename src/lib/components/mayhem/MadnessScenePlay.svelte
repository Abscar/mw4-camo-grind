<!--
	Abscars Madness: A SCENE PLAYED FULL SCREEN (2026-12-10, the user: "när jag har stannat där så vill jag kunna spela upp
	en cutscene som ser ut som att det är i spelet"). Plays one Studio scene on its own background (the painting at the
	game's size, sceneEdit.ts BACKDROPS) with film bars and the lines as subtitles; Skip / Space / Enter / Esc ends it.
	Used when you arrive somewhere with the car (MadnessTrip). The scene's "only the first time" is marked here.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import { moveOf, readMoves } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { markPlayed, readScenes, sceneMs, writeScenes, type Lib, type Scene } from '#lib/mayhem/scenes.ts';
	import { ANCHOR, backdropOf } from '#lib/mayhem/sceneEdit.ts';
	import { backdropUrl, filePic } from '#lib/mayhem/sceneBackdrops.ts';
	import { fitCanvas, paintScene } from '#lib/mayhem/scenePaint.ts';

	let { scene, look, onend }: { scene: Scene; look: Look; onend: () => void } = $props();
	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	const moves = readMoves(store), takes = readTakes(store);
	const lib: Lib = { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) };
	const bd = $derived(backdropOf(scene));
	const pic = $derived(bd.file ? null : backdropUrl(bd));
	const total = $derived(sceneMs(scene, lib));
	let canvas: HTMLCanvasElement | undefined = $state();
	let said = $state('');
	/** a freeze frame's caption (sceneCam.ts) */
	let cap = $state<string | null>(null);
	let done = false;
	function end() {
		if (done) return;
		done = true;
		if (scene.when.k !== 'off' && scene.when.once) writeScenes(store, markPlayed(readScenes(store), scene.id));
		onend();
	}
	let raf = 0, t0 = 0, opened = 0;
	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		if (!t0) t0 = now;
		const t = now - t0;
		if (t >= total) return end();
		const f = canvas ? fitCanvas(canvas) : null;
		if (!f) return;
		const img = bd.file ? filePic(bd.file) : null;
		const back = img && bd.w && bd.h && bd.floor ? { img, w: bd.w, h: bd.h, floor: bd.floor, anchor: ANCHOR } : undefined;
		const r = paintScene(f.c, f.w, f.h, scene, t, lib, look, { back });
		said = r.said.join('  ·  ');
		if (r.cap !== cap) cap = r.cap;
	}
	function key(e: KeyboardEvent) {
		e.stopPropagation();
		// (a moment first, so the key that brought you here does not skip it)
		if (performance.now() - opened < 400) return;
		if (['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) {
			e.preventDefault();
			end();
		}
	}
	let root: HTMLDivElement | undefined = $state();
	onMount(() => {
		opened = performance.now();
		root?.focus();
		raf = requestAnimationFrame(draw);
		(window as unknown as { __mhPlayScene?: { id: string; total: number } }).__mhPlayScene = { id: scene.id, total };
		return () => {
			cancelAnimationFrame(raf);
			(window as unknown as { __mhPlayScene?: unknown }).__mhPlayScene = undefined;
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="sp" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={scene.name} onkeydown={key} data-scene-play={scene.id}>
	<div class="sp-stage" class:blur={!!pic} style:background-image={pic ? `url(${pic})` : undefined}>
		<canvas bind:this={canvas}></canvas>
	</div>
	<i class="sp-bar top" aria-hidden="true"></i>
	<i class="sp-bar bottom" aria-hidden="true"></i>
	{#if cap}<p class="sp-cap">{cap}</p>{/if}
	{#if said}<p class="sp-said">{said}</p>{/if}
	<div class="sp-skip"><button type="button" class="mh-btn" data-scene-skip onclick={end}>{P.studio.skip} <kbd>Space</kbd></button></div>
</div>

<style>
	.sp {
		position: absolute;
		inset: 0;
		z-index: 12;
		background: #050607;
		outline: none;
	}
	@keyframes sp-in {
		from {
			opacity: 0;
		}
	}
	.sp-stage {
		position: absolute;
		inset: 11% 0;
		background: #0c0d0b center / cover;
		animation: sp-in 0.5s ease-out both;
	}
	.sp-stage.blur::before {
		content: '';
		position: absolute;
		inset: 0;
		background: rgb(10 9 12 / 0.55);
		backdrop-filter: blur(2px);
	}
	.sp-stage canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.sp-bar {
		position: absolute;
		left: 0;
		right: 0;
		height: 11%;
		background: #000;
	}
	.sp-bar.top {
		top: 0;
	}
	.sp-bar.bottom {
		bottom: 0;
	}
	.sp-said {
		position: absolute;
		left: 50%;
		bottom: 13%;
		transform: translateX(-50%);
		max-width: 80%;
		margin: 0;
		padding: 6px 16px;
		border-radius: 8px;
		background: rgb(0 0 0 / 0.6);
		color: #fff6e6;
		font-size: 20px;
		text-align: center;
		text-shadow: 0 2px 4px #000;
	}
	.sp-skip {
		position: absolute;
		right: 16px;
		bottom: 0;
		height: 11%;
		display: flex;
		align-items: center;
	}
	.sp-skip kbd {
		margin-left: 6px;
		font: inherit;
		font-size: 10px;
		opacity: 0.7;
	}
	.sp-cap {
		position: absolute;
		left: 6%;
		top: 16%;
		margin: 0;
		padding: 6px 18px 8px;
		border-left: 4px solid #e8893a;
		background: linear-gradient(90deg, rgb(0 0 0 / 0.72), rgb(0 0 0 / 0.25));
		font-size: clamp(22px, 3.6vw, 46px);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.8);
		pointer-events: none;
		animation: sp-in 0.25s ease-out both;
	}
</style>
