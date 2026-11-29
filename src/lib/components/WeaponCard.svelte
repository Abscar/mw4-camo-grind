<script lang="ts">
	import { tickLadder, tickPrestige } from '#lib/actions.ts';
	import { LADDER, MAX_LEVEL, PRESTIGE } from '#lib/data/camos.ts';
	import type { Weapon } from '#lib/data/weapons.ts';
	import { t } from '#lib/i18n/en.ts';
	import { progress } from '#lib/progress.svelte.ts';
	import { skinFor } from '#lib/skinPick.svelte.ts';
	import { META_RANKS } from '#lib/data/metaRanks.ts';
	import { BALANCE, BALANCE_PATCH } from '#lib/data/balance.ts';
	import { LOADOUT_CODES } from '#lib/data/loadoutCodes.ts';
	import { codeView } from '#lib/codeView.svelte.ts';
	import { feed } from '#lib/feed.svelte.ts';
	import { weaponSheet } from '#lib/weaponSheet.svelte.ts';
	import { shortDate } from '#lib/ui.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import CamoToggle from './CamoToggle.svelte';
	import MaxFx from './MaxFx.svelte';
	import WeaponCode from './WeaponCode.svelte';
	import WeaponIcon from './WeaponIcon.svelte';

	let {
		weapon,
		columns
	}: {
		weapon: Weapon;
		columns: string;
	} = $props();

	const level = $derived(progress.level(weapon.id));
	const maxed = $derived(level >= MAX_LEVEL);
	/**
	 * After Divergence (2026-11-28, the user: "the boxes should go once Divergence is unlocked, so I only see
	 * the Prestige camos"): a weapon with all of G / P / HB drops that row and its Prestige boxes move up.
	 */
	const ladderDone = $derived(maxed && progress.divergenceUnlocked);
	/**
	 * Same for Prestige (2026-11-28, the user: "when the last one is unlocked those boxes can just go"): a weapon
	 * with Pyroclast Cascade drops its Prestige row. Both done = no boxes, only the name, badges and META button.
	 */
	const prestigeDoneHere = $derived(progress.prestigeLevel(weapon.id) >= PRESTIGE.length);
	/**
	 * Checkpoint pips by the name (2026-11-29, the user: "small dots showing checkpoints … a little check right
	 * next to M4 once it's done"): HB = all of G / P / HB, DIV = maxed with Divergence unlocked (it wears it),
	 * CAS = Pyroclast Cascade. All three = one green check.
	 */
	const checkpoints = $derived(
		[
			maxed && { id: 'hb', ink: 'text-hb-ink', label: t.weapon.checkpoints.hb },
			ladderDone && { id: 'div', ink: 'text-div-ink', label: t.weapon.checkpoints.div },
			prestigeDoneHere && { id: 'cas', ink: 'text-pyro-ink', label: t.weapon.checkpoints.cas }
		].filter((c) => !!c)
	);
	const allDone = $derived(ladderDone && prestigeDoneHere);
	const rows = $derived((ladderDone ? 0 : 1) + (prestigeDoneHere ? 0 : 1));
	/** The mini picture: its own look, or the skin picked in the class's "Choose skins" (skinPick). */
	const skin = $derived(skinFor(weapon.id));
	const balance = $derived(BALANCE[weapon.id]);
	const note = $derived(progress.note(weapon.id));
	/**
	 * "MP meta" only where there's a clear basis in the right mode: the weapon list is Multiplayer's,
	 * so only guns in the Multiplayer overall top list (metaRanks.ts) that the sites agree on.
	 */
	const metaPick = $derived(META_RANKS.mp.overall.find((p) => p.id === weapon.id && p.verified));
	/** The meta loadout code the META button copies (loadoutCodes.ts); none for launchers / melee. */
	const codeEntry = $derived(LOADOUT_CODES[weapon.id]);
	const hasCode = $derived(!!codeEntry);
	/** The 3 challenges before Gold (ticked in the weapon card): diamonds on the G box while no Gold. */
	const specialsTotal = $derived(weapon.specials.length);
	const pips = $derived(specialsTotal && level === 0 ? progress.specialsDone(weapon.id, specialsTotal) : null);
	const goldReady = $derived(pips !== null && pips === specialsTotal);

	/** Abscar: a shine + smoke puff runs over the row when this tick maxed the weapon. */
	const shine = $derived(feed.lastMaxed?.weaponId === weapon.id ? feed.lastMaxed.id : 0);
	/** BurgiShop's max effect you wear (shop.ts slot `maxfx`, 2026-11-20): plays with it, in every theme. */
	const maxFx = $derived(squad.shop?.eq.maxfx ?? null);

	/** A ticked box's label says what unticking it also clears. */
	function extra(i: number): string {
		const parts: string[] = [];
		if (i < LADDER.length - 1 && level > i + 1 && progress.has(weapon.id, i)) {
			parts.push(t.weapon.untickClears(LADDER.slice(i + 1, level).map((c) => c.name).join(t.tickToast.and)));
		}
		if (i === LADDER.length - 1 && weapon.season !== 'launch') parts.push(t.weapon.s1Divergence);
		return parts.join('; ');
	}

	/** A ticked Prestige box's label says what unticking it also clears. */
	const prestigeLevel = $derived(progress.prestigeLevel(weapon.id));
	function prestigeExtra(i: number): string {
		if (i >= PRESTIGE.length - 1 || prestigeLevel <= i + 1) return '';
		return t.weapon.untickClears(PRESTIGE.slice(i + 1, prestigeLevel).map((c) => c.name).join(t.tickToast.and));
	}
