<script lang="ts">
	/*
	 * Abscars Madness: the small level meter (xp.ts, 2026-12-03): a level badge, the rank, prestige stars and the XP bar.
	 * Shown at the top of the Esc menu and on every result cover (with "+N XP" from the run). Built from the shared
	 * Madness skin (the gym bar's look), no own art.
	 */
	import { MAX_LEVEL, levelOf, rankName, XP_TEXT, type XpSave } from '#lib/mayhem/xp.ts';

	let { save, gained = 0, up = false, onopen }: { save: XpSave; gained?: number; up?: boolean; onopen?: () => void } = $props();
	const l = $derived(levelOf(save.xp));
	const pct = $derived(l.need ? Math.min(100, (l.into / l.need) * 100) : 100);
</script>

{#snippet body()}
	<span class="xm-badge font-head num" aria-hidden="true">{l.lv}</span>
	<span class="xm-mid">
		<span class="xm-top">
			<b class="font-head">{XP_TEXT.lv(l.lv)} · {rankName(l.lv)}</b>
			{#if save.prestige}<span class="xm-stars" title={XP_TEXT.stars(save.prestige)} aria-label={XP_TEXT.stars(save.prestige)}>★{save.prestige}</span>{/if}
			{#if up}<span class="xm-up font-head">{XP_TEXT.up}</span>{/if}
			{#if gained > 0}<span class="xm-gain font-head num">{XP_TEXT.gained(gained)}</span>{/if}
		</span>
		<span class="xm-bar" role="progressbar" aria-label={XP_TEXT.lv(l.lv)} aria-valuemin="0" aria-valuemax={l.need || 1} aria-valuenow={l.need ? l.into : 1}><i style:width="{pct}%"></i></span>
		<small class="num">{l.lv >= MAX_LEVEL ? XP_TEXT.top : XP_TEXT.progress(l.into, l.need)}</small>
	</span>
{/snippet}

{#if onopen}
	<button type="button" class="xm open" onclick={onopen} title={XP_TEXT.open}>{@render body()}<span class="xm-go" aria-hidden="true">›</span></button>
{:else}
	<div class="xm">{@render body()}</div>
{/if}

<style>
	.xm {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 52px;
		padding: 8px 12px 8px 8px;
		border: 0;
		border-radius: 12px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.06), rgb(0 0 0 / 0.25));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 0 0 1px rgb(255 196 60 / 0.25),
			0 4px 12px -6px rgb(0 0 0 / 0.7);
		color: inherit;
		text-align: left;
		font: inherit;
	}
	.xm.open {
		cursor: pointer;
		transition:
			box-shadow 0.15s,
			transform 0.1s;
	}
	.xm.open:hover,
	.xm.open:focus-visible {
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 16px -4px rgb(255 120 24 / 0.5);
	}
	.xm.open:active {
		transform: translateY(1px);
	}
	.xm-badge {
		flex: none;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		font-size: 17px;
		color: #2a1604;
		background: radial-gradient(circle at 35% 30%, #ffe9a8, #e8b84a 55%, #9a6a18);
		box-shadow:
			inset 0 1px 1px rgb(255 255 255 / 0.6),
			inset 0 -2px 3px rgb(0 0 0 / 0.35),
			0 0 10px rgb(255 170 60 / 0.35);
	}
	.xm-mid {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.xm-top {
		display: flex;
		align-items: baseline;
		gap: 8px;
		flex-wrap: wrap;
	}
	.xm-top b {
		font-size: 14px;
		letter-spacing: 0.05em;
		color: #fff;
	}
	.xm-stars {
		color: #e8b84a;
		font-weight: 800;
		font-size: 13px;
	}
	.xm-up {
		padding: 1px 7px;
		border-radius: 999px;
		font-size: 11px;
		letter-spacing: 0.08em;
		color: #2a1604;
		background: linear-gradient(180deg, #ffe9a8, #e8b84a);
		box-shadow: 0 0 10px rgb(255 170 60 / 0.5);
	}
	.xm-gain {
		margin-left: auto;
		color: #b8f070;
		font-size: 13px;
	}
	.xm-bar {
		display: block;
		height: 8px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.5);
		box-shadow:
			inset 0 1px 2px rgb(0 0 0 / 0.6),
			0 1px 0 rgb(255 255 255 / 0.05);
		overflow: hidden;
	}
	.xm-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #e8b84a, #ffdf8a);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 0 8px rgb(255 200 100 / 0.55);
		transition: width 0.4s;
	}
	.xm small {
		font-size: 11px;
		opacity: 0.75;
	}
	.xm-go {
		flex: none;
		font-size: 22px;
		opacity: 0.6;
	}
</style>
