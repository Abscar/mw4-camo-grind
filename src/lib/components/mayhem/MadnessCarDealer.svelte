<script lang="ts">
	import { levelForPrice } from '#lib/mayhem/rank.ts';
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';
	import MadIcon from './MadIcon.svelte';
	/**
	 * Abscars Madness: Burgi Motors, the car dealer (2026-11-30, garage.ts). A spot-lit showroom stage with the car,
	 * arrows + a strip of every car to browse, its nickname, three bars (speed / grip / style) and the price. Buying asks
	 * once more ("Sure?") and costs looted cash; a bought car waits in the garage next door.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { CAR_OFFERS, MODEL_BY_ID, owns, type Garage } from '#lib/mayhem/garage.ts';
	import { drawCarStage } from '#lib/mayhem/carStage.ts';
	import { drawCarModel } from '#lib/mayhem/carModelsArt.ts';
	import { loadCarSprites } from '#lib/mayhem/carSprites.ts';
	import { GARAGE_TEXT as T } from '#lib/i18n/garage.ts';

	let {
		garage,
		wallet,
		level = 50,
		onbuy,
		ongarage
	}: {
		garage: Garage;
		wallet: number;
		/** your highest level (xp.ts peak): dearer cars open later (rank.ts levelForPrice) */
		level?: number;
		/** buy a car (true = bought) */
		onbuy: (id: string) => boolean;
		/** open the garage */
		ongarage: () => void;
	} = $props();

	let at = $state(0);
	let sure = $state(false);
	let toast = $state('');
	const offer = $derived(CAR_OFFERS[at]);
	const mine = $derived(owns(garage, offer.id));
	const short = $derived(Math.max(0, offer.price - wallet));
	const needRank = $derived(levelForPrice(offer.price) > level ? levelForPrice(offer.price) : 0);

	function go(d: number) {
		at = (at + d + CAR_OFFERS.length) % CAR_OFFERS.length;
		sure = false;
	}
	function buy() {
		if (!sure) {
			sure = true;
			return;
		}
		if (onbuy(offer.id)) {
			toast = T.dealer.bought(offer.nick);
			sure = false;
		}
	}

	// ---------- the stage ----------
	let canvas = $state<HTMLCanvasElement>();
	let raf = 0;
	let t0 = 0;
	const SW = 640;
	const SH = 260;
	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		const c = canvas?.getContext('2d');
		if (!c || !canvas) return;
		if (!t0) t0 = now;
		const t = (now - t0) / 1000;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		if (canvas.width !== SW * dpr) {
			canvas.width = SW * dpr;
			canvas.height = SH * dpr;
		}
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		const m = MODEL_BY_ID.get(offer.id);
		if (m) drawCarStage(c, SW, SH, m, { t, accent: '#6ec8ff' });
	}
	onMount(() => {
		raf = requestAnimationFrame(draw);
	});
	onDestroy(() => cancelAnimationFrame(raf));

	/** a small still picture of a car for the strip */
	function thumb(node: HTMLCanvasElement, id: string) {
		const paint = (carId: string) => {
			const c = node.getContext('2d');
			const m = MODEL_BY_ID.get(carId);
			if (!c || !m) return;
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const W = 92;
			const H = 40;
			node.width = W * dpr;
			node.height = H * dpr;
			c.setTransform(dpr, 0, 0, dpr, 0, 0);
			c.clearRect(0, 0, W, H);
			drawCarModel(c, m, W / 2, H - 5, { scale: (W * 0.86) / 495 });
		};
		paint(id);
		// the painted car pictures may still be loading: draw again once they are in
		let last = id;
		loadCarSprites().then(() => paint(last));
		return {
			update: (carId: string) => {
				last = carId;
				paint(carId);
			}
		};
	}
</script>

