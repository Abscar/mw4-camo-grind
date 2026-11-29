<script lang="ts">
	import { META_RANKS } from '#lib/data/metaRanks.ts';
	import { LOADOUT_CODES } from '#lib/data/loadoutCodes.ts';
	import { WEAPON_BY_ID } from '#lib/data/weapons.ts';
	import { WEAPON_LOOKS } from '#lib/data/weaponLooks.ts';
	import { copyCode } from '#lib/browser.ts';
	import { W } from '#lib/i18n/widgets.ts';
	import WeaponIcon from '../WeaponIcon.svelte';
	import WidgetCard from './WidgetCard.svelte';

	const top = META_RANKS.mp.overall[0];
	const gun = top ? WEAPON_BY_ID.get(top.id) : undefined;
	const code = top ? LOADOUT_CODES[top.id]?.code : undefined;
	let copied = $state(false);
	let btn: HTMLButtonElement | undefined = $state();

	async function copy() {
		if (!code) return;
		copied = await copyCode(code, btn ?? null);
		setTimeout(() => (copied = false), 2500);
	}
</script>

<WidgetCard title={W.names.meta} kind="meta" width={270}>
	{#if top && gun}
		<p class="xw-muted">{W.meta.mp}</p>
		<div class="flex items-center gap-2.5">
			{#if WEAPON_LOOKS[top.id]}<span class="mt-gun"><WeaponIcon look={WEAPON_LOOKS[top.id]} /></span>{/if}
			<div>
				<p class="text-[17px] font-extrabold text-white">{gun.name}</p>
				<p class="text-[12px] font-bold text-[#ffc74a]">{W.meta.tier(top.tier)}</p>
			</div>
		</div>
		{#if code}
			<p class="mt-1.5 font-mono text-[12px] tracking-wide text-[#ffd772]">{code}</p>
			<button type="button" bind:this={btn} class="xw-btn solid mt-1.5" onclick={copy}>{copied ? W.meta.copied : W.meta.copy}</button>
		{:else}
			<p class="xw-muted mt-1.5">{W.meta.noCode}</p>
		{/if}
	{/if}
</WidgetCard>

<style>
	.mt-gun :global(.weapon-icon) {
		width: 84px;
		height: 33px;
	}
</style>
