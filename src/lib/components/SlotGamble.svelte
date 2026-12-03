<!--
	Gamble a slot win on a face-down card (2026-12-02, the user, about Abscar's Fortune in Skeddbar: "man ska kunna
	betta på sina vinster som i Book of skedd också"). Book Of Skedd's card game and rules (book.ts): the right colour
	×2, the right suit ×4, a wrong card loses it; at most GAMBLE_STEPS guesses and only while it would pay at most
	GAMBLE_LIMIT × the bet. Book Of Skedd keeps its own copy inside CasinoBook (untouched); this one is for the
	machines that get a `gamble` prop (CasinoSlots in the Skeddbar cabinet).
	Each guess is handed to `onguess(net, amount)` the moment it's made (the machine books it with squad.recordGame as
	part of the spin it gambles), so closing mid-gamble keeps what the card said. Over the machine's window.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { canGamble, drawCard, gamble, guessPays, guessRight, isRed, GAMBLE_LIMIT, GAMBLE_STEPS, type GambleGuess } from '#lib/book.ts';
	import { lucky } from '#lib/casino-rig.ts';
	import { t } from '#lib/i18n/en.ts';
	import { asCash, cash } from '#lib/cashText.ts';
	import { sound } from '#lib/sound.svelte.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import { rankLabel, SUIT_SYMBOL, type Card, type Suit } from '#lib/squad-casino.ts';
	import SlotSymbolView from './SlotSymbol.svelte';

	interface Props {
		amount: number;
		bet: number;
		/** a guess was made: book `net`, `amount` is what's at stake now (0 = lost) */
		onguess: (net: number, amount: number) => void;
		/** the gamble is over: `kept` burgers (0 after a wrong card), `steps` guesses made */
		onend: (kept: number, steps: number) => void;
		/** what's played for: the squad's burgers, or Abscars Madness cash */
		money?: 'burgers' | 'cash';
		/** a fair card, no luck from the control room (cash play) */
		plain?: boolean;
	}
	let { amount, bet, onguess, onend, money = 'burgers', plain = false }: Props = $props();

	const s = $derived(money === 'cash' ? asCash(t.casino.book) : t.casino.book);
	const fmt = (n: number) => (money === 'cash' ? cash(n) : n.toLocaleString('en-US'));
	const GUESSES: GambleGuess[] = ['red', 'black', 'H', 'D', 'C', 'S'];
	const SUITS: Suit[] = ['H', 'D', 'C', 'S'];
	const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
	const rand = () => {
		const a = new Uint32Array(1);
		crypto.getRandomValues(a);
		return a[0] / 0x1_0000_0000;
	};

	let stake = $state(0);
	let done = $state(0);
	let card = $state<Card | null>(null);
	let flipping = $state(false);
	let outcome = $state<'right' | 'wrong' | null>(null);
	let history = $state<Card[]>([]);
	let el = $state<HTMLDivElement>();
	let ended = false;
	let alive = true;

	onMount(() => {
		stake = amount;
		void tick().then(() => el?.querySelector<HTMLButtonElement>('.g-colour')?.focus());
		return () => {
			alive = false;
			// the machine went away mid-gamble: what's at stake was booked already, so it's simply kept
			end(outcome === 'wrong' ? 0 : stake);
		};
	});

	const can = (g: GambleGuess) => !flipping && outcome !== 'wrong' && canGamble(stake, bet, g, done);

	function end(kept: number) {
		if (ended) return;
		ended = true;
		onend(kept, done);
	}

	async function guess(g: GambleGuess) {
		if (!can(g)) return;
		// your luck (the control room) steers the card the same way it steers a spin
		const c = lucky(plain ? 0 : squad.luck('slots'), rand, () => drawCard(rand), (x) => (guessRight(g, x) ? 1 : 0));
		const r = gamble(stake, g, c);
		onguess(r.net, r.amount);
		flipping = true;
		outcome = null;
		card = null;
		await sleep(reduce() ? 120 : 620);
		if (!alive) return;
		card = c;
		flipping = false;
		history = [c, ...history].slice(0, 5);
		done += 1;
		stake = r.amount;
		if (r.right) {
			outcome = 'right';
			sound.play(guessPays(g) === 4 ? 'maxed' : 'camo');
			// nothing more to guess: collect by itself
			if (!GUESSES.some((x) => canGamble(stake, bet, x, done))) setTimeout(() => alive && end(stake), reduce() ? 900 : 1500);
		} else {
			outcome = 'wrong';
			setTimeout(() => alive && end(0), reduce() ? 1200 : 1900);
		}
	}
	const cardText = (c: Card) => s.cardIs(rankLabel(c.r), s.suits[c.s]);
</script>

