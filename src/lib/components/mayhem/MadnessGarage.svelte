<script lang="ts">
	import { levelForPrice } from '#lib/mayhem/rank.ts';
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';
	import MadIcon from './MadIcon.svelte';
	/**
	 * Abscars Madness: Abscar Customs, the garage (2026-11-30, the user: "ett garage där vi skruvar och donar på bilen och
	 * stylar och lackar", old street-racing games as inspiration). Your cars in a row (pick which one the minigames use),
	 * the car big on a studio stage, and six tabs: Paint (finish + colour), Wheels (rims + colour), Body (wing, kit,
	 * bonnet), Stance (ride height), Glass & neon (tint, underglow), Vinyls. Free choices apply at once; a part you don't
	 * own is tried on first, then bought (it then fits every car). Rules + prices in garage.ts.
	 */
	import { onDestroy, onMount } from 'svelte';
	import {
		DROPS,
		FINISHES,
		HOODS,
		hasPart,
		KITS,
		MODEL_BY_ID,
		NEONS,
		OFFER_BY_ID,
		PAINTS,
		PART_BY_ID,
		partFor,
		RIM_COLORS,
		RIMS,
		setActive,
		setTune,
		TINTS,
		tuneOf,
		VINYL_COLORS,
		VINYLS,
		WINGS,
		type Garage
	} from '#lib/mayhem/garage.ts';
	import { drawCarStage } from '#lib/mayhem/carStage.ts';
	import { drawCarModel, STOCK_TUNE, type CarTune } from '#lib/mayhem/carModelsArt.ts';
	import { loadCarSprites } from '#lib/mayhem/carSprites.ts';
	import { GARAGE_TEXT as T } from '#lib/i18n/garage.ts';

	let {
		garage,
		wallet,
		level = 50,
		onbuy,
		onchange,
		ondealer
	}: {
		garage: Garage;
		wallet: number;
		/** your highest level (xp.ts peak): dearer parts open later (rank.ts levelForPrice) */
		level?: number;
		/** buy a part (true = bought) */
		onbuy: (id: string) => boolean;
		/** save a changed garage */
		onchange: (g: Garage | null) => void;
		ondealer: () => void;
	} = $props();

	const G = T.garage;
	type Tab = keyof typeof G.tabs;
	const TABS = Object.keys(G.tabs) as Tab[];
	let tab = $state<Tab>('paint');
	let picked = $state<string | null>(null);
	const car = $derived(picked && garage.own.includes(picked) ? picked : (garage.active ?? garage.own[0] ?? null));
	const model = $derived(car ? MODEL_BY_ID.get(car) : undefined);
	const tune = $derived(car ? tuneOf(garage, car) : STOCK_TUNE);

	/** a part you don't own, tried on in the preview only */
	let trying = $state<{ field: keyof CarTune; value: unknown; part: string } | null>(null);
	const shown = $derived<CarTune>(trying ? ({ ...tune, [trying.field]: trying.value } as CarTune) : tune);
	const tryPart = $derived(trying ? PART_BY_ID.get(trying.part) : undefined);
	let sure = $state(false);
	let spin = $state(false);

	function choose<K extends keyof CarTune>(field: K, value: CarTune[K]) {
		if (!car) return;
		sure = false;
		const part = partFor(field, value);
		if (!hasPart(garage, part)) {
			trying = trying?.field === field && trying.value === value ? null : { field, value, part: part! };
			return;
		}
		trying = null;
		onchange(setTune(garage, car, field, value));
	}
	function buyTrying() {
		if (!trying || !car) return;
		const { field, value, part } = trying;
		const price = PART_BY_ID.get(part)?.price ?? 0;
		const before = garage;
		if (onbuy(part)) {
			trying = null;
			// the same garage the page just saved (the prop may not have updated yet), with the part fitted
			const bought: Garage = { ...before, parts: [...before.parts, part], spent: before.spent + price };
			onchange(setTune(bought, car, field, value as CarTune[typeof field]));
		}
	}
	function pickCar(id: string) {
		picked = id;
		trying = null;
		sure = false;
	}
	function resetAll() {
		if (!car) return;
		if (!sure) {
			sure = true;
			return;
		}
		sure = false;
		trying = null;
		onchange({ ...garage, tunes: { ...garage.tunes, [car]: { ...STOCK_TUNE } } });
	}

	/** the label on an option: price if you don't own the part yet */
	function priceOf(field: keyof CarTune, value: unknown): string {
		const part = partFor(field, value as never);
		if (!part) return '';
		if (garage.parts.includes(part)) return '';
		return T.money(PART_BY_ID.get(part)?.price ?? 0);
	}
	const isOn = (field: keyof CarTune, value: unknown) => (trying?.field === field ? trying.value === value : tune[field] === value);

	// ---------- the stage ----------
	let canvas = $state<HTMLCanvasElement>();
	let raf = 0;
	let t0 = 0;
	let wheel = 0;
	let last = 0;
	const SW = 640;
	const SH = 260;
	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		const c = canvas?.getContext('2d');
		if (!c || !canvas || !model) return;
		if (!t0) t0 = now;
		const t = (now - t0) / 1000;
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
		last = now;
		if (spin) wheel += dt * 14;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		if (canvas.width !== SW * dpr) {
			canvas.width = SW * dpr;
			canvas.height = SH * dpr;
		}
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		drawCarStage(c, SW, SH, model, { tune: shown, t, spin: wheel, accent: '#ff8a3a' });
	}
	onMount(() => {
		raf = requestAnimationFrame(draw);
	});
	onDestroy(() => cancelAnimationFrame(raf));

	function thumb(node: HTMLCanvasElement, arg: { id: string; tune: CarTune }) {
		const paint = (a: typeof arg) => {
			const c = node.getContext('2d');
			const m = MODEL_BY_ID.get(a.id);
			if (!c || !m) return;
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const W = 92;
			const H = 40;
			node.width = W * dpr;
			node.height = H * dpr;
			c.setTransform(dpr, 0, 0, dpr, 0, 0);
			c.clearRect(0, 0, W, H);
			drawCarModel(c, m, W / 2, H - 5, { scale: (W * 0.86) / 495, tune: a.tune });
		};
		paint(arg);
		// the painted car pictures may still be loading: draw again once they are in
		let last = arg;
		loadCarSprites().then(() => paint(last));
		return {
			update: (a: typeof arg) => {
				last = a;
				paint(a);
			}
		};
	}
