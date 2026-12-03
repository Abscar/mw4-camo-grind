<!--
	Gamble a cleared level's burgers (2026-11-29, the user: "when the level is done you can choose to gamble your
	burgers, black / red or the suits, the same as on Book Of Skedd"). Book Of Skedd's card game (book.ts): the
	right colour ×2, the right suit ×4, a wrong card loses it all; up to 5 guesses, or take them. Each guess is
	booked the moment it's made (squad.recordGame: the first one as a new casino game, the rest as part of it), so
	closing the page mid-gamble keeps what the cards said. A fair card from a full deck.
-->
<script lang="ts">
	import MadIcon from './MadIcon.svelte';
	import { onDestroy, onMount, tick } from 'svelte';
	import { drawCard, gamble, isRed, type GambleGuess } from '#lib/book.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { t } from '#lib/i18n/en.ts';
	import { canGambleBurgers, GAMBLE_BURGER_STEPS } from '#lib/mayhem/rewards.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import { rankLabel, SUIT_SYMBOL, type Card, type Suit } from '#lib/squad-casino.ts';

	let { amount, level, onend }: { amount: number; level: string; onend: (kept: number) => void } = $props();

	const B = t.casino.book;
	const fmt = (n: number) => n.toLocaleString('en-US');
	const SUITS: Suit[] = ['H', 'D', 'C', 'S'];
	const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	// what's at stake starts as the burgers the clear just paid
	let stake = $state(0);
	let done = $state(0);
	let card = $state<Card | null>(null);
	let flipping = $state(false);
	let outcome = $state<'right' | 'wrong' | null>(null);
	let history = $state<Card[]>([]);
	let ended = false;
	let alive = true;
	let el = $state<HTMLDivElement>();

	onMount(() => {
		stake = amount;
		void tick().then(() => el?.querySelector<HTMLButtonElement>('.mg-colour')?.focus());
	});
	onDestroy(() => {
		alive = false;
		// closed mid-gamble (e.g. the game was left): what's at stake was already booked, so it's simply kept
		finish(outcome === 'wrong' ? 0 : stake);
	});

	const can = () => !flipping && outcome !== 'wrong' && canGambleBurgers(stake, done);

	function finish(kept: number) {
		if (ended) return;
		ended = true;
		if (done > 0 && kept > amount) squad.casinoNews(M.done.gambleEvent(fmt(kept), level));
		onend(kept);
	}

	async function guess(g: GambleGuess) {
		if (!can()) return;
		const c = drawCard(Math.random);
		const r = gamble(stake, g, c);
		squad.recordGame(r.net, undefined, { sameGame: done > 0 });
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
			// nothing more to guess: take it by itself
			if (!canGambleBurgers(stake, done)) setTimeout(() => alive && finish(stake), reduce() ? 900 : 1600);
		} else {
			outcome = 'wrong';
			setTimeout(() => alive && finish(0), reduce() ? 1200 : 2000);
		}
	}
	const cardText = (c: Card) => B.cardIs(rankLabel(c.r), B.suits[c.s]);
</script>

