<script lang="ts">
	/**
	 * Abscars Madness: Customize your character (2026-11-29). The HQ Barbershop's station (it opens by itself the first
	 * time you start the game). A live preview of your operator on the left; colours and five gear slots on the right
	 * (hair, hat, face, neck, back), each piece nudged with arrow buttons and recoloured. Pieces with a price are bought
	 * with looted cash: tap one to try it on, then buy it. Data + rules in outfit.ts, drawings in outfitArt.ts; the page
	 * saves through `onchange` and buys through `onbuy`.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { contactShadow, paintFigure, type Look, type Pose } from '#lib/mayhem/painter.ts';
	import { baseLook } from '#lib/mayhem/myLook.ts';
	import {
		applyOutfit,
		colourKeys,
		owns,
		colourOf,
		emptyOutfit,
		GEAR,
		GEAR_BY_ID,
		NUDGE_MAX,
		nudgeGear,
		recolourGear,
		setColour,
		SWATCHES,
		wearGear,
		type Barber,
		type ColourKey,
		type GearSlot,
		type Outfit
	} from '#lib/mayhem/outfit.ts';
	import { outfitText as T } from '#lib/i18n/outfit.ts';

	let {
		op,
		outfit,
		wallet,
		barber,
		intro = false,
		onchange,
		onbuy,
		onback
	}: {
		op: string;
		outfit: Outfit | undefined;
		/** looted cash you can spend */
		wallet: number;
		/** what you bought here */
		barber: Barber;
		/** the first start of the game: a welcome line, the button says "Done" */
		intro?: boolean;
		onchange: (o: Outfit) => void;
		/** buy a piece (true = bought) */
		onbuy: (id: string) => boolean;
		onback: () => void;
	} = $props();

	type Tab = 'colours' | GearSlot;
	const TABS: Tab[] = ['colours', 'hair', 'hat', 'face', 'neck', 'back'];
	let tab = $state<Tab>('colours');
	let colKey = $state<ColourKey | null>(null);
	let pose = $state<'stand' | 'walk' | 'aim'>('stand');
	let facing = $state<1 | -1>(1);
	let sure = $state(false);

	const o = $derived(outfit ?? emptyOutfit());
	const base = $derived(baseLook(op));
	/** a piece you haven't bought, tried on in the preview only */
	let trying = $state<{ slot: GearSlot; id: string } | null>(null);
	const tryItem = $derived(trying && tab === trying.slot ? GEAR_BY_ID.get(trying.id) : undefined);
	const look = $derived(applyOutfit(base, o));
	const previewLook = $derived(tryItem && trying ? applyOutfit(base, wearGear(o, trying.slot, trying.id)) : look);
	const money = (n: number) => `$${n.toLocaleString('en-US')}`;
	function pick(slot: GearSlot, id: string) {
		if (owns(barber, id)) {
			trying = null;
			save(wearGear(o, slot, id));
		} else trying = trying?.id === id ? null : { slot, id };
	}
	function buy() {
		if (!trying) return;
		const { slot, id } = trying;
		if (onbuy(id)) {
			trying = null;
			save(wearGear(o, slot, id));
		}
	}
	const keys = $derived(colourKeys(base));
	const activeKey = $derived(colKey && keys.includes(colKey) ? colKey : keys[0]);
	const worn = $derived(tab === 'colours' ? undefined : o.gear[tab]);
	const wornCount = $derived(Object.keys(o.gear).length);

	const colName = (k: ColourKey) => (k === 'accent' && base.endo ? T.endoAccent : T.col[k]);

	// ---------- the live preview ----------
	let canvas = $state<HTMLCanvasElement>();
	let raf = 0;
	let t0 = 0;
	let walk = 0;
	let lastT = 0;
	const PW = 260, PH = 320;

	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		const c = canvas?.getContext('2d');
		if (!c || !canvas) return;
		if (!t0) t0 = now;
		const t = (now - t0) / 1000;
		const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0);
		lastT = now;
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		if (canvas.width !== PW * dpr) {
			canvas.width = PW * dpr;
			canvas.height = PH * dpr;
		}
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		c.clearRect(0, 0, PW, PH);
		const vx = pose === 'walk' ? 110 * facing : 0;
		if (pose === 'walk') walk += 110 * dt * 0.05;
		const s = 2.9;
		const fx = PW / 2 - 6 * facing, fy = PH - 26;
		contactShadow(c, fx, fy, s, 0);
		const p: Pose = {
			facing,
			aim: pose === 'aim' ? (facing > 0 ? -0.05 : Math.PI + 0.05) : facing > 0 ? 0.9 : Math.PI - 0.9,
			walk,
			onGround: true,
			vx,
			recoil: 0,
			gun: pose === 'aim' ? 'ar' : null,
			punch: 0,
			t
		};
		paintFigure(c, previewLook, fx, fy, s, p, 7, null);
	}
	onMount(() => {
		raf = requestAnimationFrame(draw);
	});
	onDestroy(() => cancelAnimationFrame(raf));

	// ---------- thumbnails (drawn once per look / piece) ----------
	const IDLE: Pose = { facing: 1, aim: 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: 0.4 };
	function thumb(node: HTMLCanvasElement, arg: { look: Look; slot: GearSlot; id: string | null }) {
		const paint = (a: typeof arg) => {
			const c = node.getContext('2d');
			if (!c) return;
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const W = 76, H = 64;
			node.width = W * dpr;
			node.height = H * dpr;
			c.setTransform(dpr, 0, 0, dpr, 0, 0);
			c.clearRect(0, 0, W, H);
			const L: Look = { ...a.look, gear: undefined };
			if (a.id) {
				const item = GEAR_BY_ID.get(a.id)!;
				L.gear = { [a.slot]: { id: a.id, col: item.col, x: 0, y: 0 } };
			}
			// zoom on where the piece sits
			const slot = a.slot;
			const s = slot === 'back' ? 1.25 : slot === 'neck' ? 1.9 : slot === 'hair' ? 2.1 : 2.3;
			const focus = slot === 'back' ? -62 : slot === 'neck' ? -68 : slot === 'hair' ? -88 : -86;
			const fx = slot === 'back' ? W / 2 + 12 : W / 2;
			paintFigure(c, L, fx, H / 2 - focus * s, s, IDLE, 7, null);
		};
		paint(arg);
		return { update: paint };
	}

	// ---------- changes ----------
	const save = (next: Outfit) => {
		sure = false;
		onchange(next);
	};
	function nudge(dx: number, dy: number) {
		if (tab === 'colours') return;
		// the arrows move it the way you see it: facing left, "left" is forward
		save(nudgeGear(o, tab, dx * facing, dy));
	}
	function centre() {
		if (tab === 'colours' || !worn) return;
		save(nudgeGear(o, tab, -(worn.x ?? 0), -(worn.y ?? 0)));
	}
	function resetAll() {
		if (!sure) {
			sure = true;
			return;
		}
		save(emptyOutfit());
	}
	const itemsOf = (s: GearSlot) => GEAR.filter((x) => x.slot === s);
	const currentPieceCol = $derived(worn ? (worn.col ?? GEAR_BY_ID.get(worn.id)?.col ?? '#ffffff') : '#ffffff');
