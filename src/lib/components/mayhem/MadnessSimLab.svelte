<script lang="ts">
	/**
	 * The Simulation room's panel (simLab.ts): Zombie Waves, the Madness Lab and Run Home, each with a Start button, a
	 * settings drawer (every knob is a row of choices) and saved presets that start the game with one tap.
	 */
	import { SPECIALS } from '#lib/mayhem/engine.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import {
		LAB_CHOICES,
		NAME_MAX,
		addPreset,
		cleanName,
		isPlain,
		labDefaults,
		readPresets,
		writePresets,
		type LabGame,
		type LabPreset,
		type LabSettings
	} from '#lib/mayhem/simLab.ts';

	let { simBest, onstart }: { simBest: number; onstart: (game: LabGame, s: LabSettings | null, name?: string) => void } = $props();

	const L = M.sim.lab;
	type Key = keyof LabSettings;
	type Opt = { v: unknown; label: string };
	const onOff: Opt[] = [
		{ v: false, label: L.off },
		{ v: true, label: L.on }
	];
	const OPTS: Record<Key, Opt[]> = {
		god: onOff,
		ammo: onOff,
		traps: [
			{ v: true, label: L.on },
			{ v: false, label: L.off }
		],
		pace: LAB_CHOICES.pace.map((v) => ({ v, label: L.pace[v] })),
		wave: LAB_CHOICES.wave.map((v) => ({ v, label: String(v) })),
		horde: LAB_CHOICES.horde.map((v) => ({ v, label: L.horde(v) })),
		zspeed: LAB_CHOICES.zspeed.map((v) => ({ v, label: L.zspeed[v] })),
		special: [{ v: 'random', label: L.random }, ...SPECIALS.map((k) => ({ v: k, label: L.specials[k] ?? k }))],
		fill: LAB_CHOICES.fill.map((v) => ({ v, label: L.fill[v] })),
		cool: LAB_CHOICES.cool.map((v) => ({ v, label: L.cool(v) })),
		clock: LAB_CHOICES.clock.map((v) => ({ v, label: L.clock(v) })),
		dogs: LAB_CHOICES.dogs.map((v) => ({ v, label: L.dogs[v] })),
		dummy: LAB_CHOICES.dummy.map((v) => ({ v, label: L.dummy[v] })),
		foe: LAB_CHOICES.foe.map((v) => ({ v, label: L.foe[v] })),
		refill: [
			{ v: true, label: L.on },
			{ v: false, label: L.off }
		],
		rage: [
			{ v: true, label: L.on },
			{ v: false, label: L.off }
		]
	};
	const ROWS: Record<LabGame, Key[]> = {
		zombies: ['wave', 'horde', 'zspeed', 'god', 'ammo', 'fill', 'special', 'cool', 'pace'],
		madness: ['special', 'fill', 'cool', 'god', 'ammo', 'wave', 'horde', 'zspeed', 'pace'],
		home: ['clock', 'dogs', 'traps', 'pace'],
		fight: ['dummy', 'foe', 'refill', 'rage']
	};
	const CARDS: { game: LabGame; icon: string; title: string; text: string }[] = [
		{ game: 'zombies', icon: '🧟', title: M.sim.zombies, text: M.sim.zombiesText },
		{ game: 'madness', icon: '⚡', title: L.madness, text: L.madnessText },
		{ game: 'home', icon: '🏃', title: L.home, text: L.homeText },
		{ game: 'fight', icon: '🥊', title: L.fight, text: L.fightText }
	];
	/** the Madness Bar card: every minigame on its own, one tap = that special on repeat */
	function bar(k: (typeof SPECIALS)[number]) {
		onstart('madness', { ...labDefaults('madness'), special: k }, L.specials[k] ?? k);
	}

	let presets = $state<LabPreset[]>(readPresets(SPECIALS));
	let edit = $state<Record<LabGame, LabSettings>>({ zombies: labDefaults('zombies'), madness: labDefaults('madness'), home: labDefaults('home'), fight: labDefaults('fight') });
	let open = $state<LabGame | null>(null);
	let names = $state<Record<LabGame, string>>({ zombies: '', madness: '', home: '', fight: '' });
	let note = $state<{ game: LabGame; text: string } | null>(null);
	let askDel = $state<string | null>(null);

	function set(game: LabGame, k: Key, v: unknown) {
		edit[game] = { ...edit[game], [k]: v };
	}
	function save(game: LabGame) {
		const n = cleanName(names[game]);
		if (!n) return;
		presets = addPreset(presets, game, n, $state.snapshot(edit[game]), `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`);
		writePresets($state.snapshot(presets));
		names[game] = '';
		note = { game, text: L.saved(n) };
	}
	function del(id: string) {
		presets = presets.filter((p) => p.id !== id);
		writePresets($state.snapshot(presets));
		askDel = null;
	}
	function go(game: LabGame, s: LabSettings, name?: string) {
		// the plain Zombie Waves keeps its record; anything else is a lab run
		onstart(game, game === 'zombies' && isPlain(game, s) ? null : { ...s }, name);
	}
	/** a preset's choices in a few words (what differs from the game's normal) */
	function summary(p: LabPreset) {
		const d = labDefaults(p.game);
		return ROWS[p.game]
			.filter((k) => p.s[k] !== d[k])
			.map((k) => `${L.rows[k]}: ${OPTS[k].find((o) => o.v === p.s[k])?.label ?? ''}`)
			.join(' · ');
	}
