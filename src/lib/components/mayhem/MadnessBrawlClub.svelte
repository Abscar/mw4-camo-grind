<script lang="ts">
	import { RANK_TEXT as RK } from '#lib/i18n/rank.ts';
	/**
	 * The Brawl Club's panel (2026-12-01, the user: "en boxningsring … där man hänger för att göra allt som har med
	 * Madness Brawl att göra. Vi kan ju ta practicen som vi har i simulatorn och sätta den där istället"): the story
	 * ladder (brawlStory.ts), fight practice (moved here from the Simulation room: the same card and presets, MadnessSimLab
	 * with only the fight game) and the brawl settings.
	 */
	import { BRAWL_TEXT as T, KNOCK_TEXT as K } from '#lib/i18n/mayhem.ts';
	import { KNOCK_DIFFS, PAID_WINS_A_DAY, STOCKS, cleanKnockSettings, winPay, type KnockSave, type KnockSettings } from '#lib/mayhem/knockout.ts';
	import { STORY, STORY_PAY, STORY_TITLE, hasBelt, isOpen, nextChapter, type BrawlSave } from '#lib/mayhem/brawlStory.ts';
	import type { BrawlSettings } from '#lib/mayhem/controls.ts';
	import type { LabGame, LabSettings } from '#lib/mayhem/simLab.ts';
	import BrawlSettingsBox from './BrawlSettings.svelte';
	import MadnessSimLab from './MadnessSimLab.svelte';
	import { uiPic } from '#lib/mayhem/uiIcons.ts';
	const GLOVE = uiPic('ico-club'); // the GPT-painted glove (omgång 2), the emoji until it's there

	interface Props {
		save: BrawlSave;
		opts: BrawlSettings;
		onopts: (o: BrawlSettings) => void;
		/** start the story on a chapter */
		onstory: (i: number) => void;
		/** start fight practice (simLab's fight game) */
		onpractice: (game: LabGame, s: LabSettings | null) => void;
		/** Madness Knockout (knockout.ts): what the save remembers, and start a match */
		knock: KnockSave;
		onknock: (s: KnockSettings) => void;
		/** > 0 = Super Snapa Smash is locked until this rank (rank.ts KNOCK_RANK) */
		knockRank?: number;
	}
	let { save, opts, onopts, onstory, onpractice, knock, onknock, knockRank = 0 }: Props = $props();

	// the knockout match you last set up is remembered on this device
	const SETUP = 'mw4-camo-grind:knock-setup';
	function loadSetup(): KnockSettings {
		try {
			return cleanKnockSettings(JSON.parse(localStorage.getItem(SETUP) ?? 'null'));
		} catch {
			return cleanKnockSettings(null);
		}
	}
	let setup = $state<KnockSettings>(loadSetup());
	function setKnock(p: Partial<KnockSettings>) {
		setup = { ...setup, ...p };
		try {
			localStorage.setItem(SETUP, JSON.stringify(setup));
		} catch {
			/* private mode: only this visit */
		}
	}
	const paidLeft = $derived.by(() => {
		const d = new Date();
		const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return Math.max(0, PAID_WINS_A_DAY - (knock.day === today ? knock.paid : 0));
	});

	const next = $derived(nextChapter(save));
	const belt = $derived(hasBelt(save));
</script>

<p class="mh-note">{T.intro}</p>