</script>

{#snippet chips<K extends keyof CarTune>(field: K, values: readonly CarTune[K][], label: (v: CarTune[K]) => string)}
	<div class="gx-chips">
		{#each values as v (String(v))}
			{@const price = priceOf(field, v)}
			<button type="button" class="gx-chip" class:locked={!!price} aria-pressed={isOn(field, v)} onclick={() => choose(field, v)}>
				<span>{label(v)}</span>
				{#if price}<small class="num">{price}</small>{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet swatches(field: 'paint' | 'rimColor' | 'vinylColor' | 'neon', list: readonly string[], none?: string)}
	<div class="gx-swatches">
		{#if none}
			<button type="button" class="gx-sw none" aria-pressed={isOn(field, null)} onclick={() => choose(field, null as never)}>{none}</button>
		{/if}
		{#each list as col (col)}
			<button type="button" class="gx-sw" style:--sw={col} aria-label={col} aria-pressed={isOn(field, col)} onclick={() => choose(field, col as never)}>
				{#if field === 'neon' && !hasPart(garage, 'neon')}<small class="num"><MadIcon id="lock" /></small>{/if}
			</button>
		{/each}
	</div>
{/snippet}

<div class="gx">
	<div class="gx-head">
		<p class="gx-pill"><span title={T.walletHelp}><MadIcon id="cash" /> <b class="num gx-cash">{T.money(wallet)}</b></span></p>
		<button type="button" class="mh-btn sm" onclick={ondealer}><MadIcon id="car" /> {G.toDealer}</button>
	</div>

	{#if !car || !model}
		<div class="gx-empty">
			<p>{G.empty}</p>
			<button type="button" class="mh-btn primary" onclick={ondealer}><MadIcon id="car" /> {G.toDealer}</button>
		</div>
	{:else}
		<div class="gx-cars" role="radiogroup" aria-label={G.pick}>
			{#each garage.own as id (id)}
				<button type="button" class="gx-car" role="radio" aria-checked={id === car} onclick={() => pickCar(id)}>
					<canvas class="gx-thumb" use:thumb={{ id, tune: tuneOf(garage, id) }}></canvas>
					<span class="gx-car-n">{OFFER_BY_ID.get(id)?.nick}</span>
					{#if garage.active === id}<span class="gx-badge"><MadIcon id="flag" /> {G.active}</span>{/if}
				</button>
			{/each}
		</div>

		<div class="gx-stage">
			<canvas bind:this={canvas} class="gx-canvas" aria-label={OFFER_BY_ID.get(car)?.nick}></canvas>
			<div class="gx-stage-bar">
				<b class="font-head">{OFFER_BY_ID.get(car)?.nick}</b>
				<button type="button" class="gx-mini" aria-pressed={spin} onclick={() => (spin = !spin)}>⟳ {G.rev}</button>
			</div>
		</div>

		<div class="gx-use">
			{#if garage.active === car}
				<span class="gx-on"><MadIcon id="flag" /> {G.active}</span>
				<button type="button" class="mh-btn sm" onclick={() => onchange(setActive(garage, null))}>{G.useOff}</button>
			{:else}
				<button type="button" class="mh-btn primary" onclick={() => onchange(setActive(garage, car))}><MadIcon id="flag" /> {G.use}</button>
				{#if !garage.active}<span class="gx-dim">{G.usingOwn}</span>{/if}
			{/if}
		</div>

		{#if trying && tryPart}
			<div class="gx-buy" role="status">
				<p>{G.trying(tryPart.name, T.money(tryPart.price))}<br /><small>{G.partsNote}</small></p>
				{#if levelForPrice(tryPart.price) > level}
					<button type="button" class="mh-btn" disabled>{RK.need(levelForPrice(tryPart.price))}</button>
				{:else if wallet >= tryPart.price}
					<button type="button" class="mh-btn primary" onclick={buyTrying}>{G.buyPart(T.money(tryPart.price))}</button>
				{:else}
					<button type="button" class="mh-btn" disabled>{G.broke(T.money(tryPart.price - wallet))}</button>
				{/if}
				<button type="button" class="mh-btn sm" onclick={() => (trying = null)}>{G.cancel}</button>
			</div>
		{/if}

		<div class="gx-tabs" role="tablist">
			{#each TABS as k (k)}
				<button type="button" role="tab" class="gx-tab" aria-selected={tab === k} onclick={() => ((tab = k), (trying = null))}>{G.tabs[k]}</button>
			{/each}
		</div>

		<div class="gx-panel" role="tabpanel">
			{#if tab === 'paint'}
				<h4>{G.finish}</h4>
				{@render chips('finish', FINISHES, (v) => G.names.finish[v])}
				<h4>{G.colour}</h4>
				{@render swatches('paint', PAINTS, G.factory)}
			{:else if tab === 'wheels'}
				<h4>{G.rims}</h4>
				{@render chips('rim', RIMS, (v) => G.names.rim[v])}
				{#if tune.rim !== 'stock' || trying?.field === 'rim'}
					<h4>{G.rimColour}</h4>
					{@render swatches('rimColor', RIM_COLORS)}
				{/if}
			{:else if tab === 'body'}
				<h4>{G.wing}</h4>
				{@render chips('wing', WINGS, (v) => G.names.wing[v])}
				<h4>{G.kit}</h4>
				{@render chips('kit', KITS, (v) => G.names.kit[v])}
				<h4>{G.hood}</h4>
				{@render chips('hood', HOODS, (v) => G.names.hood[v])}
			{:else if tab === 'stance'}
				<h4>{G.drop}</h4>
				{@render chips('drop', DROPS, (v) => G.names.drop[v])}
			{:else if tab === 'glass'}
				<h4>{G.tint}</h4>
				{@render chips('tint', TINTS, (v) => G.names.tint[v])}
				<h4>{G.neon} {#if !hasPart(garage, 'neon')}<small class="num gx-price">{T.money(PART_BY_ID.get('neon')?.price ?? 0)}</small>{/if}</h4>
				{@render swatches('neon', NEONS, G.off)}
			{:else if tab === 'vinyl'}
				<h4>{G.vinyl}</h4>
				{@render chips('vinyl', VINYLS, (v) => G.names.vinyl[v])}
				{#if tune.vinyl !== 'none' || trying?.field === 'vinyl'}
					<h4>{G.vinylColour}</h4>
					{@render swatches('vinylColor', VINYL_COLORS)}
				{/if}
			{/if}
		</div>

		<div class="gx-foot">
			<p class="mh-note">{G.partsNote}</p>
			<button type="button" class="mh-btn sm" onclick={resetAll}>{sure ? G.resetSure : G.reset}</button>
		</div>
	{/if}
</div>

<style>
	/* the garage in the menu skin (madness-ui.css): orange accent, a studio stage, raised chips on a sunken rail */
	.gx {
		display: grid;
		gap: 14px;
		color: #fff;
	}
	.gx-head,
	.gx-use,
	.gx-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}
	.gx-use {
		justify-content: flex-start;
	}
	.gx-foot p {
		margin: 0;
		flex: 1 1 200px;
	}
	.gx-pill {
		margin: 0;
		padding: 8px 14px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		font-size: 13px;
	}
	.gx-cash {
		color: #b9cf62;
	}
	.gx-dim {
		color: var(--mx-dim);
		font-size: 13px;
	}
	.gx-on {
		padding: 8px 14px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgb(255 138 58 / 0.3), rgb(255 138 58 / 0.12));
		border: 1px solid rgb(255 138 58 / 0.55);
		font-weight: 800;
		font-size: 13px;
	}
	.gx-empty {
		display: grid;
		justify-items: start;
		gap: 12px;
		padding: 18px;
		border-radius: var(--mx-r);
		background:
			radial-gradient(120% 140% at 0% 0%, rgb(255 138 58 / 0.16), transparent 60%),
			var(--mx-card);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.gx-empty p {
		margin: 0;
		font-size: 15px;
	}
	.gx-cars {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		padding-bottom: 4px;
	}
	.gx-car {
		position: relative;
		flex: 0 0 auto;
		display: grid;
		justify-items: center;
		gap: 2px;
		min-width: 108px;
		min-height: 44px;
		padding: 8px 6px;
		border-radius: var(--mx-r-sm);
		border: 1px solid var(--mx-line);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.05), transparent), var(--mx-card);
		box-shadow: var(--mx-hi);
		color: #fff;
		cursor: pointer;
		transition: transform 0.12s;
	}
	.gx-car:hover {
		background: var(--mx-card-hover);
		transform: translateY(-1px);
	}
	.gx-car[aria-checked='true'] {
		border-color: var(--mx-acc);
		box-shadow:
			inset 0 0 0 1px rgb(255 138 58 / 0.4),
			0 0 14px -2px rgb(255 138 58 / 0.55);
	}
	.gx-thumb {
		width: 92px;
		height: 40px;
	}
	.gx-car-n {
		font-size: 12px;
		font-weight: 700;
	}
	.gx-badge {
		font-size: 10px;
		font-weight: 800;
		color: #ffb47a;
	}
	.gx-stage {
		position: relative;
		border-radius: var(--mx-r-lg);
		overflow: hidden;
		border: 1px solid rgb(255 255 255 / 0.1);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 0 0 1px rgb(0 0 0 / 0.6),
			var(--mx-shadow-lg);
	}
	.gx-canvas {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 640 / 260;
	}
	.gx-stage-bar {
		position: absolute;
		inset: 10px 12px auto;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		pointer-events: none;
	}
	.gx-stage-bar b {
		font-size: 20px;
		letter-spacing: 0.04em;
		text-shadow: 0 2px 4px rgb(0 0 0 / 0.7);
	}
	.gx-mini {
		pointer-events: auto;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.18);
		background: linear-gradient(180deg, rgb(40 48 64 / 0.9), rgb(14 18 26 / 0.9));
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.gx-mini[aria-pressed='true'] {
		border-color: var(--mx-acc);
		color: #ffb47a;
	}
	.gx-buy {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		border-radius: var(--mx-r);
		background:
			radial-gradient(100% 140% at 0% 0%, rgb(255 207 58 / 0.18), transparent 60%),
			var(--mx-card);
		border: 1px solid rgb(255 207 58 / 0.4);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.gx-buy p {
		margin: 0;
		flex: 1 1 180px;
		font-size: 14px;
	}
	.gx-buy small {
		color: var(--mx-dim);
	}
	.gx-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	@media (max-width: 560px) {
		/* on a phone: two even rows of three instead of one ragged wrap */
		.gx-tabs {
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			border-radius: 22px;
		}
		.gx-tab {
			padding: 0 6px;
			font-size: 13px;
		}
	}
	.gx-tab {
		flex: 1 1 auto;
		min-height: 44px;
		padding: 0 14px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--mx-dim);
		font-weight: 700;
		cursor: pointer;
		transition:
			background 0.12s,
			color 0.12s;
	}
	.gx-tab:hover {
		color: #fff;
	}
	.gx-tab[aria-selected='true'] {
		background: linear-gradient(180deg, #ffa45a, #e0661c);
		color: var(--mx-acc-ink);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.4),
			0 3px 8px rgb(0 0 0 / 0.4);
	}
	.gx-panel {
		display: grid;
		gap: 8px;
		padding: 14px 16px 16px;
		border-radius: var(--mx-r);
		background: var(--mx-card);
		border: 1px solid var(--mx-line);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.gx-panel h4 {
		margin: 6px 0 0;
		font-size: 12px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-dim);
	}
	.gx-panel h4:first-child {
		margin-top: 0;
	}
	.gx-price {
		color: #e8b84a;
		letter-spacing: 0;
	}
	.gx-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.gx-chip {
		display: grid;
		justify-items: center;
		min-width: 88px;
		min-height: 44px;
		padding: 6px 14px;
		border-radius: var(--mx-r-sm);
		border: 1px solid var(--mx-line);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.07), rgb(255 255 255 / 0.01)), var(--mx-card);
		box-shadow:
			var(--mx-hi),
			0 2px 6px rgb(0 0 0 / 0.35);
		color: #fff;
		font-weight: 700;
		font-size: 13px;
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.12s;
	}
	.gx-chip:hover {
		background: var(--mx-card-hover);
		transform: translateY(-1px);
	}
	.gx-chip:active {
		transform: translateY(1px);
	}
	.gx-chip small {
		font-size: 11px;
		color: #e8b84a;
		font-weight: 800;
	}
	.gx-chip[aria-pressed='true'] {
		border-color: var(--mx-acc);
		background:
			radial-gradient(120% 90% at 50% 0%, rgb(255 138 58 / 0.3), transparent 75%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px rgb(255 138 58 / 0.4),
			0 0 14px -2px rgb(255 138 58 / 0.55);
	}
	.gx-swatches {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.gx-sw {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 6px;
		border: 2px solid rgb(255 255 255 / 0.14);
		background:
			radial-gradient(70% 60% at 35% 25%, rgb(255 255 255 / 0.45), transparent 60%),
			var(--sw);
		box-shadow:
			inset 0 -6px 10px rgb(0 0 0 / 0.35),
			0 2px 6px rgb(0 0 0 / 0.4);
		cursor: pointer;
		transition: transform 0.12s;
	}
	.gx-sw:hover {
		transform: translateY(-1px) scale(1.04);
	}
	.gx-sw[aria-pressed='true'] {
		border-color: #fff;
		box-shadow:
			0 0 0 2px var(--mx-acc),
			0 0 14px rgb(255 138 58 / 0.6);
	}
	.gx-sw.none {
		width: auto;
		padding: 0 12px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.07), transparent), var(--mx-card);
		color: #fff;
		font-weight: 700;
		font-size: 12px;
	}
	.gx-sw small {
		font-size: 12px;
		filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.8));
	}
</style>
