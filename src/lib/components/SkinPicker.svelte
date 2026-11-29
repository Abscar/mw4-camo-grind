<!--
	"Choose skins" next to a class's name (2026-11-29, the user: "en liten flake där det står choose skins …
	välja själv mellan Counter-Strike skinsen och de skins som man har låst upp själv och sätta på vapnen").
	A small tab in the class header; it opens a dialog with every gun of the class and its options as
	pictures: Original, the camos it has unlocked (locked ones greyed), and the CS2 skins drawn for that gun.
	Picks are per device (skinPick.svelte.ts) and show on the list's mini pictures and in the weapon card.
-->
<script lang="ts">
	import type { WeaponClass } from '#lib/data/weapons.ts';
	import { t } from '#lib/i18n/en.ts';
	import { bestCamo, skinOptions, type SkinOption } from '#lib/skinPick.ts';
	import { skinPick, unlockedCamos } from '#lib/skinPick.svelte.ts';
	import Dialog from './Dialog.svelte';
	import WeaponIcon from './WeaponIcon.svelte';

	let { cls }: { cls: WeaponClass } = $props();
	let open = $state(false);

	$effect(() => skinPick.load());

	const rows = $derived(
		open
			? cls.weapons.map((w) => {
					const unlocked = unlockedCamos(w.id);
					const opts = skinOptions(w.id, unlocked, t.skins.original);
					const current = opts.find((o) => o.id === (skinPick.picks[w.id] ?? 'orig') && !o.locked) ?? opts[0];
					return { weapon: w, unlocked, opts, current };
				})
			: []
	);

	const groups = (opts: SkinOption[]) => [
		{ key: 'camo', label: t.skins.camos, opts: opts.filter((o) => o.kind !== 'cs2') },
		{ key: 'cs2', label: t.skins.cs2, opts: opts.filter((o) => o.kind === 'cs2') }
	];

	function allOriginal() {
		skinPick.setMany(Object.fromEntries(cls.weapons.map((w) => [w.id, 'orig'])));
	}
	function allBest() {
		skinPick.setMany(Object.fromEntries(rows.map((r) => [r.weapon.id, bestCamo(r.unlocked) ?? 'orig'])));
	}
</script>

<button
	type="button"
	class="sk-btn"
	aria-label={t.skins.buttonLabel(cls.name)}
	title={t.skins.button}
	aria-haspopup="dialog"
	onclick={() => (open = true)}
>
	<span class="sk-tab font-head">
		<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"
			><path
				d="M8 1.6c-3.6 0-6.4 2.6-6.4 5.9 0 2.6 2 4.6 4.3 4.6.9 0 1.2-.5 1.2-1 0-.8-.6-1.1-.6-1.9 0-.9.7-1.5 1.6-1.5h1.7c2.2 0 4-1.1 4-3.4C13.8 2.9 11.2 1.6 8 1.6Z"
				fill="currentColor"
				opacity="0.9"
			/><circle cx="4.6" cy="7" r="1.05" fill="#ff5d5d" /><circle cx="6.6" cy="4.3" r="1.05" fill="#ffd34a" /><circle
				cx="9.7"
				cy="4"
				r="1.05"
				fill="#5fd07a"
			/><circle cx="11.9" cy="6.2" r="1.05" fill="#5fb6ff" /></svg
		><span>{t.skins.button}</span>
	</span>
</button>