</script>

<li
	class="weapon-row relative grid items-center gap-x-1.5 gap-y-1 rounded-[calc(var(--t-radius)-1px)] px-2 py-1 transition-colors hover:bg-panel-2"
	class:ladder-done={ladderDone}
	class:prestige-done={prestigeDoneHere}
	style:grid-template-columns={columns}
>
	<!-- name + cartoon: one button that opens the weapon's card (details); the boxes beside it change
	     progress. Nothing tappable sits inside anything else. The META button (copies the meta loadout
	     code) in its own column on the right, level with the name, so all the buttons in a box line up;
	     with "Show codes" on, the code itself as a small line underneath. -->
	<div class="weapon-main {rows === 2 ? 'row-span-2' : rows === 0 ? 'col-span-full' : ''} grid min-w-0 items-start gap-x-1 {hasCode ? 'has-code grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)]'}">
	<button
		type="button"
		class="weapon-open block min-w-0 text-left"
		aria-haspopup="dialog"
		onclick={() => weaponSheet.show(weapon.id)}
	>
		<span class="flex min-w-0 items-center gap-1">
			<span class="weapon-name block truncate font-semibold" title={weapon.name}>
				{weapon.name}
			</span>
			{#if allDone}
				<!-- every checkpoint done: one green check instead of the pips -->
				<span class="cp-done flex-none" title={t.weapon.checkpoints.done}
					><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"
						><path d="M3.8 8.4 6.7 11.2 12.2 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg
					><span class="sr-only">({t.weapon.checkpoints.done})</span></span
				>
			{:else if checkpoints.length}
				<span class="cp-pips flex flex-none items-center gap-[3px]" title={checkpoints.map((c) => c.label).join(' · ')}>
					{#each checkpoints as c (c.id)}<i class="cp-pip {c.ink}" data-cp={c.id} aria-hidden="true"></i>{/each}
					<span class="sr-only">({checkpoints.map((c) => c.label).join(', ')})</span>
				</span>
			{/if}
			<svg viewBox="0 0 16 16" class="open-chevron size-3.5 flex-none" aria-hidden="true" focusable="false"
				><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg
			>
		</span>
		<span class="weapon-badges flex flex-wrap items-center gap-1">
			{#if skin}
				<span class="relative flex-none">
					<WeaponIcon look={skin.look} camo={skin.camo} />
				</span>
			{/if}
			{#if weapon.season === 'season1'}
				<span
					class="font-head flex-none rounded-full border border-current px-1.5 text-[10px] leading-4 font-bold tracking-wider text-new-ink uppercase"
					title={t.weapon.newBadgeLong}>{t.weapon.newBadge}</span
				>
			{/if}
			{#if balance}
				<span
					class="balance-badge font-head flex-none"
					data-change={balance.change}
					title={t.weapon.balanceLong(balance.change, BALANCE_PATCH.name)}
					><span aria-hidden="true">{balance.change === 'buff' ? '▲' : '▼'}</span>{balance.change === 'buff'
						? t.weapon.buff
						: t.weapon.nerf}</span
				>
			{/if}
			{#if metaPick}
				<span class="meta-badge font-head flex-none" title={t.weapon.metaBadgeLong(shortDate(META_RANKS.mp.date), META_RANKS.mp.sources)}
					>{t.weapon.metaBadge}</span
				>
			{/if}
		</span>
		{#if pips !== null && pips > 0}
			<span class="progress-line num block text-[12px] leading-tight">{t.weapon.preGoldLine(pips, specialsTotal)}</span>
		{/if}
		<span class="sr-only"
			> – {t.weapon.openHint}</span
		>
	</button>
	<WeaponCode weaponId={weapon.id} weaponName={weapon.name} />
	{#if codeEntry && codeView.show}
		<p class="row-code col-span-full" title={codeEntry.note}>
			<span class="row-code-tag">{t.codes.tag}</span><span class="row-code-text">{codeEntry.code}</span>
		</p>
	{/if}
	</div>
	{#if !ladderDone}{#each LADDER as camo, i (camo.id)}
		<CamoToggle
			{camo}
			pressed={progress.has(weapon.id, i)}
			weaponName={weapon.name}
			ontoggle={() => tickLadder(weapon.id, i)}
			pips={i === 0 ? pips : null}
			ready={i === 0 && goldReady}
			note={extra(i)}
			unsure={i === LADDER.length - 1 && weapon.season !== 'launch'}
		/>
	{/each}{/if}
	<!-- the Prestige camos (2026-11-15), a row under G / P / HB; the name column spans both rows
	     (after Divergence a maxed weapon has only this row) -->
	{#if !prestigeDoneHere}{#each PRESTIGE as camo, i (camo.id)}
		<CamoToggle
			{camo}
			pressed={progress.hasPrestige(weapon.id, i)}
			weaponName={weapon.name}
			ontoggle={() => tickPrestige(weapon.id, i)}
			note={prestigeExtra(i)}
		/>
	{/each}{/if}

	{#if note}
		<button
			type="button"
			class="weapon-note col-span-full -my-1 flex min-h-11 min-w-0 items-center gap-1.5 rounded-[3px] px-1 py-0.5 text-left text-[12.5px] leading-snug"
			aria-haspopup="dialog"
			onclick={() => weaponSheet.show(weapon.id)}
		>
			<svg viewBox="0 0 16 16" class="size-3 flex-none" aria-hidden="true" focusable="false">
				<path
					d="M10.6 2.2l3.2 3.2-8.3 8.3-3.9.7.7-3.9zM9.4 3.4l3.2 3.2"
					fill="none"
					stroke="currentColor"
					stroke-width="1.6"
					stroke-linejoin="round"
				/>
			</svg>
			<span class="line-clamp-2 min-w-0 break-words"><span class="sr-only">{t.weapon.editNote}: </span>{note}</span>
		</button>
	{/if}

	{#key shine}
		{#if shine}
			<span class="max-shine" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
			<!-- your own max effect from BurgiShop (every theme), when you wear one -->
			{#if maxFx}<MaxFx kind={maxFx} />{/if}
		{/if}
	{/key}
</li>
