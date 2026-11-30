<!--
	The desktop game file (2026-11-30, the user: "separated from the site, just a game on my computer"): built with
	`npm run build:game` (vite.config.ts `--mode game`), the root layout shows only this instead of the site. The game
	starts at once; closing it lands on this title screen, where the game's own big button starts it again.
-->
<script lang="ts">
	import MadnessLauncher from './MadnessLauncher.svelte';
</script>

<svelte:head>
	<title>Abscars Madness</title>
</svelte:head>

<main class="go">
	<div class="go-glow" aria-hidden="true"></div>
	<div class="go-btn"><MadnessLauncher autostart /></div>
	<p class="go-hint">Click the title to play · F11 = full screen</p>
</main>

<style>
	.go {
		position: fixed;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 18px;
		padding: 16px;
		background:
			radial-gradient(ellipse at 50% 120%, rgb(255 90 20 / 0.22), transparent 60%),
			radial-gradient(ellipse at 50% -20%, rgb(60 70 140 / 0.25), transparent 55%),
			linear-gradient(180deg, #0b0c12, #050506);
		overflow: hidden;
	}
	.go-glow {
		position: absolute;
		left: 50%;
		top: 50%;
		width: min(900px, 120vw);
		height: 360px;
		transform: translate(-50%, -50%);
		background: radial-gradient(closest-side, rgb(255 120 40 / 0.18), transparent);
		pointer-events: none;
	}
	.go-btn {
		position: relative;
		width: min(860px, calc(100vw - 32px));
	}
	.go-hint {
		position: relative;
		margin: 0;
		font-size: 13px;
		letter-spacing: 0.06em;
		color: rgb(255 220 190 / 0.6);
	}
</style>
