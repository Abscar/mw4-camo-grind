<!--
	Abscars Madness: the Director (2026-12-09, the user: "cutscenes som är gameplay", "trycka på en record-knapp och
	sen kunna styra gubben in-game precis som vanligt … använda det som någon slags cutscene eller någon grej som händer
	varje gång man går in i ett rum … med mig och någon av de andra operatorsarna i rummet").
	scenes.ts = the rules and the player; this is the board: the stage with everyone on it at the playhead, the row of
	things the picked actor does (moves from the Posing studio, recorded takes, walk, wait, turn), what they say, and what
	starts the scene. Record closes the board and records you playing (takes.ts, the page runs it); the take is in the
	list when you come back. Everything is kept as you go. Uses the shared menu skin, like the Posing studio.
-->
<script lang="ts" module>
	let lastOpen = '';
	/** open on this scene next time (the timeline's "All settings") */
	export function directorOpen(id: string) {
		lastOpen = id;
	}
</script>

<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { POSE_TEXT as P, mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { ROOMS } from '#lib/mayhem/hq.ts';
	import { BONUS, FLOOR, LEVELS, LEVEL_BY_ID, SPEEDRUN } from '#lib/mayhem/levels.ts';
	import { STORY_ON } from '#lib/mayhem/story.ts';
	import { LOOKS, contactShadow, type Look } from '#lib/mayhem/painter.ts';
	import { paintFx, paintShot } from '#lib/mayhem/sceneArt.ts';
	import { playerGunPic } from '#lib/mayhem/playerGuns.ts';
	import { allMoves, blankMove, moveOf, readMoves, upsertMove, writeMoves, type MovesSave } from '#lib/mayhem/moves.ts';
	import MadnessPoseStudio, { type SceneEdit } from './MadnessPoseStudio.svelte';
	import { dropTake, readTakes, renameTake, takeMs, takeOf, writeTakes, type TakesSave } from '#lib/mayhem/takes.ts';
	import {
		MAX_ACTORS,
		MAX_CLIPS,
		MAX_LINES,
		actorMs,
		blankScene,
		cleanScene,
		clipMs,
		clipStart,
		dropScene,
		readScenes,
		sceneAt,
		sceneAtInner,
		sceneMs,
		TRY_SCENE,
		upsertScene,
		writeScenes,
		type Clip,
		type Lib,
		type Scene,
		type ScenesSave
	} from '#lib/mayhem/scenes.ts';
	import { dropActor } from '#lib/mayhem/sceneEdit.ts';

	let { look, onclose, onrecord, nav }: { look: Look; onclose: () => void; onrecord: (scene?: string, actor?: number) => void; nav?: Snippet } = $props();
	const T = P.dir;

	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	const WHO: readonly string[] = ['you', 'phillestar', 'lars', 'jeeven', 'ingman', 'aw', 'joker', 'meili', 'random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'];
	const whoName = (w: string) => (w === 'you' ? T.you : (P.who[w] ?? w));
	const rooms = [...new Set(ROOMS.map((r) => r.id))];
	/** the levels a scene can be put in: the ones you can play right now */
	const levels = [...(STORY_ON ? [...LEVELS, ...BONUS] : []), ...SPEEDRUN];

	let moves = $state.raw<MovesSave>(readMoves(store));
	const moveList = $derived(allMoves(moves));
	let takes = $state.raw<TakesSave>(readTakes(store));
	const lib: Lib = { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) };

	const save0 = readScenes(store);
	let save = $state.raw<ScenesSave>(save0);
	let scene = $state.raw<Scene | null>(save0.scenes.find((s) => s.id === lastOpen) ?? save0.scenes[0] ?? null);
	let selA = $state(0);
	const actor = $derived(scene?.actors[Math.min(selA, (scene?.actors.length ?? 1) - 1)] ?? null);
	const total = $derived(scene ? sceneMs(scene, lib) : 0);
	let savedTick = $state(0);
	let askDel = $state('');

	function keep(s: Scene) {
		const c = cleanScene(s) ?? s;
		scene = c;
		save = upsertScene(save, c);
		if (writeScenes(store, save)) savedTick++;
		lastOpen = c.id;
	}
	/** change the scene: `f` gets a deep copy to write on */
	function edit(f: (s: Scene) => void) {
		if (!scene) return;
		const n = JSON.parse(JSON.stringify(scene)) as Scene;
		f(n);
		keep(n);
		selA = Math.min(selA, Math.max(0, n.actors.length - 1));
	}
	const editActor = (f: (a: Scene['actors'][number]) => void) => edit((s) => s.actors[selA] && f(s.actors[selA]));
	const lvl = $derived(scene?.when.k === 'level' ? (LEVEL_BY_ID.get(scene.when.level) ?? null) : null);
	const setX = (x: number) => edit((s) => { if (s.when.k === 'level') s.when.x = Math.round(x / 10) * 10; });
	function mapTap(e: PointerEvent) {
		if (!lvl) return;
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		setX(Math.max(0, Math.min(lvl.w, ((e.clientX - r.left) / Math.max(1, r.width)) * lvl.w)));
	}
	/** Record: you get the controls on a bare stage and what you do goes into this scene (sceneRec.ts); no scene yet = a new one */
	function record() {
		stop();
		if (!scene) newScene();
		if (scene) onrecord(scene.id, Math.min(selA, scene.actors.length - 1));
	}
	function newScene() {
		stop();
		t = 0;
		selA = 0;
		keep(blankScene(save.scenes.map((s) => s.id), T.newName));
	}
	function open(s: Scene) {
		stop();
		t = 0;
		selA = 0;
		scene = s;
		lastOpen = s.id;
		askDel = '';
	}
	function del(id: string) {
		if (askDel !== id) {
			askDel = id;
			return;
		}
		askDel = '';
		save = dropScene(save, id);
		writeScenes(store, save);
		if (scene?.id === id) scene = save.scenes[0] ?? null;
	}
	function delTake(id: string) {
		if (askDel !== id) {
			askDel = id;
			return;
		}
		askDel = '';
		takes = dropTake(takes, id);
		writeTakes(store, takes);
	}
	function nameTake(id: string, v: string) {
		takes = renameTake(takes, id, v);
		writeTakes(store, takes);
	}

	// ---------- the picked actor's clips ----------
	// svelte-ignore state_referenced_locally
	let pickMove = $state(moveList[0]?.id ?? '');

	// ---------- stop motion right in the scene: the Posing studio opens on one actor's move, the others stay in view ----------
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
				sceneAtInner(rest, st.ms + ms, lib).actors.map((o) => ({
					look: o.who === 'you' ? look : (LOOKS[o.who] ?? look),
					x: o.x - st.x,
					y: o.y,
					scale: o.scale,
					pose: o.pose,
					gun: o.gun?.id ? playerGunPic(o.gun.id, o.gun.kind, null, () => {}) : null,
					rag: o.rag
				})),
			onmove: (id) => edit((s2) => { const x = s2.actors[po.a]?.clips[po.clip]; if (x?.k === 'move') x.id = id; })
		};
	});
	/** a new, empty stop motion for the picked actor, last in his row, and straight into posing it */
	function addStop() {
		if (!scene || !actor || actor.clips.length >= MAX_CLIPS) return;
		stop();
		const fresh = readMoves(store);
		const m = blankMove(allMoves(fresh).map((x) => x.id), T.stopName(scene.name, whoName(actor.who)).slice(0, 40));
		moves = upsertMove(fresh, m);
		writeMoves(store, moves);
		const at = actor.clips.length;
		editActor((a) => a.clips.push({ k: 'move', id: m.id }));
		posing = { a: selA, clip: at };
	}
	function poseClip(i: number) {
		stop();
		posing = { a: selA, clip: i };
	}
	function posed() {
		posing = null;
		moves = readMoves(store);
		// the playhead goes to where that move ends, so the next thing is added in time with it
		root?.focus();
	}
	let pickTake = $state('');
	let walkBy = $state(120);
	let waitS = $state(1);
	$effect(() => {
		if (!takes.takes.some((x) => x.id === pickTake)) pickTake = takes.takes[takes.takes.length - 1]?.id ?? '';
	});
	function addClip(c: Clip) {
		if (!actor) return;
		if (actor.clips.length >= MAX_CLIPS) return;
		editActor((a) => a.clips.push(c));
	}
	const clipName = (c: Clip) =>
		c.k === 'move' ? (lib.move(c.id)?.name ?? T.gone) : c.k === 'take' ? (lib.take(c.id)?.name ?? T.gone) : c.k === 'walk' ? `${T.walk} ${c.dx < 0 ? '←' : '→'}` : c.k === 'wait' ? T.wait : T.turn;
	const secs = (ms: number) => (ms / 1000).toFixed(1);

	// ---------- playing ----------
	let t = $state(0);
	let playing = $state(false);
	let last = 0;
	function play() {
		if (!scene || !scene.actors.length) return;
		if (t >= total - 1) t = 0;
		last = 0;
		playing = true;
	}
	function stop() {
		playing = false;
	}

	// ---------- the stage ----------
	let canvas: HTMLCanvasElement | undefined = $state();
	let raf = 0;
	/** world units → canvas: the whole scene fits, the anchor (x 0) near the middle */
	let view = { s: 1, ox: 0, oy: 0 };
	const span = $derived.by(() => {
		let lo = -170, hi = 170;
		if (scene) {
			for (const a of scene.actors) {
				lo = Math.min(lo, a.x - 80);
				hi = Math.max(hi, a.x + 80);
				// (where his clips take him)
				const end = sceneAt({ ...scene, actors: [a], lines: [] }, 1e9, lib).actors[0];
				lo = Math.min(lo, end.x - 80);
				hi = Math.max(hi, end.x + 80);
			}
		}
		return { lo, hi };
	});
	function draw(now: number) {
		raf = requestAnimationFrame(draw);
		const cv = canvas;
		if (!cv) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
		if (!w || !h) return;
		if (cv.width !== w || cv.height !== h) {
			cv.width = w;
			cv.height = h;
		}
		const c = cv.getContext('2d');
		if (!c) return;
		if (playing) {
			if (last) t = Math.min(total, t + Math.min(100, now - last));
			last = now;
			if (t >= total) playing = false;
		}
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, w, h);
		const s = Math.min((h * 0.62) / 96, (w * 0.92) / (span.hi - span.lo));
		const ox = w / 2 - ((span.lo + span.hi) / 2) * s, oy = Math.round(h * 0.82);
		view = { s, ox, oy };
		const g = c.createRadialGradient(w / 2, oy, 0, w / 2, oy, w * 0.5);
		g.addColorStop(0, 'rgba(255, 196, 120, 0.12)');
		g.addColorStop(1, 'rgba(255, 196, 120, 0)');
		c.fillStyle = g;
		c.fillRect(0, oy - h * 0.1, w, h * 0.28);
		c.fillStyle = 'rgba(236, 228, 208, 0.16)';
		c.fillRect(w * 0.03, oy, w * 0.94, Math.max(1, dpr));
		// where you stood when the scene began
		c.fillStyle = 'rgba(242, 180, 92, 0.55)';
		c.fillRect(ox - dpr, oy, 2 * dpr, 9 * dpr);
		if (!scene) return;
		const shot = sceneAt(scene, t, lib);
		paintFx(c, shot.fx, ox, oy, s, t / 1000, true);
		shot.actors.forEach((a, i) => {
			const x = ox + a.x * s, y = oy + a.y * s;
			if (i === selA && !playing) {
				c.beginPath();
				c.ellipse(x, oy + 3 * dpr, 26 * s, 5 * s, 0, 0, Math.PI * 2);
				c.fillStyle = 'rgba(242, 180, 92, 0.3)';
				c.fill();
				c.lineWidth = 1.5 * dpr;
				c.strokeStyle = 'rgba(255, 220, 160, 0.85)';
				c.stroke();
			}
			contactShadow(c, x, oy, s * a.scale, 0);
			const L = a.who === 'you' ? look : (LOOKS[a.who] ?? look);
			paintShot(c, L, x, y, s, a, a.gun?.id ? playerGunPic(a.gun.id, a.gun.kind, null, () => {}) : null);
		});
		paintFx(c, shot.fx, ox, oy, s, t / 1000, false);
		said = shot.lines.length ? shot.lines.map((l) => `${whoName(l.who)}: ${l.text}`).join('  ·  ') : '';
	}
	let said = $state('');
	let drag: { i: number; x: number; x0: number } | null = null;
	function ptrX(e: PointerEvent) {
		const r = canvas!.getBoundingClientRect();
		return (e.clientX - r.left) * (canvas!.width / Math.max(1, r.width));
	}
	function down(e: PointerEvent) {
		if (!scene) return;
		if (playing) return stop();
		const px = ptrX(e);
		const shot = sceneAt(scene, t, lib);
		let best = -1, bd = 34 * view.s;
		shot.actors.forEach((a, i) => {
			const d = Math.abs(view.ox + a.x * view.s - px);
			if (d < bd) {
				bd = d;
				best = i;
			}
		});
		if (best < 0) return;
		selA = best;
		canvas!.setPointerCapture(e.pointerId);
		drag = { i: best, x: px, x0: scene.actors[best].x };
	}
	function moveP(e: PointerEvent) {
		if (!drag || !scene) return;
		const d = drag;
		const nx = Math.round((d.x0 + (ptrX(e) - d.x) / view.s) / 5) * 5;
		if (nx !== scene.actors[d.i].x) edit((s) => (s.actors[d.i].x = nx));
	}
	function up(e: PointerEvent) {
		if (drag) canvas?.releasePointerCapture(e.pointerId);
		drag = null;
	}

	function tryIt() {
		if (!scene) return;
		const id = scene.id;
		// a scene put in a level: start that level, the page plays the scene at its spot (MadnessCut)
		if (scene.when.k === 'level' && LEVEL_BY_ID.has(scene.when.level)) {
			const level = scene.when.level;
			TRY_SCENE.id = id;
			onclose();
			setTimeout(() => (window as unknown as { __mhBegin?: (id: string) => void }).__mhBegin?.(level), 80);
			return;
		}
		onclose();
		setTimeout(() => (window as unknown as { __mhScene?: (id: string) => boolean }).__mhScene?.(id), 80);
	}

	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const el = e.target as HTMLElement | null;
		const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
		if (e.code === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			if (typing) el!.blur();
			else onclose();
			return;
		}
		if (e.code === 'F8') return;
		e.stopPropagation();
		if (typing) return;
		if (e.code === 'Space') {
			e.preventDefault();
			if (playing) stop();
			else play();
		}
	}
	onMount(() => {
		root?.focus();
		raf = requestAnimationFrame(draw);
		(window as unknown as { __mhDir: unknown }).__mhDir = { scene: () => scene, t: () => t, total: () => total };
		return () => cancelAnimationFrame(raf);
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="dr" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.title} onkeydown={key}>
	<header class="dr-top">
		<div class="dr-title">
			<small>{T.kicker}</small>
			<b class="font-head">{T.title}</b>
		</div>
		{@render nav?.()}
		{#if scene}
			<label class="dr-field dr-name">
				<span>{T.name}</span>
				{#key scene.id}
					<input type="text" maxlength="40" value={scene.name} onchange={(e) => { const v = e.currentTarget.value.trim(); if (v) edit((s) => (s.name = v)); }} />
				{/key}
			</label>
		{/if}
		<div class="dr-actions">
			<button type="button" class="mh-btn dr-rec" onclick={record} title={T.recHelp}><i aria-hidden="true"></i>{T.record}{#if actor}&nbsp;· {whoName(actor.who)}{/if}</button>
			<button type="button" class="mh-btn" onclick={tryIt} disabled={!scene || !scene.actors.length} title={scene?.when.k === 'level' ? T.tryLevelHelp : T.tryHelp}>{scene?.when.k === 'level' ? T.tryLevel : T.tryIt}</button>
			<button type="button" class="mh-btn" onclick={onclose}><span aria-hidden="true">←</span> {P.back}</button>
		</div>
	</header>

	<div class="dr-main">
		<aside class="dr-side">
			<p class="dr-g">{T.scenes}</p>
			<button type="button" class="mh-btn primary dr-new" onclick={newScene}>+ {T.newScene}</button>
			<ul class="dr-list">
				{#each save.scenes as s (s.id)}
					<li class:on={s.id === scene?.id}>
						<button type="button" class="dr-open" onclick={() => open(s)} aria-current={s.id === scene?.id}>
							<b>{s.name}</b>
							<small>{s.when.k === 'room' ? `${M.hq.rooms[s.when.room as keyof typeof M.hq.rooms] ?? s.when.room}` : s.when.k === 'level' ? (LEVEL_BY_ID.get(s.when.level)?.name ?? s.when.level) : '–'} · {secs(sceneMs(s, lib))} s</small>
						</button>
						<button type="button" class="dr-mini del" class:sure={askDel === s.id} onclick={() => del(s.id)} title={askDel === s.id ? P.sure : P.del} aria-label="{P.del} {s.name}">
							{#if askDel === s.id}{P.sure}{:else}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="dr-g">{T.takes}</p>
			{#if !takes.takes.length}<p class="dr-how dr-plain">{T.noTakes}</p>{/if}
			<ul class="dr-list">
				{#each takes.takes as tk (tk.id)}
					<li>
						<label class="dr-open dr-take">
							<input type="text" maxlength="40" value={tk.name} aria-label={tk.name} onchange={(e) => nameTake(tk.id, e.currentTarget.value)} />
							<small>{secs(takeMs(tk))} s</small>
						</label>
						<button type="button" class="dr-mini del" class:sure={askDel === tk.id} onclick={() => delTake(tk.id)} title={askDel === tk.id ? P.sure : P.del} aria-label="{P.del} {tk.name}">
							{#if askDel === tk.id}{P.sure}{:else}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
						</button>
					</li>
				{/each}
			</ul>
		</aside>

		<div class="dr-stage">
			<div class="dr-view">
				<canvas bind:this={canvas} onpointerdown={down} onpointermove={moveP} onpointerup={up} onpointercancel={up}></canvas>
				{#if said}<p class="dr-said">{said}</p>{/if}
				<p class="dr-hint">{scene?.actors.length ? T.dragHint : T.empty}</p>
				{#if savedTick}<span class="dr-saved" aria-live="polite">{#key savedTick}<i>✓ {P.saved}</i>{/key}</span>{/if}
			</div>

			<div class="dr-bottom">
				<div class="dr-play">
					<button type="button" class="mh-btn primary" onclick={() => (playing ? stop() : play())} disabled={!scene?.actors.length}>{playing ? `■ ${T.stop}` : `▶ ${T.play}`}</button>
					<input class="dr-scrub" type="range" min="0" max={Math.max(1, total)} step="10" value={t} aria-label={T.play} oninput={(e) => { stop(); t = +e.currentTarget.value; }} />
					<span class="dr-total num">{secs(t)} / {secs(total)} s</span>
				</div>
				{#if scene && actor}
					<p class="dr-k">{T.clips(whoName(actor.who))}</p>
					<ol class="dr-clips">
						{#each actor.clips as c, i (i)}
							<li class="dr-clip" data-k={c.k}>
								<b>{clipName(c)}</b>
								{#if c.k === 'walk'}
									<input type="number" step="10" value={c.dx} aria-label={T.px} onchange={(e) => { const v = +e.currentTarget.value || 0; editActor((a) => { const x = a.clips[i]; if (x.k === 'walk') x.dx = v; }); }} />
								{:else if c.k === 'wait'}
									<input type="number" step="0.1" min="0.1" value={c.ms / 1000} aria-label={T.wait} onchange={(e) => { const v = Math.round((+e.currentTarget.value || 0.5) * 1000); editActor((a) => { const x = a.clips[i]; if (x.k === 'wait') x.ms = v; }); }} />
								{:else if c.k === 'move'}
									<button type="button" class="dr-chip" onclick={() => poseClip(i)} title={T.addStopHelp}>✎ {T.poseIt}</button>
								{:else if c.k === 'take'}
									<label class="dr-mir"><input type="checkbox" checked={!!c.mirror} onchange={(e) => { const on = e.currentTarget.checked; editActor((a) => { const x = a.clips[i]; if (x.k === 'take') { if (on) x.mirror = true; else delete x.mirror; } }); }} /> {T.mirror}</label>
								{/if}
								<small class="num">{secs(clipMs(c, lib))} s</small>
								<button type="button" class="dr-x" onclick={() => editActor((a) => { if (i > 0) [a.clips[i - 1], a.clips[i]] = [a.clips[i], a.clips[i - 1]]; })} disabled={i === 0} aria-label={P.earlier}>◀</button>
								<button type="button" class="dr-x" onclick={() => editActor((a) => { if (i < a.clips.length - 1) [a.clips[i + 1], a.clips[i]] = [a.clips[i], a.clips[i + 1]]; })} disabled={i === actor.clips.length - 1} aria-label={P.later}>▶</button>
								<button type="button" class="dr-x" onclick={() => editActor((a) => a.clips.splice(i, 1))} aria-label={T.remove}>✕</button>
							</li>
						{/each}
						{#if !actor.clips.length}<li class="dr-none">{T.noClips}</li>{/if}
					</ol>
					<div class="dr-add">
						<button type="button" class="dr-chip dr-stop" onclick={addStop} title={T.addStopHelp}>+ {T.addStop}</button>
						<span class="dr-addg">
							<select bind:value={pickMove} aria-label={T.addMove}>{#each moveList as m (m.id)}<option value={m.id}>{m.name}</option>{/each}</select>
							<button type="button" class="dr-chip" onclick={() => pickMove && addClip({ k: 'move', id: pickMove })}>+ {T.addMove}</button>
						</span>
						<span class="dr-addg">
							<select bind:value={pickTake} aria-label={T.addTake} disabled={!takes.takes.length}>{#each takes.takes as tk (tk.id)}<option value={tk.id}>{tk.name}</option>{/each}</select>
							<button type="button" class="dr-chip" onclick={() => pickTake && addClip({ k: 'take', id: pickTake })} disabled={!takes.takes.length}>+ {T.addTake}</button>
						</span>
						<span class="dr-addg">
							<input type="number" step="10" bind:value={walkBy} aria-label={T.px} />
							<button type="button" class="dr-chip" onclick={() => addClip({ k: 'walk', dx: walkBy || 100 })}>+ {T.addWalk}</button>
						</span>
						<span class="dr-addg">
							<input type="number" step="0.1" min="0.1" bind:value={waitS} aria-label={T.wait} />
							<button type="button" class="dr-chip" onclick={() => addClip({ k: 'wait', ms: Math.round((waitS || 1) * 1000) })}>+ {T.addWait}</button>
						</span>
						<button type="button" class="dr-chip" onclick={() => addClip({ k: 'turn' })}>+ {T.addTurn}</button>
					</div>
				{/if}
			</div>
		</div>

		<aside class="dr-side dr-right">
			{#if scene}
				<p class="dr-g">{T.actors}</p>
				<div class="dr-chips">
					{#each scene.actors as a, i (i)}
						<button type="button" class="dr-chip" class:on={i === selA} aria-pressed={i === selA} onclick={() => (selA = i)}>{whoName(a.who)} <small class="num">{secs(actorMs(a, lib))}</small></button>
					{/each}
				</div>
				<span class="dr-addg">
					<select aria-label={T.addActor} onchange={(e) => { const w = e.currentTarget.value; e.currentTarget.value = ''; if (w && scene && scene.actors.length < MAX_ACTORS) { const n = scene.actors.length; edit((s) => s.actors.push({ who: w, x: n * 70, face: n % 2 ? -1 : 1, clips: [] })); selA = n; } }}>
						<option value="">+ {T.addActor}</option>
						{#each WHO as w (w)}<option value={w}>{whoName(w)}</option>{/each}
					</select>
				</span>
				{#if actor}
					<div class="dr-row">
						<label class="dr-num">{T.startX} <input type="number" step="10" value={actor.x} onchange={(e) => { const v = +e.currentTarget.value || 0; editActor((a) => (a.x = v)); }} /></label>
						<button type="button" class="mh-btn sm" onclick={() => editActor((a) => (a.face = a.face > 0 ? -1 : 1))}>{T.faces} {actor.face > 0 ? T.right : T.left} ⇄</button>
						<button type="button" class="mh-btn sm" onclick={() => edit((s) => { const n = dropActor(s, selA); s.actors = n.actors; s.lines = n.lines; if (n.cam) s.cam = n.cam; else delete s.cam; })}>{T.remove}</button>
					</div>
				{/if}

				<p class="dr-g">{T.lines}</p>
				{#each scene.lines as l, i (i)}
					<div class="dr-line">
						<select value={l.a} aria-label={T.actors} onchange={(e) => { const v = +e.currentTarget.value; edit((s) => (s.lines[i].a = v)); }}>
							{#each scene.actors as a, j (j)}<option value={j}>{whoName(a.who)}</option>{/each}
						</select>
						<label>{T.lineAt} <input type="number" step="0.1" min="0" value={l.at / 1000} onchange={(e) => { const v = Math.round((+e.currentTarget.value || 0) * 1000); edit((s) => (s.lines[i].at = v)); }} /></label>
						<label>{T.lineFor} <input type="number" step="0.1" min="0.3" value={l.ms / 1000} onchange={(e) => { const v = Math.round((+e.currentTarget.value || 2) * 1000); edit((s) => (s.lines[i].ms = v)); }} /></label>
						<button type="button" class="dr-x" onclick={() => edit((s) => s.lines.splice(i, 1))} aria-label={T.remove}>✕</button>
						<input class="dr-text" type="text" maxlength="140" value={l.text} placeholder={T.lineText} onchange={(e) => { const v = e.currentTarget.value; edit((s) => (s.lines[i].text = v)); }} />
					</div>
				{/each}
				<button type="button" class="mh-btn sm dr-wide" onclick={() => scene && scene.lines.length < MAX_LINES && edit((s) => s.lines.push({ a: Math.min(selA, s.actors.length - 1), at: Math.round(t), ms: 2000, text: '' }))} disabled={!scene.actors.length}>+ {T.addLine} ({secs(t)} s)</button>

				<p class="dr-g">{T.when}</p>
				<label class="dr-check"><input type="radio" name="dr-when" checked={scene.when.k === 'off'} onchange={() => edit((s) => (s.when = { k: 'off' }))} /> {T.whenOff}</label>
				<label class="dr-check"><input type="radio" name="dr-when" checked={scene.when.k === 'room'} onchange={() => edit((s) => (s.when = { k: 'room', room: rooms[0], once: false }))} /> {T.whenRoom}</label>
				{#if scene.when.k === 'room'}
					<span class="dr-addg">
						<select value={scene.when.room} aria-label={T.whenRoom} onchange={(e) => { const v = e.currentTarget.value; edit((s) => { if (s.when.k === 'room') s.when.room = v; }); }}>
							{#each rooms as r (r)}<option value={r}>{M.hq.rooms[r]}</option>{/each}
						</select>
					</span>
					<label class="dr-check"><input type="checkbox" checked={scene.when.once} onchange={(e) => { const on = e.currentTarget.checked; edit((s) => { if (s.when.k === 'room') s.when.once = on; }); }} /> {T.once}</label>
				{/if}
				<label class="dr-check"><input type="radio" name="dr-when" checked={scene.when.k === 'level'} onchange={() => edit((s) => (s.when = { k: 'level', level: levels[0].id, x: Math.round((levels[0].exit - 200) / 10) * 10, once: false }))} /> {T.whenLevel}</label>
				{#if scene.when.k === 'level'}
					<span class="dr-addg">
						<select value={scene.when.level} aria-label={T.levelPick} onchange={(e) => { const v = e.currentTarget.value; edit((s) => { if (s.when.k === 'level') { s.when.level = v; s.when.x = Math.round(((LEVEL_BY_ID.get(v)?.exit ?? 300) - 200) / 10) * 10; } }); }}>
							{#each levels as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
							{#if !levels.some((l) => l.id === lvl?.id)}<option value={scene.when.level}>{lvl?.name ?? scene.when.level}</option>{/if}
						</select>
					</span>
					{#if lvl}
						<p class="dr-where">{T.levelWhere} <b class="num">{T.levelAt(Math.round((scene.when.x / lvl.w) * 100))}</b></p>
						<!-- the level from the side, squeezed: floor, ledges, start and exit; tap to put the scene there -->
						<div class="dr-map" role="presentation" onpointerdown={mapTap}>
							{#each lvl.ground as g, i (i)}<i class="g" style:left="{(g[0] / lvl.w) * 100}%" style:width="{((g[1] - g[0]) / lvl.w) * 100}%"></i>{/each}
							{#each lvl.platforms.filter((p) => p.y <= FLOOR && p.y > FLOOR - 460) as p, i (i)}<i class="p" style:left="{(p.x / lvl.w) * 100}%" style:width="{(p.w / lvl.w) * 100}%" style:bottom="{14 + ((FLOOR - p.y) / 460) * 70}%"></i>{/each}
							<span class="f" style:left="{(lvl.start / lvl.w) * 100}%">{T.mapStart}</span>
							<span class="f end" style:left="{(lvl.exit / lvl.w) * 100}%">{T.mapExit}</span>
							<b class="m" style:left="{(scene.when.x / lvl.w) * 100}%"></b>
						</div>
						<input class="dr-range" type="range" min="0" max={lvl.w} step="10" value={scene.when.x} aria-label={T.levelWhere} oninput={(e) => setX(+e.currentTarget.value)} />
						<div class="dr-row">
							<button type="button" class="mh-btn sm" onclick={() => setX(lvl.start + 60)}>{T.atStart}</button>
							<button type="button" class="mh-btn sm" onclick={() => setX(lvl.w / 2)}>{T.atMid}</button>
							<button type="button" class="mh-btn sm" onclick={() => setX(lvl.exit - 200)}>{T.atEnd}</button>
						</div>
					{/if}
					<label class="dr-check"><input type="checkbox" checked={scene.when.once} onchange={(e) => { const on = e.currentTarget.checked; edit((s) => { if (s.when.k === 'level') s.when.once = on; }); }} /> {T.once}</label>
					<p class="dr-help">{T.levelHelp}</p>
				{/if}
			{/if}
		</aside>
	</div>
</div>
{#if sceneEdit}
	<MadnessPoseStudio {look} scene={sceneEdit} onclose={posed} />
{/if}

<style>
	.dr-add .dr-chip.dr-stop {
		color: #1a0a02;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 220 170 / 0.5);
		font-weight: 700;
	}
	.dr-mini svg {
		width: 16px;
		height: 16px;
	}
	.dr {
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
		font-family: var(--mx-font);
		animation: dr-in 0.2s ease-out both;
	}
	@keyframes dr-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.dr-top,
	.dr-side,
	.dr-bottom {
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		border: 1px solid var(--mx-line);
	}
	.dr-top {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 10px;
	}
	.dr-title {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.dr-title small {
		font-size: 10px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.dr-title b {
		font-size: 22px;
		letter-spacing: 0.04em;
	}
	.dr-field {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.dr-field input {
		min-height: 34px;
		width: min(280px, 40vw);
		padding: 5px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 15px;
		letter-spacing: 0;
		text-transform: none;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.dr-field input:focus-visible {
		outline: 2px solid var(--mx-acc);
		outline-offset: 1px;
	}
	.dr-actions {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-left: auto;
		align-items: center;
	}
	.dr-main {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 230px minmax(0, 1fr) 300px;
		gap: 8px;
	}
	.dr-side {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px;
		overflow: auto;
	}
	.dr-g {
		margin: 2px 2px 0;
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.dr-k {
		margin: 4px 2px 0;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.dr-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.dr-list li {
		display: flex;
		align-items: stretch;
		gap: 3px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi);
		transition:
			background 0.15s,
			border-color 0.15s;
	}
	.dr-list li:hover {
		background: var(--mx-card-hover);
	}
	.dr-list li.on {
		border-color: rgb(255 190 110 / 0.75);
		background: linear-gradient(180deg, rgb(242 180 92 / 0.2), rgb(217 120 42 / 0.1));
	}
	.dr-open {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 7px 9px;
		border: 0;
		background: none;
		color: var(--mx-ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.dr-open b {
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.dr-open small {
		font-size: 11px;
		color: var(--mx-faint);
	}
	.dr-mini {
		display: grid;
		place-items: center;
		min-width: 30px;
		padding: 0 6px;
		border: 0;
		background: none;
		color: var(--mx-faint);
		font: inherit;
		font-size: 11px;
		cursor: pointer;
		border-radius: var(--mx-r);
	}
	.dr-mini:hover {
		color: var(--mx-ink);
		background: rgb(255 255 255 / 0.07);
	}
	.dr-mini.del:hover,
	.dr-mini.sure {
		color: #ff8a7a;
	}
	.dr-stage {
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.dr-view {
		position: relative;
		flex: 1;
		min-height: 0;
		border-radius: var(--mx-r-lg);
		border: 1px solid var(--mx-line);
		background:
			radial-gradient(60% 70% at 50% 100%, rgb(120 150 150 / 0.16), transparent 70%),
			linear-gradient(180deg, #23272a, #101314 78%, #0b0d0d);
		box-shadow:
			inset 0 0 60px rgb(0 0 0 / 0.55),
			var(--mx-shadow);
		overflow: hidden;
	}
	.dr-view canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: default;
	}
	.dr-hint {
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: 8px;
		margin: 0;
		text-align: center;
		font-size: 13px;
		color: var(--mx-dim);
		pointer-events: none;
		text-shadow: 0 1px 3px #000;
	}
	.dr-saved {
		position: absolute;
		top: 8px;
		right: 12px;
		font-size: 12px;
		color: #9fd06a;
		pointer-events: none;
	}
	.dr-saved i {
		font-style: normal;
		animation: dr-fade 1.6s ease-out both;
	}
	@keyframes dr-fade {
		0%,
		60% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	.dr-bottom {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px 10px;
	}
	.dr-play {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.dr-total {
		margin-left: auto;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.dr-check {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 34px;
		font-size: 13px;
		color: var(--mx-dim);
		cursor: pointer;
	}
	.dr-check input {
		width: 16px;
		height: 16px;
		accent-color: var(--mx-acc);
	}
	.dr-chips {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
		align-items: center;
	}
	.dr-chip {
		min-height: 32px;
		padding: 4px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-card);
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		cursor: pointer;
		box-shadow: var(--mx-hi);
		transition:
			background 0.15s,
			color 0.15s;
	}
	.dr-chip:hover {
		background: var(--mx-card-hover);
		color: var(--mx-ink);
	}
	.dr-chip:active {
		transform: translateY(1px);
	}
	.dr-chip.on {
		color: var(--mx-acc-ink);
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 210 140 / 0.7);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 4px 10px -4px rgb(232 137 58 / 0.7);
	}
	.dr-row {
		display: flex;
		gap: 5px;
		flex-wrap: wrap;
		margin-top: 4px;
	}
	.dr-wide,
	.dr-new {
		width: 100%;
	}
	.dr-how {
		margin: auto 2px 0;
		padding-top: 8px;
		font-size: 12px;
		line-height: 1.45;
		color: var(--mx-faint);
		border-top: 1px solid var(--mx-line);
	}
	@media (max-width: 900px) {
		.dr-main {
			grid-template-columns: 1fr;
			overflow: auto;
		}
		.dr-view {
			min-height: 320px;
		}
	}

	.dr-rec i {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 7px;
		border-radius: 50%;
		background: #ff4a3a;
		box-shadow: 0 0 8px #ff4a3a;
	}
	.dr-plain {
		margin: 0 2px;
		padding: 0;
		border: 0;
	}
	.dr-take {
		cursor: text;
	}
	.dr-take input {
		width: 100%;
		min-height: 26px;
		padding: 2px 6px;
		border-radius: 6px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--mx-ink);
		font: inherit;
		font-size: 14px;
		font-weight: 600;
	}
	.dr-take input:hover,
	.dr-take input:focus-visible {
		border-color: var(--mx-line-hi);
		background: var(--mx-well);
		outline: none;
	}
	.dr-said {
		position: absolute;
		left: 10%;
		right: 10%;
		bottom: 34px;
		margin: 0;
		text-align: center;
		font-size: 16px;
		color: #f1ead8;
		text-shadow: 0 1px 3px #000;
		pointer-events: none;
	}
	.dr-scrub {
		flex: 1;
		min-width: 120px;
		accent-color: var(--mx-acc);
	}
	.dr-clips {
		list-style: none;
		margin: 0;
		padding: 2px 2px 4px;
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		max-height: 120px;
		overflow: auto;
	}
	.dr-clip {
		--c: #f2b45c;
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: 4px 6px 4px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		border-left: 3px solid var(--c);
		background: var(--mx-card);
		box-shadow: var(--mx-hi);
		font-size: 13px;
	}
	.dr-clip[data-k='take'] {
		--c: #ff6a5a;
	}
	.dr-clip[data-k='walk'] {
		--c: #6fc4cf;
	}
	.dr-clip[data-k='wait'],
	.dr-clip[data-k='turn'] {
		--c: #9a968a;
	}
	.dr-clip b {
		font-weight: 600;
	}
	.dr-clip small {
		color: var(--mx-faint);
		font-size: 11px;
	}
	.dr-none {
		font-size: 13px;
		color: var(--mx-faint);
		padding: 8px 4px;
	}
	.dr input[type='number'],
	.dr select,
	.dr-text {
		min-height: 30px;
		padding: 3px 7px;
		border-radius: 6px;
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 13px;
	}
	.dr input[type='number'] {
		width: 68px;
	}
	.dr select {
		max-width: 100%;
	}
	.dr-x {
		min-width: 24px;
		min-height: 26px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--mx-faint);
		font: inherit;
		font-size: 11px;
		cursor: pointer;
	}
	.dr-x:hover:not(:disabled) {
		color: var(--mx-ink);
		background: rgb(255 255 255 / 0.08);
	}
	.dr-x:disabled {
		opacity: 0.3;
		cursor: default;
	}
	.dr-mir {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.dr-add {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		align-items: center;
	}
	.dr-where {
		margin: 6px 0 4px;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.dr-where b {
		margin-left: 6px;
		color: var(--mx-ink);
	}
	.dr-map {
		position: relative;
		flex: none;
		height: 64px;
		border-radius: 10px;
		overflow: hidden;
		cursor: crosshair;
		background: linear-gradient(180deg, #23221b, #15150f);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.06),
			inset 0 0 0 1px rgb(0 0 0 / 0.5),
			inset 0 8px 18px rgb(0 0 0 / 0.35);
		touch-action: none;
	}
	.dr-map .g {
		position: absolute;
		bottom: 0;
		height: 14%;
		background: linear-gradient(180deg, #8a7a58, #4c4332);
	}
	.dr-map .p {
		position: absolute;
		height: 3px;
		min-width: 2px;
		border-radius: 2px;
		background: rgb(236 228 208 / 0.45);
	}
	.dr-map .f {
		position: absolute;
		top: 4px;
		transform: translateX(-50%);
		padding: 1px 5px;
		border-radius: 6px;
		font-size: 9px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #cfc7ad;
		background: rgb(0 0 0 / 0.45);
		pointer-events: none;
	}
	.dr-map .f.end {
		color: #9fe0a0;
	}
	.dr-map .m {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3px;
		margin-left: -1.5px;
		border-radius: 2px;
		background: linear-gradient(180deg, #ffd9a0, #e8893a);
		box-shadow: 0 0 10px rgb(232 137 58 / 0.8);
		pointer-events: none;
	}
	.dr-range {
		width: 100%;
		margin: 6px 0;
		accent-color: #e8893a;
	}
	.dr-help {
		margin: 6px 0 0;
		font-size: 11.5px;
		line-height: 1.4;
		color: var(--mx-dim);
	}
	.dr-addg {
		display: inline-flex;
		gap: 4px;
		align-items: center;
	}
	.dr-num {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.dr-line {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
		align-items: center;
		padding: 6px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		font-size: 12px;
		color: var(--mx-dim);
	}
	.dr-line label {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.dr-line input[type='number'] {
		width: 56px;
	}
	.dr-text {
		flex: 1 1 100%;
	}
</style>
