<!--
	Abscars Madness: the Burger Clicker's panel, shown to players as "Kaka Klicker" (the user's name for it, 2026-12-02, the user: "Bygg en cookie clicker type afk grinding game
	innuti spelet … en stor skärm med antal burgers man har klickat fram"). burgerClicker.ts = the rules; MayhemPage keeps
	the save and plays the sounds; the Helipad's big screen (hqPadArt.ts) shows the same count out in the HQ.
	The burger and the kitchen icons are GPT pictures (ritningar/till-designer/29-burgarklickare); the rest is the
	shared menu skin (madness-ui.css).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { CLICKER_ITEMS, TAP_ID, canOwnMore, costOf, countAt, owned, rateOf, rateText, shortNum, tapOf, type Clicker } from '#lib/mayhem/burgerClicker.ts';
	import burgerPic from '#lib/assets/mayhem/clicker/burger.webp';
	import iconsPic from '#lib/assets/mayhem/clicker/icons.webp';

	let {
		clicker,
		away = 0,
		ontap,
		onbuy
	}: {
		clicker: Clicker;
		/** burgers the kitchens made while you were away (shown once at the top; 0 = nothing to tell) */
		away?: number;
		/** one tap on the burger: the page banks it and says what it gave */
		ontap: () => number;
		onbuy: (id: string) => boolean;
	} = $props();

	const T = M.clicker;
	/** the clock the count runs on: a few times a second is plenty for a number */
	let now = $state(Date.now());
	const count = $derived(countAt(clicker, now));
	const rate = $derived(rateOf(clicker));
	const perTap = $derived(tapOf(clicker));
	const full = (v: number) => (v < 1e9 ? Math.floor(v).toLocaleString('en-US') : shortNum(v));

	let pops = $state<{ id: number; x: number; y: number; text: string }[]>([]);
	let popN = 0;
	let squish = $state(0);
	let lastTap = 0;
	let reduce = false;
	function hit(e: MouseEvent) {
		const t = performance.now();
		// faster than any finger: an auto-clicker or a held key
		if (t - lastTap < 40) return;
		lastTap = t;
		const gain = ontap();
		now = Date.now();
		squish++;
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		// a keyboard "click" has no place: pop from the middle
		const at = e.clientX || e.clientY ? { x: e.clientX - box.left, y: e.clientY - box.top } : { x: box.width / 2, y: box.height * 0.3 };
		const id = ++popN;
		pops = [...pops.slice(-11), { id, x: at.x + (reduce ? 0 : (Math.random() - 0.5) * 30), y: at.y, text: `+${shortNum(gain)}` }];
		window.setTimeout(() => (pops = pops.filter((p) => p.id !== id)), 900);
	}
	/** a held Enter / Space must not tap by itself */
	function noRepeat(e: KeyboardEvent) {
		if (e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) e.preventDefault();
	}

	let bought = $state<string | null>(null);
	let boughtTimer = 0;
	function buyOne(id: string) {
		if (!onbuy(id)) return;
		now = Date.now();
		bought = id;
		clearTimeout(boughtTimer);
		boughtTimer = window.setTimeout(() => (bought = null), 450);
	}

	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const iv = window.setInterval(() => (now = Date.now()), 100);
		return () => {
			clearInterval(iv);
			clearTimeout(boughtTimer);
		};
	});
</script>