<div class="cd">
	<div class="cd-head">
		<p class="cd-pill">
			<span title={T.walletHelp}><MadIcon id="cash" /> <b class="num cd-cash">{T.money(wallet)}</b></span>
			<span class="cd-dim">· {T.dealer.owned(garage.own.length, CAR_OFFERS.length)}</span>
		</p>
		{#if garage.own.length}
			<button type="button" class="mh-btn sm" onclick={ongarage}><MadIcon id="wrench" /> {T.dealer.toGarage}</button>
		{/if}
	</div>

	<div class="cd-stage">
		<canvas bind:this={canvas} class="cd-canvas" aria-label={offer.nick}></canvas>
		<button type="button" class="cd-arrow left" aria-label={T.dealer.prev} onclick={() => go(-1)}>‹</button>
		<button type="button" class="cd-arrow right" aria-label={T.dealer.next} onclick={() => go(1)}>›</button>
		{#if mine}<span class="cd-tag">{T.dealer.yours}</span>{/if}
	</div>

	<div class="cd-info">
		<div class="cd-name">
			<h3 class="font-head">{offer.nick}</h3>
			<p>{offer.kind}</p>
		</div>
		<div class="cd-bars">
			{#each ['speed', 'grip', 'style'] as const as k (k)}
				<div class="cd-bar">
					<span>{T.dealer.stats[k]}</span>
					<span class="cd-track"><span class="cd-fill" style:width="{offer[k] * 10}%"></span></span>
				</div>
			{/each}
		</div>
		<div class="cd-buy">
			<p class="cd-price num">{T.money(offer.price)}</p>
			{#if mine}
				<button type="button" class="mh-btn primary" onclick={ongarage}><MadIcon id="wrench" /> {T.dealer.toGarage}</button>
			{:else if needRank}
				<button type="button" class="mh-btn" disabled>{RK.need(needRank)}</button>
			{:else if short > 0}
				<button type="button" class="mh-btn" disabled>{T.dealer.short(T.money(short))}</button>
			{:else}
				<button type="button" class="mh-btn primary" class:cd-sure={sure} onclick={buy}>{sure ? T.dealer.sure(T.money(offer.price)) : T.dealer.buy(T.money(offer.price))}</button>
			{/if}
		</div>
	</div>
	{#if toast}<p class="cd-toast" role="status">{toast}</p>{/if}

	<div class="cd-strip" role="listbox" aria-label="Cars">
		{#each CAR_OFFERS as o, i (o.id)}
			<button type="button" class="cd-card" role="option" aria-selected={i === at} onclick={() => ((at = i), (sure = false))}>
				<canvas class="cd-thumb" use:thumb={o.id}></canvas>
				<span class="cd-card-n">{o.nick}</span>
				<span class="cd-card-p num" class:own={owns(garage, o.id)}>{#if owns(garage, o.id)}<MadIcon id="check" />{:else}{T.money(o.price)}{/if}</span>
			</button>
		{/each}
	</div>
	<p class="mh-note cd-hint">{T.dealer.hint}</p>
</div>

<style>
	/* the dealer in the menu skin (madness-ui.css): sky-blue accent, a showroom stage, raised cards */
	.cd {
		display: grid;
		gap: 14px;
		color: #fff;
	}
	.cd-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.cd-pill {
		margin: 0;
		display: inline-flex;
		flex-wrap: wrap;
		gap: 6px;
		padding: 8px 14px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		font-size: 13px;
	}
	.cd-cash {
		color: #b9cf62;
	}
	.cd-dim {
		color: var(--mx-dim);
	}
	.cd-stage {
		position: relative;
		border-radius: var(--mx-r-lg);
		overflow: hidden;
		border: 1px solid rgb(255 255 255 / 0.1);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 0 0 1px rgb(0 0 0 / 0.6),
			var(--mx-shadow-lg);
	}
	.cd-canvas {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 640 / 260;
	}
	.cd-arrow {
		position: absolute;
		top: 50%;
		translate: 0 -50%;
		width: 48px;
		height: 48px;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.18);
		background: linear-gradient(180deg, rgb(40 48 64 / 0.92), rgb(14 18 26 / 0.92));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 6px 16px rgb(0 0 0 / 0.5);
		color: #fff;
		font-size: 30px;
		line-height: 1;
		cursor: pointer;
		transition:
			transform 0.12s,
			background 0.12s;
	}
	.cd-arrow:hover {
		background: linear-gradient(180deg, rgb(60 90 130 / 0.95), rgb(20 34 54 / 0.95));
	}
	.cd-arrow:active {
		transform: scale(0.94);
	}
	.cd-arrow.left {
		left: 10px;
	}
	.cd-arrow.right {
		right: 10px;
	}
	.cd-tag {
		position: absolute;
		top: 12px;
		right: 12px;
		padding: 5px 12px;
		border-radius: 999px;
		background: linear-gradient(180deg, #ff5a4a, #b81c12);
		box-shadow: 0 4px 12px rgb(0 0 0 / 0.45);
		font-weight: 800;
		font-size: 12px;
		letter-spacing: 0.04em;
	}
	.cd-info {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) auto;
		gap: 16px;
		align-items: center;
		padding: 14px 18px;
		border-radius: var(--mx-r);
		background:
			radial-gradient(120% 140% at 0% 0%, rgb(110 200 255 / 0.14), transparent 60%),
			var(--mx-card);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	@media (max-width: 640px) {
		.cd-info {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.cd-name h3 {
		margin: 0;
		font-size: 24px;
		letter-spacing: 0.03em;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.cd-name p {
		margin: 2px 0 0;
		color: var(--mx-dim);
		font-size: 13px;
	}
	.cd-bars {
		display: grid;
		gap: 6px;
	}
	.cd-bar {
		display: grid;
		grid-template-columns: 46px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.cd-track {
		height: 8px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.6);
		overflow: hidden;
	}
	.cd-fill {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(90deg, #7fa8c0, #bcd6e0);
		box-shadow: 0 0 8px rgb(110 200 255 / 0.6);
		transition: width 0.3s;
	}
	.cd-buy {
		display: grid;
		justify-items: end;
		gap: 6px;
	}
	@media (max-width: 640px) {
		.cd-buy {
			justify-items: stretch;
		}
	}
	.cd-price {
		margin: 0;
		font-size: 26px;
		font-weight: 900;
		color: #e8b84a;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.cd-buy :global(.mh-btn) {
		min-height: 44px;
	}
	.cd-sure {
		animation: cd-pulse 0.8s ease-in-out infinite alternate;
	}
	@keyframes cd-pulse {
		to {
			filter: brightness(1.25);
		}
	}
	.cd-toast {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--mx-r);
		background: linear-gradient(180deg, rgb(140 255 106 / 0.18), rgb(140 255 106 / 0.06));
		border: 1px solid rgb(140 255 106 / 0.45);
		font-weight: 700;
	}
	.cd-strip {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
		gap: 8px;
	}
	.cd-card {
		display: grid;
		justify-items: center;
		gap: 2px;
		min-height: 44px;
		padding: 8px 6px;
		border-radius: var(--mx-r-sm);
		border: 1px solid var(--mx-line);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.05), transparent), var(--mx-card);
		box-shadow: var(--mx-hi);
		color: #fff;
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.12s;
	}
	.cd-card:hover {
		background: var(--mx-card-hover);
		transform: translateY(-1px);
	}
	.cd-card[aria-selected='true'] {
		border-color: var(--mx-acc);
		box-shadow:
			inset 0 0 0 1px rgb(110 200 255 / 0.4),
			0 0 14px -2px rgb(110 200 255 / 0.55);
	}
	.cd-thumb {
		width: 92px;
		height: 40px;
	}
	.cd-card-n {
		font-size: 12px;
		font-weight: 700;
	}
	.cd-card-p {
		font-size: 11px;
		color: #e8b84a;
		font-weight: 800;
	}
	.cd-card-p.own {
		color: #b9cf62;
	}
	.cd-hint {
		margin: 0;
	}
</style>
