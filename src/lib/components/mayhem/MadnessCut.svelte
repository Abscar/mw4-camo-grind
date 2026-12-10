<!--
	Abscars Madness: a scene from the Director playing IN A LEVEL (2026-12-09, the user: "i slutet av en bana kommer man in
	i ett rum, en cutscene spelas som ser ut som spelet … då tar jag över igen").
	The engine plays it (engine.ts "A SCENE IN THE LEVEL", drawn by render.ts cutActors); this is the page's half: it hands
	the level its scenes when a level starts (scenes.ts `when.k === 'level'`), shows the film bars and what is being said
	(the same look as a scene in the HQ, MadnessHQ `.hq-cut`), lets a tap skip, and remembers "only the first time" ones.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { POSE_TEXT } from '#lib/i18n/mayhem.ts';
	import type { Mayhem } from '#lib/mayhem/engine.ts';
	import { moveOf, readMoves } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { SCENE_GATE, TRY_SCENE, markPlayed, readScenes, scenesForLevel, writeScenes, type Lib } from '#lib/mayhem/scenes.ts';

	let { game, me }: { game: Mayhem | null; me: string } = $props();

	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	const whoName = (w: string) => (w === 'you' ? (POSE_TEXT.who[me] ?? POSE_TEXT.who.abscar) : (POSE_TEXT.who[w] ?? w));

	// a level starts: it gets the scenes made for it (or the one the Director asked to try, at once)
	$effect(() => {
		const g = game;
		if (!g) return;
		const moves = readMoves(store), takes = readTakes(store);
		const lib: Lib = { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) };
		const save = readScenes(store);
		const tryId = TRY_SCENE.id;
		TRY_SCENE.id = '';
		const t = tryId ? save.scenes.find((s) => s.id === tryId) : null;
		g.setScenes(scenesForLevel(save, g.level.id, SCENE_GATE.cleared), lib);
		if (t) g.tryScene(t, lib);
	});

	let on = $state(false);
	let lines = $state<{ who: string; text: string }[]>([]);
	function tick() {
		raf = requestAnimationFrame(tick);
		const g = game;
		if (!g) {
			if (on) on = false;
			return;
		}
		// played to the end (or skipped): an "only the first time" scene is remembered
		if (g.cutEnded.length) {
			let save = readScenes(store);
			let wrote = false;
			for (const id of g.cutEnded.splice(0)) {
				const s = save.scenes.find((x) => x.id === id);
				if (s && s.when.k === 'level' && s.when.once) {
					save = markPlayed(save, id);
					wrote = true;
				}
			}
			if (wrote) writeScenes(store, save);
		}
		const k = g.cut;
		if (!!k !== on) on = !!k;
		const now = k?.shot.lines ?? [];
		if (now.length !== lines.length || now.some((l, i) => l.text !== lines[i].text)) lines = now.map((l) => ({ who: whoName(l.who), text: l.text }));
	}
	let raf = 0;
	onMount(() => {
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
</script>

{#if on}
	<div class="mc" role="presentation" onpointerdown={(e) => (e.stopPropagation(), game?.skipScene())}>
		<i class="mc-bar top"></i>
		<i class="mc-bar bot"></i>
		<div class="mc-lines" aria-live="polite">
			{#each lines as l (l.who + l.text)}<p><b>{l.who}</b>{l.text}</p>{/each}
		</div>
		<span class="mc-skip">{POSE_TEXT.dir.skip}</span>
	</div>
{/if}

<style>
	.mc {
		position: absolute;
		inset: 0;
		z-index: 5;
	}
	.mc-bar {
		position: absolute;
		left: 0;
		right: 0;
		height: 11%;
		background: #050505;
		animation: mc-in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.mc-bar.top {
		top: 0;
		--from: -100%;
	}
	.mc-bar.bot {
		bottom: 0;
		--from: 100%;
	}
	@keyframes mc-in {
		from {
			transform: translateY(var(--from));
		}
	}
	.mc-lines {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: 1.2%;
		height: 9%;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 2px;
		text-align: center;
	}
	.mc-lines p {
		margin: 0;
		font-size: clamp(14px, 2.1vw, 22px);
		line-height: 1.2;
		color: #f1ead8;
		text-shadow: 0 1px 2px #000;
		animation: mc-say 0.25s ease-out both;
	}
	.mc-lines b {
		margin-right: 0.5em;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-size: 0.72em;
		color: #e8a04a;
	}
	@keyframes mc-say {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
	.mc-skip {
		position: absolute;
		top: 3%;
		right: 2%;
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(241 234 216 / 0.45);
	}
</style>
