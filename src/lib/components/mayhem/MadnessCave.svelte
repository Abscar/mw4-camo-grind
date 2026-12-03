<script lang="ts">
	import MadIcon from './MadIcon.svelte';
	/*
		The Cave's screens over the game (2026-11-29; cave.ts): the camp (rest, furnace, workbench, travel) and the map
		(the tiles you've explored, the camps, your loot sack and the crystal). The game is paused while one is open.
		The run is a plain class, so `v` (bumped by the page after every change) redraws the numbers.
	*/
	import { onMount, tick } from 'svelte';
	import { CAVE_Y0, T } from '#lib/mayhem/caveMap.ts';
	import { FOOD_HEAL, RECIPES, type CaveRun, type Recipe } from '#lib/mayhem/cave.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { madSound } from '#lib/mayhem/sound.ts';
	import type { ClipName } from '#lib/mayhem/soundMap.ts';

	let {
		run,
		mode,
		camp = null,
		v = 0,
		onchange,
		onclose,
		onleave
	}: { run: CaveRun; mode: 'camp' | 'map'; camp?: string | null; v?: number; onchange: () => void; onclose: () => void; onleave: () => void } = $props();
	const C = M.cave;

	let msg = $state('');
	let first: HTMLButtonElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	onMount(() => {
		tick().then(() => first?.focus());
	});

	const view = $derived.by(() => {
		void v;
		return {
			inv: { ...run.inv },
			bars: { ...run.bars },
			camps: run.def.camps.map((c) => ({ ...c, found: run.camps.has(c.id) })),
			pct: run.percent,
			recipes: RECIPES.map((r) => ({ r, n: run.lvl(r.id), can: run.canCraft(r), cost: r.cost(run.lvl(r.id)) }))
		};
	});
	const campName = $derived(run.def.camps.find((c) => c.id === camp)?.name ?? C.camp);

	/** `clip` = the camp's recorded sound for it (the furnace, the workbench, a bite) */
	function act(f: () => unknown, text: string, clip?: ClipName) {
		if (f() && clip) madSound.clip(clip);
		msg = text;
		onchange();
	}
	const why = (x: { r: Recipe; can: string; cost: { iron: number; gold: number } }) =>
		x.can === 'max' ? C.have : x.can === 'needs' ? C.needs(x.r.needs === 'lamp' ? C.lamp : C.pick) : C.cost(x.cost.iron, x.cost.gold);

	// ---------- the map: one pixel block per explored tile ----------
	$effect(() => {
		void v;
		if (mode !== 'map' || !canvas) return;
		const d = run.def;
		const k = 4;
		canvas.width = d.cols * k;
		canvas.height = d.rows * k;
		const c = canvas.getContext('2d')!;
		c.fillStyle = '#0c1012';
		c.fillRect(0, 0, canvas.width, canvas.height);
		for (let r = 0; r < d.rows; r++)
			for (let x = 0; x < d.cols; x++) {
				if (!run.isSeen(x, r)) continue;
				c.fillStyle = d.rock[r * d.cols + x] ? '#5a5547' : '#1b2524';
				c.fillRect(x * k, r * k, k, k);
			}
		const dot = (wx: number, wy: number, col: string, s = 5) => {
			c.fillStyle = col;
			c.fillRect((wx / T) * k - s / 2, ((wy - CAVE_Y0) / T) * k - s, s, s);
		};
		for (const cp of d.camps) if (run.camps.has(cp.id)) dot(cp.x, cp.y, '#ff9a3a', 7);
		if (run.isSeen(Math.floor(d.crystal.x / T), Math.floor((d.crystal.y - CAVE_Y0) / T) - 1) && !run.crystal) dot(d.crystal.x, d.crystal.y, '#8fd0bc', 7);
		if (run.sack) dot(run.sack.x, run.sack.y, '#e8b84a', 6);
		const p = run.m.player;
		dot(p.x, p.y - 20, '#ffffff', 6);
	});
</script>

