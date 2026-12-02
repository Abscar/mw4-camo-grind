<script lang="ts">
	import { levelForPrice } from '#lib/mayhem/rank.ts';
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';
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
	import { FRAME, ICON, uiPic } from '#lib/mayhem/uiIcons.ts';
	import barberRoomPic from '#lib/assets/mayhem/hq/barber.webp';

	// omgång 2 (2026-12-02): the pieces are cards in GPT-painted frames, the tabs painted plates, the stage the painted
	// barbershop; the newer pictures (ui-item, ui-tab, barber-stage, ui-tag) take over once they're painted
	const SKIN = [
		`--cz-card: url(${uiPic('ui-item') ?? FRAME.card})`,
		`--cz-card-on: url(${uiPic('ui-item-on') ?? FRAME.cardOn})`,
		`--cz-stage: url(${uiPic('barber-stage') ?? barberRoomPic})`,
		uiPic('ui-tag') ? `--cz-tag: url(${uiPic('ui-tag')})` : ''
	]
		.filter(Boolean)
		.join('; ');

	let {
		op,
		outfit,
		wallet,
		level = 50,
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
		/** your highest level (xp.ts peak): dearer pieces open later (rank.ts levelForPrice) */
		level?: number;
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

<div class="cz" style={SKIN}>
	{#if intro}
		<div class="cz-intro">
			<p class="cz-intro-t font-head">{T.introTitle}</p>
			<p>{T.introText}</p>
		</div>
	{/if}
	<div class="cz-head">
		<p class="cz-count">{T.wearing(wornCount)} · <span class="cz-wallet num" title={T.walletHelp}>💵 {money(wallet)}</span></p>
		<!-- the panel's own header has "Back to HQ"; only the first visit gets a big "done" here -->
		{#if intro}<button type="button" class="cz-btn primary" onclick={onback}>{T.done}</button>{/if}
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
							{#if !mine && it.price}<span class="cz-price num"><img class="cz-lock" src={ICON.lock} alt="" /> {money(it.price)}</span>{:else if it.price}<span class="cz-owned">{T.owned}</span>{/if}
						</button>
					{/each}
				</div>
				{#if tryItem?.price}
					<div class="cz-buy" aria-live="polite">
						<p><b>{tryItem.name}</b> · <span class="num">{money(tryItem.price)}</span><br /><small>{T.tryingOn}</small></p>
						<button type="button" class="cz-btn primary cz-buybtn" disabled={wallet < tryItem.price || levelForPrice(tryItem.price) > level} onclick={buy}>
							{levelForPrice(tryItem.price) > level ? RK.need(levelForPrice(tryItem.price)) : wallet < tryItem.price ? T.needMore(money(tryItem.price - wallet)) : T.buy}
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
	/* the Barbershop in the menu skin (madness-ui.css): pink accent, raised chips, a lit mirror stage */
	.cz {
		--cz-acc: var(--mx-acc, #d07a96);
		display: grid;
		gap: 14px;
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
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 8px 14px;
		border-radius: 999px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		color: var(--mx-dim);
		font-size: 13px;
	}
	.cz-wallet {
		color: #b9cf62;
		font-weight: 800;
	}
	.cz-intro {
		padding: 14px 18px;
		border-radius: var(--mx-r);
		background:
			radial-gradient(100% 140% at 0% 0%, rgb(255 79 168 / 0.22), transparent 60%),
			radial-gradient(100% 140% at 100% 100%, rgb(60 220 255 / 0.14), transparent 60%),
			var(--mx-card);
		border: 1px solid rgb(255 122 192 / 0.4);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.cz-intro p {
		margin: 0;
		font-size: 14px;
		color: var(--mx-dim);
	}
	.cz-intro-t {
		font-size: 21px !important;
		letter-spacing: 0.04em;
		margin-bottom: 4px !important;
		color: #fff !important;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.cz-item.locked .cz-thumb {
		opacity: 0.8;
	}
	.cz-item.trying {
		border-color: #e8b84a;
		background:
			radial-gradient(120% 90% at 50% 0%, rgb(255 207 58 / 0.22), transparent 75%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px rgb(255 207 58 / 0.35),
			0 0 16px -2px rgb(255 207 58 / 0.5);
	}
	.cz-price {
		font-size: 11px;
		color: #e8b84a;
		font-weight: 800;
	}
	.cz-owned {
		font-size: 11px;
		font-weight: 700;
		color: #b9cf62;
	}
	.cz-buy {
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
	.cz-buy p {
		margin: 0;
		flex: 1 1 160px;
		font-size: 14px;
	}
	.cz-buy small {
		color: var(--mx-dim);
	}
	.cz-grid {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 18px;
		align-items: start;
	}
	@media (max-width: 720px) {
		.cz-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	/* the mirror: a spot-lit stage with a floor shadow, framed like a barber's mirror */
	.cz-stage {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 12px;
		border-radius: var(--mx-r-lg);
		background:
			radial-gradient(50% 12% at 50% 86%, rgb(0 0 0 / 0.55), transparent),
			linear-gradient(180deg, rgb(10 12 16 / 0.35), rgb(10 12 16 / 0.7)),
			var(--cz-stage) center 35% / cover,
			linear-gradient(180deg, #1c2028, #0b0d11);
		border: 1px solid rgb(255 255 255 / 0.1);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			inset 0 0 0 4px rgb(0 0 0 / 0.25),
			0 0 0 1px rgb(0 0 0 / 0.6),
			var(--mx-shadow-lg);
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
	/* the poses + the item tabs: a sunken rail, the picked one a raised pink pill */
	.cz-poses,
	.cz-tabs {
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.cz-tabs {
		justify-content: flex-start;
		width: fit-content;
		max-width: 100%;
	}
	.cz-keys {
		justify-content: flex-start;
	}
	.cz-side {
		display: grid;
		gap: 12px;
		min-width: 0;
	}
	.cz-btn,
	.cz-chip,
	.cz-key {
		min-height: 44px;
		padding: 0 14px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.13);
		background: linear-gradient(180deg, #45473a, #26271f);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 2px 0 #050605,
			0 6px 12px -6px rgb(0 0 0 / 0.8);
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		transition:
			transform 0.12s,
			background 0.15s,
			border-color 0.15s;
	}
	.cz-btn:hover,
	.cz-chip:hover,
	.cz-key:hover {
		border-color: rgb(255 255 255 / 0.24);
		transform: translateY(-1px);
	}
	.cz-btn:active,
	.cz-chip:active,
	.cz-key:active {
		transform: translateY(1px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
	}
	.cz-tab {
		position: relative;
		min-height: 42px;
		padding: 0 15px;
		border-radius: 6px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--mx-dim);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.cz-tab:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.cz-poses .cz-chip {
		min-height: 42px;
		border-color: transparent;
		background: transparent;
		box-shadow: none;
		color: var(--mx-dim);
	}
	.cz-poses .cz-chip:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
		transform: none;
	}
	.cz-tab[aria-selected='true'],
	.cz-chip[aria-checked='true'],
	.cz-poses .cz-chip[aria-checked='true'],
	.cz-key[aria-checked='true'] {
		border-color: transparent;
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.3);
	}
	.cz-btn.primary {
		border-color: color-mix(in srgb, var(--cz-acc) 60%, white);
		background: linear-gradient(180deg, color-mix(in srgb, var(--cz-acc) 60%, white), var(--cz-acc) 55%, color-mix(in srgb, var(--cz-acc) 80%, black));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.55),
			0 3px 0 color-mix(in srgb, var(--cz-acc) 40%, black),
			0 8px 20px -6px color-mix(in srgb, var(--cz-acc) 60%, transparent);
		color: #22041a;
		font-weight: 900;
	}
	.cz-btn:disabled {
		opacity: 0.55;
		cursor: default;
		transform: none;
	}
	.cz-btn.warn {
		justify-self: start;
		color: #ffb3a8;
	}
	.cz-btn.warn:hover {
		border-color: rgb(255 120 100 / 0.6);
		background: linear-gradient(180deg, #4a2420, #2a1412);
	}
	.cz-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #e8b84a;
		box-shadow:
			0 0 0 2px rgb(0 0 0 / 0.4),
			0 0 6px #e8b84a;
	}
	.cz-sw {
		width: 20px;
		height: 20px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.45);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			0 1px 2px rgb(0 0 0 / 0.6);
	}
	.cz-label {
		margin: 0 0 8px;
		font-size: 12px;
		font-weight: 700;
		color: var(--mx-dim);
	}
	.cz-label b {
		color: #fff;
	}
	.cz-pal {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		align-items: center;
		padding: 8px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45);
	}
	/* a paint chip: glossy, lifts on hover, a white ring + glow when picked */
	.cz-swatch {
		width: 44px;
		height: 44px;
		border-radius: 6px;
		border: 1px solid rgb(0 0 0 / 0.5);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			inset 0 -6px 10px rgb(0 0 0 / 0.22),
			0 2px 4px rgb(0 0 0 / 0.55);
		cursor: pointer;
		transition: transform 0.12s;
	}
	.cz-swatch:hover {
		transform: translateY(-2px) scale(1.04);
	}
	.cz-swatch[aria-pressed='true'] {
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			0 0 0 2px #fff,
			0 0 0 4px var(--cz-acc),
			0 0 16px var(--cz-acc);
	}
	.cz-own {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 12px 0 4px;
		border-radius: 6px;
		border: 1px dashed rgb(255 255 255 / 0.25);
		cursor: pointer;
		font-size: 13px;
		font-weight: 700;
	}
	.cz-own:hover {
		border-color: var(--cz-acc);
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
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: 12px 10px;
	}
	/* each piece is a card in the painted frame (border-image), lifting and tilting a little on hover */
	.cz-items .cz-item {
		min-height: 150px;
		align-content: start;
		padding: 14px 10px 12px;
		border: 18px solid transparent;
		border-radius: 0;
		border-image: var(--cz-card) 70 / 18px / 0 stretch;
		background: linear-gradient(180deg, #1e1b17, #0f0e0c) padding-box;
		box-shadow: 0 10px 18px -10px rgb(0 0 0 / 0.9);
	}
	.cz-items .cz-item:hover {
		transform: translateY(-3px) rotate(-0.6deg);
	}
	.cz-items .cz-item[aria-checked='true'],
	.cz-items .cz-item.trying {
		border-image: var(--cz-card-on) 80 / 18px / 0 stretch;
		background: radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, var(--cz-acc) 22%, transparent), transparent 70%), linear-gradient(180deg, #221e18, #0f0e0c) padding-box;
		box-shadow: 0 0 18px -4px color-mix(in srgb, var(--cz-acc) 60%, transparent), 0 10px 18px -10px rgb(0 0 0 / 0.9);
	}
	.cz-items .cz-thumb {
		width: 84px;
		height: 70px;
	}
	.cz-lock {
		width: 13px;
		height: 13px;
		vertical-align: -2px;
	}
	.cz-item {
		display: grid;
		justify-items: center;
		gap: 5px;
		min-height: 44px;
		padding: 8px 5px 9px;
		border-radius: 6px;
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 6px 14px -8px rgb(0 0 0 / 0.8);
		color: #fff;
		font: inherit;
		font-size: 12px;
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
		cursor: pointer;
		transition:
			transform 0.14s,
			border-color 0.14s;
	}
	.cz-item:hover {
		transform: translateY(-2px);
		border-color: var(--mx-line-hi);
	}
	.cz-item[aria-checked='true'] {
		border-color: var(--cz-acc);
		background:
			radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--cz-acc) 24%, transparent), transparent 75%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--cz-acc) 40%, transparent),
			0 0 16px -2px color-mix(in srgb, var(--cz-acc) 50%, transparent);
	}
	.cz-thumb {
		width: 76px;
		height: 64px;
		border-radius: 6px;
		background:
			radial-gradient(70% 60% at 50% 35%, rgb(255 255 255 / 0.07), transparent),
			linear-gradient(#232830, #101318);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.55);
	}
	.cz-move {
		display: flex;
		flex-wrap: wrap;
		gap: 18px;
		padding: 14px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.cz-piececol {
		flex: 1 1 220px;
		min-width: 0;
	}
	/* the nudge pad: round keys like a little d-pad */
	.cz-pad {
		display: grid;
		grid-template-columns: repeat(3, 48px);
		grid-template-rows: repeat(3, 48px);
		gap: 4px;
		padding: 6px;
		border-radius: 50%;
		width: fit-content;
		background: var(--mx-well);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.5);
	}
	.cz-arrow {
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.13);
		background: linear-gradient(180deg, #343c31, #1b2019);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 2px 0 #050605;
		color: #fff;
		font-size: 17px;
		cursor: pointer;
	}
	.cz-arrow:active {
		transform: translateY(1px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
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
		border-radius: 50%;
		color: var(--cz-acc);
	}
	.cz-arrow.right {
		grid-area: 2 / 3;
	}
	.cz-arrow.down {
		grid-area: 3 / 2;
	}
	.cz-pos {
		margin: 8px 0 0;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.cz-note {
		margin: 0;
		font-size: 12px;
		color: var(--mx-faint);
	}
	@media (prefers-reduced-motion: reduce) {
		.cz-btn,
		.cz-chip,
		.cz-key,
		.cz-item,
		.cz-swatch {
			transition: none;
			transform: none !important;
		}
	}
</style>
