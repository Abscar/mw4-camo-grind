<!--
	Abscars Madness: the feel sliders (2026-12-09, feel.ts): a small card over the game, opened with F7 on a mission.
	The game keeps running under it, so you drag a slider and feel the change on the next step. Kept as you go.
-->
<script lang="ts">
	import { POSE_TEXT } from '#lib/i18n/mayhem.ts';
	import { FEEL, FEEL_KNOBS, FEEL_MAX, FEEL_MIN, FEEL_STEP, resetFeel, saveFeel, setFeel, type FeelKnob } from '#lib/mayhem/feel.ts';

	let { off = false, onclose }: { off?: boolean; onclose: () => void } = $props();
	const T = POSE_TEXT.feel;
	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	let vals = $state({ ...FEEL });
	function set(k: FeelKnob, v: number) {
		setFeel(k, v);
		vals = { ...FEEL };
		saveFeel(store);
	}
	function reset() {
		resetFeel();
		vals = { ...FEEL };
		saveFeel(store);
	}
	const pct = (v: number) => `${Math.round(v * 100)} %`;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<aside class="fl mh-ui" aria-label={T.title} onpointerdown={(e) => e.stopPropagation()}>
	<header>
		<div>
			<small>{T.kicker}</small>
			<b class="font-head">{T.title}</b>
		</div>
		<button type="button" class="fl-x" onclick={onclose} aria-label={T.close}>✕</button>
	</header>
	{#if off}<p class="fl-note">{T.off}</p>{/if}
	<div class="fl-knobs" class:off>
		{#each FEEL_KNOBS as k (k)}
			<label class="fl-knob" class:moved={vals[k] !== 1}>
				<span>{T.knob[k]}</span>
				<b class="num">{pct(vals[k])}</b>
				<!-- (blur after a drag so the arrow keys go back to the game) -->
				<input type="range" min={FEEL_MIN} max={FEEL_MAX} step={FEEL_STEP} value={vals[k]} data-feel={k} oninput={(e) => set(k, +e.currentTarget.value)} onchange={(e) => e.currentTarget.blur()} ondblclick={() => set(k, 1)} />
			</label>
		{/each}
	</div>
	<footer>
		<button type="button" class="mh-btn sm" onclick={reset}>{T.reset}</button>
		<p>{T.tell}</p>
	</footer>
</aside>

<style>
	.fl {
		position: absolute;
		top: 54px;
		right: 12px;
		z-index: 7;
		width: 268px;
		padding: 12px 14px 12px;
		border-radius: 14px;
		color: #efe7d3;
		background: linear-gradient(180deg, rgb(30 27 22 / 0.94), rgb(14 13 11 / 0.94));
		border: 1px solid rgb(255 200 130 / 0.28);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 18px 40px -16px #000;
		backdrop-filter: blur(6px);
		animation: fl-in 0.2s ease-out both;
	}
	@keyframes fl-in {
		from {
			opacity: 0;
			transform: translateX(12px);
		}
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: 8px;
	}
	header small {
		display: block;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(239 231 211 / 0.55);
	}
	header b {
		font-size: 20px;
		letter-spacing: 0.04em;
	}
	.fl-x {
		min-width: 32px;
		min-height: 32px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: rgb(239 231 211 / 0.6);
		font: inherit;
		cursor: pointer;
	}
	.fl-x:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.08);
	}
	.fl-knobs {
		display: grid;
		gap: 8px;
	}
	.fl-knobs.off {
		opacity: 0.45;
	}
	.fl-knob {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px 8px;
		font-size: 13px;
	}
	.fl-knob b {
		font-weight: 600;
		color: rgb(239 231 211 / 0.6);
	}
	.fl-knob.moved b {
		color: #f2b45c;
	}
	.fl-knob input {
		grid-column: 1 / -1;
		width: 100%;
		height: 22px;
		accent-color: #e8893a;
		cursor: pointer;
	}
	.fl-note {
		margin: 0 0 8px;
		padding: 6px 8px;
		border-radius: 8px;
		font-size: 12px;
		line-height: 1.35;
		color: #f1d9a8;
		background: rgb(232 137 58 / 0.14);
	}
	footer {
		margin-top: 10px;
		display: grid;
		gap: 8px;
	}
	footer p {
		margin: 0;
		font-size: 11px;
		line-height: 1.35;
		color: rgb(239 231 211 / 0.5);
	}
</style>
