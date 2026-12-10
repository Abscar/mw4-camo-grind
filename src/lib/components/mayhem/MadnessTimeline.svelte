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
	import { POSE_TEXT as P, mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { ROOMS } from '#lib/mayhem/hq.ts';
	import { PLACES } from '#lib/mayhem/trips.ts';
	import { LOOKS, type Look } from '#lib/mayhem/painter.ts';
	import { playerGunPic } from '#lib/mayhem/playerGuns.ts';
	import { allMoves, blankMove, moveOf, readMoves, upsertMove, writeMoves, type MovesSave } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { MAX_CLIPS, SPEEDS, cleanScene, clipStart, hasSpeed, innerMs, readScenes, sceneAtInner, sceneMs, spOf, upsertScene, writeScenes, type Clip, type Ease, type Efx, type Framing, type Lib, type Scene } from '#lib/mayhem/scenes.ts';
	import { ANCHOR, CAST_KINDS, PHONE_MOVE, addEfx, addShot, afterOf, backdropOf, blockAt, blocksOut, castMax, dropActor, dropClip, dropEfx, dropShot, moveClip, phoneCall, setEfx, setShot, splitAllAt, touch, withAfter, withSpeed, withStage } from '#lib/mayhem/sceneEdit.ts';
	import { backdropUrl, filePic } from '#lib/mayhem/sceneBackdrops.ts';
	import MadnessPlacePick from './MadnessPlacePick.svelte';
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
	/** a picked camera shot / effect (-1 = none; picking one un-picks the others) */
	let selCam = $state(-1);
	let selEfx = $state(-1);
	/** the stage shows what the camera films (off = everyone, wide) */
	let camView = $state(true);
	const pickNone = () => ((selB = -1), (selCam = -1), (selEfx = -1));
	const actor = $derived(scene?.actors[selA] ?? null);
	const total = $derived(scene ? sceneMs(scene, lib) : 0);
	const whoName = (w: string) => (w === 'you' ? P.dir.you : (P.who[w] ?? w));
	const secs = (ms: number) => (ms / 1000).toFixed(1);
	const bd = $derived(scene ? backdropOf(scene) : null);
	/** a level look: its small picture behind (blurred); a painting is drawn sharp at the game's size in the canvas */
	const pic = $derived(bd && !bd.file ? backdropUrl(bd) : null);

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
	let cap = $state<string | null>(null);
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
		const img = bd?.file ? filePic(bd.file) : null;
		const back = img && bd?.w && bd.h && bd.floor ? { img, w: bd.w, h: bd.h, floor: bd.floor, anchor: ANCHOR } : undefined;
		const r = paintScene(f.c, f.w, f.h, scene, t, lib, look, { sel: view === 'edit' && !playing ? selA : undefined, back, noCam: view === 'edit' && !camView });
		said = r.said.join('  ·  ');
		if (r.cap !== cap) cap = r.cap;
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
	/** a block being dragged: an actor's (a ≥ 0), a camera shot (a = -1) or an effect (a = -2) */
	let drag = $state<{ a: number; i: number; x0: number; dx: number; id: number } | null>(null);
	function blockDown(e: PointerEvent, a: number, i: number) {
		e.stopPropagation();
		stop();
		pickNone();
		if (a >= 0) {
			selA = a;
			selB = i;
		} else if (a === -1) selCam = i;
		else selEfx = i;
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
		if (d.a < 0) {
			// a camera shot / an effect: it slides in time (to the nearest 1/20 s); a click puts the playhead on it
			const row = d.a === -1 ? (scene.cam ?? []) : (scene.efx ?? []);
			const it = row[d.i];
			if (!it) return;
			if (Math.abs(d.dx) < 6) {
				t = Math.min(total, it.at + 1);
				return;
			}
			const at = Math.max(0, Math.round((it.at + d.dx / px) / 50) * 50);
			if (d.a === -1) {
				const r = setShot(scene, d.i, { at });
				keep(r.s);
				selCam = r.i;
			} else {
				const r = setEfx(scene, d.i, { at });
				keep(r.s);
				selEfx = r.i;
			}
			return;
		}
		const a = scene.actors[d.a];
		const bl = blocksOut(scene, a, lib);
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
		// (every actor's block under the playhead, like cutting a video: the user, 2026-12-10)
		const n = splitAllAt(scene, t, lib);
		if (n !== scene) {
			keep(n);
			pickNone();
			selB = blockAt(n.actors[selA], innerMs(n, t) + 1, lib);
		}
	}
	const canCut = $derived(!!scene && splitAllAt(scene, t, lib) !== scene);
	function remove() {
		if (!scene) return;
		if (selCam >= 0) keep(dropShot(scene, selCam));
		else if (selEfx >= 0) keep(dropEfx(scene, selEfx));
		else if (selB >= 0) keep(dropClip(scene, selA, selB));
		pickNone();
	}
	/** the picked block plays at this speed (SPEEDS: slow-mo … lightning) */
	function speed(sp: number) {
		if (!scene || selB < 0) return;
		keep(withSpeed(scene, selA, selB, sp));
	}

	// ---------- the camera row and the effects row ----------
	const shotSel = $derived(scene && selCam >= 0 ? (scene.cam?.[selCam] ?? null) : null);
	const efxSel = $derived(scene && selEfx >= 0 ? (scene.efx?.[selEfx] ?? null) : null);
	/** a close-up on the picked actor at the playhead (2 s, gliding in) */
	function addCam() {
		if (!scene) return;
		stop();
		const n = addShot(scene, { at: Math.round(t), ms: 2000, a: Math.min(selA, scene.actors.length - 1), f: 'close', ease: 'glide' });
		if (n === scene) return;
		keep(n);
		pickNone();
		selCam = (n.cam ?? []).findIndex((c) => c.at === Math.round(t) && c.a === Math.min(selA, scene!.actors.length - 1));
	}
	function camSet(ch: { f?: Framing; ease?: Ease; a?: number; ms?: number }) {
		if (!scene || selCam < 0) return;
		const r = setShot(scene, selCam, ch);
		keep(r.s);
		selCam = r.i;
	}
	function efxAdd(k: Efx['k']) {
		if (!scene) return;
		stop();
		const at = Math.round(t);
		const e: Efx = k === 'freeze' ? { k, at, ms: 2000, text: '' } : { k, at, ms: k === 'flash' ? 300 : 600 };
		const n = addEfx(scene, e);
		pop = '';
		if (n === scene) return;
		keep(n);
		pickNone();
		selEfx = (n.efx ?? []).findIndex((x) => x.at === at && x.k === k);
	}
	function efxSet(ch: { ms?: number; text?: string }) {
		if (!scene || selEfx < 0) return;
		const r = setEfx(scene, selEfx, ch as Partial<Efx>);
		keep(r.s);
		selEfx = r.i;
	}
	/** a shot's / effect's length one step longer or shorter */
	const stepMs = (ms: number, dir: 1 | -1) => Math.max(100, Math.min(20000, Math.round((ms + dir * (ms >= 2000 ? 500 : 100)) / 50) * 50));
	let phoneText = $state('');
	function addPhone() {
		if (!scene || !actor) return;
		stop();
		const n = phoneCall(scene, selA, selB, phoneText, lib);
		pop = '';
		phoneText = '';
		if (n === scene) return;
		keep(n);
		pickNone();
		selB = selB >= 0 ? selB + 1 : n.actors[selA].clips.length - 1;
	}
	/** double-click a block: play from where it starts */
	function playFrom(ms: number) {
		t = Math.max(0, Math.min(total - 1, ms));
		last = 0;
		playing = true;
	}
	function add(c: Clip) {
		if (!scene || !actor || actor.clips.length >= MAX_CLIPS) return;
		const at = selB >= 0 ? selB + 1 : actor.clips.length;
		const n = JSON.parse(JSON.stringify(scene)) as Scene;
		n.actors[selA].clips.splice(at, 0, c);
		keep(n);
		pickNone();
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
				sceneAtInner(rest, st.ms + ms, lib).actors.map((o) => ({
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

	// ---------- the pop-ups: where it is, when it plays, a ready move, someone more ----------
	let pop = $state<'' | 'place' | 'when' | 'move' | 'who' | 'efx' | 'phone' | 'more'>('');
	const rooms = [...new Set(ROOMS.map((r) => r.id))];
	const roomName = (r: string) => M.hq.rooms[r as keyof typeof M.hq.rooms] ?? r;
	const placeName = (p: string) => PLACES.find((x) => x.id === p)?.name ?? p;
	const moveList = $derived(allMoves(moves));
	function edit(f: (s: Scene) => Scene | void) {
		if (!scene) return;
		const n = JSON.parse(JSON.stringify(scene)) as Scene;
		keep(f(n) ?? n);
	}
	const whenLabel = $derived.by(() => {
		const w = scene?.when;
		if (!scene || !w || w.k === 'off') return T.whenOff;
		if (w.k === 'room') return T.whenShort(roomName(w.room), afterOf(scene), w.once);
		if (w.k === 'place') return T.whenShort(placeName(w.place), afterOf(scene), w.once);
		return T.whenShort(w.level, afterOf(scene), w.once);
	});
	function addMove(id: string) {
		stop();
		add({ k: 'move', id });
		pop = '';
	}
	function addWho(k: string) {
		if (!scene) return;
		// (he comes in a step to the right of whoever stands furthest right at the start)
		const x = Math.max(80, ...scene.actors.map((a) => a.x)) + 80;
		edit((s) => {
			s.actors.push({ who: k, x, face: -1, clips: [] });
		});
		selA = scene.actors.length - 1;
		pickNone();
		pop = '';
	}
	function removeWho(i: number) {
		if (!scene || i <= 0) return;
		// (his lines and camera shots go with him: sceneEdit.ts dropActor)
		keep(dropActor(scene, i));
		selA = 0;
		pickNone();
	}
	/** a small picture of a move half way through (the ready-move list) or of someone (the someone-more list) */
	function thumb(cv: HTMLCanvasElement, a: { move?: string; who?: string }) {
		const one: Scene = { id: 'sc-thumb', name: '', actors: [{ who: a.who ?? 'you', x: 0, face: 1, clips: a.move ? [{ k: 'move', id: a.move }] : [] }], lines: [], when: { k: 'off' } };
		const at = a.move ? sceneMs(one, lib) * 0.45 : 0;
		const paint = () => {
			const f = fitCanvas(cv);
			if (f) paintScene(f.c, f.w, f.h, one, at, lib, look, { bare: true, big: true, floor: 0.9 });
		};
		const ts = [0, 250, 800, 2000].map((ms) => setTimeout(paint, ms));
		return { destroy: () => ts.forEach(clearTimeout) };
	}

	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const el = e.target as HTMLElement | null;
		const typing = !!el && el.tagName === 'INPUT';
		if (e.code === 'F8') return;
		e.stopPropagation();
		if (e.code === 'Escape') {
			e.preventDefault();
			if (typing) el!.blur();
			else if (pop) pop = '';
			else onclose();
			return;
		}
		if (typing || pop) return;
		if (e.code === 'Space') {
			e.preventDefault();
			if (playing) stop();
			else play();
		} else if (view !== 'edit') return;
		else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
			e.preventDefault();
			addStop();
		} else if (e.code === 'KeyC') cut();
		else if (/^Digit[1-5]$/.test(e.code) && sel && hasSpeed(sel)) speed(SPEEDS[+e.code.slice(5) - 1]);
		else if (e.code === 'Delete' || e.code === 'Backspace') {
			e.preventDefault();
			remove();
		}
	}
	onMount(() => {
		root?.focus();
		raf = requestAnimationFrame(draw);
		if (view === 'watch') play();
		(window as unknown as { __mhTl: unknown }).__mhTl = { scene: () => scene, t: () => t, total: () => total, seek: (ms: number) => ((playing = false), (t = ms)), playing: () => playing };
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
				<!-- (where it is, when it plays, pauses, turns, someone more, the full Director: under More…, 2026-12-10) -->
				<button type="button" class="mh-btn" data-tl-more onclick={() => (pop = 'more')}>{T.moreBtn}</button>
			</div>
		{/if}
	</header>

	<div class="tl-view" class:painted={!!bd?.file} style:background-image={pic ? `url(${pic})` : undefined}>
		<canvas bind:this={canvas}></canvas>
		{#if cap}<p class="tl-cap" data-tl-freeze>{cap}</p>{/if}
		{#if said}<p class="tl-said">{said}</p>{/if}
		{#if scene && !scene.actors.some((a) => a.clips.length)}<p class="tl-empty">{T.empty}</p>{/if}
		{#if view === 'edit' && (scene?.cam?.length || scene?.efx?.length)}
			<button type="button" class="tl-camtog" class:off={!camView} data-tl-camview aria-pressed={camView} title={T.camHelp} onclick={() => (camView = !camView)}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="13" height="10" rx="2" /><path d="m15.5 11 6-3.5v9l-6-3.5" /></svg>{camView ? T.camOn : T.camOff}
			</button>
		{/if}
	</div>

	<div class="tl-bottom">
		<div class="tl-play">
			<button type="button" class="mh-btn primary tl-go" data-tl-play onclick={() => (playing ? stop() : play())} disabled={!scene}>{playing ? `■ ${P.dir.stop}` : t > 1 && t < total - 1 ? `▶ ${T.playFrom}` : `▶ ${P.dir.play}`}</button>
			{#if t > 1 && !playing}
				<button type="button" class="tl-tool" data-tl-restart onclick={() => playFrom(0)} title={T.fromStart}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5 9 12l10 7z" /></svg>{T.fromStart}
				</button>
			{/if}
			<span class="tl-time num">{secs(t)} / {secs(total)} s</span>
			{#if view === 'edit'}
				<!-- what you can do with the picked block (2026-12-10: the common things in sight, the rest under More…) -->
				<div class="tl-tools" data-tl-sel={sel ? 'clip' : shotSel ? 'cam' : efxSel ? 'efx' : 'none'}>
					{#if sel && actor}
						<span class="tl-k">{clipName(sel)}</span>
						{#if hasSpeed(sel)}
							<div class="tl-chips" role="radiogroup" aria-label={T.speed} title={T.speedHelp}>
								{#each SPEEDS as v, i (v)}
									<button type="button" role="radio" aria-checked={spOf(sel) === v} class:on={spOf(sel) === v} data-tl-speed={v} onclick={() => speed(v)}>{T.speeds[i]}<small class="num">{v}×</small></button>
								{/each}
							</div>
						{/if}
						{#if sel.k === 'move'}
							<button type="button" class="tl-tool" onclick={() => { stop(); posing = { a: selA, clip: selB }; }}>
								<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1L19 8l-3-3L5 16z" /></svg>{T.pose}
							</button>
						{/if}
					{:else if shotSel && scene}
						<span class="tl-k">{T.camRow}</span>
						<div class="tl-chips" role="radiogroup" aria-label={T.framing}>
							{#each ['wide', 'body', 'close', 'face'] as const as f (f)}
								<button type="button" role="radio" aria-checked={shotSel.f === f} class:on={shotSel.f === f} data-tl-frame={f} onclick={() => camSet({ f })}>{T.framings[f]}</button>
							{/each}
						</div>
						{#if shotSel.f !== 'wide'}
							<div class="tl-chips" role="radiogroup" aria-label={T.on}>
								{#each scene.actors as a, ai (ai)}
									<button type="button" role="radio" aria-checked={shotSel.a === ai} class:on={shotSel.a === ai} data-tl-camwho={ai} onclick={() => camSet({ a: ai })}>{whoName(a.who)}</button>
								{/each}
							</div>
						{/if}
						<div class="tl-chips" role="radiogroup" aria-label={T.ease}>
							{#each ['cut', 'glide', 'slow'] as const as ea (ea)}
								<button type="button" role="radio" aria-checked={shotSel.ease === ea} class:on={shotSel.ease === ea} data-tl-ease={ea} onclick={() => camSet({ ease: ea })}>{T.eases[ea]}</button>
							{/each}
						</div>
						<span class="tl-len">
							<button type="button" class="tl-step" aria-label={T.shorter} onclick={() => camSet({ ms: stepMs(shotSel.ms, -1) })}>−</button>
							<span class="num">{secs(shotSel.ms)} s</span>
							<button type="button" class="tl-step" aria-label={T.longer} data-tl-longer onclick={() => camSet({ ms: stepMs(shotSel.ms, 1) })}>+</button>
						</span>
					{:else if efxSel}
						<span class="tl-k">{T.efxKinds[efxSel.k]}</span>
						{#if efxSel.k === 'freeze'}
							{#key selEfx}
								<input class="tl-cap-in" type="text" maxlength="80" value={efxSel.text} placeholder={T.captionPh} aria-label={T.caption} data-tl-caption onchange={(e) => efxSet({ text: e.currentTarget.value })} />
							{/key}
						{/if}
						<span class="tl-len">
							<button type="button" class="tl-step" aria-label={T.shorter} onclick={() => efxSet({ ms: stepMs(efxSel.ms, -1) })}>−</button>
							<span class="num">{secs(efxSel.ms)} s</span>
							<button type="button" class="tl-step" aria-label={T.longer} onclick={() => efxSet({ ms: stepMs(efxSel.ms, 1) })}>+</button>
						</span>
					{:else}
						<span class="tl-hint-sel">{T.selNone}</span>
					{/if}
					<i class="tl-sep"></i>
					<button type="button" class="tl-tool" data-tl-cut onclick={cut} disabled={!canCut} title={T.cutHelp}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg>{T.cut}
					</button>
					<button type="button" class="tl-tool" data-tl-del onclick={remove} disabled={!sel && !shotSel && !efxSel} title={sel || shotSel || efxSel ? T.remove : T.pick}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg>{T.remove}
					</button>
				</div>
			{/if}
		</div>

		{#if view === 'edit' && scene && actor}
			<div class="tl-next">
				<span class="tl-next-k">{T.next(whoName(actor.who))}</span>
				<button type="button" class="tl-add rec" data-tl-rec onclick={() => scene && onrecord(scene.id, selA)}>
					<i class="tl-dot" aria-hidden="true"></i>
					<span><b>{T.addRec}</b><small>{T.addRecSub}</small></span>
				</button>
				<button type="button" class="tl-add" data-tl-stop onclick={addStop}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.5" r="2.2" /><path d="M12 7v7M12 9l-5 3M12 9l5-2M12 14l-4 6M12 14l5 5" /></svg>
					<span><b>{T.addStop} <kbd>Enter</kbd></b><small>{T.addStopSub}</small></span>
				</button>
				<button type="button" class="tl-add" data-tl-move onclick={() => (pop = 'move')}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="7" height="7" rx="1.5" /><rect x="14" y="4" width="7" height="7" rx="1.5" /><rect x="3" y="13" width="7" height="7" rx="1.5" /><rect x="14" y="13" width="7" height="7" rx="1.5" /></svg>
					<span><b>{T.addMove}</b><small>{T.addMoveSub}</small></span>
				</button>
				<button type="button" class="tl-add" data-tl-addcam onclick={addCam}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="13" height="10" rx="2" /><path d="m15.5 11 6-3.5v9l-6-3.5" /><circle cx="9" cy="12" r="2.4" /></svg>
					<span><b>{T.addCam}</b><small>{T.addCamSub}</small></span>
				</button>
				<button type="button" class="tl-add" data-tl-addefx onclick={() => (pop = 'efx')}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 5 13h6l-1 9 8-11h-6z" /></svg>
					<span><b>{T.addEfx}</b><small>{T.addEfxSub}</small></span>
				</button>
				{#if lib.move(PHONE_MOVE)}
					<button type="button" class="tl-add" data-tl-addphone onclick={() => (pop = 'phone')}>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h4l1.5 4.5L10 9a11 11 0 0 0 5 5l1.5-2.5L21 13v4a2 2 0 0 1-2 2A16 16 0 0 1 5 5a2 2 0 0 1 2-2z" /></svg>
						<span><b>{T.addPhone}</b><small>{T.addPhoneSub}</small></span>
					</button>
				{/if}
			</div>
		{/if}
		{#if view === 'edit' && scene}
			<div class="tl-rows">
				<div class="tl-line">
					<span class="tl-who"></span>
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div class="tl-ruler" bind:clientWidth={trackW} onpointerdown={jump}>
						{#each ticks as ms (ms)}<i style:left="{ms * px}px"><small class="num">{ms / 1000}</small></i>{/each}
					</div>
				</div>
				<!-- the camera row and the effects row: blocks that lie anywhere in time (drag them sideways) -->
				{#each [{ k: -1, row: scene.cam ?? [], name: T.camRow }, { k: -2, row: scene.efx ?? [], name: T.efxRow }] as r (r.k)}
					<div class="tl-line tl-film" class:on={r.k === -1 ? selCam >= 0 : selEfx >= 0}>
						<span class="tl-whobox"><span class="tl-who tl-rowname">{r.name}</span></span>
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div class="tl-track thin" data-tl-row={r.k === -1 ? 'cam' : 'efx'} onpointerdown={(e) => { pickNone(); jump(e); }}>
							{#each r.row as it, i (i)}
								{@const moving = drag && drag.a === r.k && drag.i === i}
								{@const isSel = r.k === -1 ? selCam === i : selEfx === i}
								<button
									type="button"
									class="tl-block"
									class:sel={isSel}
									class:drag={moving}
									data-k={r.k === -1 ? 'cam' : 'efx'}
									data-tl-film="{r.k === -1 ? 'cam' : 'efx'}-{i}"
									style:left="{it.at * px}px"
									style:width="{Math.max(14, it.ms * px - 2)}px"
									style:transform={moving ? `translateX(${drag!.dx}px)` : undefined}
									title="{'f' in it ? `${T.framings[it.f]} · ${whoName(scene.actors[it.a]?.who ?? 'you')}` : T.efxKinds[it.k]} · {secs(it.ms)} s"
									onpointerdown={(e) => blockDown(e, r.k, i)}
									onpointermove={blockMove}
									onpointerup={blockUp}
									onpointercancel={() => (drag = null)}
									ondblclick={() => playFrom(it.at)}
								>
									<b>{'f' in it ? (it.f === 'wide' ? T.framings.wide : `${T.framings[it.f]} · ${whoName(scene.actors[it.a]?.who ?? 'you')}`) : 'text' in it && it.text ? `${T.efxKinds[it.k]}: ${it.text}` : T.efxKinds[it.k]}</b>
								</button>
							{/each}
						</div>
					</div>
				{/each}
				{#each scene.actors as a, ai (ai)}
					{@const bl = blocksOut(scene, a, lib)}
					<div class="tl-line" class:on={ai === selA}>
						<span class="tl-whobox">
							<button type="button" class="tl-who" aria-pressed={ai === selA} data-tl-actor={ai} onclick={() => ((selA = ai), pickNone())}>{whoName(a.who)}</button>
							{#if ai > 0 && ai === selA}<button type="button" class="tl-x" onclick={() => removeWho(ai)} title={T.removeWho} aria-label="{T.removeWho} {whoName(a.who)}">×</button>{/if}
						</span>
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div class="tl-track" onpointerdown={(e) => { selA = ai; pickNone(); jump(e); }}>
							{#each a.clips as c, i (i)}
								{@const moving = drag && drag.a === ai && drag.i === i}
								{@const v = spOf(c)}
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
									title="{clipName(c)} · {secs(bl[i].ms)} s{v !== 1 ? ` · ${v}×` : ''}"
									onpointerdown={(e) => blockDown(e, ai, i)}
									onpointermove={blockMove}
									onpointerup={blockUp}
									onpointercancel={() => (drag = null)}
									ondblclick={() => playFrom(bl[i].at)}
								>
									<b>{clipName(c)}</b>
									{#if v !== 1}<em class="tl-sp num" class:slow={v < 1}>{v}×</em>{/if}
									<small class="num">{secs(bl[i].ms)}</small>
								</button>
							{/each}
						</div>
					</div>
				{/each}
				<i class="tl-head" style:left="calc(var(--who) + {t * px}px)"></i>
			</div>
			<p class="tl-hint">{T.tlHint2}</p>
		{:else if scene}
			<input class="tl-scrub" type="range" min="0" max={Math.max(1, total)} step="10" value={t} aria-label={P.dir.play} oninput={(e) => { stop(); t = +e.currentTarget.value; }} />
		{/if}
	</div>
</div>
{#if pop && scene}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="tl-pop-back" onclick={() => (pop = '')}>
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="tl-pop" class:wide={pop === 'place' || pop === 'move'} data-tl-pop={pop} onclick={(e) => e.stopPropagation()}>
			<header>
				<b class="font-head">{pop === 'place' ? T.place : pop === 'when' ? T.whenTitle : pop === 'move' ? T.pickMove : pop === 'efx' ? T.pickEfx : pop === 'phone' ? T.phoneTitle : pop === 'more' ? T.moreTitle : T.cast}</b>
				<button type="button" class="mh-btn primary" onclick={() => (pop = '')}>{T.close}</button>
			</header>
			{#if pop === 'more'}
				<div class="tl-morelist">
					<button type="button" class="tl-add" data-tl-place onclick={() => (pop = 'place')}><span><b>{T.placeBtn}</b><small>{bd ? (T.places[bd.id] ?? bd.id) : ''}</small></span></button>
					<button type="button" class="tl-add" data-tl-when onclick={() => (pop = 'when')}><span><b>{T.whenBtn}</b><small>{whenLabel}</small></span></button>
					<button type="button" class="tl-add" data-tl-addwho onclick={() => (pop = 'who')}><span><b>{T.addWho}</b><small>{T.cast}</small></span></button>
					<button type="button" class="tl-add" disabled={!actor} onclick={() => { add({ k: 'wait', ms: 1000 }); pop = ''; }}><span><b>+ {T.addPause}</b><small>{actor ? whoName(actor.who) : ''}</small></span></button>
					<button type="button" class="tl-add" disabled={!actor} onclick={() => { add({ k: 'turn' }); pop = ''; }}><span><b>+ {T.addTurn}</b><small>{actor ? whoName(actor.who) : ''}</small></span></button>
					<button type="button" class="tl-add" onclick={() => scene && onall(scene.id)}><span><b>{T.all}</b><small>{T.allHelp}</small></span></button>
				</div>
			{:else if pop === 'efx'}
				<div class="tl-morelist">
					{#each ['shake', 'flash', 'freeze'] as const as k (k)}
						<button type="button" class="tl-add" data-tl-efx={k} onclick={() => efxAdd(k)}><span><b>{T.efxKinds[k]}</b><small>{T.efxSub[k]}</small></span></button>
					{/each}
				</div>
			{:else if pop === 'phone'}
				{#if actor}
					<p class="tl-none">{T.phoneWho(whoName(actor.who))}</p>
					<label class="tl-phone">
						<span>{T.phoneSay}</span>
						<!-- svelte-ignore a11y_autofocus -->
						<input type="text" maxlength="140" bind:value={phoneText} placeholder={T.phonePh} data-tl-phonetext autofocus onkeydown={(e) => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); addPhone(); } }} />
					</label>
					<button type="button" class="mh-btn primary" data-tl-phonego onclick={addPhone}>{T.phoneGo}</button>
				{:else}
					<p class="tl-none">{T.noPhone}</p>
				{/if}
			{:else if pop === 'place'}
				<MadnessPlacePick value={bd?.id ?? ''} onpick={(id) => scene && keep(withStage(scene, id))} />
			{:else if pop === 'when'}
				<div class="tl-when">
					<label class="tl-radio"><input type="radio" name="tl-when" checked={scene.when.k === 'off'} onchange={() => edit((s) => void (s.when = { k: 'off' }))} /> {T.whenOff}</label>
					<label class="tl-radio"><input type="radio" name="tl-when" checked={scene.when.k === 'room'} onchange={() => edit((s) => void (s.when = { k: 'room', room: bd?.group === 'hq' ? bd.id.slice(3) : rooms[0], once: true }))} /> {T.whenRoom}</label>
					{#if scene.when.k === 'room'}
						<div class="tl-rooms" role="radiogroup" aria-label={T.whenRoom}>
							{#each rooms as r (r)}
								<button type="button" role="radio" aria-checked={scene.when.room === r} class:on={scene.when.room === r} data-tl-room={r} onclick={() => edit((s) => { if (s.when.k === 'room') s.when.room = r; })}>{roomName(r)}</button>
							{/each}
						</div>
					{/if}
					<label class="tl-radio"><input type="radio" name="tl-when" data-tl-whenplace checked={scene.when.k === 'place'} onchange={() => edit((s) => void (s.when = { k: 'place', place: PLACES.find((p) => bd?.id === `pl-${p.id}`)?.id ?? PLACES[0].id, once: true }))} /> {T.whenPlace}</label>
					{#if scene.when.k === 'place'}
						<div class="tl-rooms" role="radiogroup" aria-label={T.whenPlace}>
							{#each PLACES as p (p.id)}
								<button type="button" role="radio" aria-checked={scene.when.place === p.id} class:on={scene.when.place === p.id} data-tl-placeto={p.id} onclick={() => edit((s) => { if (s.when.k === 'place') s.when.place = p.id; })}>{p.name}</button>
							{/each}
						</div>
					{/if}
					{#if scene.when.k === 'level'}<label class="tl-radio"><input type="radio" name="tl-when" checked /> {T.whenLevel}</label>{/if}
					{#if scene.when.k !== 'off'}
						<label class="tl-after">
							<span>{T.after}</span>
							<input type="number" min="0" max="999" step="1" value={afterOf(scene)} data-tl-after onchange={(e) => scene && keep(withAfter(scene, +e.currentTarget.value))} />
							<small>{afterOf(scene) ? '' : T.afterNone}</small>
						</label>
						<label class="tl-radio"><input type="checkbox" checked={scene.when.once} onchange={(e) => { const on = e.currentTarget.checked; edit((s) => { if (s.when.k !== 'off') s.when.once = on; }); }} /> {T.once}</label>
					{/if}
				</div>
			{:else if pop === 'move'}
				{#if moveList.length}
					<div class="tl-grid">
						{#each moveList as m (m.id)}
							<button type="button" class="tl-card" data-tl-pickmove={m.id} onclick={() => addMove(m.id)}>
								<canvas use:thumb={{ move: m.id, who: actor?.who }}></canvas>
								<b>{m.name}</b>
								<small class="num">{T.frames(m.frames.length)}</small>
							</button>
						{/each}
					</div>
				{:else}
					<p class="tl-none">{T.noMoves}</p>
				{/if}
			{:else}
				<div class="tl-grid">
					{#each CAST_KINDS as k (k)}
						{@const full = scene.actors.filter((a) => a.who === k).length >= castMax(k)}
						<button type="button" class="tl-card" data-tl-who={k} disabled={full} onclick={() => addWho(k)}>
							<canvas use:thumb={{ who: k }}></canvas>
							<b>{P.who[k] ?? k}</b>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{/if}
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
		bottom: 10px;
		padding: 4px 12px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.55);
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
		height: 40px;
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
	.tl-view.painted::before {
		display: none;
	}
	.tl-next {
		display: flex;
		align-items: stretch;
		gap: 8px;
		flex-wrap: wrap;
	}
	.tl-next-k {
		align-self: center;
		min-width: calc(var(--who) - 8px);
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.tl-add {
		flex: 1 1 150px;
		display: flex;
		align-items: center;
		gap: 9px;
		min-height: 50px;
		padding: 6px 12px;
		border-radius: 14px;
		border: 1px solid rgb(255 220 170 / 0.25);
		background:
			radial-gradient(80% 120% at 0% 0%, rgb(255 200 130 / 0.14), transparent 70%),
			linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(0 0 0 / 0.28));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 8px 18px -12px rgb(0 0 0 / 0.9);
		color: var(--mx-ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 0.12s,
			transform 0.12s,
			filter 0.12s;
	}
	.tl-add:hover,
	.tl-add:focus-visible {
		border-color: #f2b45c;
		transform: translateY(-1px);
		outline: none;
	}
	.tl-add:active {
		transform: translateY(1px);
	}
	.tl-add svg {
		flex: none;
		width: 26px;
		height: 26px;
		fill: none;
		stroke: #f2b45c;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.tl-add span {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.tl-add b {
		font-size: 15px;
	}
	.tl-add small {
		font-size: 12px;
		color: var(--mx-dim);
	}
	.tl-add kbd {
		margin-left: 4px;
		padding: 0 5px;
		border-radius: 4px;
		font: inherit;
		font-size: 10px;
		background: rgb(0 0 0 / 0.35);
		color: var(--mx-dim);
	}
	.tl-add.rec {
		border-color: rgb(255 140 120 / 0.45);
		background:
			radial-gradient(80% 120% at 0% 0%, rgb(255 120 90 / 0.35), transparent 70%),
			linear-gradient(180deg, #b8382a, #7c1d14);
	}
	.tl-add.rec small {
		color: rgb(255 225 210 / 0.8);
	}
	.tl-dot {
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff 0 18%, #ff6a52 40%, #c4241a);
		box-shadow:
			0 0 0 4px rgb(255 255 255 / 0.12),
			0 0 14px #ff4a3a;
	}
	.tl-whobox {
		position: relative;
		display: flex;
		min-width: 0;
	}
	.tl-whobox .tl-who {
		flex: 1;
		min-width: 0;
	}
	.tl-x {
		position: absolute;
		right: 4px;
		top: 50%;
		transform: translateY(-50%);
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 0;
		background: rgb(0 0 0 / 0.35);
		color: #1a0a02;
		font: inherit;
		font-size: 16px;
		line-height: 1;
		cursor: pointer;
	}
	.tl-x:hover {
		background: rgb(0 0 0 / 0.55);
		color: #fff;
	}
	.tl-pop-back {
		position: absolute;
		inset: 0;
		z-index: 8;
		display: grid;
		place-items: center;
		padding: 20px;
		background: rgb(6 6 5 / 0.62);
		backdrop-filter: blur(3px);
		animation: tl-in 0.16s ease-out both;
	}
	.tl-pop {
		display: flex;
		flex-direction: column;
		gap: 12px;
		width: min(560px, 100%);
		max-height: 100%;
		overflow: auto;
		padding: 14px 16px 16px;
		border-radius: var(--mx-r-lg);
		border: 1px solid var(--mx-line-hi);
		background:
			radial-gradient(70% 60% at 15% 0%, rgb(255 170 90 / 0.12), transparent 70%),
			var(--mx-panel);
		box-shadow:
			var(--mx-hi),
			0 30px 60px -20px rgb(0 0 0 / 0.9);
	}
	.tl-pop.wide {
		width: min(980px, 100%);
	}
	.tl-pop header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.tl-pop header b {
		font-size: 20px;
	}
	.tl-when {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.tl-radio {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		font-size: 15px;
		cursor: pointer;
	}
	.tl-radio input {
		width: 20px;
		height: 20px;
		accent-color: #e8893a;
	}
	.tl-rooms {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		padding-left: 30px;
	}
	.tl-rooms button {
		min-height: 36px;
		padding: 4px 12px;
		border-radius: 999px;
		border: 1px solid var(--mx-line-hi);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.08), rgb(0 0 0 / 0.22));
		color: var(--mx-ink);
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}
	.tl-rooms button.on {
		color: #1a0a02;
		font-weight: 700;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 220 170 / 0.5);
	}
	.tl-after {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
	}
	.tl-after input {
		width: 80px;
		min-height: 40px;
		padding: 4px 10px;
		border-radius: 10px;
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 17px;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.tl-after small {
		color: var(--mx-faint);
	}
	.tl-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
		gap: 8px;
	}
	.tl-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 8px 6px;
		border-radius: 14px;
		border: 2px solid rgb(255 255 255 / 0.1);
		background:
			radial-gradient(90% 70% at 50% 30%, rgb(255 200 130 / 0.1), transparent 70%),
			var(--mx-well);
		box-shadow: inset 0 2px 8px rgb(0 0 0 / 0.4);
		color: var(--mx-ink);
		font: inherit;
		cursor: pointer;
		transition:
			border-color 0.14s,
			transform 0.14s;
	}
	.tl-card:hover:not(:disabled),
	.tl-card:focus-visible {
		border-color: #f2b45c;
		transform: translateY(-2px);
		outline: none;
	}
	.tl-card:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.tl-card canvas {
		width: 100%;
		height: 86px;
	}
	.tl-card b {
		font-size: 13px;
		max-width: 100%;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.tl-card small {
		font-size: 11px;
		color: var(--mx-faint);
	}
	.tl-none {
		margin: 0;
		color: var(--mx-dim);
	}
	/* 2026-12-10: speed chips, the camera / effects rows, the freeze caption, More… (same skin as the chips above) */
	.tl-k {
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
		max-width: 150px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.tl-hint-sel {
		font-size: 13px;
		color: var(--mx-dim);
	}
	.tl-chips {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 12px;
		background: var(--mx-well);
		border: 1px solid var(--mx-line);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.4);
	}
	.tl-chips button {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 40px;
		min-width: 44px;
		padding: 2px 10px;
		border-radius: 9px;
		border: 0;
		background: none;
		color: var(--mx-dim);
		font: inherit;
		font-size: 13px;
		line-height: 1.1;
		cursor: pointer;
		transition:
			color 0.12s,
			background 0.12s;
	}
	.tl-chips button small {
		font-size: 10px;
		opacity: 0.75;
	}
	.tl-chips button:hover {
		color: var(--mx-ink);
		background: rgb(255 255 255 / 0.06);
	}
	.tl-chips button.on {
		color: #1a0a02;
		font-weight: 700;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 3px 8px -3px rgb(232 137 58 / 0.7);
	}
	.tl-len {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		color: var(--mx-dim);
	}
	.tl-step {
		width: 40px;
		height: 40px;
		border-radius: 10px;
		border: 1px solid var(--mx-line-hi);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.09), rgb(0 0 0 / 0.22));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08);
		color: var(--mx-ink);
		font: inherit;
		font-size: 18px;
		cursor: pointer;
	}
	.tl-step:hover {
		border-color: #f2b45c;
	}
	.tl-cap-in,
	.tl-phone input {
		min-height: 40px;
		width: min(280px, 40vw);
		padding: 5px 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-well);
		color: var(--mx-ink);
		font: inherit;
		font-size: 15px;
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.35);
	}
	.tl-phone {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 14px;
		color: var(--mx-dim);
	}
	.tl-phone input {
		width: 100%;
	}
	.tl-sp {
		flex: none;
		padding: 0 5px;
		border-radius: 999px;
		font-style: normal;
		font-size: 10px;
		font-weight: 700;
		background: rgb(255 236 200 / 0.92);
		color: #3a1a04;
	}
	.tl-sp.slow {
		background: rgb(170 210 255 / 0.92);
		color: #06203a;
	}
	.tl-track.thin {
		height: 28px;
	}
	.tl-rowname {
		cursor: default;
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.tl-line.tl-film.on .tl-rowname {
		color: #1a0a02;
		font-weight: 700;
		background: linear-gradient(180deg, #f2b45c, #d9782a);
	}
	.tl-block[data-k='cam'] {
		top: 3px;
		bottom: 3px;
		background: linear-gradient(180deg, #4a6fa8, #263f6a);
	}
	.tl-block[data-k='efx'] {
		top: 3px;
		bottom: 3px;
		background: linear-gradient(180deg, #d8d2c0, #9c9583);
		color: #1a1408;
	}
	.tl-cap {
		position: absolute;
		left: 6%;
		top: 10%;
		margin: 0;
		padding: 6px 16px 8px;
		border-left: 4px solid #e8893a;
		background: linear-gradient(90deg, rgb(0 0 0 / 0.72), rgb(0 0 0 / 0.25));
		font-family: var(--font-head, inherit);
		font-size: clamp(20px, 3.4vw, 40px);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.8);
		animation: tl-cap-in 0.25s ease-out both;
		pointer-events: none;
	}
	@keyframes tl-cap-in {
		from {
			opacity: 0;
			transform: translateX(-14px);
		}
	}
	.tl-camtog {
		position: absolute;
		right: 10px;
		top: 10px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 40px;
		padding: 4px 12px;
		border-radius: 999px;
		border: 1px solid rgb(255 220 170 / 0.35);
		background: rgb(0 0 0 / 0.55);
		color: #fff3dc;
		font: inherit;
		font-size: 13px;
		cursor: pointer;
	}
	.tl-camtog svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linejoin: round;
	}
	.tl-camtog.off {
		color: var(--mx-dim);
		border-color: var(--mx-line-hi);
	}
	.tl-camtog:hover {
		border-color: #f2b45c;
	}
	.tl-morelist {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 8px;
	}
	.tl-morelist .tl-add:disabled {
		opacity: 0.4;
		cursor: default;
	}
</style>

