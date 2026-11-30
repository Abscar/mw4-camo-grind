<!--
	The desktop game file (2026-11-30, the user: "separated from the site, just a game on my computer"): built with
	`npm run build:game` (vite.config.ts `--mode game`), the root layout shows only this instead of the site.
	Title screen (2026-11-30, the user: "a title screen for Abscars Madness (the desktop one) … KAOS!", the picture
	made by the user in GPT from our prompt, "kör på denna så som den är"): assets/mayhem/title.webp (1672 × 941) with
	our own moving parts on top: smoke curling from the holk, pulsing red eyes + lens streak, flickering ember,
	glowing nuke, rising embers, a slow drift + mouse parallax, then the burning title and the menu on the dark left.
	PLAY (or Enter) opens the game full screen; closing the game lands back here. The game's code starts loading as
	soon as the title shows, so PLAY is instant.
-->
<script lang="ts">
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { setGameMode } from '#lib/gameMode.svelte.ts';
	import type { Component } from 'svelte';
	import picture from '#lib/assets/mayhem/title.webp';

	type GameProps = { active: boolean; onclose: () => void };
	let Game = $state<Component<GameProps> | null>(null);
	let failed = $state(false);
	let loading: Promise<void> | null = null;
	function load() {
		loading ??= import('./MayhemPage.svelte').then(
			(m) => {
				Game = m.default as Component<GameProps>;
			},
			() => {
				loading = null;
				failed = true;
			}
		);
		return loading;
	}

	let open = $state(false);
	let playBtn: HTMLButtonElement | undefined = $state();
	let full = $state(false);

	function toBody(node: HTMLElement) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}

	function goFull() {
		const el = document.documentElement;
		if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
	}
	function play() {
		failed = false;
		void load();
		open = true;
		goFull();
	}
	function close() {
		open = false;
		// back on the title the window stays full screen (the desktop game), the menu has its own switch
		requestAnimationFrame(() => playBtn?.focus());
	}
	function toggleFull() {
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
		else goFull();
	}

	/* Starts full screen (the user, 2026-11-30: "att spelet startar fullscreen varje gång"). The desktop shortcut passes
	   --start-fullscreen, but Edge ignores that when it is already running, and a page may only go full screen after a
	   click or key press: so the first click / key on the title does it (once; the Full screen button still turns it off).
	   Tested 2026-11-30 in a real Edge app window: cold start = full at once; Edge already open = full on the first click. */
	let autoFull = true;
	function firstTouch(e: Event) {
		if (!autoFull || open) return;
		if (e instanceof KeyboardEvent && (e.key === 'Escape' || e.key === 'F11')) return;
		autoFull = false;
		// the menu buttons do their own thing (PLAY goes full itself; jumping to full screen under Rage quit made it miss)
		if (e.target instanceof Element && e.target.closest('button')) return;
		goFull();
	}

	/* Rage quit (the user, 2026-11-30): a short red slam, then the window closes. Saves are already written as you play.
	   window.close() works in the desktop shortcut's app window; anywhere it can't, a hint says how instead. */
	let raging = $state(false);
	let quitHint = $state(false);
	function rageQuit() {
		if (raging) return;
		raging = true;
		setTimeout(() => {
			window.close();
			setTimeout(() => {
				raging = false;
				quitHint = true;
			}, 400);
		}, 650);
	}

	$effect(() => {
		// fetch the game while the intro plays, so PLAY opens it at once
		const t = setTimeout(() => void load(), 900);
		const fs = () => (full = !!document.fullscreenElement);
		fs();
		document.addEventListener('fullscreenchange', fs);
		// Operation Holk's finale closes the game (holkQuestRun.svelte.ts)
		const shut = () => {
			if (open) close();
		};
		window.addEventListener('mw4:madness-close', shut);
		return () => {
			clearTimeout(t);
			document.removeEventListener('fullscreenchange', fs);
			window.removeEventListener('mw4:madness-close', shut);
		};
	});
	$effect(() => {
		if (!open) return;
		setGameMode(true);
		return () => setGameMode(false);
	});

	/* Enter / Space anywhere on the title = PLAY (the buttons handle their own keys) */
	function onKey(e: KeyboardEvent) {
		if (open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
		if (e.target instanceof HTMLButtonElement) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			play();
		}
	}

	/* mouse parallax: the picture leans away from the pointer, the smoke and embers a bit more */
	let mx = $state(0);
	let my = $state(0);
	function onMove(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		mx = (e.clientX / innerWidth - 0.5) * 2;
		my = (e.clientY / innerHeight - 0.5) * 2;
	}

	/* where things are in the picture, in % of its width / height (measured on the 1672 × 941 file) */
	const EYES = [
		{ x: 75.25, y: 26.1 },
		{ x: 78.85, y: 26.1 }
	];
	const EMBER = { x: 86.05, y: 36.75 };
	const NUKE = { x: 28.8, y: 58 };

	/* seeded decoration so every start looks the same */
	const WISPS = Array.from({ length: 9 }, (_, i) => ({
		d: -i * 1.15,
		t: 9 + ((i * 7) % 5),
		s: 2.2 + ((i * 13) % 7) / 4,
		dx: -(5 + ((i * 11) % 9)),
		dy: -(17 + ((i * 5) % 9)),
		r: ((i * 47) % 60) - 30
	}));
	const SPARKS = Array.from({ length: 30 }, (_, i) => ({
		x: (i * 37 + 7) % 100,
		d: -((i * 0.83) % 9),
		t: 7 + ((i * 13) % 9),
		s: 2 + (i % 3) * 1.2,
		w: ((i * 29) % 13) - 6
	}));