</script>

<div class="mh-sim-card lab" data-lab="bar">
	<p class="mh-sim-t font-head">🎰 {L.bar}</p>
	<p class="mh-sim-x">{L.barText}</p>
	<div class="lab-bar">
		{#each SPECIALS as k (k)}
			<button type="button" class="lab-play" aria-label={L.barPlay(L.specials[k] ?? k)} onclick={() => bar(k)}><b>▶ {L.specials[k] ?? k}</b></button>
		{/each}
	</div>
</div>

{#each CARDS as c (c.game)}
	{@const mine = presets.filter((p) => p.game === c.game)}
	<div class="mh-sim-card lab" data-lab={c.game}>
		<p class="mh-sim-t font-head">{c.icon} {c.title}</p>
		<p class="mh-sim-x">{c.text}</p>
		{#if c.game === 'zombies'}<p class="mh-sim-best num">{M.sim.best(simBest)}</p>{/if}
		<div class="lab-row">
			<button type="button" class="mh-btn primary" onclick={() => go(c.game, labDefaults(c.game))}>{M.sim.start}</button>
			<button type="button" class="mh-btn" aria-expanded={open === c.game} onclick={() => (open = open === c.game ? null : c.game)}>{open === c.game ? L.hide : L.tweak}</button>
		</div>
		{#if mine.length}
			<p class="lab-h">{L.presets}</p>
			<ul class="lab-presets">
				{#each mine as p (p.id)}
					<li>
						<button type="button" class="lab-play" aria-label={L.play(p.name)} onclick={() => go(p.game, p.s, p.name)}>
							<b>▶ {p.name}</b>
							{#if summary(p)}<small>{summary(p)}</small>{/if}
						</button>
						{#if askDel === p.id}
							<button type="button" class="lab-x sure" onclick={() => del(p.id)}>{L.sure}</button>
						{:else}
							<button type="button" class="lab-x" aria-label={L.del(p.name)} onclick={() => (askDel = p.id)}>✕</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if open === c.game}
			<div class="lab-edit">
				{#each ROWS[c.game] as k (k)}
					<div class="lab-opt" role="radiogroup" aria-label={L.rows[k]}>
						<span class="lab-name">{L.rows[k]}</span>
						<div class="lab-choices">
							{#each OPTS[k] as o (String(o.v))}
								<button type="button" role="radio" aria-checked={edit[c.game][k] === o.v} onclick={() => set(c.game, k, o.v)}>{o.label}</button>
							{/each}
						</div>
					</div>
				{/each}
				{#if c.game === 'zombies' && !isPlain('zombies', edit.zombies)}<p class="mh-sim-x lab-small">{L.plainNote}</p>{/if}
				<div class="lab-row">
					<button type="button" class="mh-btn primary" onclick={() => go(c.game, edit[c.game])}>{L.startWith}</button>
					<button type="button" class="mh-btn" onclick={() => (edit[c.game] = labDefaults(c.game))}>{L.reset}</button>
				</div>
				<form
					class="lab-save"
					onsubmit={(e) => {
						e.preventDefault();
						save(c.game);
					}}
				>
					<input type="text" maxlength={NAME_MAX} placeholder={L.saveAs} aria-label={L.saveAs} bind:value={names[c.game]} />
					<button type="submit" class="mh-btn" disabled={!cleanName(names[c.game])}>💾 {L.save}</button>
				</form>
				{#if note?.game === c.game}<p class="mh-sim-best" role="status">{note.text}</p>{/if}
			</div>
		{/if}
	</div>
{/each}

<style>
	/* the game page's styles are scoped to it: the card and the buttons are drawn the same here */
	.mh-sim-card {
		display: grid;
		gap: 8px;
		margin: 10px 0;
		padding: 14px 16px;
		border-radius: 12px;
		border: 1px solid rgba(60, 220, 255, 0.55);
		background:
			repeating-linear-gradient(0deg, rgba(60, 220, 255, 0.06) 0 1px, transparent 1px 24px),
			repeating-linear-gradient(90deg, rgba(60, 220, 255, 0.06) 0 1px, transparent 1px 24px),
			#05101a;
		box-shadow: 0 0 18px rgba(60, 220, 255, 0.18);
		min-width: 0;
	}
	.mh-sim-t {
		margin: 0;
		font-size: 20px;
		color: #9ef0ff;
		text-shadow: 0 0 10px rgba(60, 220, 255, 0.6);
	}
	.mh-sim-x {
		margin: 0;
		font-size: 14px;
		line-height: 1.45;
		color: #cfe9f2;
	}
	.mh-sim-best {
		margin: 0;
		font-size: 13px;
		color: #e6ff4a;
	}
	.mh-btn {
		min-height: 44px;
		padding: 0 18px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.3);
		background: rgba(0, 0, 0, 0.5);
		color: #fff;
		font-weight: 700;
	}
	.mh-btn.primary {
		background: #9dff2e;
		color: #102003;
		border-color: #d4ff9a;
		box-shadow: 0 0 18px rgba(157, 255, 46, 0.45);
	}
	.mh-btn:hover {
		filter: brightness(1.1);
	}
	.lab {
		justify-items: stretch;
	}
	.lab-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.lab-h {
		margin: 4px 0 0;
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #7fd8ec;
	}
	.lab-presets {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.lab-presets li {
		display: flex;
		gap: 6px;
		min-width: 0;
	}
	.lab-play {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		display: grid;
		gap: 2px;
		padding: 6px 12px;
		text-align: left;
		border-radius: 10px;
		border: 1px solid rgba(60, 220, 255, 0.6);
		background: rgba(60, 220, 255, 0.12);
		color: #e8fbff;
	}
	.lab-play b {
		font-size: 14px;
		overflow-wrap: anywhere;
	}
	.lab-play small {
		font-size: 11px;
		line-height: 1.35;
		color: #9fcfdc;
		overflow-wrap: anywhere;
	}
	.lab-play:hover {
		background: rgba(60, 220, 255, 0.22);
	}
	.lab-x {
		flex: none;
		min-width: 44px;
		min-height: 44px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.25);
		background: rgba(0, 0, 0, 0.45);
		color: #ffb3a8;
		font-weight: 700;
	}
	.lab-x.sure {
		padding: 0 10px;
		background: #7a1d14;
		color: #fff;
	}
	.lab-edit {
		display: grid;
		gap: 10px;
		padding-top: 10px;
		border-top: 1px dashed rgba(60, 220, 255, 0.35);
	}
	.lab-opt {
		display: grid;
		gap: 4px;
	}
	.lab-name {
		font-size: 12px;
		font-weight: 700;
		color: #cfe9f2;
	}
	.lab-choices {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.lab-choices button {
		min-height: 44px;
		padding: 0 12px;
		border-radius: 8px;
		border: 1px solid rgba(60, 220, 255, 0.35);
		background: rgba(0, 0, 0, 0.45);
		color: #cfe9f2;
		font-size: 13px;
		font-weight: 600;
	}
	.lab-choices button[aria-checked='true'] {
		background: #3cdcff;
		border-color: #9ef0ff;
		color: #04131c;
		box-shadow: 0 0 12px rgba(60, 220, 255, 0.5);
	}
	.lab-small {
		font-size: 12px;
		color: #ffd23a;
	}
	.lab-bar {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 6px;
	}
	.lab-save {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.lab-save input {
		flex: 1 1 160px;
		min-width: 0;
		min-height: 44px;
		padding: 0 12px;
		border-radius: 10px;
		border: 1px solid rgba(60, 220, 255, 0.45);
		background: #02090f;
		color: #fff;
		font-size: 16px;
	}
	.lab-save button:disabled {
		opacity: 0.45;
	}
</style>
