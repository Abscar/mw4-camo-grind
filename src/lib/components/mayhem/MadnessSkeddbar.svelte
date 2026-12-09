<script lang="ts">
	/**
	 * Inside Skeddbar (2026-12-02, the user: "snygga till 'Abscars fortune' slotmaskinen, gör den till en fysisk maskin
	 * som ska stå i skeddbar. man ska kunna betta på sina vinster som i Book of skedd också").
	 * Two scenes, all GPT paintings (order ritningar/till-designer/38-skedd-fortune):
	 * 1. the bar you walk through like the HQ (2026-12-03, the user: "den ska fungera likadant som HQ. man ser från sidan o går
	 *    inne i baren"): MadnessBarWalk.svelte / barWalk.ts, a side-on GPT painting; walk up to the machine and use it (E),
	 *    or to the front door to go back out to the car;
	 * 2. the machine up close: its cabinet straight from the front (skeddbar/skap.webp, the screen cut out) with the
	 *    REAL BurgiCasino machine (CasinoSlots, `cabinet` + `gamble`) in the screen, the painted deck buttons
	 *    (bet − / bet + / spin) and the cigar lever (skeddbar/spak.webp, pulled = a spin).
	 * Played with Abscars Madness cash (2026-12-03, the user: "det ska inte vara burgers från camogrind sidan som dras här
 * utan de e spelets currency", "samma odds som en helt vanlig svensk slot"): the wallet comes in, every result goes to
 * `onbook` (MayhemPage books it on camp.slotIn / slotOut); the machine's own plain odds (≈ 98 % back), no luck.
	 * 3. a seat at the counter (2026-12-09, the user: "sätta sig vid baren … Beställa någonting att dricka"): the middle stool
	 *    opens MadnessBarSeat.svelte (the view from the stool + the drink menu, barDrinks.ts). Drinks are paid through
	 *    `onorder` (MayhemPage books camp.bar); the buzz lives here while you are inside and sways the bar afterwards.
	 * Coordinates below are fractions of the paintings (skap.webp is 860 × 1200, the bar 16:9): change them with the picture.
	 */
	import { tick } from 'svelte';
	import { SKEDDBAR_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { tripUrl } from '#lib/mayhem/tripPics.ts';
	import CasinoSlots from '../CasinoSlots.svelte';
	import MadnessBarWalk from './MadnessBarWalk.svelte';
	import MadnessBarSeat from './MadnessBarSeat.svelte';
	import { addBuzz, fadeBuzz, type Drink, type DrinkId } from '#lib/mayhem/barDrinks.ts';
	import { BAR_SPOTS, type BarEvent, type BarSpot } from '#lib/mayhem/barWalk.ts';
	import type { Keys } from '#lib/mayhem/controls.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import cabinetPic from '#lib/assets/mayhem/skeddbar/skap.webp';
	import leverPic from '#lib/assets/mayhem/skeddbar/spak.webp';

	let {
		wallet,
		look,
		grow = 0,
		keys,
		touchy = false,
		onbook,
		onorder,
		onleave,
		onsound
	}: {
		wallet: number;
		/** your operator, walking in the bar (and how built up the gym has made him) */
		look: Look;
		grow?: number;
		keys: Keys;
		touchy?: boolean;
		onbook: (net: number) => void;
		/** pay for a drink at the counter (true = paid) */
		onorder: (id: DrinkId) => boolean;
		onleave: () => void;
		onsound?: (e: BarEvent) => void;
	} = $props();

	const room = tripUrl('skeddbar-inne');
	let scene = $state<'room' | 'machine' | 'seat'>('room');
	/** the buzz from the drinks (barDrinks.ts): its level when last changed, and when */
	let buzzLvl = 0;
	let buzzT = 0;
	const buzzNow = () => (buzzLvl > 0 ? fadeBuzz(buzzLvl, (performance.now() - buzzT) / 1000) : 0);
	function drank(d: Drink) {
		buzzLvl = addBuzz(buzzNow(), d);
		buzzT = performance.now();
	}
	function standUp() {
		backAt = BAR_SPOTS.find((q) => q.id === 'seat')!.x;
		scene = 'room';
	}
	let hidden = $state(0);
	let busy = $state(false);
	let pulled = $state(false);
	let slots = $state<{ pull: () => void }>();
	/** back from the machine: you stand in front of it again */
	let backAt = $state<number | undefined>(undefined);
	/** the close-up takes the focus (no ring on a button you did not tab to; Tab goes on to the lever and the buttons) */
	let closeUp = $state<HTMLDivElement>();

	async function open() {
		scene = 'machine';
		await tick();
		closeUp?.focus();
	}
	function close() {
		backAt = BAR_SPOTS.find((q) => q.id === 'fortune')!.x;
		scene = 'room';
	}
	function useSpot(spot: BarSpot) {
		if (spot === 'door') onleave();
		else if (spot === 'seat') scene = 'seat';
		else void open();
	}
	/** Esc (MadnessTrip hands it here): the machine → the bar → outside */
	export function back() {
		if (scene === 'machine') {
			if (!busy) close();
		} else if (scene === 'seat') standUp();
		else onleave();
	}
	function pull() {
		if (busy || pulled || !slots) return;
		pulled = true;
		setTimeout(() => (pulled = false), 520);
		slots.pull();
	}
</script>

<div class="sb" data-scene={scene}>
	{#if scene === 'room'}
		<MadnessBarWalk {look} {grow} {keys} {touchy} startAt={backAt} buzz={buzzNow} onuse={useSpot} {onsound} />
	{:else if scene === 'seat'}
		<MadnessBarSeat {wallet} {keys} {touchy} {onorder} ondrink={drank} onleave={standUp} />
	{:else}
		<div class="sb-close-up" tabindex="-1" bind:this={closeUp} style:background-image={room ? `url(${room})` : null}>
			<div class="sb-cab">
				<button type="button" class="sb-lever" class:pulled aria-label={T.pull} disabled={busy} onclick={pull}>
					<img src={leverPic} alt="" draggable="false" />
				</button>
				<img class="sb-body" src={cabinetPic} alt={T.machine} draggable="false" />
				<div class="sb-screen">
					<CasinoSlots bind:this={slots} balance={wallet} bind:hidden bind:busy cabinet gamble cash={onbook} />
				</div>
			</div>
			<aside class="sb-side">
				<h2 class="font-head">{T.machine}</h2>
				<p>{T.how}</p>
				<button type="button" class="mh-btn" disabled={busy} onclick={close}>{T.away}</button>
			</aside>
		</div>
	{/if}
</div>

<style>
	.sb {
		position: absolute;
		inset: 0;
		z-index: 5;
		overflow: hidden;
		background: #050607;
		color: #fff;
		container-type: size;
		animation: sb-in 0.45s ease-out both;
	}
	@keyframes sb-in {
		from {
			opacity: 0;
		}
	}

	/* ---------- the machine up close ---------- */
	.sb-close-up {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(12px, 3cqw, 40px);
		padding: 2cqh 2cqw;
		background: #070605 center / cover no-repeat;
	}
	/* the bar behind, out of focus and darker */
	.sb-close-up:focus {
		outline: none;
	}
	.sb-close-up::before {
		content: '';
		position: absolute;
		inset: 0;
		backdrop-filter: blur(7px) brightness(0.42) saturate(0.85);
		background: radial-gradient(60% 70% at 45% 55%, rgb(255 150 60 / 0.1), rgb(0 0 0 / 0.55));
	}
	/* the cabinet painting: 860 × 1200 (the screen is a hole in it) */
	.sb-cab {
		position: relative;
		display: flow-root;
		flex: none;
		height: min(96cqh, calc((100cqw - 300px) * 1200 / 860));
		min-height: 420px;
		aspect-ratio: 860 / 1200;
		filter: drop-shadow(0 26px 30px rgb(0 0 0 / 0.7));
	}
	.sb-body {
		position: absolute;
		inset: 0;
		z-index: 1;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	/* the screen opening: x 138–642, y 408–785 of the painting; NOT positioned, so the machine's big screens
	   (gamble, Burger Box, wheel) cover the whole cabinet instead of the small screen */
	.sb-screen {
		position: static;
		box-sizing: border-box;
		width: 58.6%;
		height: 31.4%;
		margin: calc(34% * 1200 / 860) 0 0 16.05%;
		padding: 1.2% 1.2% 0;
		overflow: hidden;
		border-radius: 10px;
		background:
			radial-gradient(90% 70% at 50% 35%, rgb(60 14 8 / 0.9), transparent),
			linear-gradient(180deg, #1a0503, #070101);
		box-shadow: inset 0 0 26px rgb(0 0 0 / 0.85);
	}
	/* the machine's parts placed on the painting (they live in CasinoSlots; the cabinet decides where) */
	.sb-screen :global(.bandit.in-cab) {
		position: static;
		height: 100%;
	}
	.sb-screen :global(.in-cab .window) {
		z-index: 2;
	}
	.sb-screen :global(.in-cab .panel) {
		position: relative;
		z-index: 2;
		margin-top: 4px;
		gap: 4px;
		/* one row: cash, bet, win (the deck buttons step the bet and spin) */
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-template-areas: 'cred bet win';
	}
	/* the line above the screen (the ornament band, y 305–370): what happened, or the free spins counter */
	.sb-screen :global(.in-cab .msg),
	.sb-screen :global(.in-cab .marquee) {
		position: absolute;
		z-index: 3;
		left: 18%;
		top: 25.4%;
		width: 54.6%;
		height: 5.4%;
		margin: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 8px;
		background: linear-gradient(180deg, rgb(26 6 3 / 0.9), rgb(10 2 1 / 0.9));
		box-shadow:
			inset 0 0 0 1px rgb(255 200 90 / 0.35),
			inset 0 0 12px rgb(0 0 0 / 0.8);
		color: #ffe0a0;
		font-size: clamp(9px, 1.35cqh, 13px);
		line-height: 1.15;
		text-align: center;
		text-overflow: ellipsis;
	}
	.sb-screen :global(.in-cab .marquee:not(.free-on)) {
		display: none;
	}
	.sb-screen :global(.in-cab:has(.free-on) .msg) {
		visibility: hidden;
	}
	/* the deck's three painted buttons (centres x 227 / 392 / 556, y 868; about 110 × 76) */
	.sb-screen :global(.in-cab .cab-btn) {
		position: absolute;
		z-index: 3;
		top: 69.2%;
		width: 13.4%;
		height: 6.4%;
	}
	.sb-screen :global(.in-cab .cab-btn.minus) {
		left: 19.7%;
	}
	.sb-screen :global(.in-cab .cab-btn.plus) {
		left: 38.9%;
	}
	.sb-screen :global(.in-cab .cab-btn.go) {
		left: 57.9%;
	}
	/* gamble, auto spin and buy bonus: a rail over the lower body, under the deck */
	.sb-screen :global(.in-cab .rail) {
		position: absolute;
		z-index: 3;
		left: 19%;
		top: 78.5%;
		width: 62%;
		max-height: 21%;
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding: 7px 8px;
		overflow-y: auto;
		border-radius: 12px;
		background: linear-gradient(180deg, rgb(24 6 4 / 0.9), rgb(10 2 1 / 0.94));
		box-shadow:
			inset 0 1px 0 rgb(255 210 140 / 0.2),
			0 0 0 1px rgb(255 190 90 / 0.3),
			0 10px 24px rgb(0 0 0 / 0.55);
	}
	.sb-screen :global(.in-cab .rail .gamble-btn) {
		margin-top: 0;
	}
	/* the big screens (Burger Box, wheel, gamble) over the whole cabinet, above the painting */
	.sb-screen :global(.in-cab .bonus-screen),
	.sb-screen :global(.in-cab .gamble) {
		z-index: 6;
		border-radius: 18px;
	}

	/* the cigar lever: behind the cabinet's side, its base on the painted mount (x 757, y 770) */
	.sb-lever {
		position: absolute;
		z-index: 0;
		left: 82.5%;
		top: 13%;
		width: 17%;
		height: 58%;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		transform-origin: 50% 88%;
		transition: transform 0.12s ease-out;
	}
	.sb-lever img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		object-position: 50% 100%;
		filter: drop-shadow(-4px 6px 8px rgb(0 0 0 / 0.55));
		pointer-events: none;
	}
	.sb-lever:hover:not(:disabled) {
		transform: rotate(4deg);
	}
	.sb-lever:focus-visible {
		outline: 2px solid #ffd27a;
		outline-offset: 2px;
		border-radius: 12px;
	}
	/* pulled: the arm swings down toward you and springs back */
	.sb-lever.pulled {
		animation: sb-pull 0.52s cubic-bezier(0.3, 0.7, 0.3, 1.2);
	}
	@keyframes sb-pull {
		35% {
			transform: scaleY(0.42) skewX(-4deg);
		}
	}
	.sb-lever:disabled {
		cursor: default;
	}

	.sb-side {
		position: relative;
		max-width: 260px;
		padding: 16px 18px;
		border-radius: 16px;
		background: linear-gradient(180deg, rgb(26 10 6 / 0.88), rgb(10 4 2 / 0.92));
		box-shadow:
			inset 0 1px 0 rgb(255 210 150 / 0.18),
			0 0 0 1px rgb(255 180 90 / 0.25),
			0 14px 34px rgb(0 0 0 / 0.55);
	}
	.sb-side h2 {
		color: #ffd27a;
		font-size: 24px;
		letter-spacing: 0.05em;
		text-shadow: 0 0 12px rgb(255 170 50 / 0.45);
	}
	.sb-side p {
		margin: 6px 0 12px;
		color: #f0dcc4;
		font-size: 13px;
		line-height: 1.45;
	}
	@container (max-width: 760px) {
		.sb-close-up {
			flex-direction: column;
			justify-content: flex-start;
			overflow-y: auto;
		}
		.sb-cab {
			height: auto;
			width: min(94cqw, 560px);
		}
		.sb-side {
			max-width: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sb,
		.sb-lever.pulled {
			animation: none;
		}
	}
</style>
