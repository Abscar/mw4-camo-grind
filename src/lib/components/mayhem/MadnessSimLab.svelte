<script lang="ts">
	/**
	 * The Simulation room's panel (simLab.ts): Zombie Waves, the Madness Lab and Run Home, each with a Start button, a
	 * settings drawer (every knob is a row of choices) and saved presets that start the game with one tap.
	 * Fight practice moved to the Brawl Club (2026-12-01, the user: "ta practicen som vi har i simulatorn och sätta den
	 * där istället"): the club shows this panel with `games={['fight']}` and no Madness Bar card; its presets still work.
	 */
	import { SPECIALS } from '#lib/mayhem/engine.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { uiPic } from '#lib/mayhem/uiIcons.ts';
	import { madSound } from '#lib/mayhem/sound.ts';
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

	let {
		simBest = 0,
		onstart,
		games = ['zombies', 'madness', 'home'],
		showBar = true
	}: {
		simBest?: number;
		onstart: (game: LabGame, s: LabSettings | null, name?: string) => void;
		/** which cards to show (the Simulation room: the three runs; the Brawl Club: fight practice) */
		games?: LabGame[];
		/** the Madness Bar card on top */
		showBar?: boolean;
	} = $props();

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
	// pic = the GPT-painted icon (omgång 2, ui/ico-*.webp); the emoji stays as the fallback
	const CARDS: { game: LabGame; icon: string; pic: string; title: string; text: string }[] = [
		{ game: 'zombies', icon: '🧟', pic: 'ico-sim', title: M.sim.zombies, text: M.sim.zombiesText },
		{ game: 'madness', icon: '⚡', pic: 'ico-madness', title: L.madness, text: L.madnessText },
		{ game: 'home', icon: '🏃', pic: 'ico-home', title: L.home, text: L.homeText },
		{ game: 'fight', icon: '🥊', pic: 'ico-club', title: L.fight, text: L.fightText }
	];
	/** the Madness Bar card: every minigame on its own, one tap = that special on repeat */
	function bar(k: (typeof SPECIALS)[number]) {
		madSound.clip('simlab-start');
		onstart('madness', { ...labDefaults('madness'), special: k }, L.specials[k] ?? k);
	}

	let presets = $state<LabPreset[]>(readPresets(SPECIALS));
	let edit = $state<Record<LabGame, LabSettings>>({ zombies: labDefaults('zombies'), madness: labDefaults('madness'), home: labDefaults('home'), fight: labDefaults('fight') });
	let open = $state<LabGame | null>(null);
	let names = $state<Record<LabGame, string>>({ zombies: '', madness: '', home: '', fight: '' });
	let note = $state<{ game: LabGame; text: string } | null>(null);
	let askDel = $state<string | null>(null);

	function set(game: LabGame, k: Key, v: unknown) {
		madSound.clip('simlab-knapp');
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
		madSound.clip('simlab-start');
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

{#if showBar}
<div class="mh-sim-card lab" data-lab="bar">
	<p class="mh-sim-t font-head">{@render ico('ico-bar', '🎰')} {L.bar}</p>
	<p class="mh-sim-x">{L.barText}</p>
	<div class="lab-bar">
		{#each SPECIALS as k (k)}
			<button type="button" class="lab-play" aria-label={L.barPlay(L.specials[k] ?? k)} onclick={() => bar(k)}><b>▶ {L.specials[k] ?? k}</b></button>
		{/each}
	</div>
</div>
{/if}

{#each CARDS.filter((x) => games.includes(x.game)) as c (c.game)}
	{@const mine = presets.filter((p) => p.game === c.game)}
	<div class="mh-sim-card lab" data-lab={c.game}>
		<p class="mh-sim-t font-head">{@render ico(c.pic, c.icon)} {c.title}</p>
		<p class="mh-sim-x">{c.text}</p>
		{#if c.game === 'zombies'}<p class="mh-sim-best num">{M.sim.best(simBest)}</p>{/if}
		<div class="lab-row">
			<button type="button" class="mh-btn primary" onclick={() => go(c.game, labDefaults(c.game))}>{c.game === 'fight' ? L.fightStart : M.sim.start}</button>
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
					<button type="submit" class="mh-btn" disabled={!cleanName(names[c.game])}>{@render ico('ico-save', '💾')} {L.save}</button>
				</form>
				{#if note?.game === c.game}<p class="mh-sim-best" role="status">{note.text}</p>{/if}
			</div>
		{/if}
	</div>
{/each}

{#snippet ico(name: string, emoji: string)}
	{@const pic = uiPic(name)}
	{#if pic}<img class="mh-ico" src={pic} alt="" draggable="false" />{:else}{emoji}{/if}
{/snippet}

<style>
	/* the card + .mh-btn come from the shared menu skin (madness-ui.css) */
	.mh-sim-card.lab {
		justify-items: stretch;
		min-width: 0;
	}
	.lab-row {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 2px;
	}
	.lab-h {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 6px 0 0;
		font-size: 11px;
		font-weight: 900;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #7fe6ff;
	}
	.lab-h::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, rgb(127 196 204 / 0.4), transparent);
	}
	.lab-presets {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.lab-presets li {
		display: flex;
		gap: 8px;
		min-width: 0;
	}
	/* a holo play tile: glass with a cyan rim, lights up on hover */
	.lab-play {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 48px;
		display: grid;
		align-content: center;
		gap: 2px;
		padding: 8px 14px;
		text-align: left;
		border-radius: 6px;
		border: 1px solid rgb(127 196 204 / 0.35);
		background: linear-gradient(180deg, rgb(127 196 204 / 0.16), rgb(127 196 204 / 0.05));
		box-shadow:
			inset 0 1px 0 rgb(180 245 255 / 0.18),
			0 1px 0 rgb(0 0 0 / 0.5),
			0 6px 14px -8px rgb(0 0 0 / 0.9);
		color: #e8fbff;
		cursor: pointer;
		transition:
			transform 0.14s,
			background 0.14s,
			border-color 0.14s,
			box-shadow 0.14s;
	}
	.lab-play b {
		font-size: 14px;
		overflow-wrap: anywhere;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.6);
	}
	.lab-play small {
		font-size: 11px;
		line-height: 1.35;
		color: #9fd8e6;
		overflow-wrap: anywhere;
	}
	.lab-play:hover {
		transform: translateY(-2px);
		border-color: rgb(127 196 204 / 0.75);
		background: linear-gradient(180deg, rgb(127 196 204 / 0.28), rgb(127 196 204 / 0.1));
		box-shadow:
			inset 0 1px 0 rgb(180 245 255 / 0.25),
			0 0 18px -4px rgb(127 196 204 / 0.6),
			0 10px 18px -10px rgb(0 0 0 / 0.9);
	}
	.lab-play:active {
		transform: translateY(1px);
	}
	.lab-x {
		flex: none;
		min-width: 48px;
		min-height: 48px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.12);
		background: linear-gradient(180deg, #45473a, #26271f);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 2px 0 #050605;
		color: #ffb3a8;
		font-weight: 800;
		cursor: pointer;
	}
	.lab-x:hover {
		border-color: rgb(255 74 61 / 0.6);
	}
	.lab-x.sure {
		padding: 0 12px;
		border-color: #ff6a5a;
		background: linear-gradient(180deg, #b0301f, #7a1d14);
		color: #fff;
	}
	/* the tweak drawer: a sunken tray inside the card */
	.lab-edit {
		display: grid;
		gap: 12px;
		margin-top: 4px;
		padding: 14px;
		border-radius: 6px;
		background: rgb(0 8 14 / 0.6);
		border: 1px solid rgb(127 196 204 / 0.15);
		box-shadow: inset 0 2px 8px rgb(0 0 0 / 0.55);
	}
	.lab-opt {
		display: grid;
		gap: 6px;
	}
	.lab-name {
		font-size: 11px;
		font-weight: 900;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #a8e6f4;
	}
	/* the choices: a segmented rail, the picked one a lit cyan pill */
	.lab-choices {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.45);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.5);
		width: fit-content;
		max-width: 100%;
	}
	.lab-choices button {
		min-height: 42px;
		padding: 0 14px;
		border-radius: 6px;
		border: 1px solid transparent;
		background: transparent;
		color: #bfe4ee;
		font-size: 13px;
		font-weight: 700;
		cursor: pointer;
		transition:
			background 0.14s,
			color 0.14s;
	}
	.lab-choices button:hover {
		color: #fff;
		background: rgb(127 196 204 / 0.1);
	}
	.lab-choices button[aria-checked='true'] {
		border-color: rgb(200 248 255 / 0.7);
		background: linear-gradient(180deg, #a8f2ff, #3cdcff 60%, #1cb4d8);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.55),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px rgb(60 220 255 / 0.6);
		color: #04131c;
		font-weight: 900;
	}
	.lab-small {
		font-size: 12px;
		color: #e8b84a;
	}
	.lab-bar {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 8px;
	}
	.lab-save {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.lab-save input {
		flex: 1 1 160px;
		min-width: 0;
		min-height: 46px;
		padding: 0 14px;
		border-radius: 6px;
		border: 1px solid rgb(127 196 204 / 0.3);
		background: rgb(0 0 0 / 0.5);
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.55);
		color: #fff;
		font-size: 16px;
	}
	.lab-save input:focus {
		outline: none;
		border-color: #7fc4cc;
		box-shadow:
			inset 0 2px 4px rgb(0 0 0 / 0.55),
			0 0 0 3px rgb(127 196 204 / 0.25);
	}
	.lab-save input::placeholder {
		color: rgb(200 236 245 / 0.4);
	}
	@media (prefers-reduced-motion: reduce) {
		.lab-play,
		.lab-play:hover {
			transition: none;
			transform: none;
		}
	}
</style>
