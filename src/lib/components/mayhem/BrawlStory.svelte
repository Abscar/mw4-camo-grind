<script lang="ts">
	import MadIcon from './MadIcon.svelte';
	/**
	 * Madness Brawl's story mode on screen (brawlStory.ts has the chapters): before each fight a face-off card (both
	 * fighters painted by painter.ts, the coach's words, their taunt), then the brawl itself (MadnessFight with the
	 * chapter's difficulty and clock), then the result (pay, the next fight, try again). Opened from the Brawl Club.
	 * Sits in the page's 16:9 practice box (MayhemPage `.mh-practice`), so it scales like the fight.
	 */
	import { onDestroy, tick, untrack, type Snippet } from 'svelte';
	import MadnessFight from './MadnessFight.svelte';
	import { COACH, STORY, STORY_EPILOGUE, STORY_PROLOGUE, STORY_TITLE, isOpen, type BrawlSave } from '#lib/mayhem/brawlStory.ts';
	import { BRAWL_TEXT as T } from '#lib/i18n/mayhem.ts';
	import type { BrawlSettings, Keys } from '#lib/mayhem/controls.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';
	import { LOOKS, contactShadow, paintFigure, type Pose } from '#lib/mayhem/painter.ts';
	import { myLook as ownLook } from '#lib/mayhem/myLook.ts';
	import { WF_FONT } from '#lib/mayhem/warfilm.ts';

	interface Props {
		op: string;
		name: string;
		keys: Keys;
		sfx: MayhemSound;
		touchy: boolean;
		shake: boolean;
		opts: BrawlSettings;
		onopts: (o: BrawlSettings) => void;
		gameSettings?: Snippet;
		/** the gym's grow share: your size in the ring (MadnessFight) */
		grow?: number;
		/** the chapter to start on */
		at: number;
		save: BrawlSave;
		/** a fight is over: the page saves it and says what it paid */
		onresult: (id: string, won: boolean, perfect: boolean) => { pay: number; first: boolean; belt: boolean };
		onclose: () => void;
	}
	let { op, name, keys, sfx, touchy, shake, opts, onopts, gameSettings, grow = 0, at, save, onresult, onclose }: Props = $props();

	let i = $state(untrack(() => Math.max(0, Math.min(STORY.length - 1, at))));
	let phase = $state<'intro' | 'fight' | 'after'>('intro');
	let fightN = $state(0);
	let result = $state<{ won: boolean; perfect: boolean; pay: number; first: boolean; belt: boolean } | null>(null);
	const ch = $derived(STORY[i]);
	const nextOpen = $derived(i + 1 < STORY.length && isOpen(save, i + 1));
	/** the prologue comes before the very first fight of a fresh story */
	const prologue = $derived(i === 0 && save.won.length === 0 && save.played === 0);

	let main: HTMLButtonElement | undefined = $state();
	async function focusMain() {
		await tick();
		main?.focus();
	}
	focusMain();

	function fight() {
		sfx.unlock();
		sfx.play({ t: 'switch' });
		fightN++;
		phase = 'fight';
	}
	function ended(won: boolean, perfect: boolean) {
		const r = onresult(ch.id, won, perfect);
		result = { won, perfect, ...r };
		phase = 'after';
		focusMain();
	}
	function next() {
		if (!nextOpen) return;
		sfx.play({ t: 'switch' });
		i++;
		result = null;
		phase = 'intro';
		focusMain();
	}
	function again() {
		result = null;
		phase = 'intro';
		focusMain();
	}
	function keydown(e: KeyboardEvent) {
		if (phase === 'fight') return;
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		}
	}

	// ---------- the face-off picture: you on the left, them on the right, in guard ----------
	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	let canvas: HTMLCanvasElement | undefined = $state();
	const me = untrack(() => ownLook(op));
	let raf = 0;
	type P = [number, number];
	const GUARD: { hf: P; hb: P; ff: P; fb: P } = { hf: [13, -74], hb: [6, -71], ff: [10, 0], fb: [-10, 0] };
	function pose(facing: 1 | -1, t: number, seed: number): Pose {
		return { facing, aim: 0, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t, drop: 2 + Math.sin(t * 4 + seed) * 1.4, strike: GUARD };
	}
	function paint(now: number) {
		raf = phase === 'intro' && !reduce ? requestAnimationFrame(paint) : 0;
		const cv = canvas;
		const c = cv?.getContext('2d');
		if (!cv || !c) return;
		const r = cv.getBoundingClientRect();
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		const w = Math.max(1, Math.round(r.width * dpr));
		const h = Math.max(1, Math.round(r.height * dpr));
		if (cv.width !== w || cv.height !== h) {
			cv.width = w;
			cv.height = h;
		}
		const t = reduce ? 0 : now / 1000;
		// world: 210 × 180, floor at 168
		const s = Math.min(w / 210, h / 180);
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, w, h);
		c.setTransform(s, 0, 0, s, (w - 210 * s) / 2, (h - 180 * s) / 2);
		// a spotlight pool on the canvas floor
		const g = c.createRadialGradient(105, 168, 4, 105, 168, 100);
		g.addColorStop(0, 'rgba(255,190,120,0.28)');
		g.addColorStop(1, 'rgba(255,170,100,0)');
		c.fillStyle = g;
		c.fillRect(0, 90, 210, 90);
		contactShadow(c, 56, 168, 1.75, 0);
		contactShadow(c, 154, 168, 1.75, 0);
		paintFigure(c, me, 56, 168, 1.75, pose(1, t, 0), 7);
		paintFigure(c, LOOKS[ch.foe] ?? LOOKS.random, 154, 168, ch.foe === 'jugg' ? 1.9 : 1.75, pose(-1, t, 2), 3);
		c.font = `800 26px ${WF_FONT}`;
		c.textAlign = 'center';
		const vg = c.createLinearGradient(0, 58, 0, 84);
		vg.addColorStop(0, '#ffe08a');
		vg.addColorStop(0.55, '#ff8a2a');
		vg.addColorStop(1, '#c8301a');
		c.fillStyle = 'rgba(0,0,0,0.5)';
		c.fillText('VS', 106.5, 85.5);
		c.fillStyle = vg;
		c.fillText('VS', 105, 84);
	}
	$effect(() => {
		// redraw when the chapter or the phase changes (and keep bobbing while the card is up)
		void ch;
		if (phase !== 'intro' || !canvas) return;
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(paint);
		return () => cancelAnimationFrame(raf);
	});
	onDestroy(() => cancelAnimationFrame(raf));