<div class="mg" role="group" aria-label={M.done.gambleTitle} bind:this={el} data-outcome={outcome ?? ''}>
	<p class="mg-title font-head">🃏 {M.done.gambleTitle}</p>
	<p class="mg-help">{M.done.gambleHelp}</p>
	<div class="mg-amounts">
		<p><span>{M.done.gambleStake}</span><b class="num">{fmt(stake)} <MadIcon id="burger" /></b></p>
		<p><span>{B.colourWin}</span><b class="num">{fmt(stake * 2)}</b></p>
		<p><span>{B.suitWin}</span><b class="num">{fmt(stake * 4)}</b></p>
	</div>
	<div class="mg-table">
		<div class="mg-card" class:face={!!card} class:flip={flipping} data-red={card ? isRed(card.s) : undefined} role="img" aria-label={card ? cardText(card) : B.cardBack}>
			{#if card}
				<span class="mg-rank num">{rankLabel(card.r)}</span>
				<span class="mg-suit">{SUIT_SYMBOL[card.s]}</span>
				<span class="mg-rank bottom num" aria-hidden="true">{rankLabel(card.r)}</span>
			{:else}
				<svg class="mg-back" viewBox="0 0 40 40" aria-hidden="true">
					<circle cx="20" cy="20" r="15" fill="none" stroke="#9dff2e" stroke-width="2" />
					<path d="M12 27V13l8 9 8-9v14" fill="none" stroke="#ff3b2f" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" />
				</svg>
			{/if}
		</div>
		<div class="mg-history" role="group" aria-label={B.history}>
			<span class="mg-hist-lbl">{B.history}</span>
			<ol>
				{#each history as h, i (i)}<li class="mg-mini" data-red={isRed(h.s)} aria-label={cardText(h)}>{rankLabel(h.r)}{SUIT_SYMBOL[h.s]}</li>{/each}
				{#each Array.from({ length: GAMBLE_BURGER_STEPS - history.length }) as _, i (i)}<li class="mg-mini empty" aria-hidden="true"></li>{/each}
			</ol>
		</div>
	</div>
	<p class="mg-result font-head" role="status">
		{outcome === 'right' ? M.done.gambleRight(fmt(stake)) : outcome === 'wrong' ? M.done.gambleWrong : M.done.gambleLeft(GAMBLE_BURGER_STEPS - done)}
	</p>
	<div class="mg-guesses">
		<button type="button" class="mg-colour red font-head" disabled={!can()} onclick={() => void guess('red')}>{B.red} <small>×2</small></button>
		<button type="button" class="mg-colour black font-head" disabled={!can()} onclick={() => void guess('black')}>{B.black} <small>×2</small></button>
	</div>
	<div class="mg-suits">
		{#each SUITS as su (su)}
			<button type="button" class="mg-suit-btn" data-red={isRed(su)} disabled={!can()} aria-label={`${B.suits[su]} ×4`} onclick={() => void guess(su)}>
				<span aria-hidden="true">{SUIT_SYMBOL[su]}</span><small aria-hidden="true">×4</small>
			</button>
		{/each}
	</div>
	<button type="button" class="mg-take font-head" disabled={flipping || outcome === 'wrong'} onclick={() => finish(stake)}>{M.done.gambleTake(fmt(stake))}</button>
</div>

<style>
	/* double or nothing on a card table, in the menu skin (madness-ui.css) */
	.mg {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 9px;
		padding: 14px 16px;
		overflow-y: auto;
		text-align: center;
		color: #fff;
		background:
			radial-gradient(55% 45% at 40% 40%, rgb(255 190 120 / 0.14), transparent 70%),
			radial-gradient(55% 45% at 50% 42%, rgb(70 88 52 / 0.5), transparent 70%),
			radial-gradient(120% 90% at 50% 40%, #222818, #0a0b08 75%);
		backdrop-filter: blur(4px);
	}
	/* felt grain */
	.mg::before {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: repeating-linear-gradient(135deg, rgb(255 255 255 / 0.018) 0 2px, transparent 2px 5px);
	}
	.mg > * {
		position: relative;
		flex-shrink: 0;
	}
	.mg-title {
		margin-top: auto;
		font-family: var(--mx-font);
		font-size: clamp(22px, 3.4vw, 34px);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #e8b84a;
		text-shadow:
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 22px rgb(232 184 74 / 0.45);
	}
	.mg-help {
		max-width: 34rem;
		font-size: 12px;
		line-height: 1.45;
		color: rgb(230 245 235 / 0.7);
	}
	.mg-amounts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.mg-amounts p {
		display: flex;
		flex-direction: column;
		min-width: 96px;
		padding: 6px 12px 7px;
		border-radius: 6px;
		border: 1px solid rgb(232 184 74 / 0.18);
		background: linear-gradient(180deg, rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.3));
		box-shadow:
			inset 0 2px 4px rgb(0 0 0 / 0.45),
			0 1px 0 rgb(255 255 255 / 0.05);
	}
	.mg-amounts span {
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(230 245 235 / 0.55);
	}
	.mg-amounts b {
		font-size: 16px;
		color: #e8b84a;
	}
	.mg-table {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 18px;
		padding: 12px 18px;
		border-radius: 999px;
		background: radial-gradient(closest-side, rgb(0 0 0 / 0.28), transparent);
	}
	.mg-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 78px;
		height: 110px;
		border-radius: 6px;
		border: 2px solid #e2a24c;
		background:
			radial-gradient(circle at 50% 50%, rgb(255 255 255 / 0.08), transparent 60%),
			repeating-linear-gradient(45deg, #2a0d0b 0 7px, #3b1210 7px 14px);
		box-shadow:
			inset 0 0 0 3px rgb(0 0 0 / 0.35),
			0 0 22px rgb(255 150 40 / 0.35),
			0 10px 18px rgb(0 0 0 / 0.65);
		animation: mg-pulse 1.2s ease-in-out infinite alternate;
		transition: transform 0.3s ease;
	}
	.mg-card.flip {
		transform: rotateY(90deg) scale(0.95);
	}
	.mg-card.face {
		animation: none;
		border-color: #fff;
		background: linear-gradient(180deg, #ffffff, #efe9da);
		box-shadow:
			inset 0 0 0 1px rgb(0 0 0 / 0.08),
			0 10px 18px rgb(0 0 0 / 0.65);
		color: #111;
	}
	.mg-card.face[data-red='true'] {
		color: #d4161b;
	}
	.mg-back {
		width: 46px;
		height: 46px;
		filter: drop-shadow(0 0 6px rgb(255 150 40 / 0.5));
	}
	.mg-rank {
		position: absolute;
		top: 4px;
		left: 7px;
		font-size: 17px;
		font-weight: 800;
	}
	.mg-rank.bottom {
		top: auto;
		left: auto;
		bottom: 4px;
		right: 7px;
		transform: rotate(180deg);
	}
	.mg-suit {
		font-size: 42px;
		line-height: 1;
	}
	.mg-history {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.mg-hist-lbl {
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(230 245 235 / 0.55);
	}
	.mg-history ol {
		display: flex;
		gap: 5px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.mg-mini {
		display: grid;
		place-items: center;
		width: 27px;
		height: 38px;
		border-radius: 5px;
		background: linear-gradient(180deg, #ffffff, #ebe5d6);
		box-shadow: 0 2px 4px rgb(0 0 0 / 0.55);
		color: #111;
		font-size: 11px;
		font-weight: 800;
	}
	.mg-mini[data-red='true'] {
		color: #d4161b;
	}
	.mg-mini.empty {
		background: rgb(0 0 0 / 0.25);
		border: 1px dashed rgb(255 255 255 / 0.2);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.5);
	}
	.mg-result {
		min-height: 1.4em;
		font-size: 15px;
		font-weight: 800;
	}
	.mg[data-outcome='right'] .mg-result {
		color: #b9cf62;
		text-shadow: 0 0 12px rgb(185 207 98 / 0.5);
	}
	.mg[data-outcome='wrong'] .mg-result {
		color: #ff4a3d;
		text-shadow: 0 0 12px rgb(255 74 61 / 0.5);
	}
	.mg-guesses,
	.mg-suits {
		display: flex;
		gap: 9px;
		justify-content: center;
	}
	/* chunky casino buttons: a lit top edge and a dark lip */
	.mg-colour,
	.mg-suit-btn,
	.mg-take {
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.mg-colour:not(:disabled):hover,
	.mg-suit-btn:not(:disabled):hover,
	.mg-take:not(:disabled):hover {
		transform: translateY(-2px);
	}
	.mg-colour:not(:disabled):active,
	.mg-suit-btn:not(:disabled):active,
	.mg-take:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.4);
	}
	.mg-colour {
		min-width: 124px;
		min-height: 48px;
		border-radius: 6px;
		font-size: 16px;
		font-weight: 900;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.5);
		border: 1px solid rgb(255 255 255 / 0.25);
	}
	.mg-colour small,
	.mg-suit-btn small {
		font-size: 11px;
		opacity: 0.8;
	}
	.mg-colour.red {
		background: linear-gradient(180deg, #e0503a, #b82a1a 50%, #6e130a);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			0 3px 0 #4a0805,
			0 8px 18px -6px rgb(216 42 32 / 0.6);
	}
	.mg-colour.black {
		background: linear-gradient(180deg, #4a4a4a, #2a2a2a 50%, #0e0e0e);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.25),
			0 3px 0 #000,
			0 8px 18px -6px rgb(0 0 0 / 0.8);
	}
	.mg-suit-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		min-width: 58px;
		min-height: 48px;
		border-radius: 6px;
		border: 1px solid rgb(0 0 0 / 0.3);
		background: linear-gradient(180deg, #ffffff, #ece6d7);
		box-shadow:
			inset 0 1px 0 #fff,
			0 3px 0 #8a8270,
			0 8px 16px -6px rgb(0 0 0 / 0.7);
		color: #111;
		font-size: 22px;
		font-weight: 800;
	}
	.mg-suit-btn[data-red='true'] {
		color: #d4161b;
	}
	.mg-colour:disabled,
	.mg-suit-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.mg-take {
		min-height: 48px;
		margin-bottom: auto;
		padding: 0 24px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
		font-family: var(--mx-font);
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.mg-take:disabled {
		opacity: 0.45;
		cursor: default;
	}
	@keyframes mg-pulse {
		from {
			box-shadow:
				inset 0 0 0 3px rgb(0 0 0 / 0.35),
				0 0 10px rgb(255 59 47 / 0.45),
				0 10px 18px rgb(0 0 0 / 0.65);
		}
		to {
			box-shadow:
				inset 0 0 0 3px rgb(0 0 0 / 0.35),
				0 0 24px rgb(255 150 40 / 0.5),
				0 10px 18px rgb(0 0 0 / 0.65);
		}
	}
	/* a phone held sideways: everything on one screen */
	@media (max-height: 480px) {
		.mg {
			gap: 5px;
			padding: 6px 12px;
		}
		.mg-title {
			font-size: 18px;
		}
		.mg-help {
			display: none;
		}
		.mg-amounts p {
			padding: 2px 8px;
		}
		.mg-amounts b {
			font-size: 13px;
		}
		.mg-table {
			padding: 4px 10px;
		}
		.mg-card {
			width: 50px;
			height: 70px;
		}
		.mg-suit {
			font-size: 28px;
		}
		.mg-rank {
			font-size: 13px;
		}
		.mg-back {
			width: 32px;
			height: 32px;
		}
		.mg-result {
			font-size: 13px;
		}
		.mg-guesses,
		.mg-suits {
			gap: 6px;
		}
		.mg-colour,
		.mg-suit-btn,
		.mg-take {
			min-height: 44px;
		}
		.mg-colour {
			min-width: 96px;
		}
		.mg-suit-btn {
			min-width: 46px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mg-card,
		.mg-card.flip {
			animation: none;
			transition: none;
			transform: none;
		}
		.mg-colour,
		.mg-suit-btn,
		.mg-take {
			transition: none;
			transform: none !important;
		}
	}
</style>