<div class="cv-cover" role="dialog" aria-modal="true" aria-labelledby="cv-h">
	{#if mode === 'map'}
		<div class="cv-box map">
			<div class="cv-top">
				<h3 id="cv-h" class="font-head">{C.mapTitle(view.pct)}</h3>
				<button type="button" class="cv-b" bind:this={first} onclick={onclose}>{C.close}</button>
			</div>
			<canvas bind:this={canvas} class="cv-map" aria-label={C.mapTitle(view.pct)}></canvas>
			<p class="cv-key"><i class="me"></i>{C.mapKey}</p>
		</div>
	{:else}
		<div class="cv-box">
			<div class="cv-top">
				<h3 id="cv-h" class="font-head"><MadIcon id="fire" /> {campName}</h3>
				<button type="button" class="cv-b" bind:this={first} onclick={onclose}>{C.close}</button>
			</div>
			<p class="cv-inv num">
				<b>{C.carry}:</b> {view.inv.iron} {C.iron} · {view.inv.gold} {C.gold} · {view.inv.shroom} {C.shroom} · {view.inv.food} {C.food}
				<br /><b>{C.bars}:</b> {view.bars.iron} {C.iron} · {view.bars.gold} {C.gold}
			</p>
			{#if msg}<p class="cv-msg" aria-live="polite">{msg}</p>{/if}
			<div class="cv-grid">
				<section class="cv-sec">
					<h4 class="font-head">{C.rest}</h4>
					<p>{C.restText}</p>
					<button type="button" class="cv-b primary" onclick={() => act(() => run.rest(camp ?? ''), C.rested)}>{C.rest}</button>
				</section>
				<section class="cv-sec">
					<h4 class="font-head">{C.furnace}</h4>
					<p>{C.smeltText}</p>
					<button type="button" class="cv-b" disabled={view.inv.iron + view.inv.gold === 0} onclick={() => act(() => run.smelt(), `${C.smelt} ✓`, 'grotta-ugn')}>{C.smelt}</button>
					<p>{C.cookText(FOOD_HEAL)}</p>
					<button type="button" class="cv-b" disabled={view.inv.shroom < 2} onclick={() => act(() => run.cook(), `${C.cook} ✓`, 'grotta-ata')}>{C.cook}</button>
				</section>
				<section class="cv-sec wide">
					<h4 class="font-head">{C.bench}</h4>
					<ul class="cv-list">
						{#each view.recipes as x (x.r.id)}
							<li>
								<div>
									<b>{x.r.name}{x.r.max > 1 ? ` ${x.n}/${x.r.max}` : ''}</b>
									<span>{x.r.what}</span>
									<small class:ok={x.can === 'ok'}>{why(x)}</small>
								</div>
								<button type="button" class="cv-b sm" disabled={x.can !== 'ok'} onclick={() => act(() => run.craft(x.r.id), `${x.r.name} ✓`, 'grotta-bank')}>{x.can === 'max' ? '✓' : C.craft}</button>
							</li>
						{/each}
					</ul>
				</section>
				<section class="cv-sec wide">
					<h4 class="font-head">{C.travel}</h4>
					<p>{C.travelText}</p>
					<div class="cv-row">
						{#each view.camps as cp (cp.id)}
							<button type="button" class="cv-b sm" disabled={!cp.found || cp.id === camp} onclick={() => (run.travel(cp.id) && madSound.clip('grotta-resa'), onchange(), onclose())}>
								{cp.found ? cp.name : '???'}{cp.id === camp ? ` (${C.here})` : ''}
							</button>
						{/each}
					</div>
				</section>
			</div>
			<button type="button" class="cv-b cv-leave" onclick={onleave}>{C.leave}</button>
		</div>
	{/if}
</div>

<style>
	/* the cave camp + map in the menu skin (madness-ui.css): warm lantern light for the camp, green for the map */
	.cv-cover {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: 12px;
		background:
			radial-gradient(60% 60% at 50% 45%, rgb(10 6 3 / 0.3), rgb(5 4 3 / 0.82)),
			rgb(5 6 6 / 0.5);
		backdrop-filter: blur(5px) saturate(0.7);
		-webkit-backdrop-filter: blur(5px) saturate(0.7);
		overflow-y: auto;
	}
	.cv-box {
		--cv: #ffb060;
		width: min(760px, 100%);
		max-height: 100%;
		overflow-y: auto;
		padding: 18px 20px 20px;
		border-radius: 8px;
		border: 0;
		background:
			radial-gradient(70% 160px at 0% 0%, rgb(255 150 60 / 0.16), transparent),
			linear-gradient(180deg, #2b2620, #15120e);
		color: #ece4d0;
		font-family: var(--mx-font);
		box-shadow:
			inset 0 1px 0 rgb(255 220 180 / 0.12),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 24px -4px rgb(255 120 24 / 0.38),
			0 30px 60px -20px rgb(0 0 0 / 0.9);
		animation: cv-in 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes cv-in {
		from {
			opacity: 0;
			transform: scale(0.95);
		}
	}
	.cv-box.map {
		--cv: #e2a24c;
		background:
			radial-gradient(70% 160px at 0% 0%, rgb(255 170 90 / 0.1), transparent),
			var(--mx-panel);
	}
	.cv-top {
		position: relative;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		padding-bottom: 12px;
		margin-bottom: 4px;
	}
	.cv-top::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2px;
		border-radius: 2px;
		background: linear-gradient(90deg, var(--cv), transparent 70%);
		opacity: 0.8;
	}
	h3 {
		margin: 0;
		font-family: var(--mx-font);
		font-size: 1.3rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.6),
			0 0 18px color-mix(in srgb, var(--cv) 45%, transparent);
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0 0 4px;
		font-size: 0.78rem;
		font-weight: 900;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--cv);
	}
	.cv-inv {
		margin: 10px 0;
		padding: 8px 12px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.35);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
		font-size: 0.9rem;
		color: #e8d8c0;
		width: fit-content;
		max-width: 100%;
	}
	.cv-msg {
		margin: 4px 0 8px;
		color: #e8c27a;
		font-weight: 700;
		text-shadow: 0 0 10px rgb(255 150 40 / 0.35);
	}
	.cv-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.cv-sec {
		display: flex;
		flex-direction: column;
		gap: 8px;
		align-items: flex-start;
		padding: 12px 14px;
		border-radius: 6px;
		border: 1px solid rgb(255 200 140 / 0.1);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.06), rgb(255 255 255 / 0.015));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.06),
			0 1px 0 rgb(0 0 0 / 0.5),
			0 10px 20px -12px rgb(0 0 0 / 0.85);
	}
	.cv-sec p {
		margin: 0;
		font-size: 0.85rem;
		line-height: 1.45;
		color: #cdbda4;
	}
	.cv-sec.wide {
		grid-column: 1 / -1;
	}
	.cv-list {
		list-style: none;
		margin: 0;
		padding: 0;
		width: 100%;
		display: grid;
		gap: 6px;
	}
	.cv-list li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		padding: 6px 6px 6px 10px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.25);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.4);
	}
	.cv-list div {
		display: flex;
		flex-direction: column;
		font-size: 0.85rem;
	}
	.cv-list span {
		color: #cdbda4;
	}
	.cv-list small {
		color: #ff9a7a;
	}
	.cv-list small.ok {
		color: #c8e86a;
	}
	.cv-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.cv-leave {
		margin-top: 14px;
	}
	.cv-b {
		min-height: 44px;
		padding: 0 16px;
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
		font-family: var(--mx-font);
		font-weight: 700;
		font-size: 0.8rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			transform 0.1s,
			box-shadow 0.15s,
			filter 0.15s;
	}
	.cv-b:hover:not(:disabled) {
		filter: brightness(1.14);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.95),
			0 0 18px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.cv-b:active:not(:disabled) {
		transform: translateY(2px);
	}
	.cv-b:focus-visible {
		outline: 2px solid #ffd27a;
		outline-offset: 2px;
	}
	.cv-b.primary {
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
	}
	.cv-b.sm {
		font-size: 0.82rem;
		padding: 0 12px;
	}
	.cv-b:disabled {
		cursor: not-allowed;
		border-color: rgb(255 255 255 / 0.05);
		background: rgb(0 0 0 / 0.3);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
		color: rgb(244 232 212 / 0.4);
	}

	.cv-map {
		display: block;
		width: 100%;
		margin-top: 12px;
		image-rendering: pixelated;
		border-radius: 4px;
		border: 1px solid rgb(236 228 208 / 0.14);
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.5),
			0 8px 20px -10px rgb(0 0 0 / 0.9);
	}
	.cv-key {
		margin: 8px 0 0;
		font-size: 0.8rem;
		color: rgb(236 228 208 / 0.6);
	}
	@media (max-width: 560px) {
		.cv-grid {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cv-box {
			animation: none;
		}
		.cv-b {
			transition: none;
			transform: none !important;
		}
	}
</style>