<div class="bc">
	{#if away >= 1}
		<p class="bc-away" role="status"><span aria-hidden="true">🌙</span> {T.away(full(away))}</p>
	{/if}

	<div class="bc-main">
		<section class="bc-stage" aria-label={T.stageLabel}>
			<div class="bc-score">
				<p class="bc-k">{T.burgers}</p>
				<p class="bc-n num font-head" aria-live="off">{full(count)}</p>
				<p class="bc-rate num">{T.perSec(rateText(rate))} <i aria-hidden="true">·</i> {T.perTap(shortNum(perTap))}</p>
			</div>
			<button type="button" class="bc-burger" aria-label={T.tapLabel(shortNum(perTap))} onclick={hit} onkeydown={noRepeat}>
				{#key squish}
					<img src={burgerPic} alt="" width="640" height="590" draggable="false" class:hit={squish > 0} />
				{/key}
				{#each pops as p (p.id)}
					<span class="bc-pop num font-head" style:left="{p.x}px" style:top="{p.y}px" aria-hidden="true">{p.text}</span>
				{/each}
			</button>
			<p class="bc-hint">{T.hint}</p>
			<p class="bc-total num">{T.total(full(clicker.total + (count - clicker.n)))} <i aria-hidden="true">·</i> {T.taps(clicker.taps.toLocaleString('en-US'))}</p>
		</section>

		<section class="bc-shop" aria-label={T.shopLabel}>
			<h4 class="bc-h font-head">{T.shop}</h4>
			<ul class="bc-list">
				{#each CLICKER_ITEMS as it (it.id)}
					{@const n = owned(clicker, it.id)}
					{@const cost = costOf(clicker, it.id)}
					{@const more = canOwnMore(clicker, it.id)}
					{@const ok = more && count >= cost}
					<li class="bc-item" class:own={n > 0} class:can={ok} class:flash={bought === it.id} data-id={it.id}>
						<span class="bc-icon" style:background-image="url({iconsPic})" style:background-position="{(it.pic % 3) * 50}% {Math.floor(it.pic / 3) * 50}%" aria-hidden="true"></span>
						<span class="bc-txt">
							<b>{it.name}{#if n > 0}<em class="num" aria-hidden="true"> ×{n}</em>{/if}</b>
							<small>{it.id === TAP_ID ? T.tapGives(shortNum(2 ** n), shortNum(2 ** (n + 1))) : T.makes(rateText(it.rate))}</small>
							<small class="bc-what">{it.what}</small>
						</span>
						<span class="bc-own num font-head" aria-label={T.owned(n)}>{n}</span>
						<button type="button" class="bc-buy num" disabled={!ok} onclick={() => buyOne(it.id)} aria-label={more ? T.buyLabel(it.name, shortNum(cost)) : T.maxLabel(it.name)}>
							{#if more}<span aria-hidden="true">🍔</span> {shortNum(cost)}{:else}{T.max}{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="bc-note">{T.note}</p>
		</section>
	</div>
</div>

<style>
	/* the menu skin (madness-ui.css): raised cards, sunken wells; the clicker is burger orange */
	.bc {
		--bc-hot: #ffb43a;
		display: grid;
		gap: 14px;
	}
	.bc-away {
		margin: 0;
		padding: 10px 14px;
		border-radius: var(--mx-r);
		border: 1px solid rgb(255 180 58 / 0.45);
		background:
			radial-gradient(120% 160% at 0% 0%, rgb(255 180 58 / 0.2), transparent 60%),
			var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		font-size: 13.5px;
		font-weight: 700;
		color: var(--mx-ink);
		animation: bc-in 0.35s ease-out;
	}
	.bc-main {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
		gap: 16px;
		align-items: start;
	}
	@media (max-width: 760px) {
		.bc-main {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	/* ---- the burger side ---- */
	.bc-stage {
		position: sticky;
		top: 0;
		display: grid;
		justify-items: center;
		gap: 10px;
		min-width: 0;
		padding: 16px 14px 14px;
		border-radius: var(--mx-r-lg);
		border: 1px solid rgb(255 180 58 / 0.28);
		background:
			radial-gradient(90% 60% at 50% 58%, rgb(255 150 40 / 0.2), transparent 70%),
			radial-gradient(140% 90% at 50% 0%, rgb(255 196 106 / 0.1), transparent 60%),
			var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	@media (max-width: 760px) {
		.bc-stage {
			position: static;
		}
	}
	/* the count: a little copy of the big screen, a sunken dark glass with glowing amber digits */
	.bc-score {
		width: 100%;
		padding: 10px 12px 9px;
		border-radius: var(--mx-r);
		text-align: center;
		background:
			repeating-linear-gradient(180deg, rgb(0 0 0 / 0.22) 0 1px, transparent 1px 3px),
			radial-gradient(120% 140% at 50% 40%, rgb(255 140 40 / 0.16), transparent 70%),
			linear-gradient(180deg, #171008, #0c0805);
		box-shadow:
			inset 0 2px 6px rgb(0 0 0 / 0.8),
			inset 0 0 0 1px rgb(255 180 58 / 0.22),
			0 1px 0 rgb(255 236 204 / 0.08);
	}
	.bc-k {
		margin: 0;
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: rgb(255 196 106 / 0.7);
	}
	.bc-n {
		margin: 2px 0 1px;
		font-size: clamp(30px, 6.4vw, 50px);
		font-weight: 900;
		line-height: 1.02;
		letter-spacing: 0.02em;
		color: #ffd27a;
		background: linear-gradient(180deg, #ffecaa 0%, #ffba4a 55%, #ff8024 100%);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
		filter: drop-shadow(0 0 10px rgb(255 140 40 / 0.55));
		overflow-wrap: anywhere;
	}
	.bc-rate,
	.bc-total {
		margin: 0;
		font-size: 12px;
		font-weight: 700;
		color: rgb(255 206 140 / 0.85);
	}
	.bc-rate i,
	.bc-total i {
		font-style: normal;
		opacity: 0.5;
		margin: 0 3px;
	}
	.bc-total {
		color: var(--mx-faint);
		font-weight: 600;
		text-align: center;
	}
	.bc-burger {
		position: relative;
		display: grid;
		place-items: center;
		width: min(100%, 300px);
		aspect-ratio: 640 / 590;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		border-radius: 50%;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		user-select: none;
		transition: transform 0.12s;
	}
	.bc-burger::before {
		content: '';
		position: absolute;
		inset: 12% 4% -2%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(255 150 40 / 0.42), rgb(255 120 24 / 0.12) 60%, transparent);
		filter: blur(6px);
		animation: bc-breathe 2.6s ease-in-out infinite;
	}
	.bc-burger img {
		position: relative;
		width: 100%;
		height: auto;
		filter: drop-shadow(0 14px 14px rgb(0 0 0 / 0.6));
		pointer-events: none;
	}
	.bc-burger img.hit {
		animation: bc-squish 0.18s ease-out;
	}
	.bc-burger:hover {
		transform: scale(1.03);
	}
	.bc-burger:active {
		transform: scale(0.95);
	}
	.bc-burger:focus-visible {
		outline: 2px solid var(--bc-hot);
		outline-offset: 4px;
	}
	.bc-pop {
		position: absolute;
		z-index: 2;
		translate: -50% -50%;
		font-size: 22px;
		font-weight: 900;
		color: #ffe9a8;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.7),
			0 0 12px rgb(255 140 40 / 0.8);
		pointer-events: none;
		white-space: nowrap;
		animation: bc-pop 0.9s ease-out forwards;
	}
	.bc-hint {
		margin: 0;
		font-size: 12px;
		color: var(--mx-dim);
		text-align: center;
	}

	/* ---- the kitchens ---- */
	.bc-shop {
		display: grid;
		gap: 10px;
		min-width: 0;
	}
	.bc-h {
		margin: 0;
		font-size: 13px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-acc);
	}
	.bc-list {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bc-item {
		display: grid;
		grid-template-columns: 52px minmax(0, 1fr) auto auto;
		gap: 10px;
		align-items: center;
		min-width: 0;
		padding: 8px 10px 8px 8px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 10px 20px -12px rgb(0 0 0 / 0.85);
		transition:
			border-color 0.14s,
			background 0.14s,
			opacity 0.14s;
	}
	.bc-item:not(.can):not(.own) {
		opacity: 0.72;
	}
	.bc-item.own {
		border-color: rgb(255 196 106 / 0.38);
		background:
			radial-gradient(120% 120% at 0% 0%, rgb(255 196 106 / 0.13), transparent 65%),
			var(--mx-card);
	}
	.bc-item.can {
		border-color: rgb(255 196 60 / 0.6);
	}
	.bc-item.flash {
		animation: bc-flash 0.45s ease-out;
	}
	.bc-icon {
		width: 52px;
		height: 52px;
		border-radius: var(--mx-r);
		background-color: rgb(0 0 0 / 0.38);
		background-size: 300% 300%;
		background-repeat: no-repeat;
		box-shadow:
			inset 0 1px 3px rgb(0 0 0 / 0.6),
			0 1px 0 rgb(255 236 204 / 0.07);
	}
	.bc-txt {
		display: grid;
		gap: 1px;
		min-width: 0;
	}
	.bc-txt b {
		font-size: 14px;
		font-weight: 800;
		line-height: 1.2;
	}
	/* the count next to the name: only where the big count column is folded away (narrow phones) */
	.bc-txt b em {
		display: none;
		font-style: normal;
		color: #e8b84a;
	}
	.bc-txt small {
		font-size: 11.5px;
		font-weight: 700;
		color: var(--bc-hot);
	}
	.bc-txt small.bc-what {
		font-weight: 500;
		color: var(--mx-faint);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bc-own {
		min-width: 30px;
		font-size: 22px;
		font-weight: 900;
		text-align: right;
		color: rgb(236 228 208 / 0.3);
	}
	.bc-item.own .bc-own {
		color: #e8b84a;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	/* the buy button: the Workshop's burger button (madness-ui: a lit rim, a pressed state) */
	.bc-buy {
		min-width: 92px;
		min-height: 44px;
		padding: 0 12px;
		border: 0;
		border-radius: 3px;
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.85),
			0 0 14px rgb(255 120 24 / 0.42),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #241405;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.04em;
		white-space: nowrap;
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s,
			filter 0.12s;
	}
	.bc-buy:not(:disabled):hover {
		filter: brightness(1.1);
		box-shadow:
			0 0 0 1.5px rgb(255 216 110 / 0.98),
			0 0 20px rgb(255 120 24 / 0.6),
			inset 0 1px 0 rgb(255 240 200 / 0.55),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.bc-buy:not(:disabled):active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.35);
	}
	.bc-buy:focus-visible {
		outline: 2px solid #fff3c8;
		outline-offset: 2px;
	}
	.bc-buy:disabled {
		cursor: default;
		background: linear-gradient(180deg, #3a3a31, #26261f);
		box-shadow:
			0 0 0 1px rgb(236 228 208 / 0.14),
			inset 0 1px 0 rgb(255 255 255 / 0.05);
		color: rgb(236 228 208 / 0.45);
	}
	.bc-note {
		margin: 0;
		font-size: 12px;
		line-height: 1.5;
		color: var(--mx-faint);
	}
	@media (max-width: 420px) {
		.bc-item {
			grid-template-columns: 44px minmax(0, 1fr) auto;
			gap: 8px;
		}
		.bc-icon {
			width: 44px;
			height: 44px;
		}
		.bc-own {
			display: none;
		}
		.bc-txt b em {
			display: inline;
		}
		.bc-buy {
			min-width: 84px;
		}
	}

	@keyframes bc-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	@keyframes bc-breathe {
		50% {
			opacity: 0.6;
			transform: scale(0.94);
		}
	}
	@keyframes bc-squish {
		0% {
			transform: scale(0.9, 0.86);
		}
		55% {
			transform: scale(1.04, 1.05);
		}
		100% {
			transform: none;
		}
	}
	@keyframes bc-pop {
		0% {
			opacity: 0;
			transform: translateY(6px) scale(0.7);
		}
		15% {
			opacity: 1;
			transform: translateY(-6px) scale(1.1);
		}
		100% {
			opacity: 0;
			transform: translateY(-74px) scale(1);
		}
	}
	@keyframes bc-flash {
		0% {
			box-shadow:
				0 0 0 2px rgb(255 216 110 / 0.95),
				0 0 26px rgb(255 140 40 / 0.7);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bc-burger::before,
		.bc-burger img.hit,
		.bc-away,
		.bc-item.flash {
			animation: none;
		}
		.bc-burger,
		.bc-burger:hover,
		.bc-burger:active {
			transform: none;
			transition: none;
		}
		.bc-pop {
			animation-duration: 0.9s;
			animation-name: bc-pop-still;
		}
	}
	@keyframes bc-pop-still {
		0%,
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
</style>
