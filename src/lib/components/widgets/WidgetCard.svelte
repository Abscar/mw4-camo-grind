<script lang="ts">
	/** The frame every extra header widget sits in (headerWidgets.ts): a dark HUD card with a fire edge. */
	import type { Snippet } from 'svelte';

	let { title, kind, width = 260, children }: { title: string; kind: string; width?: number; children: Snippet } = $props();
</script>

<section class="xw" data-xw={kind} style:width="{width}px" aria-label={title}>
	<h3 class="xw-title">{title}</h3>
	{@render children()}
</section>

<style>
	.xw {
		position: relative;
		box-sizing: border-box;
		padding: 10px 12px 12px;
		border-radius: 12px;
		color: #f4e6d0;
		background:
			radial-gradient(120% 80% at 0% 0%, rgb(255 120 30 / 0.12), transparent 60%),
			linear-gradient(165deg, rgb(38 24 14 / 0.94), rgb(18 11 7 / 0.96));
		border: 1.5px solid rgb(255 170 60 / 0.75);
		box-shadow:
			0 0 0 1px rgb(0 0 0 / 0.55),
			0 0 16px rgb(255 110 20 / 0.35),
			inset 0 1px 0 rgb(255 255 255 / 0.06);
		font-size: 13px;
		line-height: 1.35;
	}
	.xw-title {
		margin: 0 0 6px;
		font: 800 11px/1.2 var(--font-head, sans-serif);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #ffc74a;
		text-shadow: 0 0 8px rgb(255 140 30 / 0.6);
	}
	.xw :global(.xw-big) {
		font: 800 34px/1 var(--font-head, sans-serif);
		color: #fff;
		text-shadow:
			0 2px 0 #000,
			0 0 14px rgb(255 120 30 / 0.7);
	}
	.xw :global(.xw-muted) {
		color: #c9b49a;
		font-size: 12px;
	}
	.xw :global(.xw-btn) {
		min-height: 36px;
		padding: 0 12px;
		border-radius: 8px;
		border: 1px solid #ffcc33;
		background: rgb(255 204 51 / 0.1);
		color: #ffd772;
		font: 700 12px var(--font-head, sans-serif);
		cursor: pointer;
	}
	.xw :global(.xw-btn:hover) {
		background: rgb(255 204 51 / 0.2);
	}
	.xw :global(.xw-btn.solid) {
		background: #ffcc33;
		color: #1a0f08;
	}
	.xw :global(.xw-bar) {
		height: 8px;
		border-radius: 4px;
		background: rgb(255 255 255 / 0.1);
		overflow: hidden;
	}
	.xw :global(.xw-bar > i) {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #ffcc33, #ff4418);
	}
</style>