</script>

<svelte:head>
	<title>Abscars Madness</title>
</svelte:head>

<svelte:window onkeydowncapture={firstTouch} onpointerdowncapture={firstTouch} onkeydown={onKey} onpointermove={onMove} />

<!-- data-fx-smooth: app.html's frame cap leaves these alone (it froze embers that left the screen); the title is the
     only thing on screen, and it's display: none (no animations at all) while the game is open -->
<main class="ts" class:ts-raging={raging} data-fx-smooth style:--mx={mx} style:--my={my}>
	<div class="ts-stage" aria-hidden="true">
		<div class="ts-pic">
			<img src={picture} alt="" width="1672" height="941" decoding="async" draggable="false" />
			<i class="ts-nuke" style:left="{NUKE.x}%" style:top="{NUKE.y}%"></i>
			{#each EYES as e, i (i)}<i class="ts-eye" style:left="{e.x}%" style:top="{e.y}%" style:--i={i}></i>{/each}
			<i class="ts-streak" style:left="{(EYES[0].x + EYES[1].x) / 2}%" style:top="{EYES[0].y}%"></i>
			<i class="ts-ember" style:left="{EMBER.x}%" style:top="{EMBER.y}%"></i>
		</div>
		<div class="ts-smoke" style:left="{EMBER.x}%" style:top="{EMBER.y}%">
			{#each WISPS as w, i (i)}<i style:--d="{w.d}s" style:--t="{w.t}s" style:--s={w.s} style:--dx="{w.dx}vw" style:--dy="{w.dy}vw" style:--r="{w.r}deg"></i>{/each}
		</div>
	</div>

	<div class="ts-sparks" aria-hidden="true">
		{#each SPARKS as p, i (i)}<i style:left="{p.x}%" style:--d="{p.d}s" style:--t="{p.t}s" style:--s="{p.s}px" style:--w="{p.w}vw"></i>{/each}
	</div>
	<div class="ts-shade" aria-hidden="true"></div>
	<div class="ts-grain" aria-hidden="true"></div>

	<div class="ts-front">
		<h1 class="ts-logo">
			<span class="sr-only">Abscars Madness</span>
			<svg viewBox="0 0 700 250" aria-hidden="true">
				<defs>
					<linearGradient id="ts-hot" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stop-color="#fffbe8" />
						<stop offset="0.28" stop-color="#ffd84a" />
						<stop offset="0.58" stop-color="#ff7417" />
						<stop offset="0.86" stop-color="#c4170c" />
						<stop offset="1" stop-color="#6e0805" />
					</linearGradient>
					<linearGradient id="ts-bronze" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stop-color="#fff1cf" />
						<stop offset="0.45" stop-color="#d9a55a" />
						<stop offset="0.5" stop-color="#7a4a1c" />
						<stop offset="1" stop-color="#e8bc78" />
					</linearGradient>
					<linearGradient id="ts-sheen" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stop-color="#fff" stop-opacity="0" />
						<stop offset="0.5" stop-color="#fff" stop-opacity="0.85" />
						<stop offset="1" stop-color="#fff" stop-opacity="0" />
					</linearGradient>
					<clipPath id="ts-word"><text x="6" y="222" class="ts-big">MADNESS</text></clipPath>
				</defs>
				<!-- ABSCARS: bronze plate letters with a red HUD tick on each side -->
				<g class="ts-top">
					<path d="M8 62h26M8 62v-14" class="ts-tick" />
					<text x="48" y="76" class="ts-small">ABSCARS</text>
					<path d="M8 62h26" class="ts-tick" transform="translate(372 0)" />
				</g>
				<!-- MADNESS: a dark bevel behind, the hot fill, a light sweep across -->
				<g class="ts-slam">
					<text x="12" y="230" class="ts-big ts-big-shadow">MADNESS</text>
					<text x="6" y="222" class="ts-big ts-big-edge">MADNESS</text>
					<text x="6" y="222" class="ts-big ts-big-fill">MADNESS</text>
					<g clip-path="url(#ts-word)"><rect class="ts-sweep" x="-260" y="100" width="180" height="140" fill="url(#ts-sheen)" /></g>
				</g>
			</svg>
		</h1>

		<nav class="ts-menu" aria-label="Main menu">
			<!-- svelte-ignore a11y_autofocus -->
			<button type="button" class="ts-btn ts-play" bind:this={playBtn} onclick={play} autofocus>
				<span class="ts-play-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
				<span class="ts-btn-txt">{M.launch.play}</span>
				<span class="ts-key" aria-hidden="true">ENTER</span>
			</button>
			<button type="button" class="ts-btn ts-full" onclick={toggleFull} aria-pressed={full}>
				<span class="ts-ico" aria-hidden="true">
					<svg viewBox="0 0 24 24">
						{#if full}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}
					</svg>
				</span>
				<span class="ts-btn-txt">{full ? 'Exit full screen' : 'Full screen'}</span>
				<span class="ts-key" aria-hidden="true">F11</span>
			</button>
			<button type="button" class="ts-btn ts-quit" onclick={rageQuit} disabled={raging}>
				<span class="ts-ico" aria-hidden="true">
					<svg viewBox="0 0 24 24"><path d="M12 3.5v7.5M7 6.3a8 8 0 1 0 10 0" /></svg>
				</span>
				<span class="ts-btn-txt">Rage quit</span>
				<span class="ts-key" aria-hidden="true">ALT+F4</span>
			</button>
			{#if quitHint}<p class="ts-hint" role="status">Close the window with Alt + F4</p>{/if}
		</nav>
	</div>
	{#if raging}
		<div class="ts-rage" aria-hidden="true"><span>RAGE QUIT</span></div>
	{/if}
</main>

{#if open}
	<div class="mx-overlay ts-overlay" use:toBody role="dialog" aria-modal="true" aria-label={M.title}>
		{#if Game}
			<Game active={open} onclose={close} />
		{:else}
			<div class="ts-wait" role="status">
				{#if failed}
					<p>{M.launch.failed}</p>
					<div class="ts-wait-row">
						<button type="button" class="ts-btn" onclick={() => void load()}><span class="ts-btn-txt">{M.launch.retry}</span></button>
						<button type="button" class="ts-btn" onclick={close}><span class="ts-btn-txt">Back</span></button>
					</div>
				{:else}
					<p>{M.launch.loading}</p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.ts {
		--red: #ff2a1a;
		--gold: #ffc65a;
		--ink: #fff1e6;
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #070303;
		color: var(--ink);
		user-select: none;
		animation: ts-in 1.6s ease-out both;
	}
	@keyframes ts-in {
		from {
			filter: brightness(0);
		}
		to {
			filter: none;
		}
	}

	/* ---------- the picture: covers the window, the hero stays in view on narrow windows ---------- */
	.ts-stage {
		--w: max(100vw, calc(100vh * 1672 / 941));
		--h: calc(var(--w) * 941 / 1672);
		position: absolute;
		width: var(--w);
		height: var(--h);
		left: calc((100vw - var(--w)) * 0.75);
		top: calc((100vh - var(--h)) * 0.42);
		translate: calc(var(--mx) * -0.7vw) calc(var(--my) * -0.6vh);
		transition: translate 0.9s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	.ts-pic {
		position: absolute;
		inset: 0;
		transform-origin: 72% 40%;
		animation:
			ts-zoom-in 3.2s cubic-bezier(0.15, 0.6, 0.2, 1) both,
			ts-drift 34s 3.2s ease-in-out infinite alternate;
	}
	.ts-pic img {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	@keyframes ts-zoom-in {
		from {
			scale: 1.09;
		}
		to {
			scale: 1.03;
		}
	}
	@keyframes ts-drift {
		from {
			scale: 1.03;
			translate: 0 0;
		}
		to {
			scale: 1.07;
			translate: -0.8% 0.4%;
		}
	}
	.ts-pic i {
		position: absolute;
		display: block;
		translate: -50% -50%;
		border-radius: 50%;
		pointer-events: none;
	}
	/* the nuke breathes: a soft warm glow over the cloud */
	.ts-nuke {
		width: 34%;
		aspect-ratio: 1;
		background: radial-gradient(closest-side, rgb(255 170 60 / 0.42), rgb(255 80 20 / 0.16) 55%, transparent);
		mix-blend-mode: screen;
		animation: ts-nuke 5.5s ease-in-out infinite;
	}
	@keyframes ts-nuke {
		0%,
		100% {
			opacity: 0.45;
			scale: 0.94;
		}
		50% {
			opacity: 1;
			scale: 1.04;
		}
	}
	/* red eyes: a hot core and a wide halo that pulse together */
	.ts-eye {
		width: 4.4%;
		aspect-ratio: 1;
		background: radial-gradient(closest-side, #fff 0 9%, rgb(255 60 40 / 0.95) 22%, rgb(255 20 10 / 0.38) 48%, transparent);
		mix-blend-mode: screen;
		animation: ts-eye 2.6s ease-in-out infinite;
		animation-delay: calc(var(--i) * 0.07s);
	}
	@keyframes ts-eye {
		0%,
		100% {
			opacity: 0.55;
			scale: 0.85;
		}
		45% {
			opacity: 1;
			scale: 1.15;
		}
	}
	/* now and then a thin red lens streak flares across the eyes */
	.ts-streak {
		width: 26%;
		height: 0.55%;
		border-radius: 999px !important;
		background: linear-gradient(90deg, transparent, rgb(255 40 20 / 0.7) 30%, #fff 50%, rgb(255 40 20 / 0.7) 70%, transparent);
		mix-blend-mode: screen;
		filter: blur(1px);
		opacity: 0;
		animation: ts-streak 7s ease-out 2.4s infinite;
	}
	@keyframes ts-streak {
		0%,
		70%,
		100% {
			opacity: 0;
			scale: 0.3 1;
		}
		76% {
			opacity: 1;
			scale: 1 1;
		}
		88% {
			opacity: 0.25;
			scale: 1.15 0.6;
		}
	}
	/* the holk's ember flickers like it's being pulled on */
	.ts-ember {
		width: 3.4%;
		aspect-ratio: 1;
		background: radial-gradient(closest-side, #fff6d0 0 12%, rgb(255 150 40 / 0.95) 28%, rgb(255 70 10 / 0.35) 58%, transparent);
		mix-blend-mode: screen;
		animation: ts-ember 3.1s linear infinite;
	}
	@keyframes ts-ember {
		0%,
		100% {
			opacity: 0.7;
			scale: 0.9;
		}
		12% {
			opacity: 1;
			scale: 1.1;
		}
		18% {
			opacity: 0.75;
		}
		34% {
			opacity: 0.95;
			scale: 1;
		}
		52% {
			opacity: 0.6;
			scale: 0.85;
		}
		61% {
			opacity: 1;
			scale: 1.3;
		}
		70% {
			opacity: 0.85;
			scale: 1.05;
		}
	}

	/* ---------- smoke: soft puffs leave the ember, swell and drift up to the left ---------- */
	.ts-smoke {
		position: absolute;
		width: 0;
		height: 0;
		translate: calc(var(--mx) * -0.5vw) calc(var(--my) * -0.4vh);
		transition: translate 1.2s cubic-bezier(0.2, 0.7, 0.2, 1);
		filter: blur(7px);
		mix-blend-mode: screen;
	}
	.ts-smoke i {
		position: absolute;
		left: -1.6vw;
		top: -1.6vw;
		width: 3.2vw;
		height: 3.2vw;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(235 205 195 / 0.55), rgb(200 150 140 / 0.2) 60%, transparent);
		opacity: 0;
		animation: ts-puff var(--t) cubic-bezier(0.3, 0.2, 0.4, 1) var(--d) infinite;
	}
	@keyframes ts-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.35) rotate(0deg);
		}
		10% {
			opacity: 0.55;
		}
		60% {
			opacity: 0.32;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(var(--s)) rotate(var(--r));
		}
	}

	/* ---------- embers rising over everything ---------- */
	.ts-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		translate: calc(var(--mx) * -1.4vw) calc(var(--my) * -1vh);
		transition: translate 1.4s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	.ts-sparks i {
		position: absolute;
		bottom: -12px;
		width: var(--s);
		height: var(--s);
		border-radius: 50%;
		background: #ffb347;
		box-shadow:
			0 0 6px 1px rgb(255 120 30 / 0.9),
			0 0 14px 3px rgb(255 60 10 / 0.35);
		opacity: 0;
		animation: ts-rise var(--t) linear var(--d) infinite;
	}
	@keyframes ts-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0);
		}
		8% {
			opacity: 1;
		}
		50% {
			transform: translate(calc(var(--w) * 0.6), -55vh);
		}
		85% {
			opacity: 0.7;
		}
		100% {
			opacity: 0;
			transform: translate(var(--w), -105vh);
		}
	}

	/* the left side darkens a little more so the menu reads; a vignette all round */
	.ts-shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			linear-gradient(90deg, rgb(8 2 2 / 0.72) 0%, rgb(8 2 2 / 0.38) 32%, transparent 55%),
			radial-gradient(ellipse 120% 95% at 60% 45%, transparent 55%, rgb(0 0 0 / 0.7) 100%);
	}
	.ts-grain {
		position: absolute;
		inset: -50%;
		pointer-events: none;
		opacity: 0.07;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
		animation: ts-grain 0.9s steps(4) infinite;
	}
	@keyframes ts-grain {
		0% {
			transform: translate(0, 0);
		}
		25% {
			transform: translate(-3%, 2%);
		}
		50% {
			transform: translate(2%, -3%);
		}
		75% {
			transform: translate(-2%, -1%);
		}
	}

	/* ---------- title + menu on the dark left ---------- */
	.ts-front {
		position: absolute;
		left: clamp(20px, 5vw, 110px);
		top: clamp(18px, 7vh, 90px);
		width: min(44vw, 680px);
		min-width: 300px;
		display: flex;
		flex-direction: column;
	}
	.ts-logo {
		margin: 0;
		line-height: 0;
		filter: drop-shadow(0 0 22px rgb(255 70 20 / 0.45)) drop-shadow(0 10px 18px rgb(0 0 0 / 0.8));
	}
	.ts-logo svg {
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.ts-small {
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif;
		font-weight: 700;
		font-stretch: condensed;
		font-size: 50px;
		letter-spacing: 0.42em;
		fill: url(#ts-bronze);
		stroke: #2a1406;
		stroke-width: 1.2px;
		paint-order: stroke;
	}
	.ts-tick {
		fill: none;
		stroke: var(--red);
		stroke-width: 3;
		stroke-linecap: round;
		filter: drop-shadow(0 0 4px var(--red));
	}
	.ts-big {
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', Impact, 'Arial Black', sans-serif;
		font-weight: 900;
		font-stretch: condensed;
		font-size: 168px;
		letter-spacing: 0.01em;
	}
	.ts-big-shadow {
		fill: #1a0302;
		stroke: #1a0302;
		stroke-width: 10px;
		stroke-linejoin: round;
	}
	.ts-big-edge {
		fill: none;
		stroke: #3b0603;
		stroke-width: 9px;
		stroke-linejoin: round;
	}
	.ts-big-fill {
		fill: url(#ts-hot);
		stroke: rgb(255 240 210 / 0.55);
		stroke-width: 1.2px;
	}
	.ts-top {
		animation: ts-fade-up 0.8s 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.ts-slam {
		transform-box: fill-box;
		transform-origin: 30% 60%;
		animation:
			ts-slam 0.55s 0.85s cubic-bezier(0.3, 1.6, 0.5, 1) both,
			ts-shake 0.35s 1.32s linear;
	}
	@keyframes ts-slam {
		from {
			opacity: 0;
			scale: 2.4;
			filter: blur(6px);
		}
		to {
			opacity: 1;
			scale: 1;
			filter: none;
		}
	}
	@keyframes ts-shake {
		0%,
		100% {
			translate: 0 0;
		}
		20% {
			translate: -5px 3px;
		}
		40% {
			translate: 4px -3px;
		}
		60% {
			translate: -3px -2px;
		}
		80% {
			translate: 2px 2px;
		}
	}
	.ts-sweep {
		animation: ts-sweep 6s 2.2s ease-in-out infinite;
	}
	@keyframes ts-sweep {
		0% {
			transform: translateX(0) skewX(-20deg);
		}
		35%,
		100% {
			transform: translateX(1100px) skewX(-20deg);
		}
	}
	@keyframes ts-fade-up {
		from {
			opacity: 0;
			translate: 0 14px;
		}
		to {
			opacity: 1;
			translate: 0 0;
		}
	}

	.ts-menu {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		margin-top: clamp(22px, 6vh, 64px);
	}
	.ts-menu > :global(*) {
		animation: ts-fade-up 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.ts-menu > :global(:nth-child(1)) {
		animation-delay: 1.6s;
	}
	.ts-menu > :global(:nth-child(2)) {
		animation-delay: 1.75s;
	}
	.ts-menu > :global(:nth-child(3)) {
		animation-delay: 1.9s;
	}
	/* Rage quit: a dark red button that heats up on hover */
	.ts-quit {
		background: linear-gradient(180deg, rgb(70 8 6 / 0.85), rgb(26 3 2 / 0.85));
		border-color: rgb(255 70 40 / 0.28);
	}
	.ts-quit:hover,
	.ts-quit:focus-visible {
		color: #ffd9cf;
		border-color: rgb(255 60 30 / 0.85);
		background: linear-gradient(180deg, rgb(130 14 8 / 0.9), rgb(46 4 2 / 0.9));
	}
	.ts-quit:hover .ts-ico {
		animation: ts-jitter 0.18s linear infinite;
	}
	.ts-quit:disabled {
		cursor: default;
	}
	@keyframes ts-jitter {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -1px 1px;
		}
		75% {
			translate: 1px -1px;
		}
	}
	.ts-hint {
		margin: 2px 0 0 4px;
		font: 600 13px/1.3 Bahnschrift, 'Segoe UI', sans-serif;
		letter-spacing: 0.06em;
		color: rgb(255 210 190 / 0.8);
	}
	/* the slam: the screen shakes, goes red and dark, the words punch in */
	.ts-raging {
		animation: ts-rage-shake 0.36s linear 2 !important;
	}
	@keyframes ts-rage-shake {
		0%,
		100% {
			translate: 0 0;
		}
		20% {
			translate: -9px 5px;
		}
		40% {
			translate: 8px -6px;
		}
		60% {
			translate: -6px -4px;
		}
		80% {
			translate: 5px 6px;
		}
	}
	.ts-rage {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: grid;
		place-items: center;
		pointer-events: none;
		background: radial-gradient(ellipse at center, rgb(200 10 0 / 0.35), rgb(20 0 0 / 0.92) 75%);
		animation: ts-rage-in 0.65s ease-in both;
	}
	.ts-rage span {
		font-family: Bahnschrift, Impact, 'Arial Black', sans-serif;
		font-size: clamp(48px, 9vw, 150px);
		font-weight: 900;
		font-stretch: condensed;
		line-height: 1;
		letter-spacing: 0.04em;
		color: #ff3a1f;
		text-shadow:
			0 0 30px rgb(255 40 10 / 0.9),
			0 6px 0 #4a0402;
		animation: ts-rage-word 0.65s cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}
	@keyframes ts-rage-in {
		0% {
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 1;
			background-color: #000;
		}
	}
	@keyframes ts-rage-word {
		from {
			scale: 2.6;
			opacity: 0;
			rotate: -6deg;
		}
		40% {
			scale: 1;
			opacity: 1;
			rotate: -3deg;
		}
		to {
			scale: 1.08;
			opacity: 1;
			rotate: -3deg;
		}
	}
	.ts-btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 14px;
		min-height: 48px;
		padding: 10px 18px 10px 14px;
		border: 0;
		border-radius: 3px;
		/* the war-film button (STILGUIDE §7, the sample's .b-mix): an olive slab lit from above, a thin hot-yellow edge */
		background: linear-gradient(180deg, rgb(83 86 63 / 0.92) 0%, rgb(60 62 47 / 0.92) 52%, rgb(42 44 34 / 0.92) 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.7),
			0 0 12px rgb(255 120 24 / 0.28),
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -2px 0 rgb(0 0 0 / 0.25),
			0 14px 28px -14px rgb(0 0 0 / 0.9);
		backdrop-filter: blur(6px);
		color: #ece4d0;
		font: 700 clamp(15px, 1vw, 19px) / 1 Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			transform 0.16s cubic-bezier(0.3, 1.4, 0.5, 1),
			border-color 0.16s,
			box-shadow 0.16s,
			color 0.16s;
	}
	.ts-btn:hover,
	.ts-btn:focus-visible {
		transform: translateX(6px);
		filter: brightness(1.14);
		color: #fff6e6;
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 1),
			0 0 20px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 14px 28px -14px rgb(0 0 0 / 0.9);
		outline: none;
	}
	.ts-btn:focus-visible {
		outline: 2px solid #ffe2a0;
		outline-offset: 4px;
	}
	.ts-btn:active {
		transform: translate(6px, 2px);
	}
	.ts-ico svg,
	.ts-play-ico svg {
		display: block;
		width: 20px;
		height: 20px;
	}
	.ts-ico svg path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ts-key {
		margin-left: 8px;
		padding: 4px 7px;
		border-radius: 2px;
		border: 1px solid rgb(236 228 208 / 0.16);
		background: rgb(0 0 0 / 0.35);
		box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.4);
		font: 600 10px/1 Bahnschrift, ui-monospace, Consolas, monospace;
		letter-spacing: 0.12em;
		color: rgb(236 228 208 / 0.6);
	}

	/* PLAY: the big hot button */
	.ts-play {
		min-height: clamp(66px, 4.4vw, 86px);
		padding: 12px clamp(26px, 1.8vw, 36px) 12px 14px;
		border-radius: 4px;
		/* PLAY = the amber button, the main action */
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.9),
			0 0 22px rgb(255 120 24 / 0.5),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -3px 0 rgb(90 40 8 / 0.4),
			0 22px 40px -18px rgb(0 0 0 / 0.95);
		color: #241405;
		font-size: clamp(26px, 1.75vw, 34px);
		letter-spacing: 0.24em;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.35);
	}
	.ts-play::after {
		content: '';
		position: absolute;
		inset: -4px;
		border-radius: 7px;
		border: 2px solid rgb(255 196 60 / 0.55);
		opacity: 0;
		animation: ts-ring 2.4s 2.4s ease-out infinite;
		pointer-events: none;
	}
	@keyframes ts-ring {
		0% {
			opacity: 0.8;
			scale: 1;
		}
		100% {
			opacity: 0;
			scale: 1.12 1.35;
		}
	}
	.ts-play:hover,
	.ts-play:focus-visible {
		color: #1a0e03;
		box-shadow:
			0 0 0 1.5px rgb(255 226 140 / 1),
			0 0 36px rgb(255 120 24 / 0.75),
			inset 0 1px 0 rgb(255 240 200 / 0.55),
			inset 0 -3px 0 rgb(90 40 8 / 0.4),
			0 22px 40px -18px rgb(0 0 0 / 0.95);
	}
	.ts-play-ico {
		display: grid;
		place-items: center;
		width: clamp(42px, 2.8vw, 54px);
		height: clamp(42px, 2.8vw, 54px);
		border-radius: 3px;
		background: linear-gradient(180deg, #3c3e2f, #1e1f19);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.14),
			0 0 0 1px rgb(90 40 8 / 0.5),
			0 2px 6px rgb(60 20 0 / 0.5);
		color: #ffb43a;
	}
	.ts-play-ico svg {
		width: 22px;
		height: 22px;
		margin-left: 3px;
		fill: currentColor;
	}
	.ts-play .ts-key {
		color: rgb(36 20 5 / 0.75);
		border-color: rgb(36 20 5 / 0.3);
		background: rgb(255 230 180 / 0.25);
		text-shadow: none;
	}

	/* the game's own layer (the site's .mx-overlay class keeps it visible while the title sleeps) */
	.ts-overlay {
		position: fixed;
		inset: 0;
		z-index: 1000;
		overflow: auto;
		overscroll-behavior: contain;
		background: #0a0c09;
	}
	.ts-wait {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 16px;
		color: #ffe6d6;
		font: 600 16px/1.4 Bahnschrift, 'Segoe UI', sans-serif;
		letter-spacing: 0.08em;
	}
	.ts-wait p {
		margin: 0;
	}
	.ts-wait-row {
		display: flex;
		gap: 10px;
	}

	@media (max-height: 560px) {
		.ts-front {
			width: min(38vw, 520px);
		}
		.ts-menu {
			margin-top: 16px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ts,
		.ts-pic,
		.ts-smoke i,
		.ts-sparks i,
		.ts-streak,
		.ts-grain,
		.ts-top,
		.ts-slam,
		.ts-sweep,
		.ts-menu > :global(*),
		.ts-play::after {
			animation: none !important;
		}
		.ts-smoke,
		.ts-sparks {
			display: none;
		}
	}
</style>
