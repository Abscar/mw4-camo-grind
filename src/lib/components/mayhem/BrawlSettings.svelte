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
	/* the same rail + pill and toggle rows as the rest of the menus (madness-ui.css) */
	.bs {
		--mx-tog: var(--bs-on, #ff3a7a);
		display: grid;
		gap: 12px;
		width: 100%;
		text-align: left;
	}
	.bs-row {
		display: grid;
		gap: 7px;
	}
	.bs-l,
	.bs-check span {
		display: flex;
		flex-direction: column;
		gap: 1px;
		font-weight: 800;
		font-size: 13px;
	}
	small {
		font-weight: 500;
		font-size: 11.5px;
		color: rgb(238 247 230 / 0.5);
	}
	.bs-seg {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		padding: 3px;
		border-radius: 12px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.26));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.bs-seg button {
		flex: 1 1 0;
		min-width: 56px;
		min-height: 42px;
		padding: 0 10px;
		border-radius: 9px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(238 247 230 / 0.66);
		font: 800 13px Bahnschrift, sans-serif;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.bs-seg button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	/* the accent comes from where it sits (the game's settings are orange, the brawl's pink) */
	.bs-seg button.on {
		--c: var(--bs-on, #ff3a7a);
		border-color: color-mix(in srgb, var(--c) 60%, white);
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 60%, white), var(--c) 60%, color-mix(in srgb, var(--c) 82%, black));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px color-mix(in srgb, var(--c) 60%, transparent);
		color: var(--bs-on-ink, #fff);
	}
	.bs-seg button.on[data-d='easy'] {
		--c: #3fb86a;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.4);
	}
	.bs-seg button.on[data-d='brutal'] {
		--c: #c41a22;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.4);
	}
	/* a toggle row: the words left, the switch right */
	.bs-check {
		display: flex;
		flex-direction: row-reverse;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		min-height: 48px;
		padding: 4px 0;
		border-top: 1px solid rgb(255 255 255 / 0.05);
		cursor: pointer;
	}
	.bs-check span {
		flex: 1;
		line-height: 1.3;
	}
</style>
