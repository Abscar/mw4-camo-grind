<script lang="ts">
	/**
	 * Madness Brawl's own settings (2026-11-29, the user: "inställningar för fightläget, typ svårighetsgrad och rondtid"):
	 * brawls on / off, difficulty, round clock, the key strip. Shown in the brawl (⚙ next to MOVES) and in the game's
	 * Settings (Comms room). Saved with the rest of the Madness settings (controls.ts `brawl`).
	 */
	import { FIGHT_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { BRAWL_DIFFS, ROUND_TIMES } from '#lib/mayhem/fight.ts';
	import type { BrawlSettings } from '#lib/mayhem/controls.ts';

	interface Props {
		value: BrawlSettings;
		onchange: (v: BrawlSettings) => void;
		/** shown inside a brawl: round time changes say they count from the next brawl */
		live?: boolean;
	}
	let { value, onchange, live = false }: Props = $props();
	const set = (part: Partial<BrawlSettings>) => onchange({ ...value, ...part });
</script>

<div class="bs">
	<div class="bs-row" role="radiogroup" aria-label={T.set.diff}>
		<span class="bs-l">{T.set.diff}<small>{T.set.diffHelp[value.diff]}</small></span>
		<div class="bs-seg">
			{#each BRAWL_DIFFS as d (d)}
				<button type="button" role="radio" aria-checked={value.diff === d} class:on={value.diff === d} data-d={d} onclick={() => set({ diff: d })}>{T.set.diffs[d]}</button>
			{/each}
		</div>
	</div>
	<div class="bs-row" role="radiogroup" aria-label={T.set.time}>
		<span class="bs-l">{T.set.time}<small>{live ? T.set.timeLive : T.set.timeHelp}</small></span>
		<div class="bs-seg">
			{#each ROUND_TIMES as s (s)}
				<button type="button" role="radio" aria-checked={value.secs === s} class:on={value.secs === s} onclick={() => set({ secs: s })}>{s ? T.set.secs(s) : '∞'}</button>
			{/each}
		</div>
	</div>
	<label class="bs-check">
		<input type="checkbox" checked={value.strip} onchange={(e) => set({ strip: e.currentTarget.checked })} />
		<span>{T.set.strip}</span>
	</label>
	<label class="bs-check">
		<input type="checkbox" checked={value.on} onchange={(e) => set({ on: e.currentTarget.checked })} />
		<span>{T.set.on}<small>{T.set.onHelp}</small></span>
	</label>
</div>

<style>
	.bs {
		display: grid;
		gap: 10px;
		width: 100%;
		text-align: left;
	}
	.bs-row {
		display: grid;
		gap: 6px;
	}
	.bs-l,
	.bs-check span {
		display: flex;
		flex-direction: column;
		font-weight: 800;
		font-size: 13px;
	}
	small {
		font-weight: 500;
		font-size: 12px;
		opacity: 0.75;
	}
	.bs-seg {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.bs-seg button {
		flex: 1 1 0;
		min-width: 56px;
		min-height: 44px;
		padding: 0 10px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.22);
		color: inherit;
		font: 800 13px Bahnschrift, sans-serif;
		cursor: pointer;
	}
	/* the accent comes from where it sits (the game's settings are orange, the brawl's pink) */
	.bs-seg button.on {
		background: var(--bs-on, #ff3a7a);
		border-color: var(--bs-on, #ff3a7a);
		color: var(--bs-on-ink, #fff);
	}
	.bs-seg button.on[data-d='easy'] {
		background: #3fb86a;
		border-color: #3fb86a;
		color: #fff;
	}
	.bs-seg button.on[data-d='brutal'] {
		background: #b0141e;
		border-color: #ff4a3a;
		color: #fff;
	}
	.bs-check {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		cursor: pointer;
	}
	.bs-check input {
		width: 20px;
		height: 20px;
		accent-color: var(--bs-on, #ff3a7a);
		flex: none;
	}
</style>
