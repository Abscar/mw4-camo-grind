<!--
	Abscars Madness: THE STUDIO's first screen (2026-12-09, the user: "jag vill ha ett enklare upplägg i programmet i
	admin-rummet … förenkla hela processen till att bygga cutscenes och spela in", "gör alla 5"). You sit down at the desk
	and see: one big red Record, Fine-tune and Watch for your latest scene, and your five latest scenes as small pictures
	(a click plays one; Record again / Continue on each). Record first asks where and who with, in pictures. Everything
	else (Posing studio, the full Director, the Textbook) is under "More tools". Rules: sceneEdit.ts. Backdrop: the
	painting of his own desk (assets/mayhem/admin/desk.webp). Uses the shared menu skin.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import deskUrl from '#lib/assets/mayhem/admin/desk.webp';
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import { levelPic } from '#lib/mayhem/missionPics.ts';
	import { moveOf, readMoves } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { readScenes, sceneMs, upsertScene, writeScenes, type Lib, type Scene } from '#lib/mayhem/scenes.ts';
	import { CAST_KINDS, CAST_MAX, STAGES, emptied, latest, setupScene, stageOf, type CastKind } from '#lib/mayhem/sceneEdit.ts';
	import { fitCanvas, paintScene } from '#lib/mayhem/scenePaint.ts';
	import type { Theme } from '#lib/mayhem/levels.ts';

	type Tool = 'pose' | 'dir' | 'text';
	let {
		look,
		onclose,
		onrecord,
		ontool,
		onscene
	}: { look: Look; onclose: () => void; onrecord: (scene: string, actor: number) => void; ontool: (t: Tool) => void; onscene: (id: string, mode: 'edit' | 'watch') => void } = $props();
	const T = P.studio;
	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	const moves = readMoves(store), takes = readTakes(store);
	const lib: Lib = { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) };
	let save = $state.raw(readScenes(store));
	const recent = $derived(latest(save, 5));
	const top = $derived(recent[0] ?? null);
	const secs = (ms: number) => (ms / 1000).toFixed(1);

	// ---------- a new recording: where, and who with ----------
	let step = $state<'home' | 'setup'>('home');
	let name = $state('');
	let stage = $state<Theme>('warehouse');
	let cast = $state<Partial<Record<CastKind, number>>>({});
	function setup() {
		name = T.sceneName(save.scenes.length + 1);
		stage = top ? stageOf(top) : 'warehouse';
		cast = {};
		step = 'setup';
	}
	const bump = (k: CastKind, d: number) => (cast = { ...cast, [k]: Math.max(0, Math.min(CAST_MAX, (cast[k] ?? 0) + d)) });
	function start() {
		const sc = setupScene(save.scenes.map((s) => s.id), name.trim() || T.sceneName(save.scenes.length + 1), stage, cast);
		const next = upsertScene(save, sc);
		if (!writeScenes(store, next)) return;
		save = next;
		onrecord(sc.id, 0);
	}
	let ask = $state('');
	function again(s: Scene) {
		if (ask !== s.id) {
			ask = s.id;
			return;
		}
		ask = '';
		const next = upsertScene(save, emptied(s));
		if (!writeScenes(store, next)) return;
		save = next;
		onrecord(s.id, 0);
	}

	// ---------- small pictures: a scene half way through, a portrait of an enemy ----------
	function thumb(cv: HTMLCanvasElement, s: Scene) {
		let scene = s;
		const paint = () => {
			const f = fitCanvas(cv);
			if (f) paintScene(f.c, f.w, f.h, scene, Math.max(0, sceneMs(scene, lib) * 0.5), lib, look, { floor: 0.86 });
		};
		// (the figures' pictures load lazily: paint again as they arrive)
		const ts = [0, 250, 800, 2000].map((ms) => setTimeout(paint, ms));
		return { update: (n: Scene) => ((scene = n), paint()), destroy: () => ts.forEach(clearTimeout) };
	}
	function portrait(cv: HTMLCanvasElement, who: string) {
		const scene: Scene = { id: 'sc-portrait', name: '', actors: [{ who, x: 0, face: 1, clips: [] }], lines: [], when: { k: 'off' } };
		const paint = () => {
			const f = fitCanvas(cv);
			if (f) paintScene(f.c, f.w, f.h * 1.5, scene, 0, lib, look, { bare: true, floor: 0.62 });
		};
		const ts = [0, 250, 800, 2000].map((ms) => setTimeout(paint, ms));
		return { destroy: () => ts.forEach(clearTimeout) };
	}

	let moreOpen = $state(false);
	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const el = e.target as HTMLElement | null;
		const typing = !!el && el.tagName === 'INPUT';
		if (e.code === 'F8') return;
		e.stopPropagation();
		if (e.code === 'Escape') {
			e.preventDefault();
			if (typing) el!.blur();
			else if (moreOpen) moreOpen = false;
			else if (step === 'setup') step = 'home';
			else onclose();
		} else if (!typing && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
			e.preventDefault();
			if (step === 'setup') start();
			else setup();
		}
	}
	onMount(() => root?.focus());
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="st" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.title} onkeydown={key} data-studio={step}>
	<img class="st-bg" src={deskUrl} alt="" draggable="false" />
	<i class="st-shade"></i>

	<header class="st-top">
		<div class="st-title">
			<small>{T.kicker}</small>
			<b class="font-head">{step === 'setup' ? T.setup : T.title}</b>
		</div>
		<div class="st-actions">
			{#if step === 'home'}
				<div class="st-more">
					<button type="button" class="mh-btn" aria-expanded={moreOpen} data-studio-more onclick={() => (moreOpen = !moreOpen)}>{T.more} <span aria-hidden="true">▾</span></button>
					{#if moreOpen}
						<div class="st-menu" role="menu">
							{#each ['pose', 'dir', 'text'] as const as t (t)}
								<button type="button" role="menuitem" data-studio-tool={t} onclick={() => ontool(t)}>{P.tabs[t]}</button>
							{/each}
						</div>
					{/if}
				</div>
				<button type="button" class="mh-btn" onclick={onclose}><span aria-hidden="true">←</span> {P.back}</button>
			{:else}
				<button type="button" class="mh-btn" onclick={() => (step = 'home')}><span aria-hidden="true">←</span> {T.back}</button>
			{/if}
		</div>
	</header>

	{#if step === 'home'}
		<div class="st-home">
			<div class="st-modes">
				<button type="button" class="st-mode rec" data-studio-rec onclick={setup}>
					<i class="st-dot" aria-hidden="true"></i>
					<b class="font-head">{T.record}</b>
					<span>{T.recordSub}</span>
				</button>
				<button type="button" class="st-mode" data-studio-tune disabled={!top} onclick={() => top && onscene(top.id, 'edit')}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
					<b class="font-head">{T.tune}</b>
					<span>{top ? T.tuneSub : T.noScene}</span>
					{#if top}<small>{top.name}</small>{/if}
				</button>
				<button type="button" class="st-mode" data-studio-watch disabled={!top} onclick={() => top && onscene(top.id, 'watch')}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
					<b class="font-head">{T.watch}</b>
					<span>{top ? T.watchSub : T.noScene}</span>
					{#if top}<small>{top.name}</small>{/if}
				</button>
			</div>

			<section class="st-latest">
				<p class="st-g">{T.latest}</p>
				{#if !recent.length}
					<p class="st-none">{T.none}</p>
				{:else}
					<ul>
						{#each recent as s (s.id)}
							{@const pic = levelPic(STAGES.find((x) => x.id === stageOf(s))?.pic ?? '')}
							<li>
								<button type="button" class="st-tile" data-studio-scene={s.id} onclick={() => onscene(s.id, 'watch')} title={T.watch}>
									<span class="st-pic" style:background-image={pic ? `url(${pic})` : undefined}>
										<canvas use:thumb={s}></canvas>
										<i class="st-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg></i>
									</span>
									<b>{s.name}</b>
									<small class="num">{secs(sceneMs(s, lib))} s · {T.places[stageOf(s)]}</small>
								</button>
								<div class="st-row">
									<button type="button" class="st-chip" class:sure={ask === s.id} onclick={() => again(s)}>{ask === s.id ? T.sure : T.again}</button>
									<button type="button" class="st-chip" onclick={() => onrecord(s.id, 0)}>{T.cont}</button>
									<button type="button" class="st-chip" onclick={() => onscene(s.id, 'edit')}>{T.tune}</button>
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>
	{:else}
		<div class="st-setup">
			<section class="st-card">
				<label class="st-field">
					<span>{T.name}</span>
					<input type="text" maxlength="40" bind:value={name} />
				</label>
				<p class="st-g">{T.place}</p>
				<div class="st-places" role="radiogroup" aria-label={T.place}>
					{#each STAGES as s (s.id)}
						{@const pic = levelPic(s.pic)}
						<button type="button" role="radio" aria-checked={stage === s.id} class="st-place" class:on={stage === s.id} data-studio-place={s.id} onclick={() => (stage = s.id)} style:background-image={pic ? `url(${pic})` : undefined}>
							<b>{T.places[s.id]}</b>
						</button>
					{/each}
				</div>
			</section>
			<section class="st-card">
				<p class="st-g">{T.cast}</p>
				<div class="st-cast">
					{#each CAST_KINDS as k (k)}
						{@const n = cast[k] ?? 0}
						<div class="st-who" class:on={n > 0} data-studio-cast={k}>
							<canvas use:portrait={k}></canvas>
							<b>{P.who[k] ?? k}</b>
							<div class="st-count">
								<button type="button" onclick={() => bump(k, -1)} disabled={n <= 0} aria-label="− {P.who[k] ?? k}">−</button>
								<span class="num">{n}</span>
								<button type="button" onclick={() => bump(k, 1)} disabled={n >= CAST_MAX} aria-label="+ {P.who[k] ?? k}">+</button>
							</div>
						</div>
					{/each}
				</div>
				<p class="st-help">{T.castHelp}</p>
			</section>
			<button type="button" class="st-go" data-studio-start onclick={start}><i class="st-dot" aria-hidden="true"></i><b class="font-head">{T.start}</b></button>
		</div>
	{/if}
</div>

<style>
	.st {
		position: absolute;
		inset: 0;
		z-index: 6;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 12px 16px 16px;
		overflow: hidden auto;
		color: var(--mx-ink);
		background: #07060a;
		outline: none;
		--mx-acc: #e8893a;
		font-family: var(--mx-font);
		animation: st-in 0.3s ease-out both;
	}
	@keyframes st-in {
		from {
			opacity: 0;
		}
	}
	.st-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: blur(3px) brightness(0.55);
		transform: scale(1.03);
		user-select: none;
		pointer-events: none;
	}
	.st-shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			radial-gradient(80% 70% at 50% 40%, transparent, rgb(5 4 8 / 0.7)),
			linear-gradient(180deg, rgb(8 7 12 / 0.55), rgb(8 7 12 / 0.25) 30%, rgb(8 7 12 / 0.75));
	}
	.st > :not(.st-bg, .st-shade) {
		position: relative;
	}
	.st-top {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 12px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		z-index: 3;
	}
	.st-title {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.st-title small,
	.st-g {
		font-size: 10px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.st-title b {
		font-size: 24px;
		letter-spacing: 0.04em;
	}
	.st-g {
		margin: 0 2px;
	}
	.st-actions {
		margin-left: auto;
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.st-more {
		position: relative;
	}
	.st-menu {
		position: absolute;
		right: 0;
		top: calc(100% + 6px);
		min-width: 190px;
		display: flex;
		flex-direction: column;
		padding: 5px;
		border-radius: var(--mx-r);
		background: linear-gradient(180deg, #2b2a22, #1a1a15);
		border: 1px solid var(--mx-line-hi);
		box-shadow:
			var(--mx-hi),
			0 18px 40px -12px rgb(0 0 0 / 0.9);
	}
	.st-menu button {
		min-height: 44px;
		padding: 6px 12px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: var(--mx-ink);
		font: inherit;
		font-size: 15px;
		text-align: left;
		cursor: pointer;
	}
	.st-menu button:hover,
	.st-menu button:focus-visible {
		background: rgb(255 200 130 / 0.14);
		outline: none;
	}

	/* ---------- home ---------- */
	.st-home {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 14px;
		width: min(1180px, 100%);
		margin: 0 auto;
	}
	.st-modes {
		flex: 1 1 0;
		min-height: 170px;
		max-height: 300px;
		display: grid;
		grid-template-columns: 1.5fr 1fr 1fr;
		gap: 12px;
	}
	.st-mode {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 14px;
		border-radius: 20px;
		border: 1px solid var(--mx-line-hi);
		background:
			radial-gradient(120% 90% at 50% 0%, rgb(255 210 150 / 0.1), transparent 60%),
			linear-gradient(180deg, rgb(52 50 42 / 0.94), rgb(24 24 20 / 0.96));
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.14),
			0 14px 30px -14px rgb(0 0 0 / 0.9);
		color: var(--mx-ink);
		font: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			box-shadow 0.14s,
			filter 0.14s;
	}
	.st-mode:hover:not(:disabled),
	.st-mode:focus-visible {
		transform: translateY(-3px);
		filter: brightness(1.12);
		outline: none;
	}
	.st-mode:active:not(:disabled) {
		transform: translateY(1px);
		filter: brightness(0.94);
	}
	.st-mode:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.st-mode b {
		font-size: clamp(24px, 3.2vw, 40px);
		letter-spacing: 0.05em;
		line-height: 1;
	}
	.st-mode span {
		font-size: 14px;
		color: var(--mx-dim);
		text-align: center;
	}
	.st-mode small {
		margin-top: 2px;
		padding: 2px 10px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.35);
		color: #f2c98c;
		font-size: 12px;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.st-mode svg {
		width: 40px;
		height: 40px;
		fill: none;
		stroke: #f2b45c;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.st-mode[data-studio-watch] svg {
		fill: #f2b45c;
		stroke: none;
	}
	.st-mode.rec,
	.st-go {
		border-color: rgb(255 150 130 / 0.55);
		background:
			radial-gradient(120% 90% at 50% 0%, rgb(255 190 160 / 0.35), transparent 60%),
			linear-gradient(180deg, #d83a2c, #8d1a12);
		box-shadow:
			inset 0 1px 0 rgb(255 220 200 / 0.45),
			inset 0 -10px 24px rgb(60 0 0 / 0.35),
			0 16px 36px -12px rgb(216 58 44 / 0.75);
		color: #fff4ec;
	}
	.st-mode.rec span {
		color: rgb(255 232 220 / 0.85);
	}
	.st-mode.rec b {
		font-size: clamp(34px, 5vw, 64px);
	}
	.st-dot {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff, #ffd9cf 35%, #ffb1a1);
		box-shadow:
			0 0 0 5px rgb(255 255 255 / 0.16),
			0 0 22px rgb(255 190 170 / 0.9);
		animation: st-pulse 1.6s ease-in-out infinite;
	}
	@keyframes st-pulse {
		50% {
			box-shadow:
				0 0 0 9px rgb(255 255 255 / 0.07),
				0 0 30px rgb(255 190 170 / 0.6);
		}
	}
	.st-latest {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.st-none,
	.st-help {
		margin: 4px 2px;
		color: var(--mx-dim);
		font-size: 14px;
	}
	.st-latest ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 10px;
	}
	.st-latest li {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.st-tile {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--mx-ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
		min-width: 0;
	}
	.st-pic {
		position: relative;
		display: block;
		aspect-ratio: 16 / 9;
		border-radius: 12px;
		overflow: hidden;
		border: 1px solid var(--mx-line-hi);
		background: #14130f center / cover;
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.5),
			0 8px 18px -10px rgb(0 0 0 / 0.9);
		transition:
			transform 0.14s,
			border-color 0.14s;
	}
	.st-pic::before {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgb(10 9 12 / 0.45), rgb(10 9 12 / 0.7));
	}
	.st-pic canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.st-play {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		opacity: 0;
		background: rgb(0 0 0 / 0.35);
		transition: opacity 0.14s;
	}
	.st-play svg {
		width: 38px;
		height: 38px;
		fill: #fff3dc;
		filter: drop-shadow(0 2px 6px rgb(0 0 0 / 0.8));
	}
	.st-tile:hover .st-pic,
	.st-tile:focus-visible .st-pic {
		transform: translateY(-2px);
		border-color: #f2b45c;
	}
	.st-tile:hover .st-play,
	.st-tile:focus-visible .st-play {
		opacity: 1;
	}
	.st-tile:focus-visible {
		outline: none;
	}
	.st-tile b {
		margin-top: 3px;
		font-size: 14px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.st-tile small {
		font-size: 12px;
		color: var(--mx-faint);
	}
	.st-row {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.st-chip {
		min-height: 32px;
		padding: 3px 10px;
		border-radius: 999px;
		border: 1px solid var(--mx-line-hi);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.07), rgb(0 0 0 / 0.2));
		color: var(--mx-ink);
		font: inherit;
		font-size: 12px;
		cursor: pointer;
	}
	.st-chip:hover,
	.st-chip:focus-visible {
		border-color: #f2b45c;
		outline: none;
	}
	.st-chip.sure {
		background: linear-gradient(180deg, #d83a2c, #8d1a12);
		border-color: rgb(255 150 130 / 0.6);
		color: #fff;
	}

	/* ---------- a new recording ---------- */
	.st-setup {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
		width: min(1080px, 100%);
		margin: 0 auto;
	}
	.st-card {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px;
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.st-field {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.st-field input {
		min-height: 40px;
		width: min(340px, 100%);
		padding: 6px 12px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 16px;
		letter-spacing: 0;
		text-transform: none;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.st-field input:focus-visible {
		outline: 2px solid var(--mx-acc);
		outline-offset: 1px;
	}
	.st-places {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 8px;
	}
	.st-place {
		position: relative;
		aspect-ratio: 3 / 2;
		padding: 0;
		border-radius: 12px;
		border: 2px solid rgb(255 255 255 / 0.12);
		background: #1c1b16 center / cover;
		overflow: hidden;
		cursor: pointer;
		color: #fff3dc;
		font: inherit;
		box-shadow: 0 8px 18px -10px rgb(0 0 0 / 0.9);
		transition:
			transform 0.14s,
			border-color 0.14s,
			filter 0.14s;
		filter: saturate(0.75) brightness(0.8);
	}
	.st-place b {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 14px 6px 5px;
		font-size: 13px;
		text-align: center;
		background: linear-gradient(180deg, transparent, rgb(0 0 0 / 0.85));
	}
	.st-place:hover,
	.st-place:focus-visible {
		transform: translateY(-2px);
		filter: none;
		outline: none;
	}
	.st-place.on {
		border-color: #f2b45c;
		filter: none;
		box-shadow:
			0 0 0 3px rgb(242 180 92 / 0.3),
			0 10px 22px -10px rgb(232 137 58 / 0.8);
	}
	.st-cast {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 8px;
	}
	.st-who {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 8px 6px;
		border-radius: 14px;
		border: 2px solid rgb(255 255 255 / 0.1);
		background:
			radial-gradient(90% 70% at 50% 30%, rgb(255 200 130 / 0.1), transparent 70%),
			var(--mx-well);
		box-shadow: inset 0 2px 8px rgb(0 0 0 / 0.4);
		transition: border-color 0.14s;
	}
	.st-who.on {
		border-color: #f2b45c;
	}
	.st-who canvas {
		width: 100%;
		height: 92px;
	}
	.st-who b {
		font-size: 13px;
	}
	.st-count {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.st-count span {
		min-width: 22px;
		text-align: center;
		font-size: 17px;
	}
	.st-count button {
		width: 44px;
		height: 36px;
		border-radius: 10px;
		border: 1px solid var(--mx-line-hi);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.1), rgb(0 0 0 / 0.25));
		color: var(--mx-ink);
		font: inherit;
		font-size: 20px;
		line-height: 1;
		cursor: pointer;
	}
	.st-count button:hover:not(:disabled) {
		border-color: #f2b45c;
	}
	.st-count button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.st-go {
		align-self: center;
		display: inline-flex;
		align-items: center;
		gap: 14px;
		min-height: 64px;
		padding: 10px 36px;
		border-radius: 999px;
		border: 1px solid rgb(255 150 130 / 0.55);
		font: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			filter 0.14s;
	}
	.st-go b {
		font-size: 28px;
		letter-spacing: 0.05em;
	}
	.st-go:hover,
	.st-go:focus-visible {
		transform: translateY(-2px);
		filter: brightness(1.1);
		outline: none;
	}
	@media (max-width: 760px) {
		.st-modes {
			grid-template-columns: 1fr;
			max-height: none;
		}
		.st-latest ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.st-places {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.st-cast {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