</script>

<div class="cz">
	{#if intro}
		<div class="cz-intro">
			<p class="cz-intro-t font-head">{T.introTitle}</p>
			<p>{T.introText}</p>
		</div>
	{/if}
	<div class="cz-head">
		<p class="cz-count">{T.wearing(wornCount)} · <span class="cz-wallet num" title={T.walletHelp}>💵 {money(wallet)}</span></p>
		<button type="button" class="cz-btn" class:primary={intro} onclick={onback}>{intro ? T.done : T.back}</button>
	</div>

	<div class="cz-grid">
		<div class="cz-stage">
			<canvas bind:this={canvas} class="cz-canvas" style:width="{PW}px" style:height="{PH}px" aria-label={T.title}></canvas>
			<div class="cz-poses" role="radiogroup" aria-label="Pose">
				{#each ['stand', 'walk', 'aim'] as const as k (k)}
					<button type="button" class="cz-chip" role="radio" aria-checked={pose === k} onclick={() => (pose = k)}>{T.pose[k]}</button>
				{/each}
				<button type="button" class="cz-chip" onclick={() => (facing = facing > 0 ? -1 : 1)}>⇄ {T.turn}</button>
			</div>
		</div>

		<div class="cz-side">
			<div class="cz-tabs" role="tablist">
				{#each TABS as k (k)}
					<button type="button" class="cz-tab" role="tab" aria-selected={tab === k} data-tab={k} onclick={() => ((tab = k), (trying = null))}>
						{T.tabs[k]}{#if k !== 'colours' && o.gear[k]}<span class="cz-dot" aria-hidden="true"></span>{/if}
					</button>
				{/each}
			</div>

			{#if tab === 'colours'}
				<div class="cz-keys" role="radiogroup" aria-label={T.tabs.colours}>
					{#each keys as k (k)}
						<button type="button" class="cz-key" role="radio" aria-checked={activeKey === k} data-key={k} onclick={() => (colKey = k)}>
							<span class="cz-sw" style:background={colourOf(base, o, k)}></span>{colName(k)}{#if o.col[k]}<span class="cz-dot" aria-hidden="true"></span>{/if}
						</button>
					{/each}
				</div>
				<p class="cz-label">{T.pickColour}: <b>{colName(activeKey)}</b></p>
				{@render palette(colourOf(base, o, activeKey), (v) => save(setColour(o, activeKey, v)), !!o.col[activeKey])}
			{:else}
				{@const slot = tab}
				<div class="cz-items" role="radiogroup" aria-label={T.tabs[slot]}>
					<button type="button" class="cz-item" role="radio" aria-checked={!worn && !tryItem} onclick={() => ((trying = null), save(wearGear(o, slot, null)))}>
						<canvas class="cz-thumb" use:thumb={{ look, slot, id: null }}></canvas>
						<span>{slot === 'hair' ? T.ownHair : T.none}</span>
					</button>
					{#each itemsOf(slot) as it (it.id)}
						{@const mine = owns(barber, it.id)}
						<button
							type="button"
							class="cz-item"
							class:locked={!mine}
							class:trying={tryItem?.id === it.id}
							role="radio"
							aria-checked={tryItem ? tryItem.id === it.id : worn?.id === it.id}
							data-id={it.id}
							onclick={() => pick(slot, it.id)}
						>
							<canvas class="cz-thumb" use:thumb={{ look, slot, id: it.id }}></canvas>
							<span>{it.name}</span>
							{#if !mine && it.price}<span class="cz-price num">🔒 {money(it.price)}</span>{:else if it.price}<span class="cz-owned">{T.owned}</span>{/if}
						</button>
					{/each}
				</div>
				{#if tryItem?.price}
					<div class="cz-buy" aria-live="polite">
						<p><b>{tryItem.name}</b> · <span class="num">{money(tryItem.price)}</span><br /><small>{T.tryingOn}</small></p>
						<button type="button" class="cz-btn primary cz-buybtn" disabled={wallet < tryItem.price} onclick={buy}>
							{wallet < tryItem.price ? T.needMore(money(tryItem.price - wallet)) : T.buy}
						</button>
						<button type="button" class="cz-btn" onclick={() => (trying = null)}>{T.cancel}</button>
					</div>
				{/if}
				{#if worn && !tryItem}
					<div class="cz-move">
						<div>
							<p class="cz-label">{T.move}</p>
							<div class="cz-pad">
								<button type="button" class="cz-arrow up" aria-label={T.up} disabled={(worn.y ?? 0) <= -NUDGE_MAX} onclick={() => nudge(0, -1)}>▲</button>
								<button type="button" class="cz-arrow left" aria-label={T.left} onclick={() => nudge(-1, 0)}>◀</button>
								<button type="button" class="cz-arrow mid" aria-label={T.centre} title={T.centre} onclick={centre}>⟲</button>
								<button type="button" class="cz-arrow right" aria-label={T.right} onclick={() => nudge(1, 0)}>▶</button>
								<button type="button" class="cz-arrow down" aria-label={T.down} disabled={(worn.y ?? 0) >= NUDGE_MAX} onclick={() => nudge(0, 1)}>▼</button>
							</div>
							<p class="cz-pos num">{T.pos(worn.x ?? 0, worn.y ?? 0)}</p>
						</div>
						<div class="cz-piececol">
							<p class="cz-label">{T.pieceColour}</p>
							{@render palette(currentPieceCol, (v) => save(recolourGear(o, slot, v)), !!worn.col)}
						</div>
					</div>
				{/if}
			{/if}

			<p class="cz-note">{T.saved}</p>
			<button type="button" class="cz-btn warn" onclick={resetAll}>{sure ? T.resetSure : T.resetAll}</button>
		</div>
	</div>
</div>

{#snippet palette(current: string, set: (v: string | null) => void, changed: boolean)}
	<div class="cz-pal">
		{#each SWATCHES as sw (sw)}
			<button type="button" class="cz-swatch" style:background={sw} aria-label={sw} aria-pressed={current.toLowerCase() === sw} onclick={() => set(sw)}></button>
		{/each}
		<label class="cz-own">
			<input type="color" value={current.startsWith('#') ? current : '#ffffff'} oninput={(e) => set((e.currentTarget as HTMLInputElement).value)} />
			<span>{T.ownColour}</span>
		</label>
		{#if changed}<button type="button" class="cz-chip" onclick={() => set(null)}>↺ {T.resetColour}</button>{/if}
	</div>
{/snippet}

<style>
	.cz {
		display: grid;
		gap: 10px;
		color: #fff;
	}
	.cz-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.cz-count {
		margin: 0;
		opacity: 0.9;
		font-size: 13px;
	}
	.cz-wallet {
		color: #8cff6a;
		font-weight: 700;
	}
	.cz-intro {
		padding: 10px 14px;
		border-radius: 12px;
		background: linear-gradient(90deg, rgba(255, 79, 168, 0.18), rgba(60, 220, 255, 0.12));
		border: 1px solid rgba(255, 122, 192, 0.45);
	}
	.cz-intro p {
		margin: 0;
		font-size: 14px;
	}
	.cz-intro-t {
		font-size: 20px !important;
		letter-spacing: 0.04em;
		margin-bottom: 4px !important;
	}
	.cz-btn.primary {
		background: var(--mh-lime, #9dff2e);
		color: #102003;
		border-color: #d4ff9a;
		font-weight: 700;
	}
	.cz-btn:disabled {
		opacity: 0.55;
		cursor: default;
	}
	.cz-item.locked .cz-thumb {
		opacity: 0.8;
	}
	.cz-item.trying {
		border-color: #ffcf3a;
		box-shadow: 0 0 12px rgba(255, 207, 58, 0.4);
		background: rgba(255, 207, 58, 0.1);
	}
	.cz-price {
		font-size: 11px;
		color: #ffcf3a;
		font-weight: 700;
	}
	.cz-owned {
		font-size: 11px;
		color: #8cff6a;
	}
	.cz-buy {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px;
		border-radius: 10px;
		background: rgba(255, 207, 58, 0.1);
		border: 1px solid rgba(255, 207, 58, 0.45);
	}
	.cz-buy p {
		margin: 0;
		flex: 1 1 160px;
		font-size: 14px;
	}
	.cz-buy small {
		opacity: 0.75;
	}
	.cz-grid {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 14px;
		align-items: start;
	}
	@media (max-width: 720px) {
		.cz-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.cz-stage {
		display: grid;
		justify-items: center;
		gap: 8px;
		padding: 10px;
		border-radius: 12px;
		background:
			radial-gradient(circle at 50% 35%, rgba(157, 255, 46, 0.16), transparent 60%),
			linear-gradient(#1a1e24, #0c0e12);
		border: 1px solid rgba(157, 255, 46, 0.25);
	}
	.cz-canvas {
		display: block;
		max-width: 100%;
		height: auto;
		aspect-ratio: 260 / 320;
	}
	.cz-poses,
	.cz-tabs,
	.cz-keys {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		justify-content: center;
	}
	.cz-tabs {
		justify-content: flex-start;
	}
	.cz-keys {
		justify-content: flex-start;
	}
	.cz-side {
		display: grid;
		gap: 10px;
		min-width: 0;
	}
	.cz-btn,
	.cz-chip,
	.cz-tab,
	.cz-key {
		min-height: 44px;
		padding: 0 14px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.25);
		background: rgba(0, 0, 0, 0.45);
		color: #fff;
		font: inherit;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.cz-btn.warn {
		justify-self: start;
		border-color: rgba(255, 120, 100, 0.5);
	}
	.cz-tab[aria-selected='true'],
	.cz-chip[aria-checked='true'],
	.cz-key[aria-checked='true'] {
		background: var(--mh-lime, #9dff2e);
		color: #102003;
		border-color: #d4ff9a;
	}
	.cz-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #ffcf3a;
		box-shadow: 0 0 6px #ffcf3a;
	}
	.cz-sw {
		width: 18px;
		height: 18px;
		border-radius: 5px;
		border: 1px solid rgba(255, 255, 255, 0.5);
	}
	.cz-label {
		margin: 0 0 6px;
		font-size: 13px;
		opacity: 0.9;
	}
	.cz-pal {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.cz-swatch {
		width: 44px;
		height: 44px;
		border-radius: 10px;
		border: 2px solid rgba(255, 255, 255, 0.2);
		cursor: pointer;
	}
	.cz-swatch[aria-pressed='true'] {
		border-color: #fff;
		box-shadow: 0 0 0 2px var(--mh-lime, #9dff2e);
	}
	.cz-own {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 10px 0 4px;
		border-radius: 10px;
		border: 1px dashed rgba(255, 255, 255, 0.35);
		cursor: pointer;
		font-size: 13px;
	}
	.cz-own input {
		width: 40px;
		height: 36px;
		border: 0;
		padding: 0;
		background: none;
		cursor: pointer;
	}
	.cz-items {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
		gap: 6px;
	}
	.cz-item {
		display: grid;
		justify-items: center;
		gap: 4px;
		min-height: 44px;
		padding: 6px 4px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.18);
		background: rgba(0, 0, 0, 0.4);
		color: #fff;
		font: inherit;
		font-size: 12px;
		line-height: 1.2;
		text-align: center;
		cursor: pointer;
	}
	.cz-item[aria-checked='true'] {
		border-color: var(--mh-lime, #9dff2e);
		box-shadow: 0 0 12px rgba(157, 255, 46, 0.35);
		background: rgba(157, 255, 46, 0.12);
	}
	.cz-thumb {
		width: 76px;
		height: 64px;
		border-radius: 8px;
		background: linear-gradient(#232830, #12151a);
	}
	.cz-move {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		padding: 10px;
		border-radius: 10px;
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid rgba(157, 255, 46, 0.2);
	}
	.cz-piececol {
		flex: 1 1 220px;
		min-width: 0;
	}
	.cz-pad {
		display: grid;
		grid-template-columns: repeat(3, 48px);
		grid-template-rows: repeat(3, 48px);
		gap: 4px;
	}
	.cz-arrow {
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.3);
		background: rgba(0, 0, 0, 0.5);
		color: #fff;
		font-size: 18px;
		cursor: pointer;
	}
	.cz-arrow:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.cz-arrow.up {
		grid-area: 1 / 2;
	}
	.cz-arrow.left {
		grid-area: 2 / 1;
	}
	.cz-arrow.mid {
		grid-area: 2 / 2;
		color: var(--mh-lime, #9dff2e);
	}
	.cz-arrow.right {
		grid-area: 2 / 3;
	}
	.cz-arrow.down {
		grid-area: 3 / 2;
	}
	.cz-pos {
		margin: 6px 0 0;
		font-size: 12px;
		opacity: 0.75;
	}
	.cz-note {
		margin: 0;
		font-size: 12px;
		opacity: 0.7;
	}
</style>
