<!--
	A painted Madness icon (uiIcons.ts) in place of an emoji (2026-12-03, the user: "kör 1-2-3", the menus' emoji became
	GPT-painted icons). Sits in a line of text like an emoji did: 1.25em, nudged down to the text's middle.
-->
<script lang="ts">
	import { ICON, type IconId } from '#lib/mayhem/uiIcons.ts';

	let { id, alt = '' }: { id: IconId; alt?: string } = $props();
</script>

<img class="mi" src={ICON[id]} {alt} draggable="false" aria-hidden={alt ? undefined : 'true'} />

<style>
	.mi {
		display: inline-block;
		width: 1.25em;
		height: 1.25em;
		object-fit: contain;
		vertical-align: -0.28em;
		filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.45));
		pointer-events: none;
	}
</style>
