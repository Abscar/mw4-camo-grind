<script lang="ts">
	// A melee weapon's drawing (mayhem/meleeArt.ts) as an inline SVG: on the floor, in the Armory, in the weapon picker.
	import { meleeBox, meleeInner } from '#lib/mayhem/meleeArt.ts';

	let { id }: { id: string } = $props();
	const u = $props.id();
	const box = $derived(meleeBox(id));
</script>

{#if box}
	<svg class="weapon-icon melee-icon" viewBox="0 0 {box.w} {box.h}" aria-hidden="true">
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own drawing, no user text -->
		{@html meleeInner(id, `mi${u}`)}
	</svg>
{/if}
