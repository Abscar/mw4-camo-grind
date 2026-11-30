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
	/* the cave camp + map in the menu skin (madness-ui.css): warm lantern light for the camp, green for the map */
	.cv-cover {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: 12px;
		background:
			radial-gradient(60% 60% at 50% 45%, rgb(0 0 0 / 0.3), rgb(0 0 0 / 0.8)),
			rgb(2 6 4 / 0.5);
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
		border-radius: 18px;
		border: 1px solid rgb(255 176 96 / 0.3);
		background:
			radial-gradient(80% 160px at 50% 0%, rgb(255 140 60 / 0.16), transparent),
			linear-gradient(180deg, #1d1611, #0e0a07);
		color: #f4e8d4;
		box-shadow:
			inset 0 1px 0 rgb(255 210 160 / 0.12),
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 30px 60px -20px rgb(0 0 0 / 0.9),
			0 0 50px -10px rgb(255 120 40 / 0.22);
		animation: cv-in 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes cv-in {
		from {
			opacity: 0;
			transform: scale(0.95);
		}
	}
	.cv-box.map {
		--cv: #6dffd0;
		border-color: rgb(109 255 208 / 0.28);
		background:
			radial-gradient(80% 160px at 50% 0%, rgb(60 255 160 / 0.12), transparent),
			linear-gradient(180deg, #0f1a15, #070d0a);
		box-shadow:
			inset 0 1px 0 rgb(160 255 220 / 0.1),
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 30px 60px -20px rgb(0 0 0 / 0.9),
			0 0 50px -10px rgb(60 255 160 / 0.18);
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
		font-size: 1.4rem;
		color: #fff;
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
		color: #9dff7a;
		font-weight: 800;
		text-shadow: 0 0 10px rgb(157 255 122 / 0.4);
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
		border-radius: 14px;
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
		border-radius: 10px;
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
		color: #9dff7a;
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
		border-radius: 12px;
		border: 1px solid rgb(255 200 140 / 0.16);
		background: linear-gradient(180deg, #3a2c20, #221911);
		box-shadow:
			inset 0 1px 0 rgb(255 220 180 / 0.12),
			0 2px 0 #050302,
			0 6px 12px -6px rgb(0 0 0 / 0.8);
		color: #f4e8d4;
		font-weight: 800;
		font-size: 0.9rem;
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.15s;
	}
	.cv-b:hover:not(:disabled) {
		transform: translateY(-1px);
		border-color: color-mix(in srgb, var(--cv) 60%, transparent);
	}
	.cv-b:active:not(:disabled) {
		transform: translateY(1px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
	}
	.cv-b:focus-visible {
		outline: 2px solid #ffd27a;
		outline-offset: 2px;
	}
	.cv-b.primary {
		border-color: #ffc890;
		background: linear-gradient(180deg, #ffc27a, #ff9a3a 55%, #d8641a);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.5),
			0 3px 0 #6a2c06,
			0 8px 20px -6px rgb(255 140 50 / 0.6);
		color: #1a0e04;
		font-weight: 900;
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
	.map .cv-b:not(.primary):not(:disabled) {
		background: linear-gradient(180deg, #1e3029, #121e19);
		border-color: rgb(109 255 208 / 0.2);
	}
	.cv-map {
		display: block;
		width: 100%;
		margin-top: 12px;
		image-rendering: pixelated;
		border-radius: 12px;
		border: 1px solid rgb(109 255 208 / 0.25);
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.5),
			0 8px 20px -10px rgb(0 0 0 / 0.9);
	}
	.cv-key {
		margin: 8px 0 0;
		font-size: 0.8rem;
		color: #a8c8b8;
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
