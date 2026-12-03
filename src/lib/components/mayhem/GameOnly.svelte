<!--
	The desktop game file (2026-11-30, the user: "separated from the site, just a game on my computer"): built with
	`npm run build:game` (vite.config.ts `--mode game`), the root layout shows only this instead of the site.
	Title screen (2026-11-30, the user: "a title screen for Abscars Madness (the desktop one) … KAOS!", the picture
	made by the user in GPT from our prompt; 2026-12-01 replaced by TitleDrive.svelte, the user: "en rörande video som spelas
	på repeat i menyn": Abscar in the lowered V70 on the motorway, see that file), then the burning title and the menu
	on the dark left.
	PLAY (or Enter) opens the game full screen; closing the game lands back here. The game's code starts loading as
	soon as the title shows, so PLAY is instant.
-->
<script lang="ts">
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { setGameMode } from '#lib/gameMode.svelte.ts';
	import type { Component } from 'svelte';
	import TitleDrive from './TitleDrive.svelte';
	import CharSelect from './CharSelect.svelte';
	import { playableOp } from '#lib/mayhem/charSelect.ts';
	import type { SquadOp } from '#lib/squad-codec.ts';
	import logoUrl from '#lib/assets/mayhem/menu/logo.webp';
	import { musicOn, setMusicOn, startMusic, stopMusic, pauseMusic } from '#lib/mayhem/titleMusic.ts';

	type GameProps = { active: boolean; onclose: () => void; pick?: SquadOp };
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
	/** the choose-a-character screen between PLAY and the game (CharSelect.svelte, 2026-12-02) */
	let picking = $state(false);
	const OP_KEY = 'mw4-camo-grind:madness-op';
	function lastOp(): SquadOp {
		try {
			return playableOp(localStorage.getItem(OP_KEY));
		} catch {
			return 'abscar';
		}
	}
	let chosen = $state<SquadOp>(lastOp());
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
	/** PLAY: first the character select (the game keeps loading behind it) */
	function play() {
		if (open || picking) return;
		void load();
		picking = true;
		if (music) void startMusic();
		goFull();
	}
	function unpick() {
		picking = false;
		requestAnimationFrame(() => playBtn?.focus());
	}
	function picked(op: SquadOp) {
		chosen = op;
		try {
			localStorage.setItem(OP_KEY, op);
		} catch {
			/* private mode: fine */
		}
		picking = false;
		start();
	}
	function start() {
		failed = false;
		void load();
		open = true;
		// the song keeps going into the game's HQ (most people press PLAY / Enter first, which is also the click that
		// lets sound start); it goes quiet when a level starts (the mw4:madness-screen listener below)
		if (music) void startMusic();
		goFull();
	}
	function close() {
		open = false;
		if (music) void startMusic();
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
		// sound may only start after a click / key press: the first one starts the song (the Music button does its own)
		if (!open && music && !(e.target instanceof Element && e.target.closest('.ts-music'))) void startMusic();
		if (!autoFull || open) return;
		if (e instanceof KeyboardEvent && (e.key === 'Escape' || e.key === 'F11')) return;
		autoFull = false;
		// the menu buttons do their own thing (PLAY goes full itself; jumping to full screen under Rage quit made it miss)
		if (e.target instanceof Element && e.target.closest('button')) return;
		goFull();
	}

	/* The title song (2026-12-01, the user: "generera någon hardtekk låt som kan spelas i menyn o så kan du matcha dunkk"):
	   titleMusic.ts plays it, the car's bass dips follow its kicks. On / off is remembered (M or the Music button). */
	let music = $state(musicOn());
	function toggleMusic() {
		music = !music;
		setMusicOn(music);
		if (music) void startMusic();
		else stopMusic();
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
		// try the song at once (allowed if the window may already play sound; otherwise the first click starts it)
		if (music) void startMusic();
		const vis = () => pauseMusic(document.hidden);
		document.addEventListener('visibilitychange', vis);
		// in the game: the song plays in the HQ, not in levels / on the result screen
		const onScreen = (e: Event) => {
			if (!open) return;
			if ((e as CustomEvent<string>).detail === 'menu' && music) void startMusic();
			else stopMusic();
		};
		window.addEventListener('mw4:madness-screen', onScreen);
		return () => {
			clearTimeout(t);
			stopMusic();
			document.removeEventListener('visibilitychange', vis);
			window.removeEventListener('mw4:madness-screen', onScreen);
			document.removeEventListener('fullscreenchange', fs);
			window.removeEventListener('mw4:madness-close', shut);
		};
	});
	$effect(() => {
		if (!open) return;
		setGameMode(true);
		return () => setGameMode(false);
	});

	/* Hide menu (the user, 2026-12-03: "en knapp i main menyn som döljer knapparna och loggan"): the logo and the
	   buttons fade away so only the drive shows; any click or key brings them back (that press does nothing else). */
	let clean = $state(false);
	function hideMenu() {
		clean = true;
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
	}
	function showMenu() {
		clean = false;
		requestAnimationFrame(() => playBtn?.focus());
	}
	function onPointer() {
		if (clean && !open && !picking) showMenu();
	}

	/* Enter / Space anywhere on the title = PLAY (the buttons handle their own keys) */
	function onKey(e: KeyboardEvent) {
		if (open || picking) return;
		if (clean) {
			if (e.key === 'F11') return;
			e.preventDefault();
			if (!e.repeat) showMenu();
			return;
		}
		if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
		if (e.target instanceof HTMLButtonElement) return;
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			play();
		} else if (e.key === 'm' || e.key === 'M') toggleMusic();
		else if (e.key === 'h' || e.key === 'H') hideMenu();
	}
