<!--
	Abscars Madness: a seat at Skeddbar's counter (2026-12-09, the user: "sätta sig vid baren liksom. Beställa någonting att
	dricka … en snygg GPT-bild från vinkeln när man sitter vid baren … en liten drinkmeny typ").
	All GPT paintings (order ritningar/till-designer/55-bar-sitta): the view from the stool (skeddbar/sitta.webp, 1672 × 941,
	the counter's middle left empty for the drink), the drinks cut out of one sheet (drink-<pic>.webp, one scale: `h` in
	barDrinks.ts) and the empty chalk menu board (meny.webp) the drinks are written on. Order a drink (tap it or press its
	number): it slides in along the counter; drink it (E / Enter or the button), "Skål!", and the buzz goes up.
	The rules + prices are in barDrinks.ts; the parent (MadnessSkeddbar) pays and keeps the buzz.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { DRINKS, DRINK_H_REF, drinkById, type Drink, type DrinkId } from '#lib/mayhem/barDrinks.ts';
	import { keyLabel, keyMap, type Keys } from '#lib/mayhem/controls.ts';
	import { BAR_SEAT_TEXT as T } from '#lib/i18n/mayhem.ts';
	import MadIcon from './MadIcon.svelte';
	import { madSound } from '#lib/mayhem/sound.ts';
	import { clipsIn } from '#lib/mayhem/soundMap.ts';
	import seatPic from '#lib/assets/mayhem/skeddbar/sitta.webp';
	import boardPic from '#lib/assets/mayhem/skeddbar/meny.webp';

	let {
		wallet,
		keys,
		touchy = false,
		onorder,
		ondrink,
		onleave
	}: {
		wallet: number;
		keys: Keys;
		touchy?: boolean;
		/** pay for a drink: true when it went through */
		onorder: (id: DrinkId) => boolean;
		/** a drink was drunk (the buzz) */
		ondrink: (d: Drink) => void;
		/** get up from the stool */
		onleave: () => void;
	} = $props();

	const pics = import.meta.glob('#lib/assets/mayhem/skeddbar/drink-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
	function picOf(d: Drink) {
		return Object.entries(pics).find(([k]) => k.endsWith(`/drink-${d.pic}.webp`))?.[1] ?? '';
	}
	const money = (n: number) => (n > 0 ? '$' + n.toLocaleString('en-US') : T.free);

	/** the drink: 'pour' = being poured off screen (you hear it), 'in' = sliding in, 'stand' = waiting, 'sip' = being drunk */
	let glass = $state<{ d: Drink; phase: 'pour' | 'in' | 'stand' | 'sip'; n: number } | null>(null);
	let cheers = $state(0);
	let short = $state<DrinkId | null>(null);
	let count = 0;
	const keymap = $derived(keyMap(keys));
	const pickLabel = $derived(keyLabel(keys.pick[0] || keys.pick[1]));
	let root: HTMLDivElement | undefined = $state();
	const timers = new Set<ReturnType<typeof setTimeout>>();
	function later(fn: () => void, ms: number) {
		const t = setTimeout(() => {
			timers.delete(t);
			fn();
		}, ms);
		timers.add(t);
	}

	function order(d: Drink) {
		if (glass && glass.phase !== 'stand') return;
		if (glass) return; // finish the one you have first
		if (!onorder(d.id)) {
			short = d.id;
			later(() => short === d.id && (short = null), 1400);
			return;
		}
		const n = ++count;
		// ElevenLabs sounds (2026-12-09): the pour, then the glass slid along the counter, then your gulps
		glass = { d, phase: 'pour', n };
		madSound.clip('bar-hall');
		later(() => {
			if (glass?.n !== n) return;
			glass = { ...glass, phase: 'in' };
			madSound.clip('bar-glid');
		}, 1100);
		later(() => glass?.n === n && (glass = { ...glass, phase: 'stand' }), 1800);
	}
	function drink() {
		if (!glass || glass.phase !== 'stand') return;
		const g = glass;
		glass = { ...g, phase: 'sip' };
		madSound.clip('bar-klunk');
		ondrink(g.d);
		cheers = g.n;
		later(() => glass?.n === g.n && (glass = null), 1300);
		later(() => cheers === g.n && (cheers = 0), 1900);
	}

	function keydown(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
		const a = keymap.get(e.code);
		if (e.code === 'Enter' || a === 'pick') {
			e.preventDefault();
			if (glass) drink();
			return;
		}
		const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
		if (m) {
			const d = DRINKS[Number(m[1]) - 1];
			if (d) {
				e.preventDefault();
				order(d);
			}
		}
	}

	onMount(() => {
		root?.focus();
		madSound.preload(clipsIn('bar'));
		(window as unknown as { __barSeat: unknown }).__barSeat = { order: (id: string) => order(drinkById(id)!), drink, get glass() { return glass; } };
		return () => {
			for (const t of timers) clearTimeout(t);
			timers.clear();
		};
	});
</script>

<svelte:window onkeydown={keydown} />

<div class="bs" tabindex="-1" bind:this={root}>
	<!-- the view from the stool: a 16:9 stage that always covers the screen, so the counter spot stays put -->
	<div class="bs-stage">
		<img class="bs-bg" src={seatPic} alt="" draggable="false" />
		{#if glass && glass.phase !== 'pour'}
			{#key glass.n}
				<div class="bs-glass" data-phase={glass.phase} style:--h="{(glass.d.h / DRINK_H_REF) * 22}%">
					<img src={picOf(glass.d)} alt={glass.d.name} draggable="false" />
				</div>
			{/key}
		{/if}
		{#if cheers}{#key cheers}<p class="bs-cheers font-head" aria-live="polite">{T.cheers}</p>{/key}{/if}
	</div>

	<aside class="bs-board" aria-label={T.menu}>
		<img class="bs-board-pic" src={boardPic} alt="" draggable="false" />
		<div class="bs-chalk">
			<h2 class="font-head">{T.menu}</h2>
			<ol>
				{#each DRINKS as d, i (d.id)}
					<li>
						<button type="button" class="bs-row" class:short={short === d.id} disabled={!!glass} onclick={() => order(d)}>
							{#if !touchy}<kbd>{i + 1}</kbd>{/if}
							<span class="bs-name">{d.name}<small>{short === d.id ? T.short : d.line}</small></span>
							<b class="bs-price num" class:cant={d.price > wallet}>{money(d.price)}</b>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	</aside>

	<div class="bs-foot">
		<span class="bs-wallet" title={T.wallet}><MadIcon id="cash" /> <b class="num">{'$' + wallet.toLocaleString('en-US')}</b></span>
		{#if glass && (glass.phase === 'in' || glass.phase === 'stand')}
			<button type="button" class="mh-btn primary" disabled={glass.phase !== 'stand'} onclick={drink}>
				{#if !touchy}<kbd>{pickLabel}</kbd>{/if}{T.drink}
			</button>
		{:else}
			<p class="bs-hint">{glass ? (glass.phase === 'pour' ? T.pour : '') : T.pick}</p>
		{/if}
		<button type="button" class="mh-btn" onclick={onleave}>{T.up}</button>
	</div>
</div>

<style>
	.bs {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #0b0807;
		container-type: size;
		animation: bs-in 0.5s ease-out both;
	}
	.bs:focus {
		outline: none;
	}
	@keyframes bs-in {
		from {
			opacity: 0;
			transform: scale(1.04);
		}
	}
	/* 1672 × 941 painting, cover-fitted: positions inside are % of the painting */
	.bs-stage {
		position: absolute;
		left: 50%;
		top: 50%;
		width: max(100cqw, calc(100cqh * 1672 / 941));
		aspect-ratio: 1672 / 941;
		transform: translate(-50%, -50%);
	}
	.bs-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		user-select: none;
	}
	/* the drink stands on the counter's empty middle (its bottom ≈ 84 % down the painting) */
	.bs-glass {
		position: absolute;
		left: 44%;
		bottom: 15%;
		height: var(--h);
		transform: translateX(-50%);
		filter: drop-shadow(0 0.6cqh 0.5cqh rgb(0 0 0 / 0.55)) drop-shadow(-0.4cqh 0 1.2cqh rgb(255 150 60 / 0.12));
	}
	.bs-glass img {
		height: 100%;
		width: auto;
		display: block;
		user-select: none;
	}
	/* a soft warm reflection of the glass in the polished counter */
	.bs-glass::after {
		content: '';
		position: absolute;
		left: 10%;
		right: 10%;
		bottom: -6%;
		height: 9%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(255 190 110 / 0.22), transparent);
	}
	.bs-glass[data-phase='in'] {
		animation: bs-slide 0.7s cubic-bezier(0.2, 0.8, 0.25, 1) both;
	}
	@keyframes bs-slide {
		from {
			transform: translateX(260%) rotate(-2deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		85% {
			transform: translateX(-56%) rotate(0.6deg);
		}
	}
	.bs-glass[data-phase='sip'] {
		animation: bs-sip 1.3s ease-in both;
	}
	@keyframes bs-sip {
		25% {
			transform: translateX(-50%) translateY(-18%) scale(1.25) rotate(-6deg);
			opacity: 1;
		}
		100% {
			transform: translateX(-40%) translateY(-60%) scale(2.1) rotate(-24deg);
			opacity: 0;
		}
	}
	.bs-cheers {
		position: absolute;
		left: 44%;
		top: 38%;
		margin: 0;
		transform: translateX(-50%);
		font-size: clamp(28px, 6cqh, 64px);
		letter-spacing: 0.08em;
		color: #ffe2a0;
		text-shadow:
			0 0 18px rgb(255 140 40 / 0.7),
			0 3px 10px rgb(0 0 0 / 0.8);
		pointer-events: none;
		animation: bs-cheers 1.9s ease-out both;
	}
	@keyframes bs-cheers {
		0% {
			opacity: 0;
			transform: translateX(-50%) translateY(20%) scale(0.8);
		}
		20% {
			opacity: 1;
			transform: translateX(-50%) scale(1.06);
		}
		75% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateX(-50%) translateY(-30%);
		}
	}

	/* ---------- the menu board, hanging on the right (painting 669 × 1000, chalk area inside the frame) ---------- */
	.bs-board {
		position: absolute;
		right: clamp(10px, 3cqw, 48px);
		top: 50%;
		height: min(78cqh, 640px);
		aspect-ratio: 669 / 1000;
		transform: translateY(-56%) rotate(0.8deg);
		filter: drop-shadow(0 14px 22px rgb(0 0 0 / 0.6));
		animation: bs-board 0.6s 0.15s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes bs-board {
		from {
			opacity: 0;
			transform: translateY(-60%) rotate(4deg);
		}
	}
	.bs-board-pic {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		user-select: none;
	}
	.bs-chalk {
		position: absolute;
		left: 9.5%;
		right: 9%;
		top: 14.5%;
		bottom: 6.5%;
		display: flex;
		flex-direction: column;
		padding: 2% 4% 3%;
		color: #ece6d6;
		/* chalk: a soft dusty edge on the letters */
		text-shadow:
			0 0 1px rgb(255 255 255 / 0.55),
			0 0 6px rgb(255 255 255 / 0.12);
	}
	.bs-chalk h2 {
		margin: 0 18% 0.4em 0;
		font-size: clamp(16px, 3.4cqh, 26px);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		border-bottom: 1px dashed rgb(236 230 214 / 0.35);
		padding-bottom: 0.3em;
	}
	.bs-chalk ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		flex: 1;
		justify-content: space-between;
		min-height: 0;
	}
	.bs-row {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 44px;
		padding: 4px 6px;
		border: 0;
		border-radius: 4px;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			background 0.15s,
			transform 0.1s;
	}
	.bs-row:hover:not(:disabled) {
		background: rgb(255 255 255 / 0.07);
		box-shadow: inset 0 0 0 1px rgb(236 230 214 / 0.18);
	}
	.bs-row:active:not(:disabled) {
		transform: translateY(1px);
	}
	.bs-row:disabled {
		cursor: default;
		opacity: 0.55;
	}
	.bs-row kbd {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.6em;
		height: 1.6em;
		border-radius: 50%;
		border: 1px solid rgb(236 230 214 / 0.45);
		font: 700 11px/1 var(--mx-font, system-ui);
	}
	.bs-name {
		flex: 1;
		min-width: 0;
		display: grid;
		font-family: var(--mx-font, system-ui);
		font-weight: 700;
		font-size: clamp(12px, 2.2cqh, 16px);
		letter-spacing: 0.04em;
	}
	.bs-name small {
		font-weight: 400;
		font-size: 0.74em;
		letter-spacing: 0.02em;
		opacity: 0.72;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.bs-row.short small {
		color: #ff9a7a;
		opacity: 1;
	}
	.bs-row.short {
		animation: bs-shake 0.35s;
	}
	@keyframes bs-shake {
		25% {
			transform: translateX(-4px);
		}
		75% {
			transform: translateX(4px);
		}
	}
	.bs-price {
		flex: none;
		font-family: var(--mx-font, system-ui);
		font-size: clamp(12px, 2.3cqh, 17px);
		color: #ffe9a8;
	}
	.bs-price.cant {
		color: #d89c8c;
		text-decoration: line-through;
		text-decoration-thickness: 1px;
	}

	/* ---------- bottom bar: cash, drink, get up ---------- */
	.bs-foot {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px clamp(12px, 3cqw, 40px) 16px;
		background: linear-gradient(0deg, rgb(5 4 3 / 0.85), rgb(5 4 3 / 0));
	}
	.bs-wallet {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: #ffe2a0;
		font-family: var(--mx-font, system-ui);
		font-size: 16px;
		margin-right: auto;
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.8);
	}
	.bs-hint {
		margin: 0;
		color: rgb(236 228 208 / 0.75);
		font-size: 13px;
		letter-spacing: 0.04em;
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.9);
	}
	.bs-foot kbd {
		display: inline-grid;
		place-items: center;
		min-width: 1.7em;
		height: 1.7em;
		margin-right: 4px;
		border-radius: 3px;
		background: rgb(36 20 5 / 0.25);
		font: inherit;
	}

	/* narrow / short screens: the board becomes a strip over the bottom half */
	@container (max-aspect-ratio: 1 / 1) {
		.bs-board {
			left: 50%;
			right: auto;
			top: auto;
			bottom: 76px;
			height: min(62cqh, 140cqw);
			transform: translateX(-50%);
			animation: none;
		}
	}
	/* a small game window: the board keeps just names and prices */
	@container (max-height: 560px) {
		.bs-name small {
			display: none;
		}
		.bs-row {
			min-height: 34px;
			padding: 2px 6px;
		}
		.bs-chalk h2 {
			font-size: 15px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bs,
		.bs-board,
		.bs-glass[data-phase='in'],
		.bs-cheers {
			animation-duration: 0.01s;
		}
	}
</style>
