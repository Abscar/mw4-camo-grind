<!--
	A gun's picture in the Abscars Madness menus and drops: the GPT-painted cartoon (playerGuns.ts, 2026-12-02) in its
	camo when there is one, else the site's WeaponIcon cartoon.
-->
<script lang="ts">
	import WeaponIcon from '../WeaponIcon.svelte';
	import { camoLook } from '#lib/data/weaponLooks.ts';
	import type { IconCamo } from '#lib/data/camos.ts';
	import { gunOf } from '#lib/mayhem/guns.ts';
	import { hasGunPic, playerGunUrl } from '#lib/mayhem/playerGuns.ts';

	let { id, camo = null }: { id: string; camo?: IconCamo | null } = $props();
	let tick = $state(0);
	const url = $derived.by(() => {
		void tick;
		return hasGunPic(id) ? playerGunUrl(id, gunOf(id).kind, camo, () => tick++) : null;
	});
	const look = $derived(camoLook(id));
</script>

{#if url}
	<img class="mad-gun" src={url} alt="" draggable="false" />
{:else if look}
	<WeaponIcon {look} {camo} />
{/if}

<style>
	.mad-gun {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.55));
	}
</style>
