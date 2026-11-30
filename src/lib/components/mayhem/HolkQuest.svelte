<!--
	Operation Holk (mayhem/holkQuest.ts): what sits over the HQ while the side quest runs. The cutscene when the
	zipbag is found (letterbox bars, the title card, one line per tap), the shopping list with the step you're on,
	the use prompt at the spot, what the squad says when a step is done, and the blue lights when the holk is lit.
-->
<script lang="ts">
	import { HOLK_TEXT as T, INTRO, STEPS } from '#lib/mayhem/holkQuest.ts';
	import type { HolkRun } from '#lib/mayhem/holkQuestRun.svelte.ts';
	import { VIEW_H } from '#lib/mayhem/hq.ts';

	let { run, camX, camY, viewW, touchy, pickLabel }: { run: HolkRun; camX: number; camY: number; viewW: number; touchy: boolean; pickLabel: string } = $props();

	const cur = $derived(STEPS[run.step]);
	const line = $derived(run.scene !== null ? INTRO[run.scene] : null);
	/** the list only shows once the quest has started (after the bag) */
	const listed = $derived(run.step > 0 && run.scene === null && run.phase === 'none');
	const promptAt = $derived(run.near && cur ? { left: ((cur.x - camX) / viewW) * 100, top: ((cur.y - 140 - camY) / VIEW_H) * 100 } : null);
	const OP_COL: Record<string, string> = { abscar: '#ff5a4a', phillestar: '#f2d02a', lars: '#7ee236', jeeven: '#e8b030' };
</script>

