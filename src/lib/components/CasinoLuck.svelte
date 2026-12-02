<!--
	Lucky Coins in BurgiCasino (2026-11-29, the user: "droppables in Abscars Madness … a double luck coin for the
	Casino"; tokens.ts): a green ticket above the games with the coins in your backpack, a Use button, and the
	lucky rounds left once one is on. squad.recordGame pays the extra; CasinoSection shows it when the win shows.
-->
<script lang="ts">
	import { t } from '#lib/i18n/en.ts';
	import { backpack } from '#lib/tokens.svelte.ts';
	import { LUCK_EXTRA_CAP, LUCK_ROUNDS } from '#lib/tokens.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { MADNESS_ON_SITE } from '#lib/site.ts';

	const k = t.casino.luck;
	const have = $derived(backpack.luck);
	const left = $derived(backpack.luckLeft);

	function use() {
		if (backpack.use()) toast.show(k.used(backpack.luckLeft));
	}
</script>

<!-- while the game is off the site (MADNESS_ON_SITE) the ticket only shows for coins you already have -->
{#if MADNESS_ON_SITE || have > 0 || left > 0}
<div class="lucky rounded-lg" data-on={left > 0 ? '' : undefined} data-lucky={have} data-lucky-left={left}>
	<span class="lk-coin" aria-hidden="true">
		<svg viewBox="0 0 48 48" width="52" height="52">
			<circle cx="24" cy="24" r="21" class="rim" />
			<circle cx="24" cy="24" r="16.5" class="face" />
			<g class="leaf">
				<circle cx="19.5" cy="19.5" r="5" />
				<circle cx="28.5" cy="19.5" r="5" />
				<circle cx="19.5" cy="28.5" r="5" />
				<circle cx="28.5" cy="28.5" r="5" />
			</g>
			<path d="M24 26 q2 7 6 9" class="stem" />
		</svg>
		{#if have > 0}<b class="num">×{have}</b>{/if}
	</span>
	<div class="min-w-0">
		<p class="lk-h font-head">🍀 {k.heading} <span class="lk-have">{k.have(have)}</span></p>
		<p class="text-[13px]">{left > 0 ? k.on(left) : have > 0 ? k.idle(LUCK_ROUNDS) : k.none}</p>
		{#if left > 0}
			<div class="lk-meter" aria-hidden="true">
				{#each Array.from({ length: Math.min(left, LUCK_ROUNDS) }, (_, i) => i) as i (i)}<span></span>{/each}
				{#if left > LUCK_ROUNDS}<em class="num">+{left - LUCK_ROUNDS}</em>{/if}
			</div>
		{/if}
		<details class="lk-how">
			<summary>{k.howLabel}</summary>
			<p class="text-[12px] text-muted">{k.how(LUCK_ROUNDS, LUCK_EXTRA_CAP)}</p>
		</details>
	</div>
	{#if have > 0}
		<button type="button" class="btn btn-sm lk-use" onclick={use}>{k.use}</button>
	{/if}
</div>
{/if}

<style>
	/* a green felt ticket like the karma one, a gold coin with a four-leaf clover */
	.lucky {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 4px 14px;
		padding: 10px 14px;
		border: 1.5px solid rgb(120 230 140 / 0.6);
		background:
			radial-gradient(70% 150% at 0% 50%, rgb(80 220 110 / 0.24), transparent 65%),
			linear-gradient(90deg, #0b3b1a, #071e0e);
		box-shadow:
			inset 0 0 0 4px rgb(0 0 0 / 0.22),
			0 0 14px rgb(110 230 130 / 0.14);
		color: #f0ffe8;
	}
	.lucky[data-on] {
		border-color: #8dff9e;
		box-shadow:
			inset 0 0 0 4px rgb(0 0 0 / 0.22),
			0 0 20px rgb(110 255 140 / 0.35);
	}
	.lk-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 52px;
		height: 52px;
	}
	.lk-coin svg {
		position: absolute;
		inset: 0;
	}
	.rim {
		fill: #b8860b;
		stroke: #ffe58a;
		stroke-width: 1.5;
	}
	.face {
		fill: #e3b23c;
	}
	.leaf {
		fill: #2f9e44;
		stroke: #0b3b1a;
		stroke-width: 0.8;
	}
	.stem {
		fill: none;
		stroke: #1d6b2c;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.lucky:not([data-lucky='0']) .lk-coin svg,
	.lucky[data-on] .lk-coin svg {
		filter: drop-shadow(0 0 6px rgb(255 220 90 / 0.6));
	}
	.lucky[data-lucky='0']:not([data-on]) .lk-coin svg {
		opacity: 0.55;
		filter: grayscale(0.6);
	}
	.lk-coin b {
		position: absolute;
		right: -6px;
		bottom: -4px;
		padding: 0 5px;
		border-radius: 999px;
		background: #1b6b2b;
		border: 1px solid #a8ffb4;
		font-size: 12px;
		font-weight: 800;
		color: #fff;
	}
	.lk-h {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #9dffad;
		text-shadow: 0 0 8px rgb(90 230 120 / 0.45);
	}
	.lk-have {
		margin-left: 4px;
		letter-spacing: 0.04em;
		text-transform: none;
		color: #fff;
	}
	.lk-meter {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		margin-top: 4px;
	}
	.lk-meter span {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff3a0, #e3b23c 60%, #9c6e08);
		box-shadow: 0 0 4px rgb(255 220 90 / 0.6);
	}
	.lk-meter em {
		font-style: normal;
		font-size: 12px;
		font-weight: 700;
		color: #d8ffd8;
	}
	.lk-how summary {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		margin-block: -8px -6px;
		cursor: pointer;
		font-size: 12px;
		color: #b9ffc4;
		text-decoration: underline dotted;
		text-underline-offset: 3px;
	}
	.lk-how summary:focus-visible {
		outline: 2px solid #9dffad;
		outline-offset: 2px;
	}
	.lk-use {
		min-height: 44px;
		border-color: #7dff92;
		background: rgb(80 220 110 / 0.18);
		color: #fff;
		white-space: nowrap;
	}
	.lk-use:hover {
		background: rgb(80 220 110 / 0.32);
	}
	/* phones: the button under the text */
	@media (max-width: 559px) {
		.lucky {
			grid-template-columns: auto minmax(0, 1fr);
		}
		.lk-use {
			grid-column: 1 / -1;
			justify-self: start;
		}
	}
</style>
