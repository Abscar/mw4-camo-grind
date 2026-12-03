<script lang="ts">
	/*
	 * Abscars Madness: "Level & unlocks" (xp.ts, 2026-12-03). Opened from the level meter in the Esc menu: your level,
	 * the perks you have, every unlock (got / still to come) and the Prestige button (two clicks). Shared Madness skin.
	 */
	import MadnessXpMeter from './MadnessXpMeter.svelte';
	import { MAX_LEVEL, MAX_PRESTIGE, PRESTIGE_CASH, PRESTIGE_XP, UNLOCKS, canPrestige, perksAt, xpBoost, XP_TEXT, type XpSave } from '#lib/mayhem/xp.ts';

	let { save, onprestige, onclose }: { save: XpSave; onprestige: () => void; onclose: () => void } = $props();
	const perks = $derived(perksAt(save.peak));
	const boost = $derived(Math.round((xpBoost(save) - 1) * 100));
	let sure = $state(false);
	let closeBtn = $state<HTMLButtonElement>();
	$effect(() => closeBtn?.focus());
	function press() {
		if (!canPrestige(save)) return;
		if (!sure) return void (sure = true);
		sure = false;
		onprestige();
	}
</script>

<div class="lp-cover" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && onclose()}>
	<div class="lp" role="dialog" aria-modal="true" aria-labelledby="lp-h">
		<p id="lp-h" class="lp-t font-head">{XP_TEXT.title}</p>
		<MadnessXpMeter {save} />
		<p class="lp-sub num">{XP_TEXT.total(save.total)}{#if boost > 0}{' · '}{XP_TEXT.boost(boost)}{/if}</p>

		<div class="lp-perks">
			<p class="lp-h font-head">{XP_TEXT.perks}</p>
			<ul>
				<li class:off={!perks.hp}>{XP_TEXT.perk.hp(perks.hp)}</li>
				<li class:off={!perks.cash}>{XP_TEXT.perk.cash(perks.cash)}</li>
				<li class:off={!perks.melee}>{XP_TEXT.perk.melee(perks.melee)}</li>
				<li class:off={!perks.xp}>{XP_TEXT.perk.xp(perks.xp)}</li>
			</ul>
		</div>

		<div class="lp-list">
			<p class="lp-h font-head">{XP_TEXT.nextUnlocks}</p>
			<ol>
				{#each UNLOCKS as u (u.id)}
					{@const got = u.lv <= save.peak}
					<li class:got>
						<span class="lp-lv font-head num">{XP_TEXT.at(u.lv)}</span>
						<b>{u.name}</b>
						<span class="lp-what">{XP_TEXT.perk[u.kind](u.amount)}</span>
						<span class="lp-mark" aria-label={got ? 'unlocked' : 'locked'}>{got ? '✓' : '🔒'}</span>
					</li>
				{/each}
			</ol>
		</div>

		<p class="lp-how">{XP_TEXT.how}</p>

		<div class="lp-pres">
			<p class="lp-h font-head">{XP_TEXT.prestigeBtn}{#if save.prestige}{' · '}★{save.prestige}/{MAX_PRESTIGE}{/if}</p>
			<p class="lp-how">{XP_TEXT.prestigeWhat(PRESTIGE_CASH, Math.round(PRESTIGE_XP * 100))}</p>
			{#if save.prestige >= MAX_PRESTIGE}
				<p class="lp-max font-head">{XP_TEXT.prestigeMax}</p>
			{:else if canPrestige(save)}
				<button type="button" class="mh-btn primary big" class:sure onclick={press}>★ {sure ? XP_TEXT.prestigeSure : XP_TEXT.prestigeBtn}</button>
			{:else}
				<button type="button" class="mh-btn" disabled>🔒 {XP_TEXT.prestigeLocked(MAX_LEVEL)}</button>
			{/if}
		</div>

		<button type="button" class="mh-btn" bind:this={closeBtn} onclick={onclose}>{XP_TEXT.close}</button>
	</div>
</div>

<style>
	/* the same dim cover + card as the game's pause / result screens (MayhemPage .mh-cover / .mh-pop) */
	.lp-cover {
		position: absolute;
		inset: 0;
		z-index: 32;
		display: flex;
		padding: 16px;
		background:
			radial-gradient(55% 60% at 50% 48%, rgb(10 6 3 / 0.3), rgb(5 4 3 / 0.8)),
			rgb(5 6 6 / 0.45);
		backdrop-filter: blur(5px) saturate(0.75);
		-webkit-backdrop-filter: blur(5px) saturate(0.75);
		overflow-y: auto;
	}
	.lp {
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(100%, 460px);
		margin: auto;
		padding: clamp(16px, 3vw, 26px) clamp(16px, 3vw, 26px);
		border-radius: var(--mx-r-lg, 16px);
		background:
			radial-gradient(70% 140px at 0% 0%, rgb(255 190 120 / 0.1), transparent),
			var(--mx-panel);
		box-shadow:
			var(--mx-hi, inset 0 1px 0 rgb(255 255 255 / 0.08)),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 24px -4px rgb(255 120 24 / 0.38),
			var(--mx-shadow-lg, 0 20px 50px rgb(0 0 0 / 0.6));
		color: #ece4d0;
		animation: lp-in 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes lp-in {
		from {
			opacity: 0;
			transform: scale(0.94);
		}
	}
	.lp-t {
		margin: 0;
		text-align: center;
		font-family: var(--mx-font);
		font-size: clamp(22px, 3.4vw, 32px);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		text-shadow:
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 22px rgb(255 120 24 / 0.2);
	}
	.lp-max {
		margin: 0;
		color: #e8b84a;
		font-weight: 800;
	}
	.lp-sub {
		margin: -4px 0 0;
		font-size: 12px;
		opacity: 0.75;
		text-align: center;
	}
	.lp-h {
		margin: 0 0 6px;
		font-size: 13px;
		letter-spacing: 0.08em;
		color: #e8b84a;
	}
	.lp-perks ul {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.lp-perks li {
		padding: 7px 10px;
		border-radius: 10px;
		font-size: 13px;
		font-weight: 700;
		color: #b8f070;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.05), rgb(0 0 0 / 0.2));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.06);
	}
	.lp-perks li.off {
		color: inherit;
		opacity: 0.45;
		font-weight: 400;
	}
	.lp-list ol {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 230px;
		overflow-y: auto;
		margin: 0;
		padding: 0 4px 0 0;
		list-style: none;
	}
	.lp-list li {
		display: grid;
		grid-template-columns: 52px 1fr auto;
		grid-template-areas: 'lv name mark' 'lv what mark';
		align-items: center;
		column-gap: 10px;
		padding: 6px 10px;
		border-radius: 10px;
		background: rgb(0 0 0 / 0.22);
		opacity: 0.6;
	}
	.lp-list li.got {
		opacity: 1;
		background: linear-gradient(90deg, rgb(232 184 74 / 0.14), rgb(0 0 0 / 0.2));
		box-shadow: inset 0 0 0 1px rgb(232 184 74 / 0.25);
	}
	.lp-lv {
		grid-area: lv;
		font-size: 13px;
		color: #e8b84a;
	}
	.lp-list b {
		grid-area: name;
		font-size: 14px;
	}
	.lp-what {
		grid-area: what;
		font-size: 12px;
		opacity: 0.8;
	}
	.lp-mark {
		grid-area: mark;
		font-size: 14px;
	}
	.lp-list li.got .lp-mark {
		color: #b8f070;
		font-weight: 800;
	}
	.lp-how {
		margin: 0;
		font-size: 12px;
		line-height: 1.45;
		opacity: 0.8;
	}
	.lp-pres {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding-top: 8px;
		border-top: 1px solid rgb(255 255 255 / 0.08);
	}
	.lp-pres .mh-btn.sure {
		box-shadow:
			0 0 0 2px #e8b84a,
			0 0 18px rgb(255 170 60 / 0.6);
	}
</style>
