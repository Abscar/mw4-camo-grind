<!--
	Abscars Madness' own title button (2026-11-23, the user: "make it a button of its own somewhere high up on the
	page", "a damn good-looking button / title for the game with explosions and other cool stuff", "start the game
	in full screen"). Sits above the page tabs in every theme. A tap opens the game over the whole page and asks the
	browser for full screen in the same tap (browsers only allow it from a click); phones also try to turn sideways.
	All drawings are our own: blasts, sparks, smoke, a burning title. The game itself is MayhemPage.svelte.
	Game mode (2026-11-29, the user: nothing else running while the game is open, and the game draws nothing on
	the site): the game's code is only fetched on the first tap (started already on hover / press, so it's quick),
	the page under it sleeps while it's open (gameMode.svelte.ts), and closing it unmounts the whole game.
-->
<script lang="ts">
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { LEVELS } from '#lib/mayhem/levels.ts';
	import { setGameMode } from '#lib/gameMode.svelte.ts';
	import { untrack, type Component } from 'svelte';
	import { asset } from '$app/paths';
	import { OFFLINE_FILE } from '#lib/browser.ts';
	import { SITE_URL } from '#lib/site.ts';
	import { squad } from '#lib/squad.svelte.ts';

	/* The game as one self-contained file (2026-11-30, the user: "anyone on the site can download the game to
	   their desktop", playable without internet). deploy.yml builds it with `npm run build:game` and puts it next
	   to the site as abscars-madness.html (not in the service worker's precache list: it's ~9 MB). In the offline
	   site file the link goes to the live site instead. */
	const GAME_FILE = 'abscars-madness.html';
	// (asset() only knows the files in static/, so take the site's folder from one of them)
	const gameHref = OFFLINE_FILE ? `${SITE_URL.replace(/\/?$/, '/')}${GAME_FILE}` : asset('manifest.webmanifest').replace('manifest.webmanifest', GAME_FILE);
	let showHelp = $state(false);
	/* only squad members get the download (the user, 2026-11-30: "you must be in a squad to download the game");
	   everyone else sees a locked strip that points to the Squad tab. Not a real lock: the file itself is public. */
	const inSquad = $derived(squad.code !== null);

	type GameProps = { active: boolean; onclose: () => void };
	/** the desktop game file starts the game at once (GameOnly.svelte) */
	let { autostart = false }: { autostart?: boolean } = $props();
	let Game = $state<Component<GameProps> | null>(null);
	let failed = $state(false);
	let loading: Promise<void> | null = null;
	/** fetch the game's code (once); a failed fetch can be tried again with the next tap */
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
	let launcher: HTMLButtonElement | undefined = $state();

	function toBody(node: HTMLElement) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}

	function start() {
		failed = false;
		void load();
		open = true;
		const el = document.documentElement;
		if (el.requestFullscreen && !document.fullscreenElement) {
			el.requestFullscreen({ navigationUI: 'hide' })
				.then(() => {
					const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
					if (matchMedia('(pointer: coarse)').matches) o?.lock?.('landscape').catch(() => {});
				})
				.catch(() => {});
		}
	}
	$effect(() => {
		if (autostart) untrack(start);
	});
	function close() {
		open = false;
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
		launcher?.focus();
	}
	// Operation Holk's finale closes the game so the police can storm the page (holkQuestRun.svelte.ts)
	$effect(() => {
		const shut = () => {
			if (open) close();
		};
		window.addEventListener('mw4:madness-close', shut);
		return () => window.removeEventListener('mw4:madness-close', shut);
	});
	$effect(() => {
		if (!open) return;
		const html = document.documentElement;
		const was = html.style.overflow;
		const y = window.scrollY;
		html.style.overflow = 'hidden';
		setGameMode(true);
		return () => {
			html.style.overflow = was;
			setGameMode(false);
			// the page was display: none, so it lost its scroll spot: back where you were (again after
			// leaving full screen has resized the window)
			window.scrollTo(0, y);
			requestAnimationFrame(() => window.scrollTo(0, y));
		};
	});

	/* seeded decoration so the prerendered page and the browser draw the same */
	const BLASTS = [
		{ x: 6, y: 58, s: 1.1, d: 0 },
		{ x: 30, y: 22, s: 0.7, d: 1.3 },
		{ x: 63, y: 70, s: 0.9, d: 2.1 },
		{ x: 88, y: 30, s: 1.2, d: 0.7 },
		{ x: 47, y: 12, s: 0.55, d: 2.8 },
		{ x: 76, y: 82, s: 0.65, d: 1.8 }
	];
	const SPARKS = Array.from({ length: 18 }, (_, i) => ({ x: (i * 37 + 11) % 100, d: (i * 0.53) % 3.2, t: 1.8 + ((i * 7) % 10) / 6, s: 2 + (i % 3) }));
	const SMOKE = Array.from({ length: 7 }, (_, i) => ({ x: (i * 17 + 4) % 100, d: i * 1.1, s: 60 + ((i * 29) % 70) }));
	/* the war-film skyline (2026-11-30, "Krigsfilm + Abscar"): two rows of broken ruins on a 1000 × 200 strip, the far
	   row hazy, the near row with dark windows (a few flicker orange); fire on two roofs, distant blasts behind */
	const rnd = (i: number) => {
		const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
		return v - Math.floor(v);
	};
	type Ruin = { x: number; w: number; top: number };
	function ruins(seed: number, base: number, hMin: number, hVar: number, wMin: number, wVar: number): Ruin[] {
		const out: Ruin[] = [];
		for (let x = -20, i = 0; x < 1020; i++) {
			const w = wMin + rnd(seed + i * 3) * wVar;
			out.push({ x, w, top: base - hMin - rnd(seed + i * 3 + 1) * hVar });
			x += w + rnd(seed + i * 3 + 2) * 10;
		}
		return out;
	}
	// a broken roof line: a notch and a jagged bite out of each block
	const ruinPath = (bs: Ruin[], base: number) =>
		bs
			.map((b) => {
				const a = b.x;
				const j1 = b.top + 3 + rnd(b.x) * 9;
				const j2 = b.top + 8 + rnd(b.x + 1) * 16;
				return `M${a.toFixed(1)} ${base}V${b.top.toFixed(1)}H${(a + b.w * 0.34).toFixed(1)}L${(a + b.w * 0.48).toFixed(1)} ${j2.toFixed(1)}L${(a + b.w * 0.66).toFixed(1)} ${j1.toFixed(1)}L${(a + b.w * 0.74).toFixed(1)} ${(b.top + 2).toFixed(1)}H${(a + b.w).toFixed(1)}V${base}Z`;
			})
			.join('');
	const FAR = ruins(11, 176, 34, 46, 46, 60);
	const NEAR = ruins(57, 190, 18, 50, 54, 70);
	const FAR_D = ruinPath(FAR, 176);
	const NEAR_D = ruinPath(NEAR, 190);
	// window holes on the near ruins; every 7th one burns
	const WINDOWS = NEAR.flatMap((b, i) => {
		const cols = Math.max(1, Math.floor((b.w - 14) / 16));
		const rows = Math.max(0, Math.floor((190 - b.top - 22) / 18));
		const out: { x: number; y: number; lit: boolean }[] = [];
		for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (rnd(i * 31 + r * 7 + c) > 0.3) out.push({ x: b.x + 9 + c * 16, y: b.top + 16 + r * 18, lit: rnd(i * 13 + r * 5 + c * 3) > 0.9 });
		return out;
	});
	// two roofs on fire (left and right, away from the title's middle)
	const FIRES = [0.17, 0.86].map((k, i) => {
		const b = NEAR.reduce((best, r) => (Math.abs(r.x + r.w / 2 - k * 1000) < Math.abs(best.x + best.w / 2 - k * 1000) ? r : best));
		return { x: b.x + b.w * 0.55, y: b.top + 3, s: 0.9 + i * 0.25 };
	});
