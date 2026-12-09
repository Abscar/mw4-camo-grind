<!--
	Abscars Madness: THE TIMELINE (2026-12-09, the simple studio, "gör alla 5": "en tidslinje längst ner, som i ett
	videoklippsprogram"). One scene: the stage on top, and under it one row per actor with his blocks laid out in time
	(a recording, a stop motion, a walk, a pause). Drag a block to move it, cut the block under the playhead (C), remove
	it (Delete), add a stop motion after it (Enter, opens the Posing studio on that actor with the others in view),
	record more as the picked actor. `mode` 'watch' = just the stage and Play. Lines and "where it plays" stay in the
	full Director ("All settings"). Rules: sceneEdit.ts.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { POSE_TEXT as P } from '#lib/i18n/mayhem.ts';
	import { LOOKS, type Look } from '#lib/mayhem/painter.ts';
	import { levelPic } from '#lib/mayhem/missionPics.ts';
	import { playerGunPic } from '#lib/mayhem/playerGuns.ts';
	import { allMoves, blankMove, moveOf, readMoves, upsertMove, writeMoves, type MovesSave } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { MAX_CLIPS, cleanScene, clipStart, readScenes, sceneAt, sceneMs, upsertScene, writeScenes, type Clip, type Lib, type Scene } from '#lib/mayhem/scenes.ts';
	import { STAGES, blockAt, blocks, dropClip, moveClip, splitClip, stageOf, touch } from '#lib/mayhem/sceneEdit.ts';
	import { fitCanvas, paintScene } from '#lib/mayhem/scenePaint.ts';
	import MadnessPoseStudio, { type SceneEdit } from './MadnessPoseStudio.svelte';

	let {
		look,
		sceneId,
		mode = 'edit',
		onclose,
		onrecord,
		onall
	}: { look: Look; sceneId: string; mode?: 'edit' | 'watch'; onclose: () => void; onrecord: (scene: string, actor: number) => void; onall: (scene: string) => void } = $props();
	const T = P.studio;
	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	let moves = $state.raw<MovesSave>(readMoves(store));
	const takes = readTakes(store);
	const lib: Lib = { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) };
	let save = readScenes(store);
	// svelte-ignore state_referenced_locally
	let scene = $state.raw<Scene | null>(save.scenes.find((s) => s.id === sceneId) ?? null);
	// svelte-ignore state_referenced_locally
	let view = $state<'edit' | 'watch'>(mode);
	let selA = $state(0);
	let selB = $state(-1);
	const actor = $derived(scene?.actors[selA] ?? null);
	const total = $derived(scene ? sceneMs(scene, lib) : 0);
	const whoName = (w: string) => (w === 'you' ? P.dir.you : (P.who[w] ?? w));
	const secs = (ms: number) => (ms / 1000).toFixed(1);
	const pic = $derived(scene ? levelPic(STAGES.find((x) => x.id === stageOf(scene!))?.pic ?? '') : null);

	function keep(s: Scene) {
		const c = cleanScene(touch(s)) ?? s;
		scene = c;
		save = upsertScene(readScenes(store), c);
		writeScenes(store, save);
	}
	const clipName = (c: Clip) => (c.k === 'move' ? (lib.move(c.id)?.name ?? T.kinds.move) : c.k === 'take' ? (lib.take(c.id)?.name ?? T.kinds.take) : T.kinds[c.k]);

	// ---------- playing ----------
	let t = $state(0);
	let playing = $state(false);
	let last = 0;
	function play() {
		if (!scene) return;
		if (t >= total - 1) t = 0;
		last = 0;
		playing = true;
	}
	const stop = () => (playing = false);
	let canvas: HTMLCanvasElement | undefined = $state();
	let said = $state('');
	let raf = 0;
	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		if (playing) {
			if (last) t = Math.min(total, t + Math.min(100, now - last));
			last = now;
			if (t >= total) playing = false;
		}
		const f = canvas ? fitCanvas(canvas) : null;
		if (!f || !scene) return;
		const r = paintScene(f.c, f.w, f.h, scene, t, lib, look, { sel: view === 'edit' && !playing ? selA : undefined });
		said = r.said.join('  ·  ');
	}

	// ---------- the blocks ----------
	let trackW = $state(600);
	/** px per ms: the whole scene fits the track (a short scene is not stretched silly) */
	const span = $derived(Math.max(3000, total));
	const px = $derived(trackW / span);
	const ticks = $derived.by(() => {
		const step = span > 40000 ? 10000 : span > 16000 ? 5000 : span > 7000 ? 2000 : 1000;
		const out: number[] = [];
		for (let ms = 0; ms <= span; ms += step) out.push(ms);
		return out;
	});
	function jump(e: PointerEvent) {
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		stop();
		t = Math.max(0, Math.min(total, (e.clientX - r.left) / px));
	}
	let drag = $state<{ a: number; i: number; x0: number; dx: number; id: number } | null>(null);
	function blockDown(e: PointerEvent, a: number, i: number) {
		e.stopPropagation();
		stop();
		selA = a;
		selB = i;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { a, i, x0: e.clientX, dx: 0, id: e.pointerId };
	}
	function blockMove(e: PointerEvent) {
		if (drag) drag = { ...drag, dx: e.clientX - drag.x0 };
	}
	function blockUp() {
		const d = drag;
		drag = null;
		if (!d || !scene) return;
		const a = scene.actors[d.a];
		const bl = blocks(a, lib);
		if (Math.abs(d.dx) < 6) {
			// a click: the playhead goes to where the block starts
			t = Math.min(total, bl[d.i].at + 1);
			return;
		}
		const mid = bl[d.i].at + bl[d.i].ms / 2 + d.dx / px;
		const to = bl.filter((b, j) => j !== d.i && b.at + b.ms / 2 < mid).length;
		if (to !== d.i) {
			keep(moveClip(scene, d.a, d.i, to));
			selB = to;
		}
	}
	function cut() {
		if (!scene) return;
		// (the picked actor's block under the playhead; nobody picked a block = whoever has one there)
		const n = splitClip(scene, selA, t, lib);
		if (n !== scene) {
			keep(n);
			selB = blockAt(n.actors[selA], t + 1, lib);
		}
	}
	const canCut = $derived(!!scene && splitClip(scene, selA, t, lib) !== scene);
	function remove() {
		if (!scene || selB < 0) return;
		keep(dropClip(scene, selA, selB));
		selB = -1;
	}
	function add(c: Clip) {
		if (!scene || !actor || actor.clips.length >= MAX_CLIPS) return;
		const at = selB >= 0 ? selB + 1 : actor.clips.length;
		const n = JSON.parse(JSON.stringify(scene)) as Scene;
		n.actors[selA].clips.splice(at, 0, c);
		keep(n);
		selB = at;
		return at;
	}

	// ---------- stop motion right in the scene (the Posing studio on one block, the others stay in view) ----------
	let posing = $state.raw<{ a: number; clip: number } | null>(null);
	const sceneEdit = $derived.by((): SceneEdit | null => {
		const sc = scene, po = posing;
		const a = sc && po ? sc.actors[po.a] : null;
		const c = a && po ? a.clips[po.clip] : null;
		if (!sc || !po || !a || c?.k !== 'move') return null;
		const st = clipStart(a, po.clip, lib);
		const rest = { ...sc, actors: sc.actors.filter((_, i) => i !== po.a), lines: [] };
		return {
			moveId: c.id,
			who: a.who,
			face: st.face,
			title: `${sc.name} · ${whoName(a.who)}`,
			others: (ms) =>
				sceneAt(rest, st.ms + ms, lib).actors.map((o) => ({
					look: o.who === 'you' ? look : (LOOKS[o.who] ?? look),
					x: o.x - st.x,
					y: o.y,
					scale: o.scale,
					pose: o.pose,
					gun: o.gun?.id ? playerGunPic(o.gun.id, o.gun.kind, null, () => {}) : null,
					rag: o.rag
				})),
			onmove: (id) => {
				if (!scene) return;
				const n = JSON.parse(JSON.stringify(scene)) as Scene;
				const x = n.actors[po.a]?.clips[po.clip];
				if (x?.k === 'move') x.id = id;
				keep(n);
			}
		};
	});
	function addStop() {
		if (!scene || !actor || actor.clips.length >= MAX_CLIPS) return;
		stop();
		const fresh = readMoves(store);
		const m = blankMove(allMoves(fresh).map((x) => x.id), P.dir.stopName(scene.name, whoName(actor.who)).slice(0, 40));
		moves = upsertMove(fresh, m);
		writeMoves(store, moves);
		const at = add({ k: 'move', id: m.id });
		if (at != null) posing = { a: selA, clip: at };
	}
	function posed() {
		posing = null;
		moves = readMoves(store);
		// (the scene object is the same but its move changed: make everything measure it again)
		if (scene) scene = { ...scene };
		root?.focus();
	}
	const sel = $derived(actor && selB >= 0 ? (actor.clips[selB] ?? null) : null);

	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const el = e.target as HTMLElement | null;
		const typing = !!el && el.tagName === 'INPUT';
		if (e.code === 'F8') return;
		e.stopPropagation();
		if (e.code === 'Escape') {
			e.preventDefault();
			if (typing) el!.blur();
			else onclose();
			return;
		}
		if (typing) return;
		if (e.code === 'Space') {
			e.preventDefault();
			if (playing) stop();
			else play();
		} else if (view !== 'edit') return;
		else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
			e.preventDefault();
			addStop();
		} else if (e.code === 'KeyC') cut();
		else if (e.code === 'Delete' || e.code === 'Backspace') {
			e.preventDefault();
			remove();
		}
	}
	onMount(() => {
		root?.focus();
		raf = requestAnimationFrame(draw);
		if (view === 'watch') play();
		(window as unknown as { __mhTl: unknown }).__mhTl = { scene: () => scene, t: () => t, total: () => total, seek: (ms: number) => ((playing = false), (t = ms)) };
		return () => cancelAnimationFrame(raf);
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="tl" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.tune} onkeydown={key} data-timeline={view}>
	<header class="tl-top">
		<button type="button" class="mh-btn" onclick={onclose}><span aria-hidden="true">←</span> {T.title}</button>
		{#if scene}
			{#key scene.id}
				<input class="tl-name" type="text" maxlength="40" value={scene.name} aria-label={T.name} onchange={(e) => { const v = e.currentTarget.value.trim(); if (v && scene) keep({ ...scene, name: v }); }} />
			{/key}
			<div class="tl-seg" role="tablist">
				<button type="button" role="tab" aria-selected={view === 'watch'} class:on={view === 'watch'} data-tl-view="watch" onclick={() => (view = 'watch')}>{T.watch}</button>
				<button type="button" role="tab" aria-selected={view === 'edit'} class:on={view === 'edit'} data-tl-view="edit" onclick={() => (view = 'edit')}>{T.tune}</button>
			</div>
			<div class="tl-actions">
				<button type="button" class="mh-btn tl-rec" data-tl-rec onclick={() => scene && onrecord(scene.id, selA)}><i aria-hidden="true"></i>{T.recMore}{#if actor}&nbsp;· {whoName(actor.who)}{/if}</button>
				<button type="button" class="mh-btn" onclick={() => scene && onall(scene.id)} title={T.allHelp}>{T.all}</button>
			</div>
		{/if}
	</header>

	<div class="tl-view" style:background-image={pic ? `url(${pic})` : undefined}>
		<canvas bind:this={canvas}></canvas>
		{#if said}<p class="tl-said">{said}</p>{/if}
		{#if scene && !scene.actors.some((a) => a.clips.length)}<p class="tl-empty">{T.empty}</p>{/if}
	</div>

	<div class="tl-bottom">
		<div class="tl-play">
			<button type="button" class="mh-btn primary tl-go" data-tl-play onclick={() => (playing ? stop() : play())} disabled={!scene}>{playing ? `■ ${P.dir.stop}` : `▶ ${P.dir.play}`}</button>
			<span class="tl-time num">{secs(t)} / {secs(total)} s</span>
			{#if view === 'edit'}
				<div class="tl-tools">
					<button type="button" class="tl-tool" data-tl-cut onclick={cut} disabled={!canCut} title={T.cutHelp}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg>{T.cut}
					</button>
					<button type="button" class="tl-tool" data-tl-del onclick={remove} disabled={!sel} title={sel ? T.remove : T.pick}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg>{T.remove}
					</button>
					{#if sel?.k === 'move'}
						<button type="button" class="tl-tool" onclick={() => { stop(); posing = { a: selA, clip: selB }; }}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1L19 8l-3-3L5 16z" /></svg>{T.pose}
						</button>
					{/if}
					<i class="tl-sep"></i>
					<button type="button" class="tl-tool hot" data-tl-stop onclick={addStop} disabled={!actor}>+ {T.addStop} <kbd>Enter</kbd></button>
					<button type="button" class="tl-tool" onclick={() => add({ k: 'wait', ms: 1000 })} disabled={!actor}>+ {T.addPause}</button>
					<button type="button" class="tl-tool" onclick={() => add({ k: 'turn' })} disabled={!actor}>+ {T.addTurn}</button>
				</div>
			{/if}
		</div>

		{#if view === 'edit' && scene}
			<div class="tl-rows">
				<div class="tl-line">
					<span class="tl-who"></span>
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div class="tl-ruler" bind:clientWidth={trackW} onpointerdown={jump}>
						{#each ticks as ms (ms)}<i style:left="{ms * px}px"><small class="num">{ms / 1000}</small></i>{/each}
					</div>
				</div>
				{#each scene.actors as a, ai (ai)}
					{@const bl = blocks(a, lib)}
					<div class="tl-line" class:on={ai === selA}>
						<button type="button" class="tl-who" aria-pressed={ai === selA} data-tl-actor={ai} onclick={() => ((selA = ai), (selB = -1))}>{whoName(a.who)}</button>
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div class="tl-track" onpointerdown={(e) => { selA = ai; selB = -1; jump(e); }}>
							{#each a.clips as c, i (i)}
								{@const moving = drag && drag.a === ai && drag.i === i}
								<button
									type="button"
									class="tl-block"
									class:sel={ai === selA && i === selB}
									class:drag={moving}
									data-k={c.k}
									data-tl-block="{ai}-{i}"
									style:left="{bl[i].at * px}px"
									style:width="{Math.max(10, bl[i].ms * px - 2)}px"
									style:transform={moving ? `translateX(${drag!.dx}px)` : undefined}
									title="{clipName(c)} · {secs(bl[i].ms)} s"
									onpointerdown={(e) => blockDown(e, ai, i)}
									onpointermove={blockMove}
									onpointerup={blockUp}
									onpointercancel={() => (drag = null)}
								>
									<b>{clipName(c)}</b><small class="num">{secs(bl[i].ms)}</small>
								</button>
							{/each}
						</div>
					</div>
				{/each}
				<i class="tl-head" style:left="calc(var(--who) + {t * px}px)"></i>
			</div>
			<p class="tl-hint">{T.tlHint}</p>
		{:else if scene}
			<input class="tl-scrub" type="range" min="0" max={Math.max(1, total)} step="10" value={t} aria-label={P.dir.play} oninput={(e) => { stop(); t = +e.currentTarget.value; }} />
		{/if}
	</div>
</div>
{#if sceneEdit}
	<MadnessPoseStudio {look} scene={sceneEdit} onclose={posed} />
{/if}

<style>
	.tl {
		position: absolute;
		inset: 0;
		z-index: 6;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px 12px 12px;
		color: var(--mx-ink);
		background:
			radial-gradient(70% 60% at 15% 0%, rgb(255 170 90 / 0.1), transparent 70%),
			linear-gradient(180deg, #1d1c16, #0e0f0c);
		outline: none;
		--mx-acc: #e8893a;
		--mx-acc-ink: #1a0a02;
		--who: 112px;
		font-family: var(--mx-font);
		animation: tl-in 0.2s ease-out both;
	}
	@keyframes tl-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.tl-top,
	.tl-bottom {
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		border: 1px solid var(--mx-line);
	}
	.tl-top {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		padding: 8px 10px;
	}
	.tl-name {
		min-height: 36px;
		width: min(260px, 34vw);
		padding: 5px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 16px;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.tl-name:focus-visible {
		outline: 2px solid var(--mx-acc);
		outline-offset: 1px;
	}
	.tl-seg {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 999px;
		background: var(--mx-well);
		border: 1px solid var(--mx-line);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.4);
	}
	.tl-seg button {
		min-height: 34px;
		padding: 4px 18px;
		border-radius: 999px;
		border: 0;
		background: none;
		color: var(--mx-dim);
		font: inherit;
		font-size: 14px;
		cursor: pointer;
	}
	.tl-seg button:hover {
		color: var(--mx-ink);
	}
	.tl-seg button.on {
		color: #1a0a02;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 3px 8px -3px rgb(232 137 58 / 0.7);
	}
	.tl-actions {
		margin-left: auto;
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.tl-rec i {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 7px;
		border-radius: 50%;
		background: #ff4a3a;
		box-shadow: 0 0 8px #ff4a3a;
	}
	.tl-view {
		position: relative;
		flex: 1;
		min-height: 150px;
		border-radius: var(--mx-r-lg);
		border: 1px solid var(--mx-line);
		background: #14130f center / cover;
		overflow: hidden;
		box-shadow: inset 0 0 60px rgb(0 0 0 / 0.7);
	}
	.tl-view::before {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgb(10 9 12 / 0.62), rgb(10 9 12 / 0.78));
		backdrop-filter: blur(2px);
	}
	.tl-view canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.tl-said {
		position: absolute;
		left: 50%;
		bottom: 8%;
		transform: translateX(-50%);
		margin: 0;
		padding: 4px 14px;
		border-radius: 8px;
		background: rgb(0 0 0 / 0.6);
		font-size: 17px;
		max-width: 86%;
		text-align: center;
	}
	.tl-empty {
		position: absolute;
		left: 50%;
		top: 12%;
		transform: translateX(-50%);
		margin: 0;
		color: var(--mx-dim);
		font-size: 14px;
	}
	.tl-bottom {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px;
	}
	.tl-play {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.tl-go {
		min-width: 110px;
	}
	.tl-time {
		font-size: 14px;
		color: var(--mx-dim);
		min-width: 96px;
	}
	.tl-tools {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
		margin-left: auto;
	}
	.tl-sep {
		width: 1px;
		height: 26px;
		background: var(--mx-line-hi);
		margin: 0 4px;
	}
	.tl-tool {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 40px;
		padding: 5px 13px;
		border-radius: 10px;
		border: 1px solid var(--mx-line-hi);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.09), rgb(0 0 0 / 0.22));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08);
		color: var(--mx-ink);
		font: inherit;
		font-size: 14px;
		cursor: pointer;
		transition:
			border-color 0.12s,
			filter 0.12s,
			transform 0.12s;
	}
	.tl-tool svg {
		width: 17px;
		height: 17px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.tl-tool:hover:not(:disabled),
	.tl-tool:focus-visible {
		border-color: #f2b45c;
		filter: brightness(1.12);
		outline: none;
	}
	.tl-tool:active:not(:disabled) {
		transform: translateY(1px);
	}
	.tl-tool:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.tl-tool.hot {
		color: #1a0a02;
		font-weight: 700;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 220 170 / 0.5);
	}
	.tl-tool kbd {
		padding: 1px 6px;
		border-radius: 5px;
		background: rgb(0 0 0 / 0.22);
		font: inherit;
		font-size: 11px;
		font-weight: 400;
	}
	.tl-rows {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-height: 34vh;
		overflow: hidden auto;
		padding: 2px 0;
	}
	.tl-line {
		display: grid;
		grid-template-columns: var(--who) minmax(0, 1fr);
		align-items: stretch;
	}
	.tl-who {
		display: flex;
		align-items: center;
		padding: 0 10px;
		border: 0;
		border-radius: 8px 0 0 8px;
		background: none;
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		text-align: left;
		cursor: pointer;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.tl-line.on .tl-who {
		color: #1a0a02;
		font-weight: 700;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
	}
	.tl-ruler,
	.tl-track {
		position: relative;
		border-radius: 0 8px 8px 0;
	}
	.tl-ruler {
		height: 22px;
		cursor: pointer;
		background: rgb(0 0 0 / 0.25);
	}
	.tl-ruler i {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: rgb(255 255 255 / 0.18);
	}
	.tl-ruler small {
		position: absolute;
		left: 4px;
		top: 3px;
		font-size: 11px;
		color: var(--mx-faint);
	}
	.tl-track {
		height: 44px;
		background:
			repeating-linear-gradient(90deg, rgb(255 255 255 / 0.03) 0 1px, transparent 1px 40px),
			var(--mx-well);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.45);
		cursor: pointer;
	}
	.tl-line.on .tl-track {
		box-shadow:
			inset 0 2px 6px rgb(0 0 0 / 0.45),
			inset 0 0 0 1px rgb(242 180 92 / 0.35);
	}
	.tl-block {
		position: absolute;
		top: 4px;
		bottom: 4px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		padding: 0 8px;
		border-radius: 8px;
		border: 1px solid rgb(255 255 255 / 0.22);
		background: linear-gradient(180deg, #5d6b78, #3a4550);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.22),
			0 3px 8px -4px rgb(0 0 0 / 0.9);
		color: #f4efe4;
		font: inherit;
		font-size: 12px;
		overflow: hidden;
		white-space: nowrap;
		cursor: grab;
		touch-action: none;
	}
	.tl-block b {
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 600;
	}
	.tl-block small {
		opacity: 0.75;
		font-size: 11px;
	}
	.tl-block[data-k='take'] {
		background: linear-gradient(180deg, #c2493a, #7c2219);
	}
	.tl-block[data-k='move'] {
		background: linear-gradient(180deg, #e0a04a, #a86420);
		color: #1a0a02;
	}
	.tl-block[data-k='walk'] {
		background: linear-gradient(180deg, #4e9a8f, #2b5f58);
	}
	.tl-block[data-k='turn'] {
		background: linear-gradient(180deg, #8a72b8, #55407f);
	}
	.tl-block:hover {
		filter: brightness(1.12);
	}
	.tl-block.sel {
		border-color: #fff3dc;
		box-shadow:
			0 0 0 2px rgb(255 243 220 / 0.85),
			0 6px 14px -4px rgb(0 0 0 / 0.9);
		z-index: 2;
	}
	.tl-block.drag {
		cursor: grabbing;
		z-index: 3;
		opacity: 0.9;
	}
	.tl-block:focus-visible {
		outline: none;
	}
	.tl-head {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 2px;
		margin-left: -1px;
		background: #fff3dc;
		box-shadow: 0 0 8px rgb(255 220 160 / 0.9);
		pointer-events: none;
		z-index: 4;
	}
	.tl-head::before {
		content: '';
		position: absolute;
		left: -5px;
		top: 0;
		border: 6px solid transparent;
		border-top-color: #fff3dc;
	}
	.tl-hint {
		margin: 0 2px;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.tl-scrub {
		width: 100%;
		accent-color: #e8893a;
		min-height: 28px;
	}
</style>
