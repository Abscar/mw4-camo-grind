<!--
	Daily squad quests (mayhem/dailyQuests.ts): the card a quest mate in the HQ opens when you talk to him. His line,
	the job, how far you are and the cash; "Take $…" once it is done. The Madness menu skin (madness-ui.css: the painted
	panel frame --ui-panel, the mx tokens, .mh-btn), no look of its own. E / Enter takes or closes, Esc closes,
	the pad: ✕ takes (or closes), ○ closes (MadnessHQ reads the pad).
-->
<script lang="ts">
	import { QUEST_TEXT as T, type DailyQuest } from '#lib/mayhem/dailyQuests.ts';
	import { ICON } from '#lib/mayhem/uiIcons.ts';

	let { quest, touchy = false, pad = false, onclaim, onclose }: { quest: DailyQuest; touchy?: boolean; pad?: boolean; onclaim: () => void; onclose: () => void } = $props();

	const pct = $derived(Math.round((quest.prog / quest.q.need) * 100));
	const can = $derived(quest.done && !quest.got);
	let box: HTMLDivElement | undefined = $state();
	// the button under the thumb: Take when it can be taken, else Later
	$effect(() => {
		void can;
		(box?.querySelector<HTMLButtonElement>('.mh-btn.primary:not(:disabled)') ?? box?.querySelector<HTMLButtonElement>('.mh-btn'))?.focus();
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="dq-back" onpointerdown={(e) => e.stopPropagation()} onclick={onclose}>
	<div class="dq" role="dialog" aria-modal="true" aria-labelledby="dq-t" tabindex="-1" bind:this={box} onclick={(e) => e.stopPropagation()}>
		<p class="dq-kick">{T.kicker}</p>
		<p class="dq-who font-head" id="dq-t">{quest.name}</p>
		<p class="dq-line">“{quest.line}”</p>
		<div class="dq-job">
			<p class="dq-todo font-head">{quest.q.todo}</p>
			<div class="dq-row">
				<span class="dq-lbl">{T.progress}</span>
				<div class="dq-bar" role="progressbar" aria-valuemin="0" aria-valuemax={quest.q.need} aria-valuenow={quest.prog}>
					<i class:full={quest.done} style:width="{pct}%"></i>
				</div>
				<b class="dq-n">{quest.prog} / {quest.q.need}</b>
			</div>
			<div class="dq-row">
				<span class="dq-lbl">{T.reward}</span>
				<b class="dq-pay"><img src={ICON.cash} alt="" />${quest.q.pay}</b>
			</div>
		</div>
		<div class="dq-btns">
			<button type="button" class="mh-btn" onclick={onclose}>{T.close}</button>
			{#if quest.got}
				<span class="dq-paid"><img src={ICON.check} alt="" />{T.taken}</span>
			{:else}
				<button type="button" class="mh-btn primary" disabled={!can} onclick={onclaim}>{T.take(quest.q.pay)}</button>
			{/if}
		</div>
		{#if pad}<p class="dq-hint">{T.padHint}</p>{:else if !touchy}<p class="dq-hint">{T.newAt}</p>{/if}
	</div>
</div>

<style>
	.dq-back {
		position: absolute;
		inset: 0;
		z-index: 6;
		display: grid;
		place-items: center;
		padding: 12px;
		background: radial-gradient(60% 70% at 50% 50%, rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.6));
		cursor: default;
		animation: dq-fade 0.18s ease-out both;
	}
	.dq {
		width: min(100%, 440px);
		padding: 34px 38px 30px;
		color: var(--mx-ink);
		font-family: var(--mx-font);
		/* the painted riveted gunmetal frame every station panel wears (MayhemPage .mh-st-panel) */
		border: 0;
		border-image: var(--ui-panel) 172 fill / 46px / 10px stretch;
		animation: dq-in 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
	}
	.dq-kick {
		margin: 0;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		color: var(--mx-acc);
	}
	.dq-who {
		margin: 2px 0 0;
		font-size: clamp(20px, 2.6vw, 26px);
		font-weight: 700;
		line-height: 1.05;
	}
	.dq-line {
		margin: 8px 0 12px;
		font-style: italic;
		color: var(--mx-dim);
		line-height: 1.35;
	}
	.dq-job {
		display: grid;
		gap: 9px;
		padding: 12px 14px;
		border-radius: var(--mx-r);
		background: var(--mx-well);
		box-shadow:
			inset 0 1px 3px rgb(0 0 0 / 0.5),
			0 1px 0 rgb(255 255 255 / 0.04);
	}
	.dq-todo {
		margin: 0;
		font-size: 17px;
		font-weight: 700;
	}
	.dq-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.dq-lbl {
		flex: none;
		width: 70px;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.dq-bar {
		flex: 1;
		height: 10px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.3));
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.6);
		overflow: hidden;
	}
	.dq-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(180deg, color-mix(in srgb, var(--mx-acc) 100%, white 20%), var(--mx-acc));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.25);
		transition: width 0.3s;
	}
	.dq-bar i.full {
		background: linear-gradient(180deg, #fff0a0, var(--mx-gold));
	}
	.dq-n {
		flex: none;
		min-width: 64px;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.dq-pay,
	.dq-paid {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 700;
		color: var(--mx-gold);
	}
	.dq-pay img,
	.dq-paid img {
		width: 22px;
		height: 22px;
		object-fit: contain;
	}
	.dq-btns {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 10px;
		margin-top: 16px;
	}
	.dq-btns .mh-btn {
		min-height: 44px;
	}
	.dq-hint {
		margin: 10px 0 0;
		text-align: right;
		font-size: 12px;
		color: var(--mx-faint);
	}
	@keyframes dq-in {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.985);
		}
	}
	@keyframes dq-fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dq,
		.dq-back {
			animation: none;
		}
	}
</style>