<div class="mh-sim-card club" data-club="story">
	<div class="cl-head">
		<p class="mh-sim-t font-head">{#if GLOVE}<img class="mh-ico" src={GLOVE} alt="" draggable="false" />{:else}🥊{/if} {T.story} · {STORY_TITLE}</p>
		{#if belt}<span class="cl-belt font-head" title={T.beltText}>🏆 {T.belt}</span>{/if}
	</div>
	<p class="mh-sim-x">{belt ? T.beltText : T.storyText(STORY_PAY)}</p>
	<ol class="cl-ladder" aria-label={T.progress(save.won.length, STORY.length)}>
		{#each STORY as c, i (c.id)}
			{@const won = save.won.includes(c.id)}
			{@const open = isOpen(save, i)}
			<li>
				<button type="button" class="cl-rung" class:won class:next={i === next} disabled={!open} aria-label={open ? T.play(c.name) : T.locked} title={open ? '' : T.locked} onclick={() => onstory(i)}>
					<span class="cl-n num font-head">{i + 1}</span>
					<span class="cl-who">
						<b class="font-head">{c.name}</b>
						<small>{c.title} · {T.diff[c.diff]}</small>
					</span>
					<span class="cl-end num">
						{#if won}
							<i class="cl-tick" aria-hidden="true">✓</i>{#if save.perfect.includes(c.id)}<small>PERFECT</small>{/if}
						{:else if open}
							<b class="cl-pay">${c.pay.toLocaleString('en-US')}</b>
						{:else}
							<i aria-hidden="true">🔒</i>
						{/if}
					</span>
				</button>
			</li>
		{/each}
	</ol>
	{#if !belt}
		<button type="button" class="mh-btn primary" onclick={() => onstory(next)}>{save.won.length ? T.goOn(STORY[next].name) : T.start}</button>
	{/if}
</div>

<div class="mh-sim-card club" data-club="knockout">
	<p class="mh-sim-t font-head">💥 {K.name}</p>
	<p class="mh-sim-x">{K.card}</p>
	<div class="ko-opts">
		<div class="ko-row" role="radiogroup" aria-label={K.fighters}>
			<span class="ko-l">{K.fighters}</span>
			<div class="ko-seg">
				{#each [2, 3, 4] as n (n)}
					<button type="button" role="radio" aria-checked={setup.fighters === n} class:on={setup.fighters === n} onclick={() => setKnock({ fighters: n })}>{K.fightersOpt(n)}</button>
				{/each}
			</div>
		</div>
		<div class="ko-row" role="radiogroup" aria-label={K.stocks}>
			<span class="ko-l">{K.stocks}</span>
			<div class="ko-seg">
				{#each STOCKS as n (n)}
					<button type="button" role="radio" aria-checked={setup.stocks === n} class:on={setup.stocks === n} class="num" onclick={() => setKnock({ stocks: n })}>{n}</button>
				{/each}
			</div>
		</div>
		<div class="ko-row" role="radiogroup" aria-label={K.diff}>
			<span class="ko-l">{K.diff}</span>
			<div class="ko-seg">
				{#each KNOCK_DIFFS as d (d)}
					<button type="button" role="radio" aria-checked={setup.diff === d} class:on={setup.diff === d} onclick={() => setKnock({ diff: d })}>{K.diffs[d]}</button>
				{/each}
			</div>
		</div>
	</div>
	<p class="mh-sim-x ko-pay">{K.pay(winPay(setup), paidLeft)}{#if knock.played} <span>{K.stats(knock.played, knock.won, knock.kos)}</span>{/if}</p>
	{#if knockRank}
		<button type="button" class="mh-btn primary" disabled>{RK.need(knockRank)}</button>
		<p class="mh-sim-x">{RK.knockLocked(knockRank)}</p>
	{:else}
		<button type="button" class="mh-btn primary" onclick={() => onknock(setup)}>{K.start}</button>
	{/if}
</div>

<div class="cl-prac"><MadnessSimLab games={['fight']} showBar={false} onstart={onpractice} /></div>

<div class="mh-sim-card club" data-club="settings">
	<p class="mh-sim-t font-head">⚙ {T.settings}</p>
	<p class="mh-sim-x">{T.settingsText}</p>
	<BrawlSettingsBox value={opts} onchange={onopts} />
</div>

<style>
	/* the club in the menu skin (madness-ui.css): oxblood + brass, the ladder as raised rungs on a sunken rail */
	/* the club's cards: oxblood canvas under a warm ring light instead of the sim room's teal grid */
	.mh-sim-card.club,
	.cl-prac :global(.mh-sim-card) {
		border-color: rgb(216 120 70 / 0.32);
		background:
			radial-gradient(80% 120% at 0% 0%, rgb(255 170 100 / 0.13), transparent 60%),
			radial-gradient(60% 80% at 100% 100%, rgb(150 40 30 / 0.16), transparent 70%),
			linear-gradient(180deg, #2c1c1a, #140c0c);
		box-shadow:
			inset 0 1px 0 rgb(255 220 190 / 0.1),
			0 0 0 1px rgb(0 0 0 / 0.5),
			0 14px 30px -14px rgb(0 0 0 / 0.9);
	}
	.mh-sim-card.club :global(.mh-sim-t),
	.cl-prac :global(.mh-sim-t) {
		color: #f2d2b0;
		text-shadow: 0 0 10px rgb(255 120 60 / 0.3);
	}
	.mh-sim-card.club {
		justify-items: stretch;
	}
	.mh-sim-card.club > :global(.mh-btn) {
		justify-self: start;
	}
	.cl-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.cl-belt {
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 12px;
		letter-spacing: 0.08em;
		color: #2a1806;
		background: linear-gradient(180deg, #ffe08a, #e8a83a 60%, #a86a1a);
		box-shadow:
			0 0 0 1px rgb(255 220 140 / 0.5),
			0 0 14px rgb(255 170 60 / 0.4);
	}
	.cl-ladder {
		max-width: 560px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 10px 0 12px;
		padding: 6px;
		list-style: none;
		border-radius: var(--mx-r);
		background: var(--mx-well);
		box-shadow:
			inset 0 1px 3px rgb(0 0 0 / 0.55),
			0 0 0 1px var(--mx-line);
	}
	.cl-rung {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 48px;
		padding: 6px 10px;
		border: 0;
		border-radius: var(--mx-r-sm);
		color: var(--mx-ink);
		text-align: left;
		background: var(--mx-card);
		box-shadow:
			0 0 0 1px var(--mx-line),
			var(--mx-hi),
			0 1px 0 rgb(0 0 0 / 0.5);
		cursor: pointer;
		transition:
			background 0.15s,
			box-shadow 0.15s,
			transform 0.1s;
	}
	.cl-rung:hover:not(:disabled),
	.cl-rung:focus-visible {
		background: var(--mx-card-hover);
		box-shadow:
			0 0 0 1px var(--mx-line-hi),
			var(--mx-hi),
			0 1px 0 rgb(0 0 0 / 0.5);
	}
	.cl-rung:active:not(:disabled) {
		transform: translateY(1px);
	}
	.cl-rung.next {
		box-shadow:
			var(--mx-hot-glow),
			var(--mx-hi);
	}
	.cl-rung:disabled {
		cursor: default;
		opacity: 0.5;
	}
	.cl-n {
		flex: none;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		font-size: 15px;
		font-weight: 800;
		color: var(--mx-ink);
		background: linear-gradient(180deg, #5a2420, #2a1010);
		box-shadow:
			inset 0 1px 0 rgb(255 200 170 / 0.2),
			0 0 0 1px rgb(0 0 0 / 0.5);
	}
	.won .cl-n {
		color: #2a1806;
		background: radial-gradient(circle at 35% 30%, #fff0b0, #e8b84a 50%, #9a6a1a);
	}
	.cl-who {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.cl-who b {
		font-size: 14px;
		letter-spacing: 0.04em;
	}
	.cl-who small {
		font-size: 12px;
		color: var(--mx-dim);
	}
	.cl-end {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		font-size: 13px;
	}
	.cl-end small {
		font-size: 10px;
		letter-spacing: 0.1em;
		color: #ffd27a;
	}
	.cl-tick {
		font-style: normal;
		font-weight: 800;
		font-size: 17px;
		color: var(--mx-lime, #b3bd7e);
	}
	.cl-pay {
		color: var(--mx-lime, #b3bd7e);
	}
	.cl-end i {
		font-style: normal;
	}
	/* Madness Knockout's match set-up: the same sunken rail + raised pill as the brawl settings */
	.ko-opts {
		display: grid;
		gap: 10px;
		max-width: 560px;
		margin: 10px 0;
	}
	.ko-row {
		display: grid;
		grid-template-columns: 76px 1fr;
		align-items: center;
		gap: 10px;
	}
	.ko-l {
		font-weight: 800;
		font-size: 13px;
		color: var(--mx-ink);
	}
	.ko-seg {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.26));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.ko-seg button {
		flex: 1 1 0;
		min-width: 44px;
		min-height: 44px;
		padding: 0 8px;
		border-radius: 6px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(238 247 230 / 0.66);
		font: 800 13px Bahnschrift, sans-serif;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.ko-seg button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.ko-seg button.on {
		--c: #d8783c;
		border-color: color-mix(in srgb, var(--c) 60%, white);
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 60%, white), var(--c) 60%, color-mix(in srgb, var(--c) 82%, black));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px color-mix(in srgb, var(--c) 60%, transparent);
		color: #1e1206;
	}
	.ko-pay span {
		display: block;
		color: var(--mx-dim);
	}
	@media (max-width: 420px) {
		.ko-row {
			grid-template-columns: 1fr;
			gap: 4px;
		}
	}
</style>