{#if listed}
	<aside class="hk-list" aria-label={T.list}>
		<p class="hk-list-t font-head">{T.title}</p>
		<ol>
			{#each STEPS.slice(1) as s, i (s.id)}
				{@const k = i + 1}
				<li class:done={k < run.step} class:now={k === run.step}>
					<span aria-hidden="true">{k < run.step ? '✓' : k === run.step ? '▸' : '·'}</span>
					{s.todo}{#if k === run.step && s.taps > 1}<b> {T.rolled(run.taps, s.taps)}</b>{/if}
				</li>
			{/each}
		</ol>
	</aside>
{/if}

{#if promptAt && cur}
	<button type="button" class="hk-use" style:left="{promptAt.left}%" style:top="{promptAt.top}%" onclick={() => run.use()}>
		{#if !touchy}<kbd>{pickLabel}</kbd>{/if}{cur.prompt}{#if cur.taps > 1} ({run.taps}/{cur.taps}){/if}
	</button>
{/if}

{#if run.said}
	{#key run.said.n}
		<p class="hk-said" aria-live="polite"><b>{run.said.who}:</b> {run.said.line}</p>
	{/key}
{/if}

{#if line}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="hk-scene" onpointerdown={(e) => e.stopPropagation()} onclick={() => run.nextLine()}>
		<i class="hk-bar top"></i><i class="hk-bar bot"></i>
		{#if run.scene === 0}
			<p class="hk-card font-head"><small>{T.kicker}</small>{T.title}</p>
		{/if}
		<div class="hk-talk" role="dialog" aria-modal="true" aria-label={T.title}>
			<p class="hk-who font-head" style:color={OP_COL[line.op] ?? '#ffd25a'}>{line.who}</p>
			{#key run.scene}<p class="hk-line" aria-live="polite">{line.line}</p>{/key}
			<div class="hk-btns">
				<button type="button" class="hk-skip" onclick={(e) => (e.stopPropagation(), run.endScene())}>{T.skip}</button>
				<button type="button" class="hk-next" onclick={(e) => (e.stopPropagation(), run.nextLine())}>
					{run.scene === INTRO.length - 1 ? T.start : T.next}
				</button>
			</div>
			{#if !touchy}<p class="hk-hint">{T.tapHint}</p>{/if}
		</div>
	</div>
{/if}

{#if run.phase === 'sirens'}
	<div class="hk-sirens" aria-live="assertive">
		<p class="font-head">{T.sirens}</p>
	</div>
{/if}

<style>
	/* the Madness menu skin (madness-ui.css, 2026-11-30): depth, a lit top edge, chunky buttons; Operation Holk is gold */
	.hk-list {
		position: absolute;
		left: 10px;
		top: 10px;
		max-width: min(46%, 300px);
		padding: 10px 12px 9px;
		border-radius: 14px;
		background:
			radial-gradient(120% 70px at 50% 0%, rgb(255 210 90 / 0.14), transparent),
			linear-gradient(180deg, rgb(28 26 16 / 0.92), rgb(10 10 6 / 0.92));
		border: 1px solid rgb(255 210 90 / 0.35);
		box-shadow:
			inset 0 1px 0 rgb(255 235 170 / 0.12),
			0 0 0 1px rgb(0 0 0 / 0.5),
			0 14px 28px -12px rgb(0 0 0 / 0.85);
		backdrop-filter: blur(4px);
		color: #e8e2cf;
		font-size: 12px;
		line-height: 1.3;
		pointer-events: none;
	}
	.hk-list-t {
		position: relative;
		margin: 0 0 7px;
		padding-bottom: 6px;
		color: #ffd25a;
		letter-spacing: 0.14em;
		font-size: 12px;
		font-weight: 900;
		text-transform: uppercase;
		text-shadow: 0 0 12px rgb(255 210 90 / 0.4);
	}
	.hk-list-t::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1px;
		background: linear-gradient(90deg, rgb(255 210 90 / 0.5), transparent);
	}
	.hk-list ol {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 3px;
	}
	.hk-list li {
		display: flex;
		align-items: baseline;
		gap: 7px;
		padding: 3px 6px;
		border-radius: 7px;
		opacity: 0.5;
	}
	.hk-list li span {
		flex: none;
		width: 12px;
		text-align: center;
	}
	.hk-list li.done {
		opacity: 0.6;
		text-decoration: line-through;
	}
	.hk-list li.done span {
		color: #7ee236;
		text-shadow: 0 0 6px rgb(126 226 54 / 0.6);
	}
	.hk-list li.now {
		opacity: 1;
		color: #fff3c8;
		font-weight: 800;
		background: linear-gradient(90deg, rgb(255 210 90 / 0.18), transparent);
		box-shadow: inset 2px 0 0 #ffd25a;
	}
	.hk-list li.now span {
		color: #ffd25a;
	}
	.hk-list b {
		color: #ffd25a;
	}
	/* the use bubble: the same as the HQ stations' (MadnessHQ), in gold */
	.hk-use {
		position: absolute;
		transform: translate(-50%, -100%);
		min-height: 44px;
		padding: 6px 18px;
		display: flex;
		align-items: center;
		gap: 8px;
		border-radius: 999px;
		border: 1px solid rgb(255 210 90 / 0.75);
		background: linear-gradient(180deg, rgb(54 42 12 / 0.95), rgb(22 16 4 / 0.95));
		backdrop-filter: blur(4px);
		box-shadow:
			inset 0 1px 0 rgb(255 235 170 / 0.2),
			0 8px 18px -6px rgb(0 0 0 / 0.8),
			0 0 18px -4px rgb(255 210 90 / 0.55);
		color: #fff3c8;
		font-weight: 800;
		font-size: 14px;
		white-space: nowrap;
		cursor: pointer;
		z-index: 3;
		animation: hk-bob 1.8s ease-in-out infinite;
	}
	.hk-use:has(kbd) {
		padding-left: 7px;
	}
	.hk-use::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -6px;
		width: 10px;
		height: 10px;
		margin-left: -5px;
		transform: rotate(45deg);
		background: rgb(22 16 4 / 0.95);
		border-right: 1px solid rgb(255 210 90 / 0.75);
		border-bottom: 1px solid rgb(255 210 90 / 0.75);
	}
	.hk-use:hover,
	.hk-use:focus-visible {
		background: linear-gradient(180deg, rgb(80 62 16 / 0.96), rgb(34 24 6 / 0.96));
	}
	@keyframes hk-bob {
		50% {
			margin-top: -3px;
		}
	}
	.hk-use kbd {
		display: inline-grid;
		place-items: center;
		min-width: 28px;
		height: 28px;
		padding: 0 6px;
		border-radius: 8px;
		border: 1px solid #ffe9a8;
		background: linear-gradient(180deg, #ffe9a8, #ffd25a 60%, #e0a820);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.55),
			0 2px 0 #7a5a08;
		color: #1a1406;
		font: 900 13px Bahnschrift, system-ui, sans-serif;
	}
	/* what the squad says: a speech bubble with a tail */
	.hk-said {
		position: absolute;
		left: 50%;
		bottom: 22%;
		transform: translateX(-50%);
		margin: 0;
		max-width: min(90%, 520px);
		padding: 10px 16px;
		border-radius: 16px;
		background: linear-gradient(180deg, #ffffff, #efebdc);
		box-shadow:
			inset 0 -2px 0 rgb(0 0 0 / 0.08),
			0 12px 26px -10px rgb(0 0 0 / 0.8);
		color: #1a1a14;
		font-size: 14px;
		text-align: center;
		pointer-events: none;
		animation: hk-pop 0.25s ease-out both;
		z-index: 3;
	}
	.hk-said::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -6px;
		width: 12px;
		height: 12px;
		margin-left: -6px;
		transform: rotate(45deg);
		background: #efebdc;
	}
	.hk-scene {
		position: absolute;
		inset: 0;
		z-index: 6;
		cursor: pointer;
		/* dims the map and the HUD under it: the scene is the only thing to look at */
		background: radial-gradient(70% 70% at 50% 50%, rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.75));
		backdrop-filter: blur(2px) saturate(0.8);
		animation: hk-fade 0.5s ease-out both;
	}
	@keyframes hk-fade {
		from {
			opacity: 0;
		}
	}
	.hk-bar {
		position: absolute;
		left: 0;
		right: 0;
		height: 12%;
		background: #000;
		animation: hk-bar 0.5s ease-out both;
	}
	.hk-bar.top {
		top: 0;
		transform-origin: top;
		box-shadow: 0 6px 18px rgb(0 0 0 / 0.6);
	}
	.hk-bar.bot {
		bottom: 0;
		transform-origin: bottom;
		box-shadow: 0 -6px 18px rgb(0 0 0 / 0.6);
	}
	.hk-card {
		position: absolute;
		left: 50%;
		top: 24%;
		transform: translateX(-50%);
		margin: 0;
		display: grid;
		justify-items: center;
		font-size: clamp(26px, 6vw, 56px);
		letter-spacing: 0.06em;
		color: #ffd25a;
		text-shadow:
			0 3px 0 #3a2a08,
			0 6px 14px rgb(0 0 0 / 0.6),
			0 0 28px rgb(255 200 80 / 0.5);
		white-space: nowrap;
		animation: hk-card 0.8s ease-out both;
		pointer-events: none;
	}
	.hk-card small {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 0.3em;
		letter-spacing: 0.4em;
		color: #e8e2cf;
	}
	.hk-card small::before,
	.hk-card small::after {
		content: '';
		width: 28px;
		height: 1px;
		background: linear-gradient(90deg, transparent, #ffd25a);
	}
	.hk-card small::after {
		background: linear-gradient(90deg, #ffd25a, transparent);
	}
	/* the dialogue box: a floating card with the speaker's name as a tab */
	.hk-talk {
		position: absolute;
		left: 50%;
		bottom: 14%;
		transform: translateX(-50%);
		width: min(92%, 620px);
		padding: 14px 18px 12px;
		border-radius: 18px;
		background:
			radial-gradient(100% 90px at 50% 0%, rgb(255 210 90 / 0.12), transparent),
			linear-gradient(180deg, rgb(26 26 18 / 0.96), rgb(10 10 6 / 0.96));
		border: 1px solid rgb(255 210 90 / 0.4);
		box-shadow:
			inset 0 1px 0 rgb(255 235 170 / 0.12),
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 24px 50px -18px rgb(0 0 0 / 0.9);
		color: #f3eedd;
	}
	.hk-who {
		display: inline-block;
		margin: 0;
		padding: 3px 10px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.4);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.5);
		font-size: 13px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		text-shadow: 0 0 10px currentColor;
	}
	.hk-line {
		margin: 8px 0 10px;
		font-size: clamp(14px, 2.4vw, 18px);
		line-height: 1.4;
		animation: hk-pop 0.2s ease-out both;
	}
	.hk-btns {
		display: flex;
		justify-content: flex-end;
		gap: 10px;
	}
	.hk-btns button {
		min-height: 44px;
		min-width: 44px;
		padding: 0 18px;
		border-radius: 12px;
		font-weight: 900;
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.hk-btns button:hover {
		transform: translateY(-1px);
	}
	.hk-btns button:active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.4);
	}
	.hk-skip {
		border: 1px solid rgb(255 255 255 / 0.13);
		background: linear-gradient(180deg, #2f2f26, #1c1c16);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 2px 0 #050504;
		color: #cfc9b6;
	}
	.hk-next {
		border: 1px solid #ffe9a8;
		background: linear-gradient(180deg, #ffe9a8, #ffd25a 55%, #e0a820);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.55),
			0 3px 0 #7a5a08,
			0 8px 20px -6px rgb(255 210 90 / 0.55);
		color: #1a1406;
	}
	.hk-hint {
		margin: 6px 0 0;
		font-size: 11px;
		opacity: 0.5;
		text-align: right;
	}
	.hk-sirens {
		position: absolute;
		inset: 0;
		z-index: 7;
		display: grid;
		place-items: center;
		pointer-events: none;
		animation: hk-sirens 0.9s steps(1) infinite;
	}
	.hk-sirens p {
		margin: 0;
		padding: 12px 24px;
		background: linear-gradient(180deg, #16203a, #0a1020);
		border: 3px solid #f2d21b;
		border-radius: 16px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 20px 40px -12px rgb(0 0 0 / 0.9),
			0 0 30px rgb(242 210 27 / 0.35);
		color: #f2d21b;
		font-size: clamp(22px, 5vw, 44px);
		letter-spacing: 0.06em;
		text-align: center;
		text-shadow: 0 3px 0 rgb(0 0 0 / 0.5);
		animation: hk-card 0.4s ease-out both;
	}
	@keyframes hk-pop {
		from {
			opacity: 0;
			translate: 0 6px;
		}
	}
	@keyframes hk-bar {
		from {
			transform: scaleY(0);
		}
	}
	@keyframes hk-card {
		from {
			opacity: 0;
			scale: 1.4;
		}
	}
	@keyframes hk-sirens {
		0% {
			box-shadow: inset 0 0 120px 30px rgba(255, 30, 30, 0.6);
		}
		50% {
			box-shadow: inset 0 0 120px 30px rgba(40, 100, 255, 0.65);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hk-sirens {
			animation: none;
			box-shadow: inset 60px 0 120px -30px rgba(255, 30, 30, 0.6), inset -60px 0 120px -30px rgba(40, 100, 255, 0.6);
		}
		.hk-bar,
		.hk-card,
		.hk-line,
		.hk-said,
		.hk-use {
			animation: none;
		}
		.hk-btns button {
			transition: none;
			transform: none !important;
		}
	}
</style>
