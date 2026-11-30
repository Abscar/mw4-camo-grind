<!--
	The rooftop easter egg (mayhem/rooftop.ts): the "take the stairs" prompt at the fire escape on the Helipad, and the
	view from the top once you go up. A short climb (black, footsteps), then the camera tilts down onto your operator
	standing on the corner ledge over the city. Save it as a desktop / phone wallpaper or print it; tap the view to
	hide the buttons; Esc or "Head back down" returns to the HQ.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { VIEW_H } from '#lib/mayhem/hq.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import { ROOF_STAIRS, ROOF_TEXT as T, WALLPAPERS, fileName, type WallpaperKind } from '#lib/mayhem/rooftop.ts';
	import { drawRooftop } from '#lib/mayhem/rooftopArt.ts';

	let {
		open = $bindable(false),
		near,
		look,
		grow = 0,
		camX,
		camY,
		viewW,
		touchy,
		pickLabel
	}: { open?: boolean; near: boolean; look: Look; grow?: number; camX: number; camY: number; viewW: number; touchy: boolean; pickLabel: string } = $props();

	const promptAt = $derived(near && !open ? { left: ((ROOF_STAIRS.x - camX) / viewW) * 100, top: ((ROOF_STAIRS.y - 140 - camY) / VIEW_H) * 100 } : null);

	let phase = $state<'climb' | 'view'>('climb');
	let ui = $state(true);
	let note = $state('');
	let busy = $state(false);
	let canvas: HTMLCanvasElement | undefined = $state();
	let host: HTMLDivElement | undefined = $state();
	let raf = 0;
	let t0 = 0;
	let tNow = 0;
	let viewAt = 0;
	let reduce = false;
	let noteTimer = 0;
	let climbTimer = 0;

	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		return () => {
			cancelAnimationFrame(raf);
			clearTimeout(noteTimer);
			clearTimeout(climbTimer);
		};
	});

	/** opened: the climb, then the view */
	$effect(() => {
		if (!open) return;
		phase = 'climb';
		ui = true;
		note = '';
		climbTimer = window.setTimeout(
			() => {
				phase = 'view';
				viewAt = performance.now();
				t0 = viewAt;
				raf = requestAnimationFrame(frame);
			},
			reduce ? 150 : 1100
		);
		return () => {
			clearTimeout(climbTimer);
			cancelAnimationFrame(raf);
		};
	});

	function frame(now: number) {
		if (!canvas) {
			raf = requestAnimationFrame(frame);
			return;
		}
		const r = canvas.getBoundingClientRect();
		const d = Math.min(window.devicePixelRatio || 1, 2);
		const w = Math.max(100, Math.round(r.width * d));
		const h = Math.max(100, Math.round(r.height * d));
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
		tNow = reduce ? 4 : (now - t0) / 1000 + 4;
		const settle = reduce ? 1 : Math.min(1, (now - viewAt) / 2600);
		const c = canvas.getContext('2d');
		if (c) drawRooftop(c, w, h, { t: tNow, look, grow, settle });
		raf = requestAnimationFrame(frame);
	}

	function close() {
		open = false;
	}

	/** Esc goes back down (before the game's own Esc = pause) */
	function keydown(e: KeyboardEvent) {
		if (!open || e.code !== 'Escape') return;
		e.preventDefault();
		e.stopImmediatePropagation();
		close();
	}
	onMount(() => {
		window.addEventListener('keydown', keydown, true);
		return () => window.removeEventListener('keydown', keydown, true);
	});

	function say(text: string) {
		note = text;
		clearTimeout(noteTimer);
		noteTimer = window.setTimeout(() => (note = ''), 2600);
	}

	/** the picture at a wallpaper size, the moment you're looking at */
	function render(kind: WallpaperKind): Promise<Blob | null> {
		const { w, h } = WALLPAPERS[kind];
		const cv = document.createElement('canvas');
		cv.width = w;
		cv.height = h;
		const c = cv.getContext('2d');
		if (!c) return Promise.resolve(null);
		drawRooftop(c, w, h, { t: tNow, look, grow, settle: 1, mark: true });
		return new Promise((res) => cv.toBlob(res, 'image/png'));
	}

	async function save(kind: WallpaperKind) {
		if (busy) return;
		busy = true;
		say(T.busy);
		try {
			const blob = await render(kind);
			if (!blob) throw new Error('no picture');
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = fileName(kind);
			host?.appendChild(a);
			a.click();
			a.remove();
			window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
			say(T.saved);
		} catch {
			say(T.failed);
		} finally {
			busy = false;
		}
	}

	async function print() {
		if (busy || !host) return;
		busy = true;
		say(T.busy);
		try {
			const blob = await render('desktop');
			if (!blob) throw new Error('no picture');
			const url = URL.createObjectURL(blob);
			// a hidden frame with only the picture, printed on one landscape page (the site itself is hidden in game mode)
			const f = document.createElement('iframe');
			f.setAttribute('aria-hidden', 'true');
			f.tabIndex = -1;
			f.style.cssText = 'position:absolute;width:1px;height:1px;border:0;opacity:0;pointer-events:none;left:0;top:0';
			f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>Abscars Madness</title><style>@page{size:landscape;margin:0}html,body{margin:0;height:100%;background:#000}img{display:block;width:100%;height:100%;object-fit:cover}</style></head><body><img alt="" src="${url}"></body></html>`;
			f.onload = () => {
				const img = f.contentDocument?.querySelector('img');
				const go = () => {
					try {
						f.contentWindow?.focus();
						f.contentWindow?.print();
					} catch {
						say(T.failed);
					}
					window.setTimeout(() => {
						f.remove();
						URL.revokeObjectURL(url);
					}, 60_000);
				};
				if (img && !img.complete) img.onload = go;
				else go();
			};
			host.appendChild(f);
			note = '';
		} catch {
			say(T.failed);
		} finally {
			busy = false;
		}
	}
</script>

{#if promptAt}
	<button type="button" class="rf-use" style:left="{promptAt.left}%" style:top="{promptAt.top}%" onclick={() => (open = true)}>
		{#if !touchy}<kbd>{pickLabel}</kbd>{/if}
		<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 17h4v-4h4V9h4V5h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
		{T.prompt}
	</button>
{/if}

{#if open}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="rf" bind:this={host} onpointerdown={(e) => e.stopPropagation()} role="dialog" tabindex="-1" aria-modal="true" aria-label={T.title}>
		{#if phase === 'climb'}
			<div class="rf-climb">
				<p class="font-head">{T.climbing}</p>
				<span class="rf-steps" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
			</div>
		{:else}
			<canvas bind:this={canvas} class="rf-canvas" onclick={() => (ui = !ui)} aria-label={T.title}></canvas>
			{#if ui}
				<header class="rf-head">
					<p class="font-head"><small>{T.kicker}</small>{T.title}</p>
				</header>
				<div class="rf-bar">
					<button type="button" class="rf-btn" disabled={busy} aria-label={T.desktop} onclick={() => save('desktop')}>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2" /><path d="M8 20h8M12 16v4" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
						<span class="long">{T.desktop}</span><span class="short">{T.desktopShort}</span>
					</button>
					<button type="button" class="rf-btn" disabled={busy} aria-label={T.phone} onclick={() => save('phone')}>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="M11 18.5h2" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
						<span class="long">{T.phone}</span><span class="short">{T.phoneShort}</span>
					</button>
					<button type="button" class="rf-btn" disabled={busy} onclick={print}>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><rect x="7" y="14" width="10" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="2" /></svg>
						{T.print}
					</button>
					<button type="button" class="rf-btn primary" aria-label={T.down} onclick={close}>
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 7h4v4h4v4h4v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
						<span class="long">{T.down}</span><span class="short">{T.downShort}</span>
					</button>
				</div>
				<p class="rf-hint">{T.hideHint}{#if !touchy}&nbsp;· Esc{/if}</p>
			{/if}
			{#if note}<p class="rf-note" aria-live="polite">{note}</p>{/if}
		{/if}
	</div>
{/if}

<style>
	/* the "use" prompt: the HQ's war-film caption (dark, thin hot-yellow edge, an amber key) */
	.rf-use {
		position: absolute;
		transform: translate(-50%, -100%);
		min-height: 44px;
		padding: 6px 18px 6px 12px;
		display: flex;
		align-items: center;
		gap: 8px;
		border-radius: 4px;
		border: 0;
		background: linear-gradient(180deg, rgb(52 51 41 / 0.95), rgb(22 22 17 / 0.95));
		backdrop-filter: blur(4px);
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.75),
			0 0 16px -2px rgb(255 120 24 / 0.45),
			inset 0 1px 0 rgb(255 236 204 / 0.12),
			0 8px 18px -6px rgb(0 0 0 / 0.8);
		color: #ece4d0;
		font-family: var(--mx-font, Bahnschrift, sans-serif);
		letter-spacing: 0.06em;
		font-weight: 700;
		font-size: 14px;
		white-space: nowrap;
		cursor: pointer;
		z-index: 3;
		animation: rf-bob 1.8s ease-in-out infinite;
	}
	.rf-use:has(kbd) {
		padding-left: 7px;
	}
	.rf-use::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -6px;
		width: 10px;
		height: 10px;
		margin-left: -5px;
		transform: rotate(45deg);
		background: rgb(22 22 17 / 0.95);
		border-right: 1px solid rgb(255 196 60 / 0.75);
		border-bottom: 1px solid rgb(255 196 60 / 0.75);
	}
	.rf-use:hover,
	.rf-use:focus-visible {
		background: linear-gradient(180deg, rgb(70 68 54 / 0.97), rgb(30 30 23 / 0.97));
	}
	.rf-use kbd {
		display: inline-grid;
		place-items: center;
		min-width: 28px;
		height: 28px;
		padding: 0 6px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 0 0 1px rgb(255 206 90 / 0.8),
			0 2px 0 #4a2208;
		color: #241405;
		font: 900 13px Bahnschrift, system-ui, sans-serif;
	}
	@keyframes rf-bob {
		50% {
			margin-top: -3px;
		}
	}

	.rf {
		position: absolute;
		inset: 0;
		z-index: 6;
		background: #000;
		overflow: hidden;
		cursor: default;
	}
	.rf-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		cursor: pointer;
		animation: rf-in 0.9s ease-out both;
	}
	@keyframes rf-in {
		from {
			opacity: 0;
		}
	}
	.rf-climb {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		background: radial-gradient(circle at 50% 60%, #14121e, #000 70%);
		animation: rf-in 0.3s ease-out both;
	}
	.rf-climb p {
		margin: 0;
		font-size: clamp(16px, 3vw, 26px);
		letter-spacing: 0.12em;
		color: #c8ceef;
		text-shadow: 0 2px 0 #000;
	}
	.rf-steps {
		display: flex;
		gap: 10px;
		align-items: flex-end;
		height: 28px;
	}
	.rf-steps i {
		width: 22px;
		height: 7px;
		border-radius: 3px;
		background: linear-gradient(180deg, #8f9ce8, #3a4382);
		box-shadow: 0 0 10px rgb(150 170 255 / 0.4);
		opacity: 0.2;
		animation: rf-step 1.1s ease-in-out infinite;
	}
	.rf-steps i:nth-child(1) {
		margin-bottom: 0;
	}
	.rf-steps i:nth-child(2) {
		margin-bottom: 7px;
		animation-delay: 0.18s;
	}
	.rf-steps i:nth-child(3) {
		margin-bottom: 14px;
		animation-delay: 0.36s;
	}
	.rf-steps i:nth-child(4) {
		margin-bottom: 21px;
		animation-delay: 0.54s;
	}
	@keyframes rf-step {
		30% {
			opacity: 1;
		}
	}

	.rf-head {
		position: absolute;
		left: 50%;
		top: 14px;
		transform: translateX(-50%);
		pointer-events: none;
		animation: rf-fade 1.4s 0.8s ease-out both;
	}
	.rf-head p {
		margin: 0;
		display: grid;
		justify-items: center;
		font-family: var(--mx-font, Bahnschrift, sans-serif);
		font-size: clamp(20px, 4vw, 38px);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow:
			0 2px 0 #000,
			0 0 18px rgb(255 120 24 / 0.35);
		white-space: nowrap;
	}
	.rf-head small {
		font-size: 0.34em;
		letter-spacing: 0.32em;
		color: #e2a24c;
	}
	@keyframes rf-fade {
		from {
			opacity: 0;
			transform: translate(-50%, 6px);
		}
	}

	.rf-bar {
		position: absolute;
		left: 50%;
		bottom: 30px;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		width: max-content;
		max-width: calc(100% - 20px);
		padding: 8px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(36 35 28 / 0.86), rgb(12 12 10 / 0.9));
		border: 0;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.45),
			inset 0 1px 0 rgb(255 236 204 / 0.1),
			0 14px 30px -10px rgb(0 0 0 / 0.85);
		backdrop-filter: blur(6px);
		animation: rf-up 0.6s 1.2s ease-out both;
	}
	@keyframes rf-up {
		from {
			opacity: 0;
			transform: translate(-50%, 10px);
		}
	}
	.rf-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 8px 14px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #53563f 0%, #3c3e2f 52%, #2a2c22 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 12px rgb(255 120 24 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -2px 0 rgb(0 0 0 / 0.25),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #ece4d0;
		font-family: var(--mx-font, Bahnschrift, sans-serif);
		font-weight: 700;
		font-size: 12px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			transform 0.1s,
			filter 0.15s,
			box-shadow 0.15s;
	}
	.rf-btn .short {
		display: none;
	}
	.rf-btn:hover,
	.rf-btn:focus-visible {
		filter: brightness(1.14);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.95),
			0 0 18px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.rf-btn:active {
		transform: translateY(2px);
	}
	.rf-btn:disabled {
		opacity: 0.55;
		cursor: wait;
	}
	.rf-btn.primary {
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		color: #241405;
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.rf-hint {
		position: absolute;
		left: 50%;
		bottom: 8px;
		transform: translateX(-50%);
		margin: 0;
		font-size: 11px;
		color: rgb(216 210 196 / 0.7);
		text-shadow: 0 1px 0 #000;
		white-space: nowrap;
		pointer-events: none;
	}
	.rf-note {
		position: absolute;
		left: 50%;
		top: 30%;
		transform: translateX(-50%);
		margin: 0;
		padding: 8px 16px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgb(30 36 74 / 0.95), rgb(10 12 30 / 0.95));
		border: 1px solid rgb(170 185 255 / 0.5);
		color: #e8ecff;
		font-weight: 700;
		font-size: 14px;
		pointer-events: none;
		white-space: nowrap;
	}
	@container (max-width: 560px) {
		.rf-bar {
			bottom: 26px;
			gap: 6px;
			padding: 6px;
		}
		.rf-bar {
			flex-wrap: nowrap;
			width: calc(100% - 16px);
		}
		.rf-btn {
			flex: 1 1 0;
			flex-direction: column;
			justify-content: center;
			gap: 2px;
			min-width: 0;
			padding: 6px 4px;
			font-size: 11px;
		}
		.rf-btn .long {
			display: none;
		}
		.rf-btn .short {
			display: inline;
		}
		.rf-head {
			top: 10px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rf-use,
		.rf-steps i,
		.rf-canvas,
		.rf-head,
		.rf-bar {
			animation: none;
		}
	}
</style>