</script>

<svelte:window onkeydown={keydown} />

{#if phase === 'fight'}
	{#key fightN}
		<MadnessFight {op} {name} kind={ch.foe} tag={ch.name} {keys} {sfx} {touchy} {shake} {opts} {onopts} {gameSettings} {grow} story={{ diff: ch.diff, secs: ch.secs }} onend={ended} />
	{/key}
{:else}
	<div class="bs" role="dialog" aria-modal="true" aria-labelledby="bs-name">
		<div class="bs-top">
			<span class="bs-kick font-head"><MadIcon id="glove" /> {STORY_TITLE}</span>
			<ol class="bs-dots" aria-label={T.progress(save.won.length, STORY.length)}>
				{#each STORY as c, j (c.id)}
					<li class:won={save.won.includes(c.id)} class:here={j === i} aria-current={j === i ? 'step' : undefined}></li>
				{/each}
			</ol>
			<button type="button" class="bs-x" aria-label={T.close} onclick={onclose}><MadIcon id="close" /></button>
		</div>

		{#if phase === 'intro'}
			<div class="bs-body">
				<div class="bs-art"><canvas bind:this={canvas} aria-hidden="true"></canvas></div>
				<div class="bs-txt">
					<p class="bs-no font-head">{T.fightNo(i + 1, STORY.length)} · {T.diff[ch.diff]}</p>
					<h2 id="bs-name" class="bs-name font-head">{ch.name}</h2>
					<p class="bs-title">{ch.title}</p>
					<div class="bs-coach">
						<span class="bs-who font-head">{COACH}</span>
						{#if prologue}<p>{STORY_PROLOGUE}</p>{/if}
						{#each ch.intro as line (line)}<p>{line}</p>{/each}
					</div>
					<p class="bs-taunt">“{ch.taunt}”</p>
					<div class="bs-row">
						<button type="button" class="mh-btn primary big" bind:this={main} onclick={fight}>{T.fight}</button>
						<button type="button" class="mh-btn" onclick={onclose}>{T.back}</button>
					</div>
				</div>
			</div>
		{:else if result}
			<div class="bs-body after" class:won={result.won}>
				<div class="bs-txt wide">
					<p class="bs-no font-head">{T.fightNo(i + 1, STORY.length)} · {ch.name}</p>
					<h2 id="bs-name" class="bs-big font-head">{result.won ? (result.perfect ? T.perfect : T.youWin) : T.youLose}</h2>
					{#if result.pay > 0}<p class="bs-pay num">{T.paid(result.pay)}</p>{/if}
					<div class="bs-coach">
						<span class="bs-who font-head">{COACH}</span>
						<p>{result.won ? ch.win : ch.lose}</p>
						{#if result.belt}<p class="bs-belt"><MadIcon id="trophy" /> {STORY_EPILOGUE}</p>{/if}
					</div>
					{#if result.won && !result.first}<p class="bs-small">{T.replay}</p>{/if}
					<div class="bs-row">
						{#if result.won && nextOpen}
							<button type="button" class="mh-btn primary big" bind:this={main} onclick={next}>{T.next(STORY[i + 1].name)}</button>
						{:else if !result.won}
							<button type="button" class="mh-btn primary big" bind:this={main} onclick={again}>{T.again}</button>
						{/if}
						{#if result.won && !nextOpen}
							<button type="button" class="mh-btn primary big" bind:this={main} onclick={onclose}>{T.back}</button>
						{:else}
							<button type="button" class="mh-btn" onclick={onclose}>{T.back}</button>
						{/if}
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	/* the story's cards in the war-film menu skin (madness-ui.css): a dark brick fight club lit from the left */
	.bs {
		position: absolute;
		inset: 0;
		container-type: size;
		display: flex;
		flex-direction: column;
		color: var(--mx-ink, #ece4d0);
		font-family: var(--mx-font);
		background:
			radial-gradient(70% 90% at 12% 18%, rgb(255 150 70 / 0.2), transparent 60%),
			radial-gradient(60% 60% at 50% 100%, rgb(160 40 30 / 0.22), transparent 70%),
			linear-gradient(180deg, #24191a 0%, #160f10 55%, #0b0808 100%);
		overflow: hidden;
	}
	/* letterbox bars, like the fight */
	.bs::before,
	.bs::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 4cqh;
		background: #050404;
		pointer-events: none;
		z-index: 2;
	}
	.bs::before {
		top: 0;
	}
	.bs::after {
		bottom: 0;
	}
	.bs-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 2cqw;
		padding: 5cqh 3cqw 0;
	}
	.bs-kick {
		font-size: max(11px, 3.4cqh);
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: #e2a24c;
	}
	.bs-dots {
		display: flex;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bs-dots li {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: linear-gradient(180deg, #2a2420, #120e0c);
		box-shadow:
			inset 0 1px 2px rgb(0 0 0 / 0.7),
			0 0 0 1px rgb(236 228 208 / 0.18);
	}
	.bs-dots li.won {
		background: radial-gradient(circle at 35% 30%, #fff0b0, #e8b84a 45%, #9a6a1a);
		box-shadow: 0 0 8px rgb(255 180 60 / 0.55);
	}
	.bs-dots li.here {
		box-shadow:
			0 0 0 2px #ffc43c,
			0 0 10px rgb(255 120 24 / 0.6);
	}
	.bs-x {
		margin-left: auto;
		min-width: 44px;
		min-height: 44px;
		border-radius: var(--mx-r, 6px);
		border: 0;
		color: var(--mx-ink, #ece4d0);
		font-size: 18px;
		background: var(--mx-card);
		box-shadow:
			0 0 0 1px var(--mx-line-hi),
			var(--mx-hi);
		cursor: pointer;
		transition: background 0.15s;
	}
	.bs-x:hover {
		background: var(--mx-card-hover);
	}
	.bs-x:active {
		transform: translateY(1px);
	}
	.bs-body {
		position: relative;
		z-index: 1;
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 1.05fr;
		align-items: center;
		gap: 2cqw;
		padding: 0 4cqw 6cqh;
	}
	.bs-body.after {
		grid-template-columns: 1fr;
		justify-items: center;
		text-align: center;
	}
	.bs-art {
		align-self: stretch;
		min-height: 0;
	}
	.bs-art canvas {
		width: 100%;
		height: 100%;
		display: block;
	}
	.bs-txt {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1.3cqh;
		max-height: 100%;
		overflow-y: auto;
	}
	.bs-txt.wide {
		max-width: 62cqw;
		align-items: center;
	}
	.bs-no {
		margin: 0;
		font-size: max(10px, 2.7cqh);
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-dim);
	}
	.bs-name,
	.bs-big {
		margin: 0;
		font-size: max(20px, min(8.5cqh, 4.4cqw));
		line-height: 0.95;
		font-weight: 800;
		letter-spacing: 0.02em;
		background: linear-gradient(180deg, #ffe08a 0%, #ff8a2a 55%, #c8301a 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 2px 0 rgb(0 0 0 / 0.6));
	}
	.bs-big {
		font-size: max(28px, 12cqh);
	}
	.after:not(.won) .bs-big {
		background: linear-gradient(180deg, #e8e0d0 0%, #a8a090 60%, #6a6458 100%);
		-webkit-background-clip: text;
		background-clip: text;
	}
	.bs-title {
		margin: -0.4cqh 0 0;
		font-size: max(11px, 3cqh);
		color: var(--mx-dim);
		font-style: italic;
	}
	.bs-coach {
		position: relative;
		padding: 1.4cqh 1.8cqw;
		border-radius: var(--mx-r, 6px);
		background: var(--mx-well);
		box-shadow:
			inset 0 1px 3px rgb(0 0 0 / 0.55),
			0 0 0 1px var(--mx-line);
		text-align: left;
	}
	.bs-coach p {
		margin: 0;
		font-size: max(11px, 2.9cqh);
		line-height: 1.32;
	}
	.bs-coach p + p {
		margin-top: 0.8cqh;
	}
	.bs-who {
		display: block;
		margin-bottom: 0.6cqh;
		font-size: max(10px, 2.6cqh);
		letter-spacing: 0.24em;
		color: #e2a24c;
	}
	.bs-taunt {
		margin: 0;
		font-size: max(11px, 2.9cqh);
		color: #ff8a6a;
		font-style: italic;
	}
	.bs-pay {
		margin: 0;
		font-size: max(16px, 6cqh);
		font-weight: 800;
		color: var(--mx-lime, #b3bd7e);
		text-shadow: 0 0 14px rgb(180 200 120 / 0.35);
	}
	.bs-belt {
		color: #ffd27a;
	}
	.bs-small {
		margin: 0;
		font-size: max(11px, 3cqh);
		color: var(--mx-faint);
	}
	.bs-row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 0.6cqh;
	}
	.bs-row :global(.mh-btn) {
		min-height: 44px;
	}
	/* phones held sideways: the card gets the room, the picture shrinks */
	@container (max-height: 380px) {
		.bs-body {
			grid-template-columns: 0.8fr 1.2fr;
		}
		.bs-txt {
			gap: 1cqh;
		}
	}
</style>
