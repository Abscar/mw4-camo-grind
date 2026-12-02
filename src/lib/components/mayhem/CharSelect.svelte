<!--
	Choose a character (2026-12-02, the user: "efter man har tryckt på play i main-menyn så vill jag att man ska komma till
	choose a character-sida. Och den ska vara jävligt ball. Epic." → picked ideas 1, 2 and 4, one picked at random per start).
	Each scene is ONE GPT painting with the whole squad in it (ritningar/till-designer/28-choose-character); this file
	only moves a camera + spotlight onto the operator you point at and lays the GPT pieces (placard, stamp, tag, arrows,
	button, holk, smoke) on top. Spots + words: mayhem/charSelect.ts.
	  lineup  police lineup: a flash on every change, a placard under the feet, PLAY slams RELEASED on it
	  plane   cargo hold in red light: a jumper tag, PLAY opens the ramp (the green twin picture) and you go
	  barrel  around the burning barrel: the holk is passed to whoever you pick, PLAY = a big puff and smoke
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { SQUAD_OPS, type SquadOp } from '#lib/squad-codec.ts';
	import { CS_SPOTS, CS_TEXT as T, nextScene, stepOp, type CsScene } from '#lib/mayhem/charSelect.ts';
	import { madSound } from '#lib/mayhem/sound.ts';
	import type { ClipName } from '#lib/mayhem/soundMap.ts';
	import { t } from '#lib/i18n/en.ts';
	import lineupUrl from '#lib/assets/mayhem/charselect/uppstallning.webp';
	import planeUrl from '#lib/assets/mayhem/charselect/lastrum.webp';
	import planeGoUrl from '#lib/assets/mayhem/charselect/lastrum-gron.webp';
	import barrelUrl from '#lib/assets/mayhem/charselect/eldtunna.webp';
	import placardUrl from '#lib/assets/mayhem/charselect/placard.webp';
	import stampUrl from '#lib/assets/mayhem/charselect/stamp.webp';
	import tagUrl from '#lib/assets/mayhem/charselect/tag.webp';
	import arrowLUrl from '#lib/assets/mayhem/charselect/arrow-l.webp';
	import arrowRUrl from '#lib/assets/mayhem/charselect/arrow-r.webp';
	import buttonUrl from '#lib/assets/mayhem/charselect/button.webp';
	import holkUrl from '#lib/assets/mayhem/charselect/holk.webp';
	import smokeUrl from '#lib/assets/mayhem/charselect/smoke.webp';

	let { first = 'abscar', onpick, onback }: { first?: SquadOp; onpick: (op: SquadOp) => void; onback: () => void } = $props();

	const SCENE_KEY = 'mw4-camo-grind:madness-cs-scene';
	const NAMES: Record<SquadOp, string> = {
		abscar: t.operator.callsign,
		phillestar: t.operator.mate,
		lars: t.operator.lars,
		jeeven: t.operator.jeeven,
		ingman: t.operator.ingman,
		aw: t.operator.aw,
		joker: t.operator.joker,
		meili: t.operator.meili
	};
	const BG: Record<CsScene, string> = { lineup: lineupUrl, plane: planeUrl, barrel: barrelUrl };
	/** how far the camera leans in on the picked one */
	const ZOOM: Record<CsScene, number> = { lineup: 1.18, plane: 1.2, barrel: 1.24 };

	// a new scene each start, never the same twice in a row (remembered per device)
	const scene: CsScene = (() => {
		let last: string | null = null;
		try {
			last = localStorage.getItem(SCENE_KEY);
		} catch {
			/* private mode */
		}
		const s = nextScene(last);
		try {
			localStorage.setItem(SCENE_KEY, s);
		} catch {
			/* fine */
		}
		return s;
	})();

	// svelte-ignore state_referenced_locally
	let op = $state<SquadOp>(first);
	let vw = $state(1280);
	let vh = $state(720);
	/** false for the first moment: the camera starts wide on the whole squad, then leans in */
	let close = $state(false);
	let going = $state(false);
	let flashN = $state(0);
	let reduce = $state(false);
	let root: HTMLDivElement | undefined = $state();

	const spot = $derived(CS_SPOTS[scene][op]);
	const n = $derived(SQUAD_OPS.indexOf(op) + 1);
	// the picture covers the window (3:2), the camera = translate + scale on it, kept from showing an edge
	const sw = $derived(Math.max(vw, vh * 1.5));
	const sh = $derived(sw / 1.5);
	const cam = $derived.by(() => {
		if (!close) return { k: 1, x: (vw - sw) / 2, y: (vh - sh) / 2 };
		// PLAY: the plane rushes to the open ramp, the barrel leans slowly into the smoke
		const k = !going ? ZOOM[scene] : scene === 'plane' ? ZOOM.plane * 1.25 : scene === 'barrel' ? ZOOM.barrel * 1.12 : ZOOM[scene];
		const fx = (going && scene === 'plane' ? 0.93 : spot.x) * sw;
		const fy = ((spot.top + spot.foot) / 2) * sh;
		const x = Math.min(0, Math.max(vw - k * sw, vw * 0.5 - k * fx));
		const y = Math.min(0, Math.max(vh - k * sh, vh * 0.5 - k * fy));
		return { k, x, y };
	});
	/** a point of the picture (fractions) on the screen */
	const onScreen = (fx: number, fy: number) => ({ x: cam.x + cam.k * fx * sw, y: cam.y + cam.k * fy * sh });
	const feet = $derived(onScreen(spot.x, spot.foot));
		/** the bottom letterbox bar's height: the name pieces stay above it */
	const bar = $derived(Math.max(64, Math.min(96, vh * 0.11)));
	/** the placard / tag: as wide as the CSS clamp, its height from the GPT piece (285 × 161, 302 × 158) */
	const plateW = $derived(Math.max(240, Math.min(380, vw * 0.21)));
	/** the plate under the picked one, kept inside the window sideways */
	const plateX = $derived(Math.max(plateW / 2 + 10, Math.min(vw - plateW / 2 - 10, feet.x)));
	const plateTop = (h: number, gap: number) => Math.max(bar + 8, Math.min(feet.y + gap, vh - bar - 12 - plateW * h));

	function sound(c: ClipName) {
		madSound.clip(c);
	}

	function choose(next: SquadOp) {
		if (going || next === op) return;
		op = next;
		flashN++;
		sound(scene === 'barrel' ? 'rok-puff' : 'customize-byt');
	}
	function step(dir: number) {
		choose(stepOp(op, dir));
	}
	function go() {
		if (going) return;
		going = true;
		sound(scene === 'plane' ? 'squad-flyg' : scene === 'barrel' ? 'rok-storpuff' : 'customize-spara');
		const wait = reduce ? 250 : scene === 'plane' ? 1500 : 1250;
		setTimeout(() => onpick(op), wait);
	}
	/** the mouse picks whoever it really moves over (not someone the gliding camera slides under a still pointer) */
	function hover(e: PointerEvent, o: SquadOp) {
		if (e.pointerType !== 'mouse' || !close || o === op || (e.movementX === 0 && e.movementY === 0)) return;
		choose(o);
	}
	/** a click on someone: the first one picks him, a click on the one already picked plays */
	function tap(o: SquadOp) {
		if (o === op && close) go();
		else choose(o);
	}

	function onkey(e: KeyboardEvent) {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return;
		// Enter / Space on one of the buttons = that button
		if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLButtonElement && e.target.closest('.cs-top, .cs-bottom')) return;
		const k = e.key.toLowerCase();
		if (k === 'arrowleft' || k === 'a') step(-1);
		else if (k === 'arrowright' || k === 'd') step(1);
		else if (k === 'enter' || k === ' ') go();
		else if (k === 'escape' || k === 'backspace') {
			if (!going) onback();
		} else return;
		e.preventDefault();
		e.stopPropagation();
	}

	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const size = () => {
			vw = window.innerWidth;
			vh = window.innerHeight;
		};
		size();
		window.addEventListener('resize', size);
		// the PLAY click that opened this is the gesture that lets sound start
		madSound.unlock();
		madSound.preload(['customize-byt', 'customize-spara', 'squad-flyg', 'rok-puff', 'rok-storpuff', 'rok-tandare']);
		const lean = setTimeout(() => {
			close = true;
			if (scene === 'barrel') sound('rok-tandare');
		}, reduce ? 0 : 650);
		root?.focus();
		// keys work wherever the focus is (the title page under it has its own Enter = PLAY, stopped here)
		window.addEventListener('keydown', onkey, true);
		return () => {
			clearTimeout(lean);
			window.removeEventListener('resize', size);
			window.removeEventListener('keydown', onkey, true);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class="cs cs-{scene}"
	class:close
	class:going
	class:reduce
	bind:this={root}
	tabindex="0"
	role="dialog"
	aria-modal="true"
	aria-label={T.title}
	style:--bar="{bar}px"
>
	<div class="cs-cam" style:width="{sw}px" style:height="{sh}px" style:transform="translate({cam.x}px, {cam.y}px) scale({cam.k})">
		<img class="cs-bg" src={BG[scene]} alt="" draggable="false" />
		{#if scene === 'plane'}<img class="cs-bg cs-green" src={planeGoUrl} alt="" draggable="false" />{/if}
		<!-- the spotlight: dark all round, light on the picked one -->
		<div
			class="cs-spot"
			style:--sx="{spot.x * 100}%"
			style:--sy="{((spot.top + spot.foot) / 2) * 100}%"
			style:--rx="{sw * 0.085}px"
			style:--ry="{(spot.foot - spot.top) * sh * 0.62}px"
		></div>
		{#if scene === 'barrel'}
			<div class="cs-fire" aria-hidden="true"></div>
			<!-- the holk travels to whoever holds it -->
			<div class="cs-holk" style:left="{(spot.x + 0.028) * 100}%" style:top="{(spot.top + (spot.foot - spot.top) * 0.5) * 100}%" aria-hidden="true">
				<img src={holkUrl} alt="" draggable="false" />
				{#key op}<img class="cs-puff" src={smokeUrl} alt="" draggable="false" />{/key}
			</div>
		{/if}
		{#each SQUAD_OPS as o (o)}
			{@const p = CS_SPOTS[scene][o]}
			<button
				type="button"
				class="cs-hit"
				class:on={o === op}
				style:left="{(p.x - 0.05) * 100}%"
				style:top="{p.top * 100}%"
				style:height="{(p.foot - p.top) * 100}%"
				aria-label={NAMES[o]}
				aria-pressed={o === op}
				onpointermove={(e) => hover(e, o)}
				onclick={() => tap(o)}
			></button>
		{/each}
	</div>

	{#key flashN}{#if scene === 'lineup' && flashN > 0 && !reduce}<div class="cs-flash" aria-hidden="true"></div>{/if}{/key}
	<div class="cs-grade" aria-hidden="true"></div>

	<!-- the name, a different piece per scene, under the picked one's feet (the barrel: in smoke above the bottom bar) -->
	<div class="cs-name-wrap" aria-live="polite">
		{#if scene === 'lineup'}
			<div class="cs-placard" style:left="{plateX}px" style:top="{plateTop(0.565, 8)}px">
				<img class="cs-plate" src={placardUrl} alt="" draggable="false" />
				<div class="cs-plate-txt">
					<strong>{NAMES[op]}</strong>
					<span>{T.charge[op]}</span>
				</div>
				{#if going}<img class="cs-stamp" src={stampUrl} alt={T.released} draggable="false" />{/if}
			</div>
		{:else if scene === 'plane'}
			<div class="cs-tag" style:left="{plateX}px" style:top="{plateTop(0.523, -4)}px">
				<img class="cs-plate" src={tagUrl} alt="" draggable="false" />
				<div class="cs-plate-txt">
					<span>{T.jumper(n, SQUAD_OPS.length)}</span>
					<strong>{NAMES[op]}</strong>
				</div>
			</div>
		{:else}
			{#key op}
				<div class="cs-smoke-name" style:left="{Math.max(vw * 0.2, Math.min(vw * 0.8, feet.x))}px" style:top="{vh - bar - 14}px">
					<img src={smokeUrl} alt="" draggable="false" />
					<strong>{NAMES[op]}</strong>
				</div>
			{/key}
		{/if}
	</div>

	<header class="cs-top">
		<button type="button" class="cs-back" onclick={() => !going && onback()}>
			<img src={buttonUrl} alt="" draggable="false" />
			<span>‹ {T.back}</span>
		</button>
		<div class="cs-title">
			<h2>{T.title}</h2>
			<p>{T.scene[scene]}</p>
		</div>
	</header>

	<footer class="cs-bottom">
		<button type="button" class="cs-arrow" onclick={() => step(-1)} aria-label="Previous operator">
			<img src={arrowLUrl} alt="" draggable="false" />
		</button>
		<button type="button" class="cs-play" onclick={go} disabled={going}>
			<img src={buttonUrl} alt="" draggable="false" />
			<span>{T.play}</span>
		</button>
		<button type="button" class="cs-arrow" onclick={() => step(1)} aria-label="Next operator">
			<img src={arrowRUrl} alt="" draggable="false" />
		</button>
		<p class="cs-keys" aria-hidden="true">{T.keys}</p>
	</footer>

	<div class="cs-out" aria-hidden="true"></div>
</div>

<style>
	@property --sx {
		syntax: '<percentage>';
		inherits: false;
		initial-value: 50%;
	}
	@property --sy {
		syntax: '<percentage>';
		inherits: false;
		initial-value: 50%;
	}
	.cs {
		position: fixed;
		inset: 0;
		z-index: 10;
		overflow: hidden;
		background: #050505;
		color: #f1e9d8;
		user-select: none;
		outline: none;
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif;
		animation: cs-in 0.7s ease-out both;
	}
	@keyframes cs-in {
		from {
			filter: brightness(0);
		}
	}

	/* ---------- the painting + camera ---------- */
	.cs-cam {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
		transition: transform 1.1s cubic-bezier(0.22, 0.8, 0.2, 1);
		will-change: transform;
	}
	.close .cs-cam {
		transition-duration: 0.75s;
	}
	.cs-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		pointer-events: none;
	}
	.cs-green {
		opacity: 0;
		transition: opacity 0.35s ease-in;
	}
	.going .cs-green {
		opacity: 1;
	}
	.cs-spot {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse var(--rx) var(--ry) at var(--sx) var(--sy), transparent 0%, transparent 55%, rgb(0 0 0 / 0.74) 100%);
		opacity: 0;
		transition:
			--sx 0.6s cubic-bezier(0.3, 0.9, 0.3, 1),
			--sy 0.6s cubic-bezier(0.3, 0.9, 0.3, 1),
			opacity 0.8s;
	}
	.close .cs-spot {
		opacity: 1;
	}
	.going .cs-spot {
		opacity: 0;
	}
	.cs-hit {
		position: absolute;
		width: 10%;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.cs-hit:focus-visible {
		outline: 2px solid rgb(255 214 140 / 0.7);
		outline-offset: -6px;
		border-radius: 18px;
	}

	/* the barrel: the fire breathes, the holk follows the pick */
	.cs-fire {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse 30% 40% at 49% 62%, rgb(255 140 40 / 0.22), transparent 70%);
		mix-blend-mode: screen;
		animation: cs-flicker 2.3s steps(9) infinite;
	}
	@keyframes cs-flicker {
		0%,
		100% {
			opacity: 0.75;
		}
		30% {
			opacity: 1;
		}
		55% {
			opacity: 0.6;
		}
		80% {
			opacity: 0.95;
		}
	}
	.cs-holk {
		position: absolute;
		width: 5.4%;
		transform: translate(-50%, -50%);
		transition:
			left 0.55s cubic-bezier(0.4, 0.1, 0.3, 1),
			top 0.55s cubic-bezier(0.4, 0.1, 0.3, 1);
		pointer-events: none;
		filter: drop-shadow(0 0 8px rgb(255 120 30 / 0.85));
		animation: cs-ember 1.6s ease-in-out infinite;
	}
	@keyframes cs-ember {
		50% {
			filter: drop-shadow(0 0 16px rgb(255 140 40 / 1)) brightness(1.15);
		}
	}
	.cs-holk > img:first-child {
		width: 100%;
		display: block;
	}
	.cs-puff {
		position: absolute;
		left: 20%;
		bottom: 60%;
		width: 260%;
		opacity: 0;
		animation: cs-puff 2.4s ease-out 0.4s both;
	}
	@keyframes cs-puff {
		0% {
			opacity: 0;
			transform: translate(-30%, 20%) scale(0.3);
		}
		25% {
			opacity: 0.55;
		}
		100% {
			opacity: 0;
			transform: translate(-30%, -140%) scale(1.3);
		}
	}

	/* the lineup's camera flash */
	.cs-flash {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(circle at 50% 45%, rgb(255 255 255 / 0.85), rgb(220 240 255 / 0.25) 70%);
		animation: cs-flash 0.32s ease-out both;
	}
	@keyframes cs-flash {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	/* grain + vignette over everything (STILGUIDE: letterbox, grain) */
	.cs-grade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse 110% 90% at 50% 50%, transparent 60%, rgb(0 0 0 / 0.55) 100%);
	}
	.cs-plane .cs-grade {
		animation: cs-redpulse 3.2s ease-in-out infinite;
	}
	@keyframes cs-redpulse {
		50% {
			background-color: rgb(120 0 0 / 0.1);
		}
	}

	/* ---------- the name pieces ---------- */
	.cs-placard,
	.cs-tag,
	.cs-smoke-name {
		position: absolute;
		transform: translateX(-50%);
		transition:
			left 0.6s cubic-bezier(0.3, 0.9, 0.3, 1),
			top 0.6s cubic-bezier(0.3, 0.9, 0.3, 1);
		pointer-events: none;
	}
	.cs-placard {
		width: clamp(240px, 21vw, 380px);
		filter: drop-shadow(0 12px 18px rgb(0 0 0 / 0.75));
		opacity: 0;
		animation: cs-up 0.5s 0.7s ease-out both;
	}
	.cs-tag {
		width: clamp(240px, 21vw, 380px);
		filter: drop-shadow(0 12px 18px rgb(0 0 0 / 0.75));
		opacity: 0;
		animation: cs-up 0.5s 0.7s ease-out both;
	}
	@keyframes cs-up {
		from {
			opacity: 0;
			translate: 0 14px;
		}
		to {
			opacity: 1;
			translate: 0 0;
		}
	}
	.cs-plate {
		display: block;
		width: 100%;
	}
	.cs-plate-txt {
		position: absolute;
		inset: 12% 9%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35em;
		text-align: center;
	}
	.cs-placard .cs-plate-txt strong {
		/* white plastic letters on the felt board */
		font: 700 clamp(16px, 1.55vw, 27px) / 1 'Courier New', Consolas, monospace;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #f4f1ea;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.8);
	}
	.cs-placard .cs-plate-txt span {
		font: 600 clamp(9px, 0.72vw, 13px) / 1.25 'Courier New', Consolas, monospace;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #d9d4c8;
	}
	.cs-tag .cs-plate-txt {
		inset: 12% 8% 12% 18%;
	}
	.cs-tag .cs-plate-txt span {
		font: 700 clamp(9px, 0.75vw, 13px) / 1 Bahnschrift, 'Arial Narrow', sans-serif;
		letter-spacing: 0.2em;
		color: #f2c94c;
	}
	.cs-tag .cs-plate-txt strong {
		/* stencilled */
		font: 800 clamp(16px, 1.5vw, 26px) / 1 Impact, 'Arial Black', sans-serif;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #e8e2cf;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.55);
	}
	.cs-stamp {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 108%;
		translate: -50% -50%;
		animation: cs-stamp 0.32s cubic-bezier(0.5, 0, 0.9, 1.4) both;
	}
	@keyframes cs-stamp {
		from {
			opacity: 0;
			transform: scale(2.6) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(-6deg);
		}
	}
	.cs-smoke-name {
		width: clamp(300px, 30vw, 560px);
		transform: translate(-50%, -100%);
		display: grid;
		place-items: center;
	}
	.cs-smoke-name > * {
		grid-area: 1 / 1;
	}
	/* the GPT smoke was cut from magenta: grey it fully so no pink stays in the wisps */
	.cs-smoke-name img,
	.cs-puff {
		filter: grayscale(1) brightness(1.08);
	}
	.cs-smoke-name img {
		width: 100%;
		opacity: 0.7;
		animation: cs-smoke 1.4s ease-out both;
	}
	.cs-smoke-name strong {
		font: 800 clamp(24px, 2.6vw, 46px) / 1 Bahnschrift, Impact, sans-serif;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #fff4e2;
		text-shadow:
			0 0 18px rgb(255 160 60 / 0.55),
			0 2px 4px rgb(0 0 0 / 0.8);
		animation: cs-condense 1.1s ease-out both;
	}
	@keyframes cs-smoke {
		from {
			opacity: 0;
			transform: scale(0.6) translateY(30px);
		}
	}
	@keyframes cs-condense {
		from {
			opacity: 0;
			filter: blur(14px);
			letter-spacing: 0.5em;
		}
	}
	.going .cs-smoke-name strong {
		animation: cs-evap 1s ease-in both;
	}
	@keyframes cs-evap {
		to {
			opacity: 0;
			filter: blur(18px);
			transform: translateY(-40px) scale(1.2);
		}
	}

	/* ---------- the letterbox bars: title on top, controls below ---------- */
	.cs-top,
	.cs-bottom {
		position: absolute;
		left: 0;
		right: 0;
		height: var(--bar);
		display: flex;
		align-items: center;
		background: linear-gradient(180deg, #050505, #0b0a09);
		box-shadow: 0 0 40px rgb(0 0 0 / 0.8);
	}
	.cs-top {
		top: 0;
		padding: 0 clamp(14px, 3vw, 48px);
		animation: cs-bar-top 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.cs-bottom {
		bottom: 0;
		justify-content: center;
		gap: clamp(10px, 1.6vw, 24px);
		animation: cs-bar-bot 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	@keyframes cs-bar-top {
		from {
			translate: 0 -100%;
		}
	}
	@keyframes cs-bar-bot {
		from {
			translate: 0 100%;
		}
	}
	.cs-title {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		text-align: center;
		pointer-events: none;
	}
	.cs-title h2 {
		margin: 0;
		font: 800 clamp(18px, 2.1vw, 34px) / 1 Bahnschrift, Impact, sans-serif;
		letter-spacing: 0.24em;
		text-transform: uppercase;
		color: #f3ead6;
		text-shadow: 0 0 22px rgb(255 120 30 / 0.35);
	}
	.cs-title p {
		margin: 6px 0 0;
		font: 600 clamp(10px, 0.8vw, 13px) / 1 Bahnschrift, sans-serif;
		letter-spacing: 0.4em;
		text-transform: uppercase;
		color: #c79a4c;
	}
	.cs-keys {
		position: absolute;
		right: clamp(14px, 3vw, 48px);
		margin: 0;
		font: 600 11px / 1 Bahnschrift, sans-serif;
		letter-spacing: 0.18em;
		color: rgb(230 220 200 / 0.5);
	}
	.cs-back,
	.cs-play,
	.cs-arrow {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		color: #fff1dc;
		transition:
			transform 0.15s cubic-bezier(0.3, 1.5, 0.5, 1),
			filter 0.15s;
		-webkit-tap-highlight-color: transparent;
	}
	.cs-back > *,
	.cs-play > * {
		grid-area: 1 / 1;
	}
	.cs-back img,
	.cs-play img,
	.cs-arrow img {
		display: block;
		width: 100%;
		pointer-events: none;
	}
	.cs-back {
		width: clamp(110px, 9vw, 150px);
		min-height: 44px;
	}
	.cs-back span {
		font: 700 clamp(12px, 0.9vw, 15px) / 1 Bahnschrift, sans-serif;
		letter-spacing: 0.18em;
		text-transform: uppercase;
	}
	.cs-play {
		width: clamp(190px, 15vw, 260px);
		min-height: 44px;
	}
	.cs-play span {
		font: 800 clamp(17px, 1.4vw, 24px) / 1 Bahnschrift, Impact, sans-serif;
		letter-spacing: 0.3em;
		text-transform: uppercase;
		text-shadow: 0 0 14px rgb(255 140 40 / 0.7);
	}
	.cs-arrow {
		width: clamp(46px, 3.6vw, 60px);
	}
	.cs-back:hover,
	.cs-play:hover,
	.cs-arrow:hover,
	.cs-back:focus-visible,
	.cs-play:focus-visible,
	.cs-arrow:focus-visible {
		transform: scale(1.06);
		filter: brightness(1.18) drop-shadow(0 0 10px rgb(255 140 40 / 0.45));
		outline: none;
	}
	.cs-back:active,
	.cs-play:active,
	.cs-arrow:active {
		transform: scale(0.96);
	}

	/* ---------- PLAY: each scene leaves its own way ---------- */
	.cs-out {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: #000;
		opacity: 0;
	}
	.going .cs-out {
		animation: cs-out 1.25s ease-in both;
	}
	.cs-lineup.going .cs-out {
		animation-delay: 0.45s;
		animation-duration: 0.8s;
	}
	.cs-plane.going .cs-out {
		background: #e8fff0;
		animation-delay: 0.6s;
		animation-duration: 0.9s;
	}
	.cs-barrel.going .cs-out {
		background: radial-gradient(circle at 50% 55%, #d9d4cc, #6d6a66);
		animation-delay: 0.2s;
	}
	@keyframes cs-out {
		to {
			opacity: 1;
		}
	}
	.cs-plane.going .cs-cam {
		transition-duration: 1.4s;
		transition-timing-function: cubic-bezier(0.6, 0, 0.9, 0.6);
	}
	.cs-plane.going {
		animation: cs-shake 0.12s linear infinite;
	}
	@keyframes cs-shake {
		50% {
			translate: 1px -1px;
		}
	}

	/* no motion: no camera glide, no flicker */
	.reduce .cs-cam,
	.reduce .cs-spot,
	.reduce .cs-holk,
	.reduce .cs-placard,
	.reduce .cs-tag,
	.reduce .cs-smoke-name {
		transition: none;
	}
	.reduce .cs-fire,
	.reduce.cs-plane .cs-grade,
	.reduce.going {
		animation: none;
	}

	@media (max-width: 760px) {
		.cs-keys {
			display: none;
		}
		.cs-title p {
			display: none;
		}
		.cs-title {
			left: auto;
			right: 14px;
			transform: none;
			text-align: right;
		}
		.cs-title h2 {
			font-size: 15px;
			letter-spacing: 0.14em;
		}
	}
</style>
