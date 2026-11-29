<script lang="ts">
	/*
		The Cave's screens over the game (2026-11-29; cave.ts): the camp (rest, furnace, workbench, travel) and the map
		(the tiles you've explored, the camps, your loot sack and the crystal). The game is paused while one is open.
		The run is a plain class, so `v` (bumped by the page after every change) redraws the numbers.
	*/
	import { onMount, tick } from 'svelte';
	import { CAVE_Y0, T } from '#lib/mayhem/caveMap.ts';
	import { FOOD_HEAL, RECIPES, type CaveRun, type Recipe } from '#lib/mayhem/cave.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';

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

	function act(f: () => unknown, text: string) {
		f();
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
		c.fillStyle = '#05080a';
		c.fillRect(0, 0, canvas.width, canvas.height);
		for (let r = 0; r < d.rows; r++)
			for (let x = 0; x < d.cols; x++) {
				if (!run.isSeen(x, r)) continue;
				c.fillStyle = d.rock[r * d.cols + x] ? '#3a4a3e' : '#13221a';
				c.fillRect(x * k, r * k, k, k);
			}
		const dot = (wx: number, wy: number, col: string, s = 5) => {
			c.fillStyle = col;
			c.fillRect((wx / T) * k - s / 2, ((wy - CAVE_Y0) / T) * k - s, s, s);
		};
		for (const cp of d.camps) if (run.camps.has(cp.id)) dot(cp.x, cp.y, '#ff9a3a', 7);
		if (run.isSeen(Math.floor(d.crystal.x / T), Math.floor((d.crystal.y - CAVE_Y0) / T) - 1) && !run.crystal) dot(d.crystal.x, d.crystal.y, '#6dffd0', 7);
		if (run.sack) dot(run.sack.x, run.sack.y, '#ffd84a', 6);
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
				<h3 id="cv-h" class="font-head">🔥 {campName}</h3>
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
					<button type="button" class="cv-b" disabled={view.inv.iron + view.inv.gold === 0} onclick={() => act(() => run.smelt(), `${C.smelt} ✓`)}>{C.smelt}</button>
					<p>{C.cookText(FOOD_HEAL)}</p>
					<button type="button" class="cv-b" disabled={view.inv.shroom < 2} onclick={() => act(() => run.cook(), `${C.cook} ✓`)}>{C.cook}</button>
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
								<button type="button" class="cv-b sm" disabled={x.can !== 'ok'} onclick={() => act(() => run.craft(x.r.id), `${x.r.name} ✓`)}>{x.can === 'max' ? '✓' : C.craft}</button>
							</li>
						{/each}
					</ul>
				</section>
				<section class="cv-sec wide">
					<h4 class="font-head">{C.travel}</h4>
					<p>{C.travelText}</p>
					<div class="cv-row">
						{#each view.camps as cp (cp.id)}
							<button type="button" class="cv-b sm" disabled={!cp.found || cp.id === camp} onclick={() => (run.travel(cp.id), onchange(), onclose())}>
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
	.cv-cover {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: 12px;
		background: rgb(2 6 4 / 0.78);
		overflow-y: auto;
	}
	.cv-box {
		width: min(760px, 100%);
		max-height: 100%;
		overflow-y: auto;
		background: linear-gradient(#1a1410, #0d0a08);
		border: 2px solid #6b4a2a;
		border-radius: 12px;
		padding: 14px;
		color: #f4e8d4;
		box-shadow: 0 0 40px rgb(255 120 40 / 0.18);
	}
	.cv-box.map {
		border-color: #2f6b4a;
		box-shadow: 0 0 40px rgb(60 255 160 / 0.12);
	}
	.cv-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	h3 {
		margin: 0;
		font-size: 1.25rem;
		color: #ffb060;
	}
	.map h3 {
		color: #6dffd0;
	}
	h4 {
		margin: 0 0 4px;
		color: #ffd27a;
		font-size: 1rem;
	}
	.cv-inv {
		margin: 8px 0;
		font-size: 0.9rem;
		color: #e8d8c0;
	}
	.cv-msg {
		margin: 4px 0 8px;
		color: #9dff7a;
		font-weight: 700;
	}
	.cv-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.cv-sec {
		background: rgb(255 255 255 / 0.04);
		border: 1px solid rgb(255 200 140 / 0.15);
		border-radius: 8px;
		padding: 10px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		align-items: flex-start;
	}
	.cv-sec p {
		margin: 0;
		font-size: 0.85rem;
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
		border-top: 1px solid rgb(255 255 255 / 0.06);
		padding-top: 6px;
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
		color: #9dff7a;
	}
	.cv-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.cv-leave {
		margin-top: 12px;
	}
	.cv-b {
		min-height: 44px;
		padding: 0 14px;
		border-radius: 8px;
		border: 1px solid rgb(255 200 140 / 0.35);
		background: rgb(255 255 255 / 0.06);
		color: #f4e8d4;
		font-weight: 700;
		font-size: 0.9rem;
		cursor: pointer;
	}
	.cv-b:hover:not(:disabled) {
		border-color: #ffb060;
		background: rgb(255 176 96 / 0.14);
	}
	.cv-b:focus-visible {
		outline: 2px solid #ffd27a;
		outline-offset: 2px;
	}
	.cv-b.primary {
		background: linear-gradient(#ff9a3a, #d8641a);
		border-color: #ffb060;
		color: #1a0e04;
	}
	.cv-b.sm {
		font-size: 0.82rem;
		padding: 0 10px;
	}
	.cv-b:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.map .cv-b {
		border-color: rgb(109 255 208 / 0.4);
	}
	.cv-map {
		display: block;
		width: 100%;
		margin-top: 10px;
		image-rendering: pixelated;
		border-radius: 6px;
		border: 1px solid #2f6b4a;
	}
	.cv-key {
		margin: 6px 0 0;
		font-size: 0.8rem;
		color: #a8c8b8;
	}
	@media (max-width: 560px) {
		.cv-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