<div class="gamble" role="group" aria-label={s.gambleTitle} bind:this={el} data-outcome={outcome ?? ''}>
	<p class="g-title font-head">{s.gambleTitle}</p>
	<p class="g-help">{s.gambleHelp}</p>
	<div class="g-amounts">
		<p><span>{s.gambleAmount}</span><b class="num">{fmt(outcome === 'wrong' ? 0 : stake)}</b></p>
		<p><span>{s.colourWin}</span><b class="num">{fmt(stake * 2)}</b></p>
		<p><span>{s.suitWin}</span><b class="num">{fmt(stake * 4)}</b></p>
	</div>
	<div class="g-table">
		<div class="g-card" class:face={!!card} class:flip={flipping} data-red={card ? isRed(card.s) : undefined} role="img" aria-label={card ? cardText(card) : s.cardBack}>
			{#if card}
				<span class="g-rank num">{rankLabel(card.r)}</span>
				<span class="g-suit">{SUIT_SYMBOL[card.s]}</span>
				<span class="g-rank bottom num" aria-hidden="true">{rankLabel(card.r)}</span>
			{:else}
				<span class="g-back" aria-hidden="true"><SlotSymbolView symbol="burger" size={44} /></span>
			{/if}
		</div>
		<div class="g-history" role="group" aria-label={s.history}>
			<span class="g-hist-lbl">{s.history}</span>
			<ol>
				{#each history as h, i (i)}<li class="g-mini" data-red={isRed(h.s)} aria-label={cardText(h)}>{rankLabel(h.r)}{SUIT_SYMBOL[h.s]}</li>{/each}
				{#each Array.from({ length: 5 - history.length }) as _, i (i)}<li class="g-mini empty" aria-hidden="true"></li>{/each}
			</ol>
		</div>
	</div>
	<p class="g-result font-head" role="status">{outcome === 'right' ? s.gambleRight(stake) : outcome === 'wrong' ? s.gambleWrong : s.gamblesLeft(GAMBLE_STEPS - done)}</p>
	<div class="g-guesses">
		<button type="button" class="g-colour red font-head" disabled={!can('red')} onclick={() => void guess('red')}>{s.red} <small>×2</small></button>
		<button type="button" class="g-colour black font-head" disabled={!can('black')} onclick={() => void guess('black')}>{s.black} <small>×2</small></button>
	</div>
	<div class="g-suits">
		{#each SUITS as su (su)}
			<button type="button" class="g-suit-btn" data-red={isRed(su)} disabled={!can(su)} aria-label={`${s.suits[su]} ×4`} onclick={() => void guess(su)}>
				<span aria-hidden="true">{SUIT_SYMBOL[su]}</span><small aria-hidden="true">×4</small>
			</button>
		{/each}
	</div>
	{#if stake * 2 > GAMBLE_LIMIT * bet && outcome !== 'wrong'}<p class="g-help">{s.gambleLimit(GAMBLE_LIMIT)}</p>{/if}
	<button type="button" class="g-collect font-head" disabled={flipping || outcome === 'wrong'} onclick={() => end(stake)}>{s.collect} · {money === 'cash' ? fmt(stake) : `${fmt(stake)} 🍔`}</button>
</div>

<style>
	/* Book Of Skedd's gamble table, on the Burger Bandit's dark red felt */
	.gamble {
		position: absolute;
		inset: 0;
		z-index: 8;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: safe center;
		gap: 6px;
		padding: 12px 10px;
		border-radius: 14px;
		overflow-y: auto;
		container-type: inline-size;
		background:
			radial-gradient(90% 55% at 50% 40%, rgb(150 40 30 / 0.55), transparent 70%),
			linear-gradient(180deg, #4a0f0c, #1a0403);
		box-shadow: inset 0 0 0 2px rgb(255 210 120 / 0.25), inset 0 0 40px rgb(0 0 0 / 0.6);
		color: #fff6d8;
		text-align: center;
		animation: gamble-in 0.3s ease-out both;
	}
	@keyframes gamble-in {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
	.g-title {
		font-size: clamp(22px, 7cqi, 34px);
		font-weight: 900;
		line-height: 1;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: linear-gradient(180deg, #fff6b0, #ffc928 50%, #b0700a);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		-webkit-text-stroke: 1px #3a2400;
	}
	.g-help {
		max-width: 34em;
		color: #f0c8b0;
		font-size: 11.5px;
		line-height: 1.3;
	}
	.g-amounts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
		width: min(100%, 420px);
	}
	.g-amounts p {
		display: grid;
		padding: 3px 4px;
		border-radius: 8px;
		background: #160302;
		box-shadow: inset 0 0 0 1.5px #6a1a12;
	}
	.g-amounts span {
		color: #ffb08a;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.g-amounts b {
		color: #ffd23a;
		font-family: ui-monospace, Consolas, monospace;
		font-size: 15px;
		font-weight: 800;
		overflow-wrap: anywhere;
	}
	.g-table {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
	}
	.g-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 76px;
		height: 106px;
		border: 2.5px solid #1a0e05;
		border-radius: 9px;
		background: repeating-linear-gradient(45deg, #b3141b 0 6px, #7a0a10 6px 12px);
		box-shadow: 0 5px 12px rgb(0 0 0 / 0.55);
		animation: back-flash 0.5s steps(1) infinite;
	}
	/* the face-down card flashes red / black, like the real thing */
	@keyframes back-flash {
		50% {
			background: repeating-linear-gradient(45deg, #2a2f36 0 6px, #111418 6px 12px);
		}
	}
	.g-card.flip {
		animation:
			back-flash 0.12s steps(1) infinite,
			card-flip 0.6s ease-in-out;
	}
	@keyframes card-flip {
		50% {
			transform: rotateY(90deg);
		}
	}
	.g-card.face {
		background: #fffaf0;
		animation: face-in 0.35s ease-out;
		color: #151515;
	}
	.g-card.face[data-red='true'] {
		color: #d8261f;
	}
	@keyframes face-in {
		from {
			transform: rotateY(90deg);
		}
	}
	.g-back {
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.35);
	}
	.g-rank {
		position: absolute;
		top: 4px;
		left: 6px;
		font-family: Bahnschrift, 'Arial Black', sans-serif;
		font-size: 18px;
		font-weight: 900;
		line-height: 1;
	}
	.g-rank.bottom {
		top: auto;
		left: auto;
		right: 6px;
		bottom: 4px;
		transform: rotate(180deg);
	}
	.g-suit {
		font-size: 42px;
		line-height: 1;
	}
	.g-history {
		display: grid;
		gap: 3px;
		justify-items: start;
	}
	.g-hist-lbl {
		color: #ffb08a;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.g-history ol {
		display: grid;
		grid-template-columns: repeat(5, 30px);
		gap: 3px;
		min-height: 40px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.g-mini {
		display: grid;
		place-items: center;
		height: 40px;
		border-radius: 5px;
		background: #fffaf0;
		color: #151515;
		font-size: 12px;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 2px 4px rgb(0 0 0 / 0.5);
	}
	.g-mini[data-red='true'] {
		color: #d8261f;
	}
	.g-mini.empty {
		background: none;
		box-shadow: inset 0 0 0 1.5px rgb(255 246 216 / 0.25);
	}
	.g-mini:first-child:not(.empty) {
		box-shadow:
			0 0 0 2px #ffd23a,
			0 2px 4px rgb(0 0 0 / 0.5);
	}
	.g-result {
		min-height: 1.4em;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.04em;
	}
	.gamble[data-outcome='right'] .g-result {
		color: #7dff6a;
		text-shadow: 0 0 8px rgb(100 255 90 / 0.6);
	}
	.gamble[data-outcome='wrong'] .g-result {
		color: #ff7a6a;
	}
	.g-guesses {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		width: min(100%, 360px);
	}
	.g-colour {
		min-height: 48px;
		border: 3px solid #fff0c0;
		border-radius: 999px;
		color: #fff;
		font-size: 16px;
		font-weight: 900;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		box-shadow: 0 4px 0 rgb(0 0 0 / 0.5);
		cursor: pointer;
		transition: transform 0.1s, filter 0.15s;
	}
	.g-colour small {
		font-size: 11px;
		opacity: 0.85;
	}
	.g-colour.red {
		background: radial-gradient(circle at 40% 30%, #ff6a5a, #d8261f 55%, #7a0a10);
	}
	.g-colour.black {
		background: radial-gradient(circle at 40% 30%, #5a626c, #1c2026 60%, #050607);
	}
	.g-suits {
		display: grid;
		grid-template-columns: repeat(4, minmax(44px, 64px));
		gap: 8px;
	}
	.g-suit-btn {
		display: grid;
		place-items: center;
		min-height: 52px;
		border: 2px solid #d9a521;
		border-radius: 12px;
		background: #fffaf0;
		color: #151515;
		font-size: 26px;
		line-height: 1;
		box-shadow: 0 3px 0 rgb(0 0 0 / 0.5);
		cursor: pointer;
		transition: transform 0.1s, filter 0.15s;
	}
	.g-suit-btn small {
		color: #5a4a2a;
		font-size: 10px;
		font-weight: 800;
	}
	.g-suit-btn[data-red='true'] {
		color: #d8261f;
	}
	.g-colour:not(:disabled):hover,
	.g-suit-btn:not(:disabled):hover,
	.g-collect:not(:disabled):hover {
		filter: brightness(1.12);
	}
	.g-colour:not(:disabled):active,
	.g-suit-btn:not(:disabled):active,
	.g-collect:not(:disabled):active {
		transform: translateY(2px);
	}
	.g-colour:disabled,
	.g-suit-btn:disabled {
		opacity: 0.4;
	}
	.g-collect {
		min-height: 48px;
		margin-top: 2px;
		padding: 0 22px;
		border: 3px solid #fff0a0;
		border-radius: 999px;
		background: radial-gradient(circle at 40% 30%, #ffe680, #e0a400 55%, #8a5a00);
		color: #2a1a00;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		box-shadow: 0 4px 0 #5a3a00;
		cursor: pointer;
		transition: transform 0.1s, filter 0.15s;
	}
	.g-collect:disabled {
		opacity: 0.5;
	}
	@media (prefers-reduced-motion: reduce) {
		.gamble,
		.g-card,
		.g-card.flip,
		.g-card.face {
			animation: none;
		}
	}
</style>
