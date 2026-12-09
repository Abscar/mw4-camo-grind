<!--
	Abscars Madness: the Posing studio (2026-12-09, the user: "kan vi inte ha som en playmodel som är movable, som har
	flyttbara limbs … det är nice om alla limbsen, knä, armbågar, alla de här sakerna är rörbara … jag själv hade kanske
	kunnat sitta och göra stop motion animationer"). Opens from the HQ's Esc menu (station `pose`).
	moves.ts = the rules, the easing between frames and the storage; this is the studio: the figure drawn by the game's
	own painter (so a pose looks exactly as it will in the game) with a handle on every joint, the frames along the
	bottom (stop motion: pose, add a frame, pose again), play, and the list of moves down the side.
	Everything is kept as you go (no save button). One of the game's own moves becomes your own copy when you change it.
	Uses the shared menu skin (madness-ui.css), like the Level maker.
-->
<script lang="ts" module>
	/** the move and the figure that were open when the studio closed */
	let lastOpen = '';
	let lastWho = '';
	/**
	 * STOP MOTION IN A SCENE (2026-12-09, the user: "göra scener i directorn med stop motion … som att vi bakar in pose
	 * och director"): the Director opens the studio on one actor's move with everyone else in the scene standing where
	 * they are at that moment, so a punch can be posed against the one who takes it.
	 */
	export interface SceneEdit {
		moveId: string;
		who: string;
		face: 1 | -1;
		title: string;
		/** everyone else, `ms` into this move: places are from this actor's own spot */
		others: (ms: number) => { look: import('#lib/mayhem/painter.ts').Look; x: number; y: number; scale: number; pose: import('#lib/mayhem/painter.ts').Pose; gun: import('#lib/mayhem/painter.ts').GunPic | null; rag?: { pts: { x: number; y: number }[]; s: number; facing: 1 | -1 } }[];
		/** the move became another one (a copy of one of the game's own) */
		onmove: (id: string) => void;
	}
</script>

<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { POSE_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { JOINT_TRACE, LOOKS, contactShadow, paintFigure, type Look } from '#lib/mayhem/painter.ts';
	import { paintShot } from '#lib/mayhem/sceneArt.ts';
	import {
		LIMITS,
		MAX_FRAMES,
		MS_MAX,
		MS_MIN,
		STARTER_MOVES,
		allMoves,
		blankMove,
		cleanFrame,
		copyFrame,
		copyMove,
		dropMove,
		frameAt,
		moveDone,
		moveMs,
		moveOf,
		movesFile,
		readMoves,
		readMovesFile,
		rootOf,
		toPose,
		TURN_MID,
		upsertMove,
		writeMoves,
		type Frame,
		type Limb,
		type Move,
		type MovesSave,
		type P2
	} from '#lib/mayhem/moves.ts';

	let { look, onclose, nav, scene }: { look: Look; onclose: () => void; nav?: Snippet; scene?: SceneEdit } = $props();
	// (the scene's actor and move are fixed for as long as the studio is open)
	// svelte-ignore state_referenced_locally
	const inScene = !!scene;

	const store = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();

	// ---------- who stands on the stage ----------
	const WHO: readonly string[] = ['you', 'phillestar', 'lars', 'jeeven', 'ingman', 'aw', 'joker', 'meili', 'random', 'sweat', 'shotty', 'camper', 'jugg', 'zombie'];
	// svelte-ignore state_referenced_locally
	let who = $state(scene ? scene.who : WHO.includes(lastWho) ? lastWho : 'you');
	const L = $derived(who === 'you' ? look : (LOOKS[who] ?? look));
	// svelte-ignore state_referenced_locally
	let facing = $state<1 | -1>(scene?.face ?? 1);

	// ---------- the moves ----------
	const save0 = readMoves(store);
	let save = $state.raw<MovesSave>(save0);
	// svelte-ignore state_referenced_locally
	let move = $state.raw<Move>(moveOf(save0, scene ? scene.moveId : lastOpen) ?? save0.moves[0] ?? STARTER_MOVES[0]);
	let sel = $state(0);
	const frame = $derived(move.frames[Math.min(sel, move.frames.length - 1)]);
	const list = $derived(allMoves(save));
	let savedTick = $state(0);
	let toast = $state('');
	let toastT: ReturnType<typeof setTimeout> | undefined;
	function say(s: string) {
		toast = s;
		clearTimeout(toastT);
		toastT = setTimeout(() => (toast = ''), 2600);
	}

	let past: string[] = $state.raw([]);
	let future: string[] = $state.raw([]);
	const snap = () => JSON.stringify({ move, sel });
	function remember() {
		past = [...past.slice(-80), snap()];
		future = [];
	}
	/** the move as your own (one of the game's becomes a copy the first time you change it) */
	function own(m: Move): Move {
		if (!m.built) return m;
		const c = copyMove(m, list.map((x) => x.id), T.mine(m.name));
		say(T.copied);
		return c;
	}
	function keep(m: Move) {
		if (scene && m.id !== move.id) scene.onmove(m.id);
		move = m;
		save = upsertMove(save, m);
		if (writeMoves(store, save)) savedTick++;
		if (!inScene) lastOpen = m.id;
	}
	/** change the move: `f` gets a fresh copy to write on */
	function edit(f: (m: Move) => void, undoable = true) {
		if (undoable) remember();
		const m = own(move);
		const n: Move = { ...m, frames: m.frames.map(copyFrame) };
		f(n);
		n.frames = n.frames.map(cleanFrame);
		keep(n);
		sel = Math.min(sel, n.frames.length - 1);
	}
	const editFrame = (f: (fr: Frame) => void, undoable = true) => edit((m) => f(m.frames[Math.min(sel, m.frames.length - 1)]), undoable);
	function restore(text: string) {
		const o = JSON.parse(text) as { move: Move; sel: number };
		if (o.move.built) {
			if (scene && o.move.id !== move.id) scene.onmove(o.move.id);
			move = o.move;
		} else keep(o.move);
		sel = Math.min(o.sel, o.move.frames.length - 1);
	}
	function undo() {
		const p = past[past.length - 1];
		if (!p) return;
		future = [...future, snap()];
		past = past.slice(0, -1);
		restore(p);
	}
	function redo() {
		const p = future[future.length - 1];
		if (!p) return;
		past = [...past, snap()];
		future = future.slice(0, -1);
		restore(p);
	}
	function open(m: Move) {
		stop();
		move = m;
		sel = 0;
		past = [];
		future = [];
		lastOpen = m.id;
		askDel = '';
	}
	function newMove() {
		stop();
		const m = blankMove(list.map((x) => x.id), T.newName);
		past = [];
		future = [];
		sel = 0;
		keep(m);
	}
	function duplicate(m: Move) {
		stop();
		const c = copyMove(m, list.map((x) => x.id), T.copyOf(m.name));
		past = [];
		future = [];
		sel = 0;
		keep(c);
	}
	let askDel = $state('');
	function del(m: Move) {
		if (askDel !== m.id) {
			askDel = m.id;
			return;
		}
		askDel = '';
		save = dropMove(save, m.id);
		writeMoves(store, save);
		if (move.id === m.id) open(save.moves[0] ?? STARTER_MOVES[0]);
	}
	function rename(v: string) {
		const name = v.replace(/\s+/g, ' ').trim().slice(0, 40);
		if (name && name !== move.name) edit((m) => (m.name = name));
	}

	// ---------- the frames ----------
	function addFrame() {
		if (move.frames.length >= MAX_FRAMES) return say(T.full);
		const at = sel;
		edit((m) => m.frames.splice(at + 1, 0, copyFrame(m.frames[at])));
		sel = at + 1;
	}
	function delFrame() {
		if (move.frames.length < 2) return;
		const at = sel;
		edit((m) => m.frames.splice(at, 1));
		sel = Math.max(0, at - 1);
	}
	function shift(d: -1 | 1) {
		const at = sel, to = at + d;
		if (to < 0 || to >= move.frames.length) return;
		edit((m) => {
			const [f] = m.frames.splice(at, 1);
			m.frames.splice(to, 0, f);
		});
		sel = to;
	}
	function resetPose() {
		editFrame((f) => Object.assign(f, cleanFrame({ ms: f.ms })));
	}
	function flipBend(k: Limb) {
		editFrame((f) => (f.bend[k] = f.bend[k] > 0 ? -1 : 1));
	}

	// ---------- playing ----------
	let playing = $state(false);
	let speed = $state(1);
	let playT = 0;
	let playLast = 0;
	let onion = $state(true);
	function play() {
		if (move.frames.length < 2) return say(T.oneFrame);
		playT = 0;
		playLast = 0;
		playing = true;
	}
	function stop() {
		playing = false;
	}

	// ---------- the stage ----------
	let canvas: HTMLCanvasElement | undefined = $state();
	let raf = 0;
	type Hid = 'hf' | 'hb' | 'ef' | 'eb' | 'ff' | 'fb' | 'kf' | 'kb' | 'pelvis' | 'chest' | 'head' | 'spin' | 'root';
	interface Handle {
		id: Hid;
		/** the traced point it sits on */
		pt: string;
		kind: 'tip' | 'mid' | 'body';
		limb?: Limb;
		far?: boolean;
	}
	const HANDLES: readonly Handle[] = [
		{ id: 'kb', pt: 'knb', kind: 'mid', limb: 'fb', far: true },
		{ id: 'fb', pt: 'ftb', kind: 'tip', limb: 'fb', far: true },
		{ id: 'eb', pt: 'elb', kind: 'mid', limb: 'hb', far: true },
		{ id: 'hb', pt: 'hb', kind: 'tip', limb: 'hb', far: true },
		{ id: 'pelvis', pt: 'pelvis', kind: 'body' },
		{ id: 'chest', pt: 'chest', kind: 'body' },
		{ id: 'head', pt: 'head', kind: 'body' },
		{ id: 'kf', pt: 'knf', kind: 'mid', limb: 'ff' },
		{ id: 'ff', pt: 'ftf', kind: 'tip', limb: 'ff' },
		{ id: 'ef', pt: 'elf', kind: 'mid', limb: 'hf' },
		{ id: 'hf', pt: 'hf', kind: 'tip', limb: 'hf' }
	];
	/** what the painter last drew: the joints in the figure's frame, that frame on the canvas, the scale */
	let seen: { m: DOMMatrix; pts: Record<string, P2>; s: number } | null = null;
	/** the whole body's two handles (canvas px): the ring's middle and size, the knob that turns him, the knob that moves him */
	let gizmo: { c: P2; r: number; spin: P2; root: P2 } | null = null;
	const SPIN: Handle = { id: 'spin', pt: '', kind: 'body' };
	const ROOT: Handle = { id: 'root', pt: '', kind: 'body' };
	/** how far into the move the picked frame is (ms) */
	const msAt = (i: number) => {
		let t = 0;
		for (let k = 1; k <= i && k < move.frames.length; k++) t += move.frames[k].ms;
		return t;
	};
	const toScreen = (m: DOMMatrix, p: P2): P2 => [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f];
	let hot = $state<Hid | null>(null);
	let picked = $state<Hid | null>(null);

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
		let f = frame;
		if (playing) {
			if (playLast) playT += Math.min(100, now - playLast) * speed;
			playLast = now;
			f = frameAt(move, playT);
			if (moveDone(move, playT - 500)) playing = false;
		}
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, w, h);
		// the stage shows the whole move: as far as he travels and as high as he goes (and, in a scene, the ones near him)
		let far = 0, high = 0;
		for (const q of move.frames) {
			far = Math.max(far, Math.abs(q.dx ?? 0));
			high = Math.max(high, -(q.dy ?? 0));
		}
		const cast = scene ? scene.others(playing ? playT : msAt(sel)) : [];
		for (const o of cast) if (Math.abs(o.x) < 340) far = Math.max(far, Math.abs(o.x));
		const s = Math.min((h * 0.74) / (96 + high * 0.85), (w * 0.5) / (far + 90));
		const ox = Math.round(w * 0.5), oy = Math.round(h * 0.87);
		const [rx, ry] = rootOf(f, facing);
		const fx = ox + rx * s, fy = oy + ry * s;
		// the floor: a soft pool of light and a line to stand on
		const g = c.createRadialGradient(ox, oy, 0, ox, oy, w * 0.42);
		g.addColorStop(0, 'rgba(255, 196, 120, 0.13)');
		g.addColorStop(1, 'rgba(255, 196, 120, 0)');
		c.fillStyle = g;
		c.fillRect(0, oy - h * 0.12, w, h * 0.3);
		c.fillStyle = 'rgba(236, 228, 208, 0.16)';
		c.fillRect(w * 0.08, oy, w * 0.84, Math.max(1, dpr));
		// the others in the scene, where they are at this moment
		for (const o of cast) {
			contactShadow(c, ox + o.x * s, oy, s * o.scale, -o.y * s);
			paintShot(c, o.look, ox + o.x * s, oy + o.y * s, s, o, o.gun);
		}
		contactShadow(c, fx, oy, s, -ry * s);
		// the frame before, faint (stop motion's "onion skin")
		if (onion && !playing && sel > 0 && !drag) {
			const [px, py] = rootOf(move.frames[sel - 1], facing);
			c.save();
			c.globalAlpha = 0.2;
			paintFigure(c, L, ox + px * s, oy + py * s, s, toPose(move.frames[sel - 1], facing, 0), 7);
			c.restore();
		}
		JOINT_TRACE.on = true;
		JOINT_TRACE.pts = {};
		JOINT_TRACE.m = null;
		paintFigure(c, L, fx, fy, s, toPose(f, facing, 0), 7);
		JOINT_TRACE.on = false;
		seen = JOINT_TRACE.m ? { m: JOINT_TRACE.m, pts: JOINT_TRACE.pts as Record<string, P2>, s } : null;
		c.setTransform(1, 0, 0, 1, 0, 0);
		if (playing || !seen) {
			gizmo = null;
			return;
		}
		// the whole body: a thin ring round him, a knob on it that turns him round (flips), a knob under it that moves him
		{
			const cx = fx, cy = fy - TURN_MID * s, r = 66 * s;
			const a = (f.turn ?? 0) * facing;
			gizmo = { c: [cx, cy], r, spin: [cx + Math.sin(a) * r, cy - Math.cos(a) * r], root: [cx - r * 0.707, cy + r * 0.707] };
			c.lineWidth = 1.5 * dpr;
			c.strokeStyle = 'rgba(255, 220, 160, 0.16)';
			c.beginPath();
			c.arc(cx, cy, r, 0, Math.PI * 2);
			c.stroke();
			for (const id of ['spin', 'root'] as const) {
				const p = gizmo[id];
				const on = hot === id || picked === id || drag?.h.id === id;
				const rr = 9 * dpr * (on ? 1.25 : 1);
				c.beginPath();
				if (id === 'spin') c.arc(p[0], p[1], rr, 0, Math.PI * 2);
				else c.roundRect(p[0] - rr, p[1] - rr, rr * 2, rr * 2, rr * 0.45);
				c.fillStyle = `rgba(159, 224, 160, ${on ? 0.95 : 0.6})`;
				c.fill();
				c.lineWidth = 2 * dpr;
				c.strokeStyle = on ? '#fff' : 'rgba(20, 16, 10, 0.9)';
				c.stroke();
				// a small mark: a curved arrow on the turn knob, a cross on the move knob
				c.strokeStyle = 'rgba(20, 16, 10, 0.85)';
				c.lineWidth = 1.6 * dpr;
				c.beginPath();
				if (id === 'spin') c.arc(p[0], p[1], rr * 0.45, -2.4, 1.2);
				else {
					c.moveTo(p[0] - rr * 0.5, p[1]);
					c.lineTo(p[0] + rr * 0.5, p[1]);
					c.moveTo(p[0], p[1] - rr * 0.5);
					c.lineTo(p[0], p[1] + rr * 0.5);
				}
				c.stroke();
			}
		}
		// bones as thin guide lines, then a handle on every joint
		const at = (k: string) => (seen!.pts[k] ? toScreen(seen!.m, seen!.pts[k]) : null);
		c.lineWidth = 1.5 * dpr;
		c.strokeStyle = 'rgba(255, 220, 160, 0.3)';
		for (const chain of [['shf', 'elf', 'hf'], ['shb', 'elb', 'hb'], ['hipf', 'knf', 'ftf'], ['hipb', 'knb', 'ftb'], ['pelvis', 'chest', 'head']]) {
			c.beginPath();
			chain.forEach((k, i) => {
				const p = at(k);
				if (p) c[i ? 'lineTo' : 'moveTo'](p[0], p[1]);
			});
			c.stroke();
		}
		for (const hd of HANDLES) {
			const p = at(hd.pt);
			if (!p) continue;
			const on = hot === hd.id || picked === hd.id || drag?.h.id === hd.id;
			const r = (hd.kind === 'mid' ? 6 : 8.5) * dpr * (on ? 1.25 : 1);
			const col = hd.kind === 'body' ? '236, 228, 208' : hd.kind === 'mid' ? '111, 196, 207' : '242, 180, 92';
			c.beginPath();
			c.arc(p[0], p[1], r, 0, Math.PI * 2);
			c.fillStyle = `rgba(${col}, ${on ? 0.95 : hd.far ? 0.32 : 0.6})`;
			c.fill();
			c.lineWidth = 2 * dpr;
			c.strokeStyle = on ? '#fff' : `rgba(20, 16, 10, ${hd.far ? 0.55 : 0.9})`;
			c.stroke();
		}
	}

	// ---------- dragging a joint ----------
	interface Drag {
		h: Handle;
		x: number;
		y: number;
		f0: Frame;
		pts: Record<string, P2>;
		m: DOMMatrix;
		s: number;
		moved: boolean;
		/** turning the whole body: the ring's middle, the pointer's last angle round it, how far it has gone round */
		mid?: P2;
		ang?: number;
		acc?: number;
	}
	let drag: Drag | null = null;
	const ARM = 27.4;
	const LEG = 36.7;
	function ptr(e: PointerEvent): P2 {
		const r = canvas!.getBoundingClientRect();
		const k = canvas!.width / Math.max(1, r.width);
		return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
	}
	function hit(p: P2): Handle | null {
		if (!seen) return null;
		const dpr = canvas!.width / Math.max(1, canvas!.clientWidth);
		let best: Handle | null = null, bd = 20 * dpr;
		// the whole body's knobs first: they sit apart from the joints
		if (gizmo) {
			if (Math.hypot(gizmo.spin[0] - p[0], gizmo.spin[1] - p[1]) <= 16 * dpr) return SPIN;
			if (Math.hypot(gizmo.root[0] - p[0], gizmo.root[1] - p[1]) <= 16 * dpr) return ROOT;
		}
		// (the near side wins a tie: it's listed last)
		for (const hd of HANDLES) {
			const q = seen.pts[hd.pt];
			if (!q) continue;
			const sp = toScreen(seen.m, q);
			const d = Math.hypot(sp[0] - p[0], sp[1] - p[1]);
			if (d <= bd) {
				bd = d;
				best = hd;
			}
		}
		return best;
	}
	function down(e: PointerEvent) {
		if (playing) return stop();
		const p = ptr(e);
		const hd = hit(p);
		picked = hd?.id ?? null;
		if (!hd || !seen) return;
		e.preventDefault();
		canvas!.setPointerCapture(e.pointerId);
		drag = { h: hd, x: p[0], y: p[1], f0: copyFrame(frame), pts: { ...seen.pts }, m: seen.m, s: seen.s, moved: false };
		if (hd.id === 'spin' && gizmo) {
			drag.mid = gizmo.c;
			drag.ang = Math.atan2(p[1] - gizmo.c[1], p[0] - gizmo.c[0]);
			drag.acc = 0;
		}
	}
	const clampTo = (root: P2, p: P2, max: number): P2 => {
		const dx = p[0] - root[0], dy = p[1] - root[1];
		const d = Math.hypot(dx, dy);
		return d > max ? [root[0] + (dx * max) / d, root[1] + (dy * max) / d] : p;
	};
	const turn = (v: P2, a: number): P2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
	function moveTo(e: PointerEvent) {
		const p = ptr(e);
		if (!drag) {
			hot = playing ? null : (hit(p)?.id ?? null);
			return;
		}
		const d = drag;
		const sx = p[0] - d.x, sy = p[1] - d.y;
		if (!d.moved) {
			if (Math.hypot(sx, sy) < 3) return;
			d.moved = true;
			remember();
		}
		// the pointer's move in the figure's own (tipped, maybe mirrored) frame
		const det = d.m.a * d.m.d - d.m.b * d.m.c || 1;
		const loc: P2 = [(d.m.d * sx - d.m.c * sy) / det, (-d.m.b * sx + d.m.a * sy) / det];
		const f0 = d.f0;
		const h = d.h;
		if (h.id === 'spin' && d.mid) {
			// round and round: every bit the pointer goes round the middle is added, so two laps = two flips
			const a = Math.atan2(p[1] - d.mid[1], p[0] - d.mid[0]);
			d.acc = (d.acc ?? 0) + Math.atan2(Math.sin(a - (d.ang ?? a)), Math.cos(a - (d.ang ?? a)));
			d.ang = a;
			let to = (f0.turn ?? 0) + d.acc * facing;
			// (it catches on every quarter turn: upright, lying, upside down)
			const q = Math.round(to / (Math.PI / 2)) * (Math.PI / 2);
			if (Math.abs(to - q) < 0.07) to = q;
			editFrame((f) => (f.turn = Math.max(-LIMITS.turn, Math.min(LIMITS.turn, to))), false);
			return;
		}
		if (h.id === 'root') {
			editFrame((f) => {
				f.dx = (f0.dx ?? 0) + (sx / d.s) * facing;
				f.dy = (f0.dy ?? 0) + sy / d.s;
				// (it catches on the floor)
				if (Math.abs(f.dy) < 3) f.dy = 0;
			}, false);
			return;
		}
		editFrame((f) => {
			if (h.limb && (h.limb === 'hf' || h.limb === 'hb')) {
				const k = h.limb === 'hf' ? 'f' : 'b';
				const sh = d.pts['sh' + k], want = d.pts['t' + k], tip = d.pts['h' + k], el = d.pts['el' + k];
				if (!sh || !want || !tip || !el) return;
				let to: P2;
				if (h.kind === 'tip') to = clampTo(sh, [tip[0] + loc[0], tip[1] + loc[1]], ARM);
				else {
					// the elbow: the whole arm swings round the shoulder, keeping its bend
					const a = Math.atan2(el[1] + loc[1] - sh[1], el[0] + loc[0] - sh[0]) - Math.atan2(el[1] - sh[1], el[0] - sh[0]);
					const v = turn([tip[0] - sh[0], tip[1] - sh[1]], a);
					to = [sh[0] + v[0], sh[1] + v[1]];
				}
				f[h.limb] = [f0[h.limb][0] + to[0] - want[0], f0[h.limb][1] + to[1] - want[1]];
			} else if (h.limb) {
				const k = h.limb === 'ff' ? 'f' : 'b';
				const hip = d.pts['hip' + k], want = d.pts['lt' + k], tip = d.pts['ft' + k], kn = d.pts['kn' + k];
				if (!hip || !want || !tip || !kn) return;
				let to: P2;
				if (h.kind === 'tip') to = clampTo(hip, [tip[0] + loc[0], tip[1] + loc[1]], LEG);
				else {
					const a = Math.atan2(kn[1] + loc[1] - hip[1], kn[0] + loc[0] - hip[0]) - Math.atan2(kn[1] - hip[1], kn[0] - hip[0]);
					const v = turn([tip[0] - hip[0], tip[1] - hip[1]], a);
					to = [hip[0] + v[0], hip[1] + v[1]];
				}
				// the feet are kept in floor coordinates: turn the change back out of the body's tip, and never go far under the floor
				const fl = turn([to[0] - want[0], to[1] - want[1]], f0.lean);
				f[h.limb] = [f0[h.limb][0] + fl[0], Math.min(6, f0[h.limb][1] + fl[1])];
			} else if (h.id === 'pelvis') {
				f.drop = f0.drop + sy / d.s;
			} else {
				// the chest tips the body round the hip, the head nods round the neck
				const piv = toScreen(d.m, d.pts[h.id === 'chest' ? 'pelvis' : 'neck']);
				const a = Math.atan2(p[1] - piv[1], p[0] - piv[0]) - Math.atan2(d.y - piv[1], d.x - piv[0]);
				const da = Math.atan2(Math.sin(a), Math.cos(a)) * facing;
				if (h.id === 'chest') f.lean = Math.max(-LIMITS.lean, Math.min(LIMITS.lean, f0.lean + da));
				else f.nod = Math.max(-LIMITS.nod, Math.min(LIMITS.nod, f0.nod + da));
			}
		}, false);
	}
	function up(e: PointerEvent) {
		if (drag) canvas?.releasePointerCapture(e.pointerId);
		drag = null;
	}
	function dbl(e: MouseEvent) {
		const r = canvas!.getBoundingClientRect();
		const k = canvas!.width / Math.max(1, r.width);
		const hd = hit([(e.clientX - r.left) * k, (e.clientY - r.top) * k]);
		if (hd?.limb) flipBend(hd.limb);
	}

	// ---------- the small pictures of the frames ----------
	let thumbN = $state(0);
	function thumb(cv: HTMLCanvasElement, p: { f: Frame; L: Look; face: 1 | -1; n: number }) {
		const paint = (q: typeof p) => {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			const w = Math.round(cv.clientWidth * dpr) || 96, h = Math.round(cv.clientHeight * dpr) || 120;
			cv.width = w;
			cv.height = h;
			const c = cv.getContext('2d');
			if (!c) return;
			// (a body that is turned round is drawn a little smaller so it stays inside the small picture)
			const k = q.f.turn ? 0.62 : 0.78;
			paintFigure(c, q.L, w * 0.5, h * (q.f.turn ? 0.82 : 0.9), (h * k) / 96, toPose(q.f, q.face, 0), 7);
		};
		paint(p);
		return { update: paint };
	}

	// ---------- files ----------
	let fileIn: HTMLInputElement | undefined = $state();
	function saveFile() {
		if (!save.moves.length) return say(T.noOwn);
		try {
			const url = URL.createObjectURL(new Blob([JSON.stringify(movesFile(save.moves), null, '\t')], { type: 'application/json' }));
			const a = document.createElement('a');
			a.href = url;
			a.download = 'abscars-madness-moves.json';
			document.body.append(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 4000);
			say(T.fileSaved);
		} catch {
			say(T.fileBad);
		}
	}
	async function loadFile(e: Event) {
		const inp = e.currentTarget as HTMLInputElement;
		const file = inp.files?.[0];
		inp.value = '';
		if (!file) return;
		try {
			const got = readMovesFile(await file.text());
			const mine = got?.filter((m) => !STARTER_MOVES.some((b) => b.id === m.id)) ?? [];
			if (!mine.length) return say(T.fileBad);
			let s = save;
			for (const m of mine) s = upsertMove(s, m);
			save = s;
			writeMoves(store, save);
			say(T.fileLoaded(mine.length));
		} catch {
			say(T.fileBad);
		}
	}

	// ---------- keys ----------
	let root: HTMLDivElement | undefined = $state();
	function key(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
		if (e.code === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			if (typing) t!.blur();
			else close();
			return;
		}
		// (the HQ under the studio must not get these)
		e.stopPropagation();
		// Enter ALWAYS means the next frame (the user, 2026-12-09: "sitta och dona och bara trycka på enter"): a new frame
		// with this pose right after this one, also when a button has the focus; in a field it first leaves the field
		if (e.code === 'Enter' || e.code === 'NumpadEnter') {
			e.preventDefault();
			if (e.repeat) return;
			if (typing) t!.blur();
			root?.focus();
			stop();
			addFrame();
			return;
		}
		if (typing) return;
		if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
			e.preventDefault();
			if (e.shiftKey) redo();
			else undo();
		} else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
			e.preventDefault();
			redo();
		} else if (e.code === 'Space') {
			e.preventDefault();
			if (playing) stop();
			else play();
		} else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
			e.preventDefault();
			stop();
			sel = Math.max(0, Math.min(move.frames.length - 1, sel + (e.code === 'ArrowLeft' ? -1 : 1)));
		}
	}
	function close() {
		stop();
		if (!inScene) lastWho = who;
		onclose();
	}

	onMount(() => {
		root?.focus();
		raf = requestAnimationFrame(draw);
		// the part pictures load as they are first drawn: paint the small pictures again while they arrive
		const iv = setInterval(() => thumbN++, 500);
		const end = setTimeout(() => clearInterval(iv), 6000);
		// for the check scripts (read only)
		(window as unknown as { __mhPose: unknown }).__mhPose = { seen: () => seen, move: () => move, sel: () => sel, gizmo: () => gizmo };
		return () => {
			cancelAnimationFrame(raf);
			clearInterval(iv);
			clearTimeout(end);
			clearTimeout(toastT);
		};
	});
	const secs = (ms: number) => (ms / 1000).toFixed(ms % 1000 === 0 ? 0 : ms % 100 === 0 ? 1 : 2);
	const hintOf = $derived(hot ?? picked);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="ps" bind:this={root} tabindex="-1" role="dialog" aria-modal="true" aria-label={T.title} onkeydown={key}>
	<header class="ps-top">
		<div class="ps-title">
			<small>{scene ? T.dir.stopKicker : T.kicker}</small>
			<b class="font-head">{scene ? scene.title : T.title}</b>
		</div>
		{#if !scene}{@render nav?.()}{/if}
		<label class="ps-field ps-name">
			<span>{T.name}</span>
			{#key move.id}
				<input type="text" maxlength="40" value={move.name} onchange={(e) => rename(e.currentTarget.value)} />
			{/key}
		</label>
		{#if move.built}<span class="ps-tag">{T.gameMove}</span>{/if}
		<div class="ps-actions">
			<button type="button" class="mh-btn sm" onclick={undo} disabled={!past.length} title="Ctrl+Z" aria-label={T.undo}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			<button type="button" class="mh-btn sm" onclick={redo} disabled={!future.length} title="Ctrl+Y" aria-label={T.redo}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 7 5 5-5 5M20 12H9a5 5 0 0 0 0 10h3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			{#if !scene}
				<button type="button" class="mh-btn" onclick={saveFile}>{T.saveFile}</button>
				<button type="button" class="mh-btn" onclick={() => fileIn?.click()}>{T.loadFile}</button>
				<input type="file" accept="application/json,.json" hidden bind:this={fileIn} onchange={loadFile} />
			{/if}
			<button type="button" class="mh-btn" class:primary={!!scene} onclick={close}><span aria-hidden="true">←</span> {scene ? T.dir.backScene : T.back}</button>
		</div>
	</header>

	<div class="ps-main" class:solo={!!scene}>
		{#if !scene}
		<aside class="ps-side">
			<p class="ps-g">{T.moves}</p>
			<button type="button" class="mh-btn primary ps-new" onclick={newMove}>+ {T.newMove}</button>
			<ul class="ps-list">
				{#each list as m (m.id)}
					<li class:on={m.id === move.id}>
						<button type="button" class="ps-open" onclick={() => open(m)} aria-current={m.id === move.id}>
							<b>{m.name}</b>
							<small>{m.built ? T.gameMove : T.yours} · {T.frames(m.frames.length)} · {secs(moveMs(m))} s</small>
						</button>
						<button type="button" class="ps-mini" onclick={() => duplicate(m)} title={T.copy} aria-label="{T.copy} {m.name}">
							<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="M16 4H6a2 2 0 0 0-2 2v10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
						</button>
						{#if !m.built}
							<button type="button" class="ps-mini del" class:sure={askDel === m.id} onclick={() => del(m)} title={askDel === m.id ? T.sure : T.del} aria-label="{T.del} {m.name}">
								{#if askDel === m.id}{T.sure}{:else}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		</aside>
		{/if}

		<div class="ps-stage">
			<div class="ps-view">
				<canvas bind:this={canvas} onpointerdown={down} onpointermove={moveTo} onpointerup={up} onpointercancel={up} onpointerleave={() => (hot = null)} ondblclick={dbl} class:grab={!!hot}></canvas>
				<p class="ps-hint" aria-live="polite">{playing ? T.playingHint : hintOf ? T.handle[hintOf] : T.hint}</p>
				{#if savedTick}<span class="ps-saved" aria-live="polite">{#key savedTick}<i>✓ {T.saved}</i>{/key}</span>{/if}
				{#if toast}<p class="ps-toast" role="status">{toast}</p>{/if}
			</div>

			<div class="ps-bottom">
				<div class="ps-play">
					<button type="button" class="mh-btn primary" onclick={() => (playing ? stop() : play())}>{playing ? `■ ${T.stop}` : `▶ ${T.play}`}</button>
					<div class="ps-chips">
						{#each [0.5, 1, 2] as sp (sp)}<button type="button" class="ps-chip" class:on={speed === sp} aria-pressed={speed === sp} onclick={() => (speed = sp)}>{sp}×</button>{/each}
					</div>
					<label class="ps-check"><input type="checkbox" checked={move.loop} onchange={(e) => { const on = e.currentTarget.checked; edit((m) => (m.loop = on)); }} /> {T.loop}</label>
					<label class="ps-check"><input type="checkbox" bind:checked={onion} /> {T.onion}</label>
					<span class="ps-total num">{T.total(secs(moveMs(move)))}</span>
				</div>
				<ol class="ps-frames" aria-label={T.frameList}>
					{#each move.frames as f, i (i)}
						<li>
							<button type="button" class="ps-frame" class:on={i === sel} aria-pressed={i === sel} onclick={() => { stop(); sel = i; }}>
								<canvas use:thumb={{ f, L, face: facing, n: thumbN }}></canvas>
								<span class="num">{i + 1}</span>
								<small class="num">{i === 0 && !move.loop ? T.start : `${secs(f.ms)} s`}</small>
							</button>
						</li>
					{/each}
					<li><button type="button" class="ps-frame ps-add" onclick={addFrame} title={T.addHelp}><b aria-hidden="true">+</b><small>{T.addFrame}</small></button></li>
				</ol>
			</div>
		</div>

		<aside class="ps-side ps-right">
			{#if scene}
				<p class="ps-how">{T.dir.stopHow}</p>
			{:else}
				<p class="ps-g">{T.figure}</p>
				<div class="ps-chips">
					{#each WHO as w (w)}<button type="button" class="ps-chip" class:on={who === w} aria-pressed={who === w} onclick={() => { who = w; thumbN++; }}>{T.who[w] ?? w}</button>{/each}
				</div>
				<button type="button" class="mh-btn ps-wide" onclick={() => { facing = facing > 0 ? -1 : 1; thumbN++; }}>⇄ {T.turn}</button>
			{/if}

			<p class="ps-g">{T.frameN(sel + 1, move.frames.length)}</p>
			<label class="ps-range">
				<span>{sel === 0 && !move.loop ? T.timeFirst : T.time} <b class="num">{secs(frame.ms)} s</b></span>
				<input type="range" min={MS_MIN} max="3000" step="20" value={Math.min(3000, frame.ms)} disabled={sel === 0 && !move.loop} oninput={(e) => { const v = Math.min(MS_MAX, +e.currentTarget.value); editFrame((fr) => (fr.ms = v), false); }} onpointerdown={remember} />
			</label>
			<label class="ps-range">
				<span>{T.sink} <b class="num">{Math.round(frame.drop)}</b></span>
				<input type="range" min={LIMITS.dropMin} max={LIMITS.dropMax} step="1" value={frame.drop} oninput={(e) => { const v = +e.currentTarget.value; editFrame((fr) => (fr.drop = v), false); }} onpointerdown={remember} />
			</label>
			<label class="ps-range">
				<span>{T.lean} <b class="num">{Math.round((frame.lean * 180) / Math.PI)}°</b></span>
				<input type="range" min={-LIMITS.lean} max={LIMITS.lean} step="0.02" value={frame.lean} oninput={(e) => { const v = +e.currentTarget.value; editFrame((fr) => (fr.lean = v), false); }} onpointerdown={remember} />
			</label>
			<label class="ps-range">
				<span>{T.nod} <b class="num">{Math.round((frame.nod * 180) / Math.PI)}°</b></span>
				<input type="range" min={-LIMITS.nod} max={LIMITS.nod} step="0.02" value={frame.nod} oninput={(e) => { const v = +e.currentTarget.value; editFrame((fr) => (fr.nod = v), false); }} onpointerdown={remember} />
			</label>
			<p class="ps-k">{T.whole}</p>
			<label class="ps-range">
				<span>{T.spin} <b class="num">{Math.round(((frame.turn ?? 0) * 180) / Math.PI)}°</b></span>
				<input type="range" min={-Math.PI * 4} max={Math.PI * 4} step={Math.PI / 36} value={frame.turn ?? 0} oninput={(e) => { const v = +e.currentTarget.value; editFrame((fr) => (fr.turn = v), false); }} onpointerdown={remember} />
			</label>
			<div class="ps-chips">
				{#each [[-Math.PI * 2, T.flipBack], [-Math.PI / 2, '−90°'], [Math.PI / 2, '+90°'], [Math.PI * 2, T.flipFwd]] as const as [d, label] (label)}<button type="button" class="ps-chip" onclick={() => editFrame((fr) => (fr.turn = (fr.turn ?? 0) + d))}>{label}</button>{/each}
			</div>
			<label class="ps-range">
				<span>{T.lift} <b class="num">{Math.round(-(frame.dy ?? 0))}</b></span>
				<input type="range" min="0" max="300" step="2" value={-(frame.dy ?? 0)} oninput={(e) => { const v = -+e.currentTarget.value; editFrame((fr) => (fr.dy = v), false); }} onpointerdown={remember} />
			</label>
			<label class="ps-range">
				<span>{T.fwd} <b class="num">{Math.round(frame.dx ?? 0)}</b></span>
				<input type="range" min="-300" max="300" step="2" value={frame.dx ?? 0} oninput={(e) => { const v = +e.currentTarget.value; editFrame((fr) => (fr.dx = v), false); }} onpointerdown={remember} />
			</label>
			<p class="ps-k">{T.bend}</p>
			<div class="ps-chips">
				{#each ['hf', 'hb', 'ff', 'fb'] as const as k (k)}<button type="button" class="ps-chip" onclick={() => flipBend(k)}>↺ {T.limb[k]}</button>{/each}
			</div>
			<div class="ps-row">
				<button type="button" class="mh-btn sm" onclick={() => shift(-1)} disabled={sel === 0} title={T.earlier} aria-label={T.earlier}>◀</button>
				<button type="button" class="mh-btn sm" onclick={() => shift(1)} disabled={sel >= move.frames.length - 1} title={T.later} aria-label={T.later}>▶</button>
				<button type="button" class="mh-btn" onclick={resetPose}>{T.reset}</button>
				<button type="button" class="mh-btn" onclick={delFrame} disabled={move.frames.length < 2}>{T.delFrame}</button>
			</div>
			<p class="ps-how">{T.how}</p>
		</aside>
	</div>
</div>

<style>
	.ps {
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
		animation: ps-in 0.2s ease-out both;
	}
	.ps-main.solo {
		grid-template-columns: minmax(0, 1fr) 260px;
	}
	@keyframes ps-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.ps-top,
	.ps-side,
	.ps-bottom {
		border-radius: var(--mx-r-lg);
		background: var(--mx-panel);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		border: 1px solid var(--mx-line);
	}
	.ps-top {
		display: flex;
		align-items: flex-end;
		gap: 12px;
		flex-wrap: wrap;
		padding: 8px 10px;
	}
	.ps-title {
		display: flex;
		flex-direction: column;
		line-height: 1.05;
	}
	.ps-title small {
		font-size: 10px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.ps-title b {
		font-size: 22px;
		letter-spacing: 0.04em;
	}
	.ps-field {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 10px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.ps-field input {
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
	.ps-field input:focus-visible {
		outline: 2px solid var(--mx-acc);
		outline-offset: 1px;
	}
	.ps-tag {
		align-self: center;
		padding: 4px 9px;
		border-radius: 999px;
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #6fc4cf;
		border: 1px solid rgb(111 196 207 / 0.45);
		background: rgb(111 196 207 / 0.1);
	}
	.ps-actions {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-left: auto;
		align-items: center;
	}
	.ps-actions svg,
	.ps-mini svg {
		width: 16px;
		height: 16px;
	}
	.ps-main {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 230px minmax(0, 1fr) 260px;
		gap: 8px;
	}
	.ps-side {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 10px;
		overflow: auto;
	}
	.ps-g {
		margin: 2px 2px 0;
		font-size: 10px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.ps-k {
		margin: 4px 2px 0;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.ps-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.ps-list li {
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
	.ps-list li:hover {
		background: var(--mx-card-hover);
	}
	.ps-list li.on {
		border-color: rgb(255 190 110 / 0.75);
		background: linear-gradient(180deg, rgb(242 180 92 / 0.2), rgb(217 120 42 / 0.1));
	}
	.ps-open {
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
	.ps-open b {
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ps-open small {
		font-size: 11px;
		color: var(--mx-faint);
	}
	.ps-mini {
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
	.ps-mini:hover {
		color: var(--mx-ink);
		background: rgb(255 255 255 / 0.07);
	}
	.ps-mini.del:hover,
	.ps-mini.sure {
		color: #ff8a7a;
	}
	.ps-stage {
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.ps-view {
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
	.ps-view canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		touch-action: none;
		cursor: default;
	}
	.ps-view canvas.grab {
		cursor: grab;
	}
	.ps-hint {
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
	.ps-saved {
		position: absolute;
		top: 8px;
		right: 12px;
		font-size: 12px;
		color: #9fd06a;
		pointer-events: none;
	}
	.ps-saved i {
		font-style: normal;
		animation: ps-fade 1.6s ease-out both;
	}
	@keyframes ps-fade {
		0%,
		60% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	.ps-toast {
		position: absolute;
		top: 10px;
		left: 50%;
		transform: translateX(-50%);
		margin: 0;
		padding: 7px 14px;
		border-radius: 999px;
		font-size: 13px;
		background: rgb(20 18 12 / 0.92);
		border: 1px solid rgb(255 190 110 / 0.5);
		box-shadow: 0 8px 20px -8px #000;
	}
	.ps-bottom {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px 10px;
	}
	.ps-play {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.ps-total {
		margin-left: auto;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.ps-check {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 34px;
		font-size: 13px;
		color: var(--mx-dim);
		cursor: pointer;
	}
	.ps-check input {
		width: 16px;
		height: 16px;
		accent-color: var(--mx-acc);
	}
	.ps-frames {
		list-style: none;
		margin: 0;
		padding: 2px 2px 6px;
		display: flex;
		gap: 6px;
		overflow-x: auto;
	}
	.ps-frame {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		width: 78px;
		padding: 4px 4px 5px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line-hi);
		background: var(--mx-card);
		color: var(--mx-dim);
		font: inherit;
		cursor: pointer;
		box-shadow: var(--mx-hi);
		transition:
			background 0.15s,
			border-color 0.15s,
			transform 0.1s;
	}
	.ps-frame:hover {
		background: var(--mx-card-hover);
		color: var(--mx-ink);
	}
	.ps-frame:active {
		transform: translateY(1px);
	}
	.ps-frame.on {
		border-color: rgb(255 200 130 / 0.9);
		background: linear-gradient(180deg, rgb(242 180 92 / 0.28), rgb(217 120 42 / 0.14));
		color: var(--mx-ink);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.25),
			0 5px 12px -5px rgb(232 137 58 / 0.7);
	}
	.ps-frame canvas {
		width: 68px;
		height: 84px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.5));
	}
	.ps-frame span {
		position: absolute;
		top: 6px;
		left: 8px;
		font-size: 11px;
		color: var(--mx-faint);
	}
	.ps-frame small {
		font-size: 11px;
	}
	.ps-add {
		justify-content: center;
		border-style: dashed;
		min-height: 108px;
	}
	.ps-add b {
		font-size: 26px;
		line-height: 1;
		color: var(--mx-acc);
	}
	.ps-chips {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
		align-items: center;
	}
	.ps-chip {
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
	.ps-chip:hover {
		background: var(--mx-card-hover);
		color: var(--mx-ink);
	}
	.ps-chip:active {
		transform: translateY(1px);
	}
	.ps-chip.on {
		color: var(--mx-acc-ink);
		background: linear-gradient(180deg, #f2b45c, #d9782a);
		border-color: rgb(255 210 140 / 0.7);
		box-shadow:
			inset 0 1px 0 rgb(255 240 210 / 0.5),
			0 4px 10px -4px rgb(232 137 58 / 0.7);
	}
	.ps-range {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 12px;
		color: var(--mx-dim);
	}
	.ps-range span {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.ps-range b {
		color: var(--mx-ink);
		font-weight: 600;
	}
	.ps-range input {
		width: 100%;
		accent-color: var(--mx-acc);
		min-height: 22px;
	}
	.ps-row {
		display: flex;
		gap: 5px;
		flex-wrap: wrap;
		margin-top: 4px;
	}
	.ps-wide,
	.ps-new {
		width: 100%;
	}
	.ps-how {
		margin: auto 2px 0;
		padding-top: 8px;
		font-size: 12px;
		line-height: 1.45;
		color: var(--mx-faint);
		border-top: 1px solid var(--mx-line);
	}
	@media (max-width: 900px) {
		.ps-main {
			grid-template-columns: 1fr;
			overflow: auto;
		}
		.ps-view {
			min-height: 320px;
		}
	}
</style>
