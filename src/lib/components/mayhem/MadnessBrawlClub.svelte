<script lang="ts">
	/**
	 * The Brawl Club's panel (2026-12-01, the user: "en boxningsring … där man hänger för att göra allt som har med
	 * Madness Brawl att göra. Vi kan ju ta practicen som vi har i simulatorn och sätta den där istället"): the story
	 * ladder (brawlStory.ts), fight practice (moved here from the Simulation room: the same card and presets, MadnessSimLab
	 * with only the fight game) and the brawl settings.
	 */
	import { BRAWL_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { STORY, STORY_PAY, STORY_TITLE, hasBelt, isOpen, nextChapter, type BrawlSave } from '#lib/mayhem/brawlStory.ts';
	import type { BrawlSettings } from '#lib/mayhem/controls.ts';
	import type { LabGame, LabSettings } from '#lib/mayhem/simLab.ts';
	import BrawlSettingsBox from './BrawlSettings.svelte';
	import MadnessSimLab from './MadnessSimLab.svelte';

	interface Props {
		save: BrawlSave;
		opts: BrawlSettings;
		onopts: (o: BrawlSettings) => void;
		/** start the story on a chapter */
		onstory: (i: number) => void;
		/** start fight practice (simLab's fight game) */
		onpractice: (game: LabGame, s: LabSettings | null) => void;
	}
	let { save, opts, onopts, onstory, onpractice }: Props = $props();

	const next = $derived(nextChapter(save));
	const belt = $derived(hasBelt(save));
</script>

<p class="mh-note">{T.intro}</p>

<div class="mh-sim-card club" data-club="story">
	<div class="cl-head">
		<p class="mh-sim-t font-head">🥊 {T.story} · {STORY_TITLE}</p>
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
</style>
