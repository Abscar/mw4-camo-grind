<script lang="ts">
	/**
	 * Madness Brawl's own settings (2026-11-29, the user: "inställningar för fightläget, typ svårighetsgrad och rondtid"):
	 * brawls on / off, difficulty, round clock, the key strip. Shown in the brawl (⚙ next to MOVES) and in the game's
	 * Settings (Comms room). Saved with the rest of the Madness settings (controls.ts `brawl`).
	 */
	import { FIGHT_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { BRAWL_DIFFS, ROUND_TIMES } from '#lib/mayhem/fight.ts';
	import { STYLE_PICKS, STYLES } from '#lib/mayhem/fightStyles.ts';
	import { ATK_RESERVED, bindAtk, BRAWL_BTNS, DEFAULT_ATK, keyLabel, type BrawlBtn, type BrawlSettings } from '#lib/mayhem/controls.ts';
	import { untrack } from 'svelte';
	import { BINDABLE, DEFAULT_FIGHT_BINDS, DEFAULT_KNOCK_BINDS, FIGHT_ACTS, KNOCK_ACTS, PAD_BTNS, PAD_LABEL, bindPad, firstPad, padLabel, padName, readPad, type PadBinds, type PadBtn } from '#lib/mayhem/gamepad.ts';

	interface Props {
		value: BrawlSettings;
		onchange: (v: BrawlSettings) => void;
		/** shown inside a brawl: round time changes say they count from the next brawl */
		live?: boolean;
	}
	let { value, onchange, live = false }: Props = $props();
	const set = (part: Partial<BrawlSettings>) => onchange({ ...value, ...part });

	// ---------- a controller (gamepad.ts): is one there, which buttons are down, and giving an action a new button ----------
	// (the browser only shows a controller after a button on it was pressed)
	let padThere = $state(false);
	let padId = $state('');
	/** the buttons held right now: they light up in the test tray */
	let padDown = $state<PadBtn[]>([]);
	let stick = $state({ x: 0, y: 0 });
	type PadGroup = 'fight' | 'knock';
	/** an action waiting for its new button */
	let padWait = $state<{ g: PadGroup; a: string } | null>(null);
	const padGroups = $derived([
		{ id: 'fight' as PadGroup, title: T.set.padFight, acts: FIGHT_ACTS as readonly string[], names: T.set.padActs, binds: value.pad.fight as PadBinds<string>, def: DEFAULT_FIGHT_BINDS as PadBinds<string> },
		{ id: 'knock' as PadGroup, title: T.set.padKnock, acts: KNOCK_ACTS as readonly string[], names: T.set.knockActs, binds: value.pad.knock as PadBinds<string>, def: DEFAULT_KNOCK_BINDS as PadBinds<string> }
	]);
	const setBinds = (g: PadGroup, b: PadBinds<string>) => set({ pad: { ...value.pad, [g]: b } });
	$effect(() => {
		let raf = 0;
		let was: Partial<Record<PadBtn, boolean>> = {};
		let key = '';
		const tick = () => {
			raf = requestAnimationFrame(tick);
			const p = firstPad();
			if (!p) {
				if (padThere) {
					padThere = false;
					padDown = [];
					key = '';
				}
				return;
			}
			if (!padThere) {
				padThere = true;
				padId = padName(p.id);
			}
			const now = readPad(p);
			const down = PAD_BTNS.filter((b) => now[b]);
			if (down.join() !== key) {
				key = down.join();
				padDown = down;
			}
			const x = Math.round((p.axes[0] ?? 0) * 10) / 10;
			const y = Math.round((p.axes[1] ?? 0) * 10) / 10;
			if (x !== stick.x || y !== stick.y) stick = { x, y };
			const w = padWait;
			if (w) {
				const hit = BINDABLE.find((b) => now[b] && !was[b]);
				if (hit) {
					const g = padGroups.find((o) => o.id === w.g);
					if (g) setBinds(w.g, bindPad(g.binds, w.a, hit));
					padWait = null;
				}
			}
			was = now;
		};
		untrack(() => (raf = requestAnimationFrame(tick)));
		return () => cancelAnimationFrame(raf);
	});
	$effect(() => {
		if (!padWait) return;
		const esc = (e: KeyboardEvent) => {
			if (e.code !== 'Escape') return;
			e.preventDefault();
			e.stopImmediatePropagation();
			padWait = null;
		};
		const away = (e: PointerEvent) => {
			if (!(e.target as HTMLElement).closest?.('[data-bind-wait]')) padWait = null;
		};
		window.addEventListener('keydown', esc, true);
		window.addEventListener('pointerdown', away, true);
		return () => {
			window.removeEventListener('keydown', esc, true);
			window.removeEventListener('pointerdown', away, true);
		};
	});

	// ---------- attack keys: click one, press the new key ----------
	let wait = $state<BrawlBtn | null>(null);
	const atkChanged = $derived(BRAWL_BTNS.some((b) => value.atk[b] !== DEFAULT_ATK[b]));
	$effect(() => {
		if (!wait) return;
		const b = wait;
		// capture on the window: runs before the game's own key handling (which steps aside while a key is awaited)
		const grab = (e: KeyboardEvent) => {
			if (e.repeat) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			if (e.code !== 'Escape' && !ATK_RESERVED.has(e.code)) set({ atk: bindAtk(value.atk, b, e.code) });
			wait = null;
		};
		const away = (e: PointerEvent) => {
			if (!(e.target as HTMLElement).closest?.('[data-bind-wait]')) wait = null;
		};
		window.addEventListener('keydown', grab, true);
		window.addEventListener('pointerdown', away, true);
		return () => {
			window.removeEventListener('keydown', grab, true);
			window.removeEventListener('pointerdown', away, true);
		};
	});
</script>

<div class="bs">
	<div class="bs-row" role="radiogroup" aria-label={T.set.diff}>
		<span class="bs-l">{T.set.diff}<small>{T.set.diffHelp[value.diff]}</small></span>
		<div class="bs-seg">
			{#each BRAWL_DIFFS as d (d)}
				<button type="button" role="radio" aria-checked={value.diff === d} class:on={value.diff === d} data-d={d} onclick={() => set({ diff: d })}>{T.set.diffs[d]}</button>
			{/each}
		</div>
	</div>
	<div class="bs-row" role="radiogroup" aria-label={T.set.style}>
		<span class="bs-l">{T.set.style}<small>{value.style === 'auto' ? T.set.styleAuto : STYLES[value.style].blurb}{live ? ' · ' + T.set.styleLive : ''}</small></span>
		<div class="bs-seg">
			{#each STYLE_PICKS as s (s)}
				<button type="button" role="radio" aria-checked={value.style === s} class:on={value.style === s} data-style={s} onclick={() => set({ style: s })}>{s === 'auto' ? T.set.styleAutoName : STYLES[s].name}</button>
			{/each}
		</div>
	</div>
	<div class="bs-row" role="radiogroup" aria-label={T.set.time}>
		<span class="bs-l">{T.set.time}<small>{live ? T.set.timeLive : T.set.timeHelp}</small></span>
		<div class="bs-seg">
			{#each ROUND_TIMES as s (s)}
				<button type="button" role="radio" aria-checked={value.secs === s} class:on={value.secs === s} onclick={() => set({ secs: s })}>{s ? T.set.secs(s) : '∞'}</button>
			{/each}
		</div>
	</div>
	<div class="bs-row">
		<span class="bs-head">
			<span class="bs-l">{T.set.atk}<small>{T.set.atkHelp}</small></span>
			{#if atkChanged}<button type="button" class="bs-reset" onclick={() => set({ atk: { ...DEFAULT_ATK } })}>{T.set.atkReset}</button>{/if}
		</span>
		<div class="bs-keys">
			{#each BRAWL_BTNS as b (b)}
				{@const on = wait === b}
				<button type="button" class="bs-key" class:on data-b={b} data-bind-wait={on || undefined} aria-label={T.set.atkBind(T.touch[b], keyLabel(value.atk[b]))} onclick={() => (wait = on ? null : b)}>
					<span class="cap" class:empty={!value.atk[b]}>{on ? T.set.atkPress : keyLabel(value.atk[b])}</span>
					<span class="nm">{T.touch[b]}</span>
				</button>
			{/each}
		</div>
	</div>
	<div class="bs-row" data-pad-box>
		<span class="bs-l">{T.set.pad}<small class:ok={padThere}>{padThere ? T.set.padName(padId) : T.set.padOff}</small></span>
		<div class="bs-test" class:off={!padThere}>
			<span class="bs-l">{T.set.padTest}<small>{T.set.padTestHelp}</small></span>
			<div class="bs-test-row">
				<span class="bs-stick" role="img" aria-label={T.set.padStick} title={T.set.padStick}><i style:left="{50 + stick.x * 34}%" style:top="{50 + stick.y * 34}%"></i></span>
				<ul class="bs-lights">
					{#each PAD_BTNS as b (b)}<li class:lit={padDown.includes(b)} data-pb={b}>{PAD_LABEL[b]}</li>{/each}
				</ul>
			</div>
		</div>
		{#each padGroups as g (g.id)}
			<span class="bs-head">
				<span class="bs-l">{g.title}</span>
				{#if g.acts.some((a) => g.binds[a] !== g.def[a])}<button type="button" class="bs-reset" data-pad-reset={g.id} onclick={() => setBinds(g.id, { ...g.def })}>{T.set.padReset}</button>{/if}
			</span>
			<div class="bs-keys wide">
				{#each g.acts as a (a)}
					{@const on = padWait?.g === g.id && padWait.a === a}
					<button type="button" class="bs-key" class:on data-pa="{g.id}-{a}" data-bind-wait={on || undefined} aria-label={T.set.padBind(g.names[a], padLabel(g.binds[a]))} onclick={() => (padWait = on ? null : { g: g.id, a })}>
						<span class="cap" class:empty={!g.binds[a]}>{on ? T.set.padPress : padLabel(g.binds[a])}</span>
						<span class="nm">{g.names[a]}</span>
					</button>
				{/each}
			</div>
		{/each}
		<small>{T.set.padHelp}</small>
	</div>
	<label class="bs-check">
		<input type="checkbox" checked={value.strip} onchange={(e) => set({ strip: e.currentTarget.checked })} />
		<span>{T.set.strip}</span>
	</label>
	<label class="bs-check">
		<input type="checkbox" checked={value.on} onchange={(e) => set({ on: e.currentTarget.checked })} />
		<span>{T.set.on}<small>{T.set.onHelp}</small></span>
	</label>
</div>

<style>
	/* the same rail + pill and toggle rows as the rest of the menus (madness-ui.css) */
	.bs {
		--mx-tog: var(--bs-on, #c84a5e);
		display: grid;
		gap: 12px;
		width: 100%;
		text-align: left;
	}
	.bs-row {
		display: grid;
		gap: 7px;
	}
	.bs-l,
	.bs-check span {
		display: flex;
		flex-direction: column;
		gap: 1px;
		font-weight: 800;
		font-size: 13px;
	}
	small {
		font-weight: 500;
		font-size: 11.5px;
		color: rgb(238 247 230 / 0.5);
	}
	.bs-seg {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.26));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.bs-seg button {
		flex: 1 1 0;
		min-width: 56px;
		min-height: 42px;
		padding: 0 10px;
		border-radius: 6px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(238 247 230 / 0.66);
		font: 800 13px Bahnschrift, sans-serif;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.bs-seg button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	/* the accent comes from where it sits (the game's settings are orange, the brawl's pink) */
	.bs-seg button.on {
		--c: var(--bs-on, #c84a5e);
		border-color: color-mix(in srgb, var(--c) 60%, white);
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 60%, white), var(--c) 60%, color-mix(in srgb, var(--c) 82%, black));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px color-mix(in srgb, var(--c) 60%, transparent);
		color: var(--bs-on-ink, #fff);
	}
	.bs-seg button.on[data-d='easy'] {
		--c: #7a9a48;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.4);
	}
	.bs-seg button.on[data-d='brutal'] {
		--c: #c41a22;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.4);
	}
	/* a toggle row: the words left, the switch right */
	.bs-check {
		display: flex;
		flex-direction: row-reverse;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		min-height: 48px;
		padding: 4px 0;
		border-top: 1px solid rgb(255 255 255 / 0.05);
		cursor: pointer;
	}
	.bs-check span {
		flex: 1;
		line-height: 1.3;
	}
	/* attack keys: four keycaps, each with its move under it */
	.bs-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	.bs-reset {
		flex: none;
		min-height: 44px;
		padding: 0 12px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.14);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.03));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12), 0 2px 5px rgb(0 0 0 / 0.4);
		color: rgb(238 247 230 / 0.85);
		font: 800 12px Bahnschrift, sans-serif;
		cursor: pointer;
	}
	.bs-reset:hover {
		color: #fff;
		border-color: rgb(255 255 255 / 0.28);
	}
	.bs-keys {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 8px;
		padding: 8px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.26));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	@media (max-width: 420px) {
		.bs-keys {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.bs-key {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 2px 0 4px;
		background: none;
		border: 0;
		color: inherit;
		cursor: pointer;
	}
	.bs-key .cap {
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 76px;
		min-height: 46px;
		padding: 0 6px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.2);
		border-bottom-color: rgb(0 0 0 / 0.5);
		background: linear-gradient(180deg, #4a4f58, #2c3038 55%, #23262d);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.22),
			inset 0 -3px 0 rgb(0 0 0 / 0.35),
			0 3px 0 #15171b,
			0 5px 9px rgb(0 0 0 / 0.5);
		color: #fff;
		font: 900 17px Bahnschrift, sans-serif;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.6);
		transition:
			transform 0.1s,
			box-shadow 0.1s,
			background 0.15s;
	}
	/* each move keeps its colour: punches warm, kicks cool, heavies brighter */
	.bs-key[data-b='p'] .cap { border-top-color: #ffb36b; }
	.bs-key[data-b='h'] .cap { border-top-color: #ff5a4a; }
	.bs-key[data-b='k'] .cap { border-top-color: #6fd0ff; }
	.bs-key[data-b='x'] .cap { border-top-color: #4a7dff; }
	.bs-key[data-b='t'] .cap { border-top-color: #7ee08f; }
	.bs-key:hover .cap {
		background: linear-gradient(180deg, #565c66, #343842 55%, #2a2d35);
	}
	.bs-key:active .cap {
		transform: translateY(2px);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			inset 0 -2px 0 rgb(0 0 0 / 0.35),
			0 1px 0 #15171b,
			0 2px 5px rgb(0 0 0 / 0.5);
	}
	.bs-key .cap.empty {
		color: rgb(255 255 255 / 0.35);
	}
	.bs-key.on .cap {
		--c: var(--bs-on, #c84a5e);
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 55%, white), var(--c) 60%, color-mix(in srgb, var(--c) 80%, black));
		color: var(--bs-on-ink, #fff);
		font-size: 12px;
		text-shadow: none;
		animation: bs-blink 0.9s ease-in-out infinite;
	}
	@keyframes bs-blink {
		50% {
			filter: brightness(1.25);
		}
	}
	.bs-key .nm {
		font-size: 11px;
		font-weight: 700;
		line-height: 1.15;
		text-align: center;
		color: rgb(238 247 230 / 0.66);
	}
	/* the controller: a test tray (every button is a small cap that lights up while it is held, the stick a dot in
	   a well) and the same keycaps as the attack keys for giving an action its button */
	small.ok {
		color: #7ee08f;
	}
	.bs-test {
		display: grid;
		gap: 9px;
		padding: 10px 12px 12px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.26));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
		transition: opacity 0.2s;
	}
	.bs-test.off {
		opacity: 0.55;
	}
	.bs-test-row {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.bs-stick {
		position: relative;
		flex: none;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.14);
		background: radial-gradient(circle at 50% 35%, #2a2d35, #15171b 75%);
		box-shadow:
			inset 0 3px 7px rgb(0 0 0 / 0.7),
			0 1px 0 rgb(255 255 255 / 0.08);
	}
	.bs-stick i {
		position: absolute;
		width: 22px;
		height: 22px;
		margin: -11px 0 0 -11px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.25);
		background: radial-gradient(circle at 40% 30%, #6a707c, #343842 70%);
		box-shadow: 0 2px 5px rgb(0 0 0 / 0.6);
		transition:
			left 0.05s linear,
			top 0.05s linear;
	}
	.bs-lights {
		flex: 1;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bs-lights li {
		display: grid;
		place-items: center;
		min-width: 38px;
		height: 32px;
		padding: 0 8px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.2);
		border-bottom-color: rgb(0 0 0 / 0.5);
		background: linear-gradient(180deg, #4a4f58, #2c3038 55%, #23262d);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.22),
			0 2px 0 #15171b;
		color: rgb(255 255 255 / 0.8);
		font: 900 13px Bahnschrift, sans-serif;
		transition:
			background 0.08s,
			transform 0.08s,
			box-shadow 0.08s;
	}
	.bs-lights li.lit {
		--c: var(--bs-on, #c84a5e);
		border-color: color-mix(in srgb, var(--c) 60%, white);
		background: linear-gradient(180deg, color-mix(in srgb, var(--c) 55%, white), var(--c) 60%, color-mix(in srgb, var(--c) 80%, black));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 0 14px -1px color-mix(in srgb, var(--c) 70%, transparent);
		color: var(--bs-on-ink, #fff);
		transform: translateY(2px);
	}
	.bs-keys.wide {
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
	}
	.bs-key:focus-visible {
		outline: none;
	}
	.bs-key:focus-visible .cap {
		outline: 2px solid var(--bs-on, #c84a5e);
		outline-offset: 2px;
	}
</style>