</script>

<svelte:head>
	<title>Abscars Madness</title>
</svelte:head>

<svelte:window onkeydowncapture={firstTouch} onpointerdowncapture={firstTouch} onkeydown={onKey} onpointerdown={onPointer} />

<!-- data-fx-smooth: app.html's frame cap leaves these alone (it froze embers that left the screen); the title is the
     only thing on screen, and it's display: none (no animations at all) while the game is open -->
<main class="ts" class:ts-raging={raging} class:ts-clean={clean} data-fx-smooth>
	<div class="ts-stage" aria-hidden="true"><TitleDrive running={!open && !picking} /></div>
	<div class="ts-shade" aria-hidden="true"></div>
	<div class="ts-grain" aria-hidden="true"></div>

	<div class="ts-front" inert={clean}>
		<!-- the logo is a GPT picture (2026-12-01, the user picked idea 1 'krom & eld' of five; orders in
		     ritningar/till-designer/25-logo): chrome ABSCARS with the red eye, molten MADNESS. It slams in, then a light
		     sweep runs across the letters (masked by the picture itself) -->
		<h1 class="ts-logo" style:--logo="url({logoUrl})">
			<span class="sr-only">Abscars Madness</span>
			<span class="ts-slam" aria-hidden="true">
				<img src={logoUrl} alt="" width="1400" height="518" draggable="false" />
				<i class="ts-sweep"></i>
			</span>
		</h1>

		<nav class="ts-menu" aria-label="Main menu">
			<!-- svelte-ignore a11y_autofocus -->
			<button type="button" class="ts-btn ts-play" bind:this={playBtn} onclick={play} autofocus>
				<span class="ts-play-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
				<span class="ts-btn-txt">{M.launch.play}</span>
				<span class="ts-key" aria-hidden="true">ENTER</span>
			</button>
			<button type="button" class="ts-btn ts-music" onclick={toggleMusic} aria-pressed={music}>
				<span class="ts-ico" aria-hidden="true">
					<svg viewBox="0 0 24 24">
						<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="ts-fill" />
						{#if music}<path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.6a7.5 7.5 0 0 1 0 10.8" />{:else}<path d="M16 9.5l5 5M21 9.5l-5 5" />{/if}
					</svg>
				</span>
				<span class="ts-btn-txt">{music ? 'Music on' : 'Music off'}</span>
				{#if music}<span class="ts-eq" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
				<span class="ts-key" aria-hidden="true">M</span>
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
			<button type="button" class="ts-btn ts-hide" onclick={hideMenu}>
				<span class="ts-ico" aria-hidden="true">
					<svg viewBox="0 0 24 24">
						<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z" />
						<path d="M12 9.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z" />
						<path d="M4 4l16 16" />
					</svg>
				</span>
				<span class="ts-btn-txt">Hide menu</span>
				<span class="ts-key" aria-hidden="true">H</span>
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
	{#if clean}
		<p class="ts-back" role="status">Click or press any key to show the menu</p>
	{/if}
	{#if raging}
		<div class="ts-rage" aria-hidden="true"><span>RAGE QUIT</span></div>
	{/if}
</main>

{#if picking}
	<div use:toBody><CharSelect first={chosen} onpick={picked} onback={unpick} /></div>
{/if}

{#if open}
	<div class="mx-overlay ts-overlay" use:toBody role="dialog" aria-modal="true" aria-label={M.title}>
		{#if Game}
			<Game active={open} onclose={close} pick={chosen} />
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

	/* ---------- the drive (TitleDrive.svelte): a looping shot from the game, filling the window ---------- */
	.ts-stage {
		position: absolute;
		inset: 0;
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
		filter: drop-shadow(0 10px 18px rgb(0 0 0 / 0.75));
	}
	.ts-slam {
		position: relative;
		display: block;
	}
	.ts-slam img {
		display: block;
		width: 100%;
		height: auto;
		user-select: none;
	}
	.ts-slam {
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
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(105deg, transparent 40%, rgb(255 255 255 / 0.55) 50%, transparent 60%) no-repeat;
		background-size: 60% 100%;
		background-position: -80% 0;
		mix-blend-mode: overlay;
		-webkit-mask: var(--logo) center / 100% 100% no-repeat;
		mask: var(--logo) center / 100% 100% no-repeat;
		animation: ts-sweep 6s 2.2s ease-in-out infinite;
	}
	@keyframes ts-sweep {
		0% {
			background-position: -80% 0;
		}
		35%,
		100% {
			background-position: 220% 0;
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
	.ts-menu > :global(:nth-child(4)) {
		animation-delay: 2.05s;
	}
	.ts-menu > :global(:nth-child(5)) {
		animation-delay: 2.2s;
	}
	/* Hide menu: the logo + buttons fade out, the left darkening eases off so the drive shows clean */
	.ts-front,
	.ts-shade {
		transition:
			opacity 0.45s ease,
			visibility 0.45s;
	}
	.ts-clean .ts-front {
		opacity: 0;
		visibility: hidden;
	}
	.ts-clean .ts-shade {
		opacity: 0.45;
	}
	.ts-back {
		position: absolute;
		left: 50%;
		bottom: 28px;
		translate: -50% 0;
		margin: 0;
		padding: 8px 16px;
		border-radius: 3px;
		background: rgb(0 0 0 / 0.45);
		backdrop-filter: blur(4px);
		font: 600 13px/1.3 Bahnschrift, 'Segoe UI', sans-serif;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgb(255 236 210 / 0.85);
		pointer-events: none;
		animation: ts-back 3.2s ease both;
	}
	@keyframes ts-back {
		0% {
			opacity: 0;
		}
		15%,
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	/* Music: the speaker is filled, three little bars jump while the song plays */
	.ts-ico svg path.ts-fill {
		fill: currentColor;
		stroke-width: 1.6;
	}
	.ts-music[aria-pressed='false'] {
		color: rgb(236 228 208 / 0.62);
	}
	.ts-eq {
		display: inline-flex;
		align-items: flex-end;
		gap: 2px;
		height: 14px;
		margin-left: 2px;
	}
	.ts-eq i {
		width: 3px;
		height: 100%;
		border-radius: 1px;
		background: linear-gradient(180deg, #ffd27a, #ff8a24);
		box-shadow: 0 0 6px rgb(255 140 40 / 0.6);
		transform-origin: bottom;
		animation: ts-eq 0.375s ease-out infinite;
	}
	.ts-eq i:nth-child(2) {
		animation-delay: -0.12s;
		animation-duration: 0.75s;
	}
	.ts-eq i:nth-child(3) {
		animation-delay: -0.25s;
	}
	@keyframes ts-eq {
		0% {
			scale: 1 1;
		}
		100% {
			scale: 1 0.25;
		}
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
		.ts-grain,
		.ts-slam,
		.ts-sweep,
		.ts-menu > :global(*),
		.ts-eq i,
		.ts-play::after {
			animation: none !important;
		}
	}
</style>