</script>

<button
	type="button"
	class="mx-launch"
	bind:this={launcher}
	onclick={start}
	onpointerenter={load}
	onpointerdown={load}
	onfocus={load}
	aria-label={M.launch.label}
>
	<span class="mx-bg" aria-hidden="true"></span>
	<span class="mx-fx" aria-hidden="true">
		<svg class="mx-city" viewBox="0 0 1000 200" preserveAspectRatio="xMidYMax slice">
			<defs>
				<!-- light from the left: the near ruins are warm on the left, teal-cool on the right -->
				<linearGradient id="mx-near" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
					<stop offset="0" stop-color="#3b3530" />
					<stop offset="0.5" stop-color="#272d2c" />
					<stop offset="1" stop-color="#1c2a2c" />
				</linearGradient>
				<radialGradient id="mx-flash">
					<stop offset="0" stop-color="#ffe2a0" stop-opacity="0.9" />
					<stop offset="0.35" stop-color="#ff8a1a" stop-opacity="0.55" />
					<stop offset="1" stop-color="#ff4418" stop-opacity="0" />
				</radialGradient>
				<radialGradient id="mx-fireglow">
					<stop offset="0" stop-color="#ff8a2a" stop-opacity="0.6" />
					<stop offset="1" stop-color="#ff5a14" stop-opacity="0" />
				</radialGradient>
			</defs>
			<path d={FAR_D} fill="#5c605a" opacity="0.5" />
			{#each BLASTS.slice(0, 4) as b, i (i)}<circle class="mx-boom" cx={b.x * 10} cy={150 + (i % 2) * 14} r={70 * b.s} fill="url(#mx-flash)" style:--d="{b.d}s" />{/each}
			{#each FIRES as fl, i (i)}<circle cx={fl.x} cy={fl.y} r={60 * fl.s} fill="url(#mx-fireglow)" />{/each}
			<path d={NEAR_D} fill="url(#mx-near)" />
			<g class="mx-wins">
				{#each WINDOWS as w, i (i)}<rect class:lit={w.lit} x={w.x} y={w.y} width="7" height="9" style:--d="{(i % 5) * 0.37}s" />{/each}
			</g>
			{#each FIRES as fl, i (i)}
				<g class="mx-flame" transform="translate({fl.x} {fl.y}) scale({fl.s})" style:--d="{i * 0.31}s">
					<path d="M-15 0C-16-14-6-18-3-34C0-22 6-26 6-40C12-24 17-14 15 0Z" fill="#ff3a12" />
					<path d="M-10 0C-11-10-4-13-1-25C2-15 6-18 6-28C10-16 12-9 10 0Z" fill="#ff8a1a" />
					<path d="M-5 0C-6-6-2-8 0-15C2-8 5-7 5 0Z" fill="#ffd85a" />
				</g>
			{/each}
			<rect x="0" y="189" width="1000" height="11" fill="#1c1d19" />
			<rect class="mx-hotline" x="0" y="188.6" width="1000" height="0.9" fill="rgb(255 196 60 / 0.75)" />
		</svg>
		{#each SMOKE as p, i (i)}<i class="mx-smoke" style:left="{p.x}%" style:--d="{p.d}s" style:width="{p.s}px" style:height="{p.s}px"></i>{/each}
		{#each SPARKS as p, i (i)}<i class="mx-spark" style:left="{p.x}%" style:--d="{p.d}s" style:--t="{p.t}s" style:width="{p.s}px" style:height="{p.s}px"></i>{/each}
		<i class="mx-grade"></i>
		<svg class="mx-defs" width="0" height="0">
			<defs>
				<linearGradient id="mx-hot" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0.08" stop-color="#fff0a0" />
					<stop offset="0.5" stop-color="#ffb43a" />
					<stop offset="0.95" stop-color="#ff4418" />
				</linearGradient>
				<linearGradient id="mx-steel" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#f6f8fa" />
					<stop offset="0.36" stop-color="#a9b2bc" />
					<stop offset="0.52" stop-color="#3a3f47" />
					<stop offset="0.8" stop-color="#6e625a" />
					<stop offset="1" stop-color="#ff9a4a" />
				</linearGradient>
			</defs>
		</svg>
	</span>
	<span class="mx-title" aria-hidden="true">
		<svg viewBox="0 0 640 150" preserveAspectRatio="xMidYMid meet">
			<text class="mx-t1" x="320" y="44" text-anchor="middle">ABSCARS</text>
			<g>
				<text class="mx-t2 mx-t2-back" x="320" y="126" text-anchor="middle">MADNESS</text>
				<text class="mx-t2" x="320" y="126" text-anchor="middle">MADNESS</text>
				<text class="mx-t2 mx-t2-glint" x="320" y="126" text-anchor="middle">MADNESS</text>
			</g>
		</svg>
	</span>
	<span class="mx-side" aria-hidden="true">
		<span class="mx-play font-head">{M.launch.play} <b>▶</b></span>
		<span class="mx-sub">{M.launch.sub(LEVELS.length)}</span>
	</span>
</button>

{#if !autostart && squad.available}
	<div class="mx-dl" data-locked={!inSquad}>
		{#if inSquad}
			<a class="mx-dl-btn" href={gameHref} download="Abscars Madness.html" aria-label={M.launch.downloadLabel}>
				<svg class="mx-dl-ico" viewBox="0 0 24 24" aria-hidden="true">
					<path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
					<path d="M4 15.5v2.2A2.3 2.3 0 0 0 6.3 20h11.4a2.3 2.3 0 0 0 2.3-2.3v-2.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
				</svg>
				<span>{M.launch.download}</span>
			</a>
			<span class="mx-dl-note">{M.launch.downloadNote}</span>
		{:else}
			<span class="mx-dl-lock" aria-hidden="true">
				<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor" /><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" /></svg>
			</span>
			<span class="mx-dl-note">{M.launch.downloadLocked}</span>
		{/if}
		<button type="button" class="mx-dl-q" aria-expanded={showHelp} aria-controls="mx-dl-help" onclick={() => (showHelp = !showHelp)}>
			<span aria-hidden="true">?</span><span class="sr-only">How the download works</span>
		</button>
		{#if showHelp}<p id="mx-dl-help" class="mx-dl-help">{M.launch.downloadHelp}</p>{/if}
	</div>
{/if}

{#if open}
	<div class="mx-overlay" use:toBody role="dialog" aria-modal="true" aria-label={M.title}>
		{#if Game}
			<Game active={open} onclose={close} />
		{:else}
			<div class="mx-wait" role="status">
				{#if failed}
					<p>{M.launch.failed}</p>
					<button type="button" onclick={() => void load()}>{M.launch.retry}</button>
					<button type="button" onclick={close}>{M.launch.back}</button>
				{:else}
					<p>{M.launch.loading}</p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	/* 2026-11-30, the war-film look ("Krigsfilm + Abscar", ritningar/art-style/STILGUIDE.md): a ruined city at dusk,
	   the sun low on the left, two roofs burning, black film bars top and bottom, a chrome ABSCARS and a burning
	   MADNESS; the frame has the thin hot-yellow edge. Looks the same in every site theme (it is the game's poster). */
	.mx-launch {
		--mx-font: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: clamp(118px, 15vw, 176px);
		padding: 0 clamp(10px, 3vw, 28px);
		border-radius: 6px;
		overflow: hidden;
		isolation: isolate;
		border: 0;
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 20px rgb(255 120 24 / 0.32),
			0 8px 22px -6px rgb(0 0 0 / 0.6);
		background: #0d0e0c;
		color: #ece4d0;
		font-family: var(--mx-font);
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.2s,
			filter 0.2s;
		text-shadow: none !important;
	}
	.mx-launch:hover {
		filter: brightness(1.08);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 1),
			0 0 32px rgb(255 120 24 / 0.55),
			0 10px 26px -6px rgb(0 0 0 / 0.65);
	}
	.mx-launch:active {
		transform: translateY(2px);
	}
	.mx-launch:focus-visible {
		outline: 3px solid #ffe2a0;
		outline-offset: 3px;
	}
	/* the dusk sky: dark teal at the top, warm haze at the horizon, the low sun on the left */
	.mx-bg {
		position: absolute;
		inset: 0;
		z-index: -2;
		background:
			radial-gradient(38% 120% at 10% 92%, rgb(255 220 160 / 0.7), rgb(255 190 120 / 0.18) 45%, transparent 75%),
			linear-gradient(180deg, #1c262b 0%, #33403f 35%, #4c5450 55%, #a07a52 86%, #cf8e50 100%);
	}
	.mx-fx {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}
	.mx-defs {
		position: absolute;
	}
	.mx-city {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 100%;
		height: 100%;
	}
	/* far-off blasts light the haze behind the near ruins now and then */
	.mx-boom {
		opacity: 0;
		transform-box: fill-box;
		transform-origin: center;
		animation: mx-boom 5.2s ease-out var(--d) infinite;
	}
	@keyframes mx-boom {
		0% {
			opacity: 0;
			transform: scale(0.4);
		}
		5% {
			opacity: 0.9;
		}
		40%,
		100% {
			opacity: 0;
			transform: scale(1.25);
		}
	}
	.mx-wins rect {
		fill: #121616;
	}
	.mx-wins rect.lit {
		fill: #ff8a2a;
		animation: mx-flicker 1.7s steps(3) var(--d) infinite;
	}
	@keyframes mx-flicker {
		50% {
			fill: #ffc45a;
		}
	}
	/* the roof fires: three tongues (red, orange, yellow) that flicker, with a soft orange glow */
	.mx-flame {
		filter: drop-shadow(0 0 6px rgb(255 106 26 / 0.8));
	}
	.mx-flame path {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: mx-lick 0.9s ease-in-out var(--d) infinite alternate;
	}
	.mx-flame path:nth-child(2) {
		animation-duration: 0.7s;
	}
	.mx-flame path:nth-child(3) {
		animation-duration: 0.55s;
	}
	@keyframes mx-lick {
		to {
			transform: scale(1.06, 0.84) skewX(-4deg);
		}
	}
	.mx-hotline {
		filter: drop-shadow(0 0 3px rgb(255 120 24 / 0.9));
	}
	/* small square sparks rising from the fires */
	.mx-spark {
		position: absolute;
		bottom: 8px;
		border-radius: 0;
		background: #ffd25a;
		box-shadow: 0 0 5px #ff7a1a;
		opacity: 0;
		animation: mx-rise var(--t) linear var(--d) infinite;
	}
	@keyframes mx-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0);
			background: #ffd25a;
		}
		10% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translate(22px, -150px);
			background: #ff6a1a;
		}
	}
	/* soft, dark, blurry smoke (never sharp-edged) */
	.mx-smoke {
		position: absolute;
		bottom: -30px;
		border-radius: 50%;
		background: radial-gradient(circle, rgb(28 26 24 / 0.6), rgb(28 26 24 / 0) 70%);
		filter: blur(4px);
		animation: mx-puff 9s linear var(--d) infinite;
	}
	@keyframes mx-puff {
		0% {
			transform: translate(0, 0) scale(0.6);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(26px, -190px) scale(1.9);
			opacity: 0;
		}
	}
	/* the film grade over the picture (teal shadows, warm light from the left, dark corners) + the letterbox bars
	   with the thin warm line where they meet the picture */
	.mx-grade {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(180deg, #050606 0 9px, rgb(255 170 60 / 0.35) 9px 10px, transparent 10px calc(100% - 10px), rgb(255 170 60 / 0.35) calc(100% - 10px) calc(100% - 9px), #050606 calc(100% - 9px)),
			radial-gradient(75% 110% at 50% 50%, transparent 55%, rgb(10 4 2 / 0.55)),
			linear-gradient(90deg, rgb(255 170 90 / 0.12), transparent 60%);
	}
	.mx-title {
		position: relative;
		flex: 1 1 auto;
		height: 100%;
		min-width: 0;
		max-width: 760px;
	}
	.mx-title svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	/* ABSCARS: chrome, wide-spaced, the only thing with a thin dark contour */
	.mx-t1 {
		font:
			700 38px Bahnschrift,
			'DIN Alternate',
			'Roboto Condensed',
			'Arial Narrow',
			sans-serif;
		letter-spacing: 0.5em;
		fill: url(#mx-steel);
		stroke: #0e0805;
		stroke-width: 2.4px;
		paint-order: stroke;
		filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.6));
	}
	/* MADNESS: the score's fire gradient, upright and condensed like a film title, a soft orange glow */
	.mx-t2 {
		font:
			700 92px Bahnschrift,
			'DIN Alternate',
			'Roboto Condensed',
			'Arial Narrow',
			sans-serif;
		font-stretch: condensed;
		letter-spacing: 0.08em;
		fill: url(#mx-hot);
		stroke: #2a0c04;
		stroke-width: 3px;
		paint-order: stroke;
	}
	.mx-t2-back {
		fill: #2a0c04;
		stroke: #0a0503;
		stroke-width: 6px;
		transform: translate(0, 4px);
		filter: drop-shadow(0 0 16px rgb(255 90 26 / 0.65));
	}
	.mx-t2-glint {
		fill: none;
		stroke: rgb(255 244 220 / 0.85);
		stroke-width: 1.4px;
		stroke-dasharray: 50 1100;
		animation: mx-glint 4.6s linear infinite;
	}
	@keyframes mx-glint {
		from {
			stroke-dashoffset: 1150;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	.mx-side {
		position: relative;
		flex: none;
		display: grid;
		justify-items: center;
		gap: 8px;
	}
	/* Play: the amber war-film button (the sample's second button), a slow glow instead of a bounce */
	.mx-play {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		padding: 0 24px;
		border-radius: 3px;
		background: linear-gradient(180deg, #eab060 0%, #e2a24c 40%, #a85f1e 100%);
		color: #241405;
		font-family: var(--mx-font);
		font-weight: 700;
		font-size: clamp(15px, 2vw, 21px);
		letter-spacing: 0.22em;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.35);
		box-shadow:
			0 0 0 1.5px rgb(255 206 90 / 0.9),
			0 0 16px rgb(255 120 24 / 0.5),
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			inset 0 -2px 0 rgb(90 40 8 / 0.35),
			0 6px 14px -4px rgb(0 0 0 / 0.7);
		animation: mx-pulse 2.2s ease-in-out infinite;
	}
	.mx-play b {
		font-size: 0.8em;
	}
	@keyframes mx-pulse {
		50% {
			box-shadow:
				0 0 0 1.5px rgb(255 220 120 / 1),
				0 0 28px rgb(255 120 24 / 0.75),
				inset 0 1px 0 rgb(255 240 200 / 0.55),
				inset 0 -2px 0 rgb(90 40 8 / 0.35),
				0 6px 14px -4px rgb(0 0 0 / 0.7);
		}
	}
	.mx-sub {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.9);
		white-space: nowrap;
	}
	@media (max-width: 639px) {
		.mx-launch {
			flex-direction: column;
			gap: 0;
			height: 150px;
			padding: 12px 10px 14px;
		}
		.mx-title {
			width: 100%;
			flex: 1 1 0;
			min-height: 0;
		}
		.mx-side {
			grid-auto-flow: column;
			align-items: center;
			gap: 10px;
		}
		.mx-play {
			padding: 0 16px;
			min-height: 36px;
		}
		.mx-sub {
			letter-spacing: 0.08em;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mx-boom,
		.mx-wins rect.lit,
		.mx-flame path,
		.mx-spark,
		.mx-smoke,
		.mx-t2-glint,
		.mx-play {
			animation: none;
		}
		.mx-spark,
		.mx-boom {
			display: none;
		}
	}

	/* download strip under the title button: a dark war-grey bar with the hot edge, a step quieter */
	.mx-dl {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		margin-top: 8px;
		padding: 6px 8px 6px 6px;
		border-radius: 6px;
		background: linear-gradient(180deg, #2b2a22, #15150f);
		border: 0;
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.4),
			inset 0 1px 0 rgb(255 236 204 / 0.08),
			0 4px 12px rgb(0 0 0 / 0.35);
	}
	.mx-dl-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 16px 0 12px;
		border-radius: 3px;
		background: linear-gradient(180deg, #53563f 0%, #3c3e2f 52%, #2a2c22 100%);
		color: #ece4d0;
		font-weight: 700;
		font-size: 13px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		text-decoration: none;
		border: 0;
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 12px rgb(255 120 24 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			0 4px 10px rgb(0 0 0 / 0.5);
		transition:
			transform 0.1s,
			box-shadow 0.2s,
			filter 0.2s;
	}
	.mx-dl-btn:hover {
		filter: brightness(1.14);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.95),
			0 0 18px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 4px 10px rgb(0 0 0 / 0.5);
	}
	.mx-dl-btn:active {
		transform: translateY(2px);
	}
	.mx-dl-btn:focus-visible,
	.mx-dl-q:focus-visible {
		outline: 3px solid #ffe2a0;
		outline-offset: 2px;
	}
	.mx-dl-ico {
		width: 20px;
		height: 20px;
		color: #e8a24c;
	}
	.mx-dl-lock {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 3px;
		background: linear-gradient(180deg, #3a3b30, #1e1f19);
		border: 0;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.35),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #b8b2a2;
	}
	.mx-dl-lock svg {
		width: 22px;
		height: 22px;
	}
	.mx-dl-note {
		flex: 1 1 160px;
		min-width: 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.05em;
		color: #d8d2c4;
	}
	.mx-dl-q {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		flex: none;
		border-radius: 3px;
		background: linear-gradient(180deg, #3a3b30, #1e1f19);
		border: 0;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.45),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #e8b84a;
		font-family: inherit;
		font-weight: 700;
		font-size: 16px;
		cursor: pointer;
		transition:
			filter 0.2s,
			transform 0.1s;
	}
	.mx-dl-q:hover {
		filter: brightness(1.2);
	}
	.mx-dl-q:active {
		transform: translateY(2px);
	}
	.mx-dl-help {
		flex-basis: 100%;
		margin: 0;
		padding: 2px 6px 4px;
		font-size: 13px;
		line-height: 1.45;
		color: #e2dccb;
	}
	/* a phone can't really run a downloaded game file, so the strip is for computers */
	@media (hover: none) and (pointer: coarse) {
		.mx-dl {
			display: none;
		}
	}

	.mx-wait {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		min-height: 100%;
		color: #d8d2c4;
		font-family: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', sans-serif;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.mx-wait button {
		min-height: 44px;
		padding: 0 18px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #53563f, #2a2c22);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 12px rgb(255 120 24 / 0.35),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #ece4d0;
		font: inherit;
		cursor: pointer;
	}

	.mx-overlay {
		position: fixed;
		inset: 0;
		z-index: 1000;
		overflow: auto;
		overscroll-behavior: contain;
		background: #0a0c09;
	}
</style>