<Dialog bind:open title={t.skins.title(cls.name)} class="sk-dlg">
	{#snippet custom(titleId)}
		<div class="sk-head">
			<h2 id={titleId} class="font-head text-base font-bold tracking-wide uppercase">{t.skins.title(cls.name)}</h2>
			<button type="button" class="sk-x" aria-label={t.skins.close} onclick={() => (open = false)}>
				<svg viewBox="0 0 16 16" class="size-4" aria-hidden="true"
					><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg
				>
			</button>
		</div>
		<div class="sk-body">
			<p class="text-[13px] text-muted">{t.skins.intro}</p>
			<div class="mt-3 flex flex-wrap gap-2">
				<button type="button" class="btn btn-sm" onclick={allOriginal}>{t.skins.allOriginal}</button>
				<button type="button" class="btn btn-sm" onclick={allBest}>{t.skins.allBest}</button>
			</div>
			<ul class="mt-4 flex flex-col gap-4">
				{#each rows as r (r.weapon.id)}
					<li class="sk-gun">
						<div class="flex items-center gap-3">
							<span class="sk-now"><WeaponIcon look={r.current.look} camo={r.current.camo} /></span>
							<div class="min-w-0">
								<p class="font-head text-sm font-bold">{r.weapon.name}</p>
								<p class="text-[12px] text-muted">{t.skins.wearing(r.current.label)}</p>
							</div>
						</div>
						{#each groups(r.opts) as g (g.key)}
							{#if g.opts.length > 0}
								<p class="sk-group font-head">{g.label}</p>
								<div class="sk-opts" role="group" aria-label="{r.weapon.name}: {g.label}">
									{#each g.opts as o (o.id)}
										<button
											type="button"
											class="sk-opt"
											data-kind={o.kind}
											data-skin={o.id}
											aria-pressed={r.current.id === o.id}
											disabled={o.locked}
											title={o.locked ? t.skins.lockedHint(o.label) : o.label}
											onclick={() => skinPick.set(r.weapon.id, o.id)}
										>
											<span class="sk-pic"><WeaponIcon look={o.look} camo={o.camo} /></span>
											<span class="sk-name">{o.label}</span>
											{#if o.locked}<span class="sk-lock">{t.skins.locked}</span>{/if}
										</button>
									{/each}
								</div>
							{/if}
						{/each}
					</li>
				{/each}
			</ul>
		</div>
	{/snippet}
</Dialog>

<style>
	.sk-btn {
		display: grid;
		place-items: center;
		min-height: 44px;
		margin-block: -12px;
		flex: none;
		color: inherit;
		cursor: pointer;
	}
	.sk-tab {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 24px;
		padding: 0 9px 0 7px;
		border: 1.5px solid color-mix(in srgb, var(--c, var(--t-accent)) 70%, transparent);
		border-radius: 999px;
		background: color-mix(in srgb, var(--c, var(--t-accent)) 16%, transparent);
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		white-space: nowrap;
		transition:
			background-color 0.15s,
			color 0.15s;
	}
	.sk-tab svg {
		width: 14px;
		height: 14px;
	}
	.sk-btn:hover .sk-tab {
		background: var(--c, var(--t-accent));
		color: #fff;
		text-shadow: 0 1px 1px rgb(0 0 0 / 0.5);
	}
	.sk-btn:focus-visible {
		outline: none;
	}
	.sk-btn:focus-visible .sk-tab {
		outline: 2px solid var(--t-accent);
		outline-offset: 2px;
	}

	:global(dialog.sk-dlg) {
		margin: auto;
		width: min(46rem, calc(100vw - 1rem));
		height: fit-content;
		max-height: min(90vh, 900px);
		padding: 0;
		display: none;
		flex-direction: column;
		border: 1px solid var(--t-line);
		border-top: 2px solid var(--t-accent);
		border-radius: 12px;
		background: var(--t-panel);
		color: var(--t-fg);
		box-shadow: 0 20px 50px rgb(0 0 0 / 0.55);
	}
	:global(dialog.sk-dlg[open]) {
		display: flex;
	}
	.sk-head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 8px 10px 18px;
		border-bottom: 1px solid var(--t-line);
	}
	.sk-head h2 {
		flex: 1;
	}
	.sk-x {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 999px;
		color: var(--t-muted);
	}
	.sk-x:hover {
		color: var(--t-fg);
	}
	.sk-body {
		overflow-y: auto;
		padding: 14px 18px 18px;
		overscroll-behavior: contain;
	}
	.sk-gun {
		padding: 12px;
		border: 1px solid var(--t-line);
		border-radius: 10px;
		background: color-mix(in srgb, var(--t-bg) 45%, transparent);
	}
	.sk-now :global(.weapon-icon) {
		width: 84px;
		height: auto;
	}
	.sk-group {
		margin: 12px 0 6px;
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--t-muted);
	}
	.sk-opts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
		gap: 6px;
	}
	.sk-opt {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		min-height: 64px;
		padding: 6px 4px 5px;
		border: 1.5px solid var(--t-line);
		border-radius: 8px;
		background: var(--t-panel);
		color: var(--t-fg);
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.sk-opt:not(:disabled):hover {
		border-color: var(--t-muted);
	}
	.sk-opt[aria-pressed='true'] {
		border-color: var(--t-accent);
		background: color-mix(in srgb, var(--t-accent) 16%, var(--t-panel));
		box-shadow: 0 0 0 1px var(--t-accent);
	}
	.sk-opt[aria-pressed='true']::after {
		content: '✔';
		position: absolute;
		top: 2px;
		right: 5px;
		font-size: 11px;
		font-weight: 800;
		color: var(--t-accent);
	}
	.sk-opt:disabled {
		opacity: 0.42;
		cursor: not-allowed;
	}
	.sk-opt:disabled .sk-pic {
		filter: grayscale(1);
	}
	.sk-pic :global(.weapon-icon) {
		width: 70px;
		height: auto;
	}
	.sk-name {
		font-size: 11px;
		line-height: 1.2;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.sk-opt[data-kind='cs2'] .sk-name {
		color: var(--t-fg);
	}
	.sk-lock {
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--t-muted);
	}
</style>
