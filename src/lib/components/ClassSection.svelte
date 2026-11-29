<script lang="ts">
	import { LADDER, MAX_LEVEL, PRESTIGE } from '#lib/data/camos.ts';
	import type { Weapon, WeaponClass } from '#lib/data/weapons.ts';
	import { t } from '#lib/i18n/en.ts';
	import { progress } from '#lib/progress.svelte.ts';
	import { hoverTip } from '#lib/hoverTip.ts';
	import { CAMO_INK, percent } from '#lib/ui.ts';
	import CardSkinDeco from './CardSkinDeco.svelte';
	import ClassChallenges from './ClassChallenges.svelte';
	import NukeOperator from './NukeOperator.svelte';
	import SkinPicker from './SkinPicker.svelte';
	import WeaponCard from './WeaponCard.svelte';

	/** The class box the nuke operator peeks out of (he carries an SMG). */
	const PEEK_CLASS = 'smgs';

	let {
		cls,
		number,
		visible
	}: {
		cls: WeaponClass;
		/** 1-based position of the class in the data (drives its accent colour). */
		number: number;
		/** The weapons left after search / "hide maxed". */
		visible: Weapon[];
	} = $props();

	const columns = `minmax(0, 1fr) repeat(${LADDER.length}, 2.75rem)`;
	const total = $derived(cls.weapons.length);
	const counts = $derived(LADDER.map((_, i) => cls.weapons.filter((w) => progress.has(w.id, i)).length));
	/** Weapons in the class with Pyroclast Cascade (all three Prestige camos). */
	const prestigeDone = $derived(cls.weapons.filter((w) => progress.hasPrestige(w.id, PRESTIGE.length - 1)).length);
	const done = $derived(cls.weapons.reduce((sum, w) => sum + progress.level(w.id), 0));
	const pct = $derived(percent(done, total * MAX_LEVEL));
	const maxed = $derived(done === total * MAX_LEVEL);
	/** After Divergence every shown weapon with G / P / HB has only its Prestige row (WeaponCard), so the heading too. */
	const onlyPrestige = $derived(
		progress.divergenceUnlocked && visible.length > 0 && visible.every((w) => progress.level(w.id) >= MAX_LEVEL)
	);
	/** A weapon with Pyroclast Cascade has no Prestige row (WeaponCard); when none shown has one, the heading drops it too. */
	const noPrestige = $derived(
		visible.length > 0 && visible.every((w) => progress.prestigeLevel(w.id) >= PRESTIGE.length)
	);
	const headingId = $derived(`class-${cls.id}`);
	/** For the Terminator card look's HUD: the first camo not every weapon in the class has yet. */
	const nextCamo = $derived.by(() => {
		const i = counts.findIndex((n) => n < total);
		if (i >= 0) return LADDER[i].short;
		const p = PRESTIGE.findIndex((_, k) => cls.weapons.some((w) => !progress.hasPrestige(w.id, k)));
		return p >= 0 ? PRESTIGE[p].short : 'NONE';
	});
</script>

<section
	class="class-card weapon-class relative isolate flex flex-col overflow-hidden rounded-card bg-panel shadow-card"
	style:--c="var(--class-{number}, var(--t-accent))"
	aria-labelledby={headingId}
>
	<CardSkinDeco classId={cls.id} {number} name={cls.name} {pct} next={nextCamo} />
	<header class="class-head flex items-center gap-2.5 px-4 py-3">
		<span class="class-no font-head text-xs font-bold tracking-wider" aria-hidden="true"
			>{t.cls.number(number)}</span
		>
		<h2 id={headingId} class="class-title font-head flex-1 text-[15px] font-bold tracking-wide uppercase">
			{cls.name}
		</h2>
		<span class="font-head font-bold tabular-nums">{pct}%</span>
		<ClassChallenges {cls} />
	</header>

	<div class="px-4 pt-1 pb-3">
		<div class="bar" style:--k="var(--c)"><i style:width="{pct}%"></i></div>
		<div class="font-head mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-semibold text-muted tabular-nums">
			{#each LADDER as camo, i (camo.id)}
				{@const fact = cls.challenges[camo.id]}
				<span
					class="col-tip"
					use:hoverTip={{
						label: camo.name,
						text: fact.text,
						ink: CAMO_INK[camo.id],
						flag: fact.verified ? undefined : t.unverified
					}}>{camo.short} <b class="font-bold {CAMO_INK[camo.id]}">{counts[i]}/{total}</b></span
				>
			{/each}
			{#if prestigeDone > 0}
				{@const last = PRESTIGE[PRESTIGE.length - 1]}
				<span class="col-tip" use:hoverTip={{ label: last.name, text: last.challenge, ink: CAMO_INK[last.id] }}
					>{last.short} <b class="font-bold text-pyro-ink">{prestigeDone}/{total}</b></span
				>
			{/if}
			{#if maxed}
				<span class="ml-auto text-[11px] font-bold tracking-wider text-div-ink uppercase">{t.cls.maxed}</span>
			{/if}
			<!-- "Choose skins" right under the class name (in the header it pushed long names onto two lines) -->
			<span class="flex {maxed ? '' : 'ml-auto'}"><SkinPicker {cls} /></span>
		</div>
	</div>

	<div
		class="font-head relative grid items-center gap-1.5 border-t border-line px-4 pt-2 pb-1 text-[10.5px] font-bold tracking-[0.12em] text-muted uppercase"
		style:grid-template-columns={columns}
		aria-hidden="true"
	>
		<span>{t.weapon.column}</span>
		{#if !onlyPrestige}
		<!-- hover a camo's letters (mouse) = its challenge; touch screens use the "?" in the header -->
		{#each LADDER as camo (camo.id)}
			{@const fact = cls.challenges[camo.id]}
			<span
				class="col-tip text-center {CAMO_INK[camo.id]}"
				use:hoverTip={{
					label: camo.name,
					text: fact.text,
					ink: CAMO_INK[camo.id],
					flag: fact.verified ? undefined : t.unverified
				}}>{camo.short}</span
			>
		{/each}
		<!-- second line: the Prestige camos' row under G / P / HB -->
		{#if !noPrestige}<span class="text-[9.5px] tracking-[0.1em]">{t.weapon.prestigeColumn}</span>{/if}
		{/if}
		{#if !noPrestige}{#each PRESTIGE as camo (camo.id)}
			<span
				class="col-tip text-center {onlyPrestige ? '' : 'text-[9.5px]'} {CAMO_INK[camo.id]}"
				use:hoverTip={{ label: camo.name, text: camo.challenge, ink: CAMO_INK[camo.id] }}>{camo.short}</span
			>
		{/each}{/if}
		{#if cls.id === PEEK_CLASS}
			<!-- Abscar easter egg: the friend's operator peeks over this line now and then (absolute, so no grid cell) -->
			<div class="abscar-only op-peek" class:op-peek-maxed={maxed}><NukeOperator variant="peek" /></div>
		{/if}
	</div>

	{#if visible.length > 0}
		<!-- flex-1: boxes in a row are equally tall; the list takes the extra room -->
		<ul class="flex-1 px-2 pb-2">
			{#each visible as weapon (weapon.id)}
				<WeaponCard {weapon} {columns} />
			{/each}
		</ul>
	{:else}
		<p class="flex-1 px-4 pt-1 pb-3 text-sm text-muted">{t.cls.allHidden}</p>
	{/if}
</section>
