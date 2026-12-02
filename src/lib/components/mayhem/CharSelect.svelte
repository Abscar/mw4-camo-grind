<!--
	Choose a character (2026-12-02, the user: "efter man har tryckt på play i main-menyn så vill jag att man ska komma till
	choose a character-sida. Och den ska vara jävligt ball. Epic." → picked ideas 1, 2 and 4, one picked at random per start).
	Each scene is ONE GPT painting with the whole squad in it (ritningar/till-designer/28-choose-character); this file
	only moves a camera + spotlight onto the operator you point at and lays the GPT pieces (placard, stamp, tag, arrows,
	button, holk, smoke) on top. Spots + words: mayhem/charSelect.ts.
	  barrel  around the burning barrel: the holk is passed to whoever you pick, PLAY = a big puff and smoke
	Since 2026-12-02 (user) ONLY the barrel scene runs: the camera only drifts a little toward the pick (the spotlight
	does the pointing) and the holk sits in the picked one's hand (CS_HANDS). The lineup + plane pictures/data are kept
	in charSelect.ts for a comeback; their markup was taken out of here (git history before this has it).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { SQUAD_OPS, type SquadOp } from '#lib/squad-codec.ts';
	import { CS_HANDS, CS_SCENE, CS_SPOTS, CS_TEXT as T, isUnlocked, stepOp } from '#lib/mayhem/charSelect.ts';
	import { ICON } from '#lib/mayhem/uiIcons.ts';
	import { madSound } from '#lib/mayhem/sound.ts';
	import type { ClipName } from '#lib/mayhem/soundMap.ts';
	import { t } from '#lib/i18n/en.ts';
	import barrelUrl from '#lib/assets/mayhem/charselect/eldtunna.webp';
	import arrowLUrl from '#lib/assets/mayhem/charselect/arrow-l.webp';
	import arrowRUrl from '#lib/assets/mayhem/charselect/arrow-r.webp';
	import buttonUrl from '#lib/assets/mayhem/charselect/button.webp';
	import holkUrl from '#lib/assets/mayhem/charselect/holk.webp';
	import smokeUrl from '#lib/assets/mayhem/charselect/smoke.webp';

	let { first = 'abscar', onpick, onback }: { first?: SquadOp; onpick: (op: SquadOp) => void; onback: () => void } = $props();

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
	const scene = CS_SCENE;
	/** how far the camera leans in (it was 1.24 and swung to each one; the user wanted less camera movement) */
	const ZOOM = 1.1;
	/** how much of the way toward the picked one the camera drifts (0 = stays on the fire, 1 = centres on him) */
	const DRIFT = 0.3;

	// svelte-ignore state_referenced_locally
	let op = $state<SquadOp>(isUnlocked(first) ? first : 'abscar');
	/** bumped when PLAY is pressed on a locked one: the button shakes */
	let nope = $state(0);
	let vw = $state(1280);
	let vh = $state(720);
	/** false for the first moment: the camera starts wide on the whole squad, then leans in */
	let close = $state(false);
	let going = $state(false);
	let reduce = $state(false);
	let root: HTMLDivElement | undefined = $state();

	const spot = $derived(CS_SPOTS[scene][op]);
	const hand = $derived(CS_HANDS[op]);
	/** everyone but Abscar is locked for now (CS_UNLOCKED): you can still look and pass him the holk, not play him */
	const locked = $derived(!isUnlocked(op));
	/** left of the fire = right hand: the holk is flipped so its lit end points at the fire */
	const flip = $derived(hand.x < 0.5);
	// the picture covers the window (3:2), the camera = translate + scale on it, kept from showing an edge
	const sw = $derived(Math.max(vw, vh * 1.5));
	const sh = $derived(sw / 1.5);
	const cam = $derived.by(() => {
		if (!close) return { k: 1, x: (vw - sw) / 2, y: (vh - sh) / 2 };
		// PLAY: lean slowly into the smoke, toward the one holding the holk
		const k = going ? ZOOM * 1.1 : ZOOM;
		const d = going ? 0.6 : DRIFT;
		const fx = (0.5 + (spot.x - 0.5) * d) * sw;
		const fy = (0.45 + ((spot.top + spot.foot) / 2 - 0.45) * d) * sh;
		// the small drift, but never so small the picked one is off a narrow (phone) screen: keep him in the middle 60 %
		const px = spot.x * sw * k;
		const keep = Math.min(vw * 0.8 - px, Math.max(vw * 0.2 - px, vw * 0.5 - k * fx));
		const x = Math.min(0, Math.max(vw - k * sw, keep));
		const y = Math.min(0, Math.max(vh - k * sh, vh * 0.5 - k * fy));
		return { k, x, y };
	});
	/** a point of the picture (fractions) on the screen */
	const onScreen = (fx: number, fy: number) => ({ x: cam.x + cam.k * fx * sw, y: cam.y + cam.k * fy * sh });
	const feet = $derived(onScreen(spot.x, spot.foot));
		/** the bottom letterbox bar's height: the name pieces stay above it */
	/** the smoke name under the picked one, half its CSS width (clamp 300 … 560 px, 30vw) kept inside the window */
	const nameHalf = $derived(Math.min(vw / 2, Math.max(150, Math.min(280, vw * 0.15))));
	const nameX = $derived(Math.max(nameHalf, Math.min(vw - nameHalf, feet.x)));
	const bar = $derived(Math.max(64, Math.min(96, vh * 0.11)));

	function sound(c: ClipName) {
		madSound.clip(c);
	}

	function choose(next: SquadOp) {
		if (going || next === op) return;
		op = next;
		sound('rok-puff');
	}
	function step(dir: number) {
		choose(stepOp(op, dir));
	}
	function go() {
		if (going) return;
		if (locked) {
			nope++;
			return;
		}
		going = true;
		sound('rok-storpuff');
		const wait = reduce ? 250 : 1250;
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
		madSound.preload(['rok-puff', 'rok-storpuff', 'rok-tandare']);
		const lean = setTimeout(() => {
			close = true;
			sound('rok-tandare');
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
		<img class="cs-bg" src={barrelUrl} alt="" draggable="false" />
		<!-- the spotlight: dark all round, light on the picked one -->
		<div
			class="cs-spot"
			style:--sx="{spot.x * 100}%"
			style:--sy="{((spot.top + spot.foot) / 2) * 100}%"
			style:--rx="{sw * 0.085}px"
			style:--ry="{(spot.foot - spot.top) * sh * 0.62}px"
		></div>
		<div class="cs-fire" aria-hidden="true"></div>
		<!-- the holk is passed from hand to hand: its grip point sits on the picked one's hand -->
		<div class="cs-holk" class:flip style:left="{hand.x * 100}%" style:top="{hand.y * 100}%" aria-hidden="true">
			<div class="cs-holk-in">
				<img src={holkUrl} alt="" draggable="false" />
				{#key op}<img class="cs-puff" src={smokeUrl} alt="" draggable="false" />{/key}
			</div>
		</div>
		{#each SQUAD_OPS as o (o)}
			{@const p = CS_SPOTS[scene][o]}
			<button
				type="button"
				class="cs-hit"
				class:on={o === op}
				style:left="{(p.x - 0.05) * 100}%"
				style:top="{p.top * 100}%"
				style:height="{(p.foot - p.top) * 100}%"
				aria-label={isUnlocked(o) ? NAMES[o] : `${NAMES[o]} (${T.locked})`}
				aria-pressed={o === op}
				onpointermove={(e) => hover(e, o)}
				onclick={() => tap(o)}
			></button>
		{/each}
	</div>

	<div class="cs-grade" aria-hidden="true"></div>

	<!-- the name in smoke above the bottom bar, under the picked one -->
	<div class="cs-name-wrap" aria-live="polite">
		{#key op}
			<div class="cs-smoke-name" style:left="{nameX}px" style:top="{vh - bar - 14}px">
				<img src={smokeUrl} alt="" draggable="false" />
				<div class="cs-name-txt">
					<strong>{NAMES[op]}</strong>
					{#if locked}<span class="cs-locked"><img src={ICON.lock} alt="" draggable="false" />{T.locked}</span>{/if}
				</div>
			</div>
		{/key}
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
		{#key nope}
			<button type="button" class="cs-play" class:locked class:nope={nope > 0} onclick={go} disabled={going} aria-disabled={locked}>
				<img src={buttonUrl} alt="" draggable="false" />
				<span>{#if locked}<img class="cs-play-lock" src={ICON.lock} alt="" draggable="false" />{T.locked}{:else}{T.play}{/if}</span>
			</button>
		{/key}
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
	/* switching operator: a slow, small drift (the user wanted less camera movement) */
	.close .cs-cam {
		transition-duration: 1.3s;
		transition-timing-function: cubic-bezier(0.25, 0.6, 0.3, 1);
	}
	.cs-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		pointer-events: none;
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
	/* the GPT holk (451 × 241): lit end bottom left, twisted tip top right; held at ~68 % / 30 % of it */
	.cs-holk {
		position: absolute;
		width: 3.6%;
		height: 0;
		transition:
			left 0.6s cubic-bezier(0.4, 0.1, 0.3, 1),
			top 0.6s cubic-bezier(0.4, 0.1, 0.3, 1);
		pointer-events: none;
		filter: drop-shadow(0 0 8px rgb(255 120 30 / 0.85));
		animation: cs-ember 1.6s ease-in-out infinite;
	}
	@keyframes cs-ember {
		50% {
			filter: drop-shadow(0 0 16px rgb(255 140 40 / 1)) brightness(1.15);
		}
	}
	.cs-holk-in {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		transform: translate(-68%, -30%) rotate(-8deg);
		transform-origin: 68% 30%;
		transition: transform 0.6s cubic-bezier(0.4, 0.1, 0.3, 1);
	}
	/* left of the fire it's in the right hand: mirrored, lit end toward the fire */
	.flip .cs-holk-in {
		transform: translate(-68%, -30%) scaleX(-1) rotate(-8deg);
	}
	.cs-holk-in > img:first-child {
		width: 100%;
		display: block;
	}
	.cs-puff {
		position: absolute;
		left: -60%;
		bottom: 40%;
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

	/* grain + vignette over everything (STILGUIDE: letterbox, grain) */
	.cs-grade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse 110% 90% at 50% 50%, transparent 60%, rgb(0 0 0 / 0.55) 100%);
	}

	/* ---------- the name pieces ---------- */
	.cs-smoke-name {
		position: absolute;
		transform: translateX(-50%);
		transition:
			left 0.6s cubic-bezier(0.3, 0.9, 0.3, 1),
			top 0.6s cubic-bezier(0.3, 0.9, 0.3, 1);
		pointer-events: none;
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
	.cs-name-txt {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.cs-locked {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 700 clamp(11px, 0.9vw, 15px) / 1 Bahnschrift, sans-serif;
		letter-spacing: 0.32em;
		text-transform: uppercase;
		color: #d8c9b0;
		text-shadow: 0 2px 4px rgb(0 0 0 / 0.85);
		animation: cs-condense 1.1s ease-out both;
	}
	.cs-smoke-name .cs-locked img {
		opacity: 1;
		animation: none;
		width: 1.5em;
		height: 1.5em;
		object-fit: contain;
		filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.8));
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
	/* a locked operator: PLAY goes dull and says Locked, a press shakes it */
	.cs-play.locked {
		cursor: not-allowed;
		filter: grayscale(0.85) brightness(0.7);
	}
	.cs-play.locked span {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: #cfc6b6;
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.8);
	}
	.cs-play .cs-play-lock {
		width: 1.2em;
		height: 1.2em;
		object-fit: contain;
		display: inline-block;
	}
	.cs-play.locked.nope {
		animation: cs-nope 0.38s ease-out;
	}
	@keyframes cs-nope {
		20%,
		60% {
			translate: -6px 0;
		}
		40%,
		80% {
			translate: 6px 0;
		}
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
	.cs-play.locked:hover,
	.cs-play.locked:focus-visible {
		transform: none;
		filter: grayscale(0.85) brightness(0.8);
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
	.cs-barrel.going .cs-out {
		background: radial-gradient(circle at 50% 55%, #d9d4cc, #6d6a66);
		animation-delay: 0.2s;
	}
	@keyframes cs-out {
		to {
			opacity: 1;
		}
	}
	/* no motion: no camera glide, no flicker */
	.reduce .cs-cam,
	.reduce .cs-spot,
	.reduce .cs-holk,
	.reduce .cs-holk-in,
	.reduce .cs-smoke-name {
		transition: none;
	}
	.reduce .cs-fire {
		animation: none;
	}

	@media (max-width: 760px) {
		.cs-smoke-name strong {
			font-size: 21px;
			letter-spacing: 0.06em;
			white-space: nowrap;
		}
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
