<script lang="ts">
	/**
	 * Madness Brawl's screen (fight.ts has the rules): an underground side-view arena over the level, both fighters
	 * painted by painter.ts in fighting poses, health bars, the clock, combo / counter callouts, ROUND 1 · FIGHT! · K.O.
	 * Keys: the game's own move keys (left / right / jump / down) + J punch · K kick · L heavy (also U I O, or the mouse:
	 * left = punch, right = kick). Esc pauses. Touch: a stick on the left, P K H + THROW (+ RAGE) on the right.
	 */
	import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
	import { FIGHT_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { DUMMY_MODES, FightAi, FLOOR_Y, FPS, MOVES, NO_FIN, STAGE_H, STAGE_W, dummyInput, fightStep, newFight, newPractice, withDiff, type DummyMode, type FFighter, type FIn, type FightState, type Spark } from '#lib/mayhem/fight.ts';
	import BrawlSettingsBox from './BrawlSettings.svelte';
	import { rng } from '#lib/mayhem/engine.ts';
	import { keyLabel, type BrawlSettings, type Keys } from '#lib/mayhem/controls.ts';
	import { LOOKS, contactShadow, paintFigure, type Pose } from '#lib/mayhem/painter.ts';
	import { myLook as ownLook } from '#lib/mayhem/myLook.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';

	interface Props {
		op: string;
		name: string;
		kind: string;
		tag: string;
		keys: Keys;
		sfx: MayhemSound;
		touchy: boolean;
		shake: boolean;
		/** the brawl's settings (difficulty, round time, key strip, on / off) and how to save a change */
		opts: BrawlSettings;
		onopts: (o: BrawlSettings) => void;
		onend: (won: boolean, perfect: boolean) => void;
		/** practice mode (the Simulation room): a dummy that never hits back or blocks, no clock; onend = leave */
		practice?: { dummy: DummyMode; foe: string; refill: boolean; rage: boolean } | null;
		/** the game's own settings (keys, sound …), drawn by the page: a second tab in the brawl's settings */
		gameSettings?: Snippet;
	}
	let { op, name, kind, tag, keys, sfx, touchy, shake, opts, onopts, onend, practice = null, gameSettings }: Props = $props();
	/** the settings cover's two halves (2026-11-30, the user: "välja mellan vanliga inställningar och Madness Brawl-inställningar") */
	let setTab = $state<'brawl' | 'game'>('brawl');

	// a brawl is set up once from who you are and who you walked into (the page makes a new one for the next brawl)
	const prac = untrack(() => (practice ? { ...practice } : null));
	const start = untrack(() => ({ kind: prac ? prac.foe : kind, op, diff: prac ? ('normal' as const) : opts.diff, secs: prac ? 0 : opts.secs }));
	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const skill = withDiff(start.kind, start.diff);
	const st: FightState = newFight({}, skill, start.secs);
	if (prac) st.practice = newPractice(prac as { dummy: DummyMode; refill: boolean; rage: boolean });
	/** practice: the dummy's mode (a copy for the button) */
	let dummyMode = $state<DummyMode>(prac?.dummy ?? 'stand');
	function nextDummy() {
		if (!st.practice) return;
		const i = DUMMY_MODES.indexOf(st.practice.dummy);
		st.practice.dummy = dummyMode = DUMMY_MODES[(i + 1) % DUMMY_MODES.length];
		wrap?.focus();
	}
	/** practice: both fighters back to their marks (the combo records stay) */
	function resetSpots() {
		const fresh = newFight({}, skill, 0);
		st.f = fresh.f;
		st.sparks = [];
		st.callouts = [];
		st.slow = 0;
		st.stop = 0;
		if (st.practice) st.practice.calm = 0;
		if (st.phase !== 'intro') {
			st.phase = 'fight';
			st.phaseT = 0;
		}
		wrap?.focus();
	}
	function leave() {
		if (ended) return;
		ended = true;
		onend(false, false);
	}
	const ai = new FightAi(skill, rng(Date.now() & 0xffff));
	const you: FIn = { ...NO_FIN };
	/** a press shorter than one step still counts */
	const tapped: Partial<FIn> = {};
	const myLook = ownLook(start.op);
	const theirLook = LOOKS[start.kind] ?? LOOKS.random;

	let wrap: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let ctx: CanvasRenderingContext2D | null = null;
	/** the cover over the fight: the guide before your first brawl, the moves list (MOVES button) or the pause screen */
	let cover = $state<'first' | 'moves' | 'pause' | 'settings' | null>(null);
	/** a new difficulty counts at once: the enemy's reactions and how hard it hits (its health stays) */
	function setOpts(o: BrawlSettings) {
		if (o.diff !== opts.diff) {
			const s2 = withDiff(start.kind, o.diff);
			ai.skill = s2;
			st.f[1].dmgMult = s2.dmg ?? 1;
		}
		onopts(o);
	}
	const paused = $derived(cover !== null);
	type Tab = 'basics' | 'combos' | 'specials' | 'tips';
	let tab = $state<Tab>('basics');
	const TABS: Tab[] = ['basics', 'combos', 'specials', 'tips'];
	const SEEN = 'mw4-camo-grind:brawl-guide';
	/** the moves list pinned see-through in the corner while you fight (2026-11-30, the user: "så att du ser den medan du tränar"); remembers the tab per device */
	const PIN = 'mw4-camo-grind:brawl-pin';
	let pinned = $state<Tab | null>(null);
	try {
		const v = localStorage.getItem(PIN);
		if (v && (TABS as string[]).includes(v)) pinned = v as Tab;
	} catch {
		/* no storage: starts unpinned */
	}
	function setPin(t: Tab | null) {
		pinned = t;
		try {
			if (t) localStorage.setItem(PIN, t);
			else localStorage.removeItem(PIN);
		} catch {
			/* private mode: only this brawl */
		}
	}
	/** a phone held upright leaves a thin strip: no room for the corner list (it stays remembered for a bigger screen) */
	let roomy = $state(true);
	function pinNow() {
		setPin(tab);
		closeCover();
	}
	let ended = false;
	// HUD copies for the DOM (screen readers + touch RAGE button)
	let rageReady = $state(false);
	let phase = $state(st.phase);
	let live = $state('');

	// ---------- keys ----------
	const dir = (a: 'left' | 'right' | 'jump' | 'down') => keys[a].filter(Boolean);
	const keyOf = $derived.by(() => {
		const m = new Map<string, keyof FIn>();
		for (const k of [...dir('left'), 'ArrowLeft']) m.set(k, 'left');
		for (const k of [...dir('right'), 'ArrowRight']) m.set(k, 'right');
		for (const k of [...dir('jump'), 'ArrowUp']) m.set(k, 'up');
		for (const k of [...dir('down'), 'ArrowDown']) m.set(k, 'down');
		// four attack buttons, set in the brawl settings (H U J K by default: the WASD shape for the right hand); the
		// number pad's 4 5 / 1 2 always work too. Set after the moves, so an attack key wins over a move key
		const A = opts.atk;
		for (const k of [A.p, 'Numpad4']) if (k) m.set(k, 'p');
		for (const k of [A.h, 'Numpad5']) if (k) m.set(k, 'h');
		for (const k of [A.k, 'Numpad1']) if (k) m.set(k, 'k');
		for (const k of [A.x, 'Numpad2']) if (k) m.set(k, 'x');
		return m;
	});
	function press(k: keyof FIn, on: boolean) {
		you[k] = on;
		if (on) tapped[k] = true;
	}
	/** a settings screen is waiting for a new key: leave the key to it */
	const binding = () => !!document.querySelector('[data-bind-wait]');
	function keydown(e: KeyboardEvent) {
		if (binding()) return;
		if (e.code === 'Escape' || e.code === 'KeyP') {
			e.preventDefault();
			e.stopPropagation();
			if (!e.repeat) {
				if (cover) closeCover();
				else openCover('pause');
			}
			return;
		}
		const k = keyOf.get(e.code);
		if (!k) return;
		e.preventDefault();
		e.stopPropagation();
		if (!e.repeat && !paused) press(k, true);
	}
	function keyup(e: KeyboardEvent) {
		if (binding()) return;
		const k = keyOf.get(e.code);
		if (!k) return;
		e.stopPropagation();
		you[k] = false;
	}
	let coverBtn: HTMLButtonElement | undefined = $state();
	function openCover(c: 'first' | 'moves' | 'pause' | 'settings') {
		if (st.phase === 'over') return;
		cover = c;
		Object.assign(you, NO_FIN);
		last = 0;
		setTimeout(() => coverBtn?.focus(), 0);
	}
	function closeCover() {
		if (cover === 'first') {
			try {
				localStorage.setItem(SEEN, '1');
			} catch {
				/* private mode: shows again next time */
			}
		}
		cover = null;
		last = 0;
		wrap?.focus();
	}
	const atkL = $derived({ p: keyLabel(opts.atk.p), h: keyLabel(opts.atk.h), k: keyLabel(opts.atk.k), x: keyLabel(opts.atk.x) });
	/** a key strip token → its key (back / down as arrows, short) */
	const stripKey = (tok: string) => tok.split('+').map((t) => (t === 'B' ? '◀' : t === 'D' ? '▼' : cap(t).t)).join('+');
	/** a key token in the guide → what to press on this device */
	function cap(tok: string): { t: string; c: string } {
		if (touchy) return { t: ({ F: '▶', B: '◀', U: '▲', D: '▼', P: 'LP', H: 'HP', K: 'LK', X: 'HK' } as Record<string, string>)[tok] ?? tok, c: tok.toLowerCase() };
		const L = (a: 'left' | 'right' | 'jump' | 'down', arrow: string) => (keys[a][0] ? `${keyLabel(keys[a][0])} ${arrow}` : arrow);
		const m: Record<string, string> = { F: L('right', '▶'), B: L('left', '◀'), U: L('jump', '▲'), D: L('down', '▼'), P: atkL.p, H: atkL.h, K: atkL.k, X: atkL.x };
		return { t: m[tok] ?? tok, c: tok.toLowerCase() };
	}
	/** 'D+H P P K' → groups of keys pressed together, one after the other */
	const steps = (k: string) => k.split(' ').map((g) => g.split('+'));
	function mouse(e: PointerEvent) {
		if (touchy || e.pointerType === 'touch' || paused || (e.target as HTMLElement).closest('button')) return;
		const k = e.button === 0 ? 'p' : e.button === 2 ? 'k' : null;
		if (!k) return;
		press(k, true);
		setTimeout(() => (you[k] = false), 60);
	}
	function hold(k: keyof FIn | 'throw' | 'rage') {
		const set = (on: boolean) => {
			if (k === 'throw') {
				press('p', on);
				press('k', on);
			} else if (k === 'rage') {
				press('h', on);
				press('x', on);
			} else press(k, on);
		};
		return {
			onpointerdown: (e: PointerEvent) => {
				e.preventDefault();
				(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
				set(true);
			},
			onpointerup: () => set(false),
			onpointercancel: () => set(false),
			onlostpointercapture: () => set(false)
		};
	}

	// ---------- loop ----------
	let raf = 0;
	let last = 0;
	let acc = 0;
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (!paused) {
			const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / FPS;
			acc += dt;
			let n = 0;
			while (acc >= 1 / FPS && n++ < 6) {
				acc -= 1 / FPS;
				const inp = { ...you };
				for (const k of Object.keys(tapped) as (keyof FIn)[]) inp[k] = true;
				for (const k of Object.keys(tapped)) delete tapped[k as keyof FIn];
				fightStep(st, inp, st.practice ? dummyInput(st) : ai.input(st));
				for (const e of st.events) onEvent(e);
				stepFx();
			}
		}
		last = now;
		sfx.crowd(paused || ended ? null : hype);
		draw();
		if (st.phase !== phase) phase = st.phase;
		rageReady = st.f[0].rage && !st.f[0].rageUsed;
		// practice: a knocked-out dummy (refill off) gets straight back up for the next go
		if (st.practice && st.phase === 'over') resetSpots();
		if (st.phase === 'over' && !ended) {
			ended = true;
			setTimeout(() => onend(st.winner === 0, st.perfect && st.winner === 0), 900);
		}
	}
	function onEvent(e: FightState['events'][number]) {
		switch (e.t) {
			case 'hit':
				sfx.fight(e.counter ? 'counter' : e.heavy ? 'heavy' : 'hit');
				hype = Math.min(1, hype + (e.heavy || e.counter ? 0.35 : 0.1));
				if (e.heavy || e.counter) sfx.brawlCrowd('ooh');
				else if (e.combo >= 3) sfx.brawlCrowd('cheer');
				impact(e.by, e.heavy || e.counter, e.counter);
				break;
			case 'block':
				sfx.fight('block');
				break;
			case 'whiff':
				sfx.fight('whiff');
				break;
			case 'throw':
				sfx.fight('throw');
				sfx.fight('heavy');
				sfx.brawlCrowd('ooh');
				hype = Math.min(1, hype + 0.35);
				impact(e.by, true, false);
				break;
			case 'land':
				if (e.heavy) sfx.fight('land');
				break;
			case 'bell':
				sfx.fight('bell');
				live = T.round;
				break;
			case 'fight':
				sfx.fight('fight');
				sfx.brawlCrowd('start');
				live = T.fight;
				break;
			case 'rage':
				sfx.fight('rage');
				sfx.brawlCrowd('cheer');
				hype = Math.min(1, hype + 0.5);
				break;
			case 'ko':
			case 'time':
				sfx.fight('ko');
				sfx.fight('endbell');
				sfx.brawlCrowd(e.t);
				hype = 1;
				if (e.t === 'ko') {
					whiteT = 1;
					for (let i = 0; i < 9; i++) fx.push({ k: 'cam', x: Math.random() * STAGE_W, y: FLOOR_Y - 64 - Math.random() * 34, vx: 0, vy: 0, t: -Math.floor(Math.random() * 40), life: 7, big: false });
				}
				live = st.winner === 0 ? T.youWin : T.youLose;
				break;
		}
	}

	// ---------- drawing ----------
	let cssW = 960;
	let cssH = 540;
	let dpr = 1;
	function resize() {
		if (!wrap || !canvas) return;
		const r = wrap.getBoundingClientRect();
		cssW = Math.max(200, r.width);
		cssH = Math.max(120, r.height);
		roomy = r.height >= 340 && r.width >= 560;
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(cssW * dpr);
		canvas.height = Math.round(cssH * dpr);
		ctx = canvas.getContext('2d');
	}

	type P = [number, number];
	const GUARD = { hf: [13, -74] as P, hb: [6, -71] as P, ff: [10, 0] as P, fb: [-10, 0] as P };
	const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

	/** a fighter's painter pose: guard stance, or the move's strike blended by how far into it they are */
	function poseOf(f: FFighter, t: number): Pose {
		const base: Pose = { facing: f.facing, aim: 0, walk: f.walk, onGround: f.y <= 0, vx: f.state === 'walk' ? f.vx * 40 : 0, recoil: 0, gun: null, punch: 0, t };
		const guard = { hf: GUARD.hf, hb: GUARD.hb, ff: GUARD.ff, fb: GUARD.fb };
		const bob = Math.sin(t * 5 + f.x) * 1.4;
		switch (f.state) {
			case 'idle':
			case 'dash':
				return { ...base, drop: 2 + bob, strike: guard };
			case 'walk':
				return { ...base, strike: { hf: guard.hf, hb: guard.hb } };
			case 'crouch':
				return { ...base, drop: 18, strike: guard };
			case 'block':
				return { ...base, drop: f.low ? 18 : 2, lean: -0.08, strike: { hf: [11, -84], hb: [9, -80], ff: GUARD.ff, fb: [-13, 0] } };
			case 'hit':
				return { ...base, lean: -0.3, strike: { hf: [10, -58], hb: [-2, -60], ff: [6, 0], fb: [-14, 0] } };
			case 'air':
				return { ...base, onGround: false, lean: -0.85, strike: { hf: [12, -52], hb: [-6, -56], ff: [16, -10], fb: [8, -4] } };
			case 'down':
			case 'ko':
				return { ...base, onGround: true, lie: true, lean: -1.45, drop: 34 };
			case 'getup':
				return { ...base, drop: 20 - Math.min(18, f.t * 1.2), lean: -0.2, strike: guard };
			case 'jump':
				if (!f.move) return { ...base, onGround: false, strike: { hf: guard.hf, hb: guard.hb, ff: [10, -18], fb: [-4, -12] } };
			// falls through: a jump kick
			case 'attack': {
				const m = MOVES[f.move!];
				const tt = f.t;
				const k = tt < m.start ? (tt / m.start) * 0.35 : tt < m.start + m.active ? 1 : Math.max(0, 1 - (tt - m.start - m.active) / m.recover);
				const wind = tt < m.start ? tt / m.start : 0;
				const s = strikeOf(m.pose, wind);
				const out = {
					hf: s.hf ? mix(guard.hf, s.hf, k) : guard.hf,
					hb: s.hb ? mix(guard.hb, s.hb, k) : guard.hb,
					ff: s.ff ? mix(guard.ff, s.ff, k) : guard.ff,
					fb: s.fb ? mix(guard.fb, s.fb, k) : guard.fb
				};
				return { ...base, onGround: f.y <= 0, drop: (s.drop ?? 0) * Math.max(k, wind > 0 ? 0.6 : 0) + (f.y <= 0 ? 0 : 0), lean: (s.lean ?? 0) * k, strike: out };
			}
		}
		return { ...base, strike: guard };
	}
	function strikeOf(pose: string, wind: number): { hf?: P; hb?: P; ff?: P; fb?: P; drop?: number; lean?: number } {
		switch (pose) {
			case 'jab':
			case 'jab2':
				return { hf: [34, -69], lean: 0.06 };
			case 'cross':
				return { hb: [33, -68], hf: [8, -78], lean: 0.2 };
			case 'heavy':
				return { hb: wind > 0 ? [-16, -72] : [35, -72], hf: [6, -80], lean: wind > 0 ? -0.15 : 0.3 };
			case 'upper':
				return { hf: [18, -98], hb: [4, -76], drop: wind > 0 ? 14 : 0, lean: -0.08 };
			case 'kick':
				return { ff: [34, -44], lean: -0.18 };
			case 'knee':
				return { ff: [26, -40], lean: -0.1 };
			case 'round':
				return { ff: [32, -68], hb: [-10, -66], lean: -0.38 };
			case 'axe':
				return { ff: wind > 0 ? [18, -84] : [30, -46], lean: -0.22 };
			case 'sweep':
				return { ff: [42, -2], fb: [-6, 0], drop: 24, lean: -0.12 };
			case 'lowjab':
				return { hf: [32, -54], drop: 16 };
			case 'throw':
				return { hf: [26, -64], hb: [24, -60], lean: 0.18 };
			case 'jumpkick':
				return { ff: [30, -28], fb: [-6, -20], lean: -0.25 };
			case 'jumpheavy':
				return { ff: [36, -34], fb: [-10, -14], hb: [-12, -70], lean: -0.4 };
			case 'lowkick':
				return { ff: [38, -10], fb: [-8, 0], drop: 14, lean: -0.1 };
			case 'spin':
				// turned away while winding up, then the heel swings round high
				return { ff: wind > 0 ? [-10, -40] : [34, -72], hb: [-14, -64], hf: [-6, -70], lean: wind > 0 ? 0.2 : -0.45 };
			case 'rage':
				return { hb: wind > 0 ? [-18, -76] : [38, -70], hf: [30, -78], lean: wind > 0 ? -0.2 : 0.32 };
		}
		return {};
	}

	/** hit effects on top of the fight's sparks (2026-11-30, the user: "lägg till lite slageffekter"): a shock ring,
	 *  sweat flying off the way the blow went, a white smear on heavy blows, camera flashes in the crowd, a white flash
	 *  on a knockout. Only for the eye: the fight itself (fight.ts) never sees them. */
	type Fx = { k: 'ring' | 'drop' | 'smear' | 'cam'; x: number; y: number; vx: number; vy: number; t: number; life: number; big: boolean; dir?: number; counter?: boolean };
	let fx: Fx[] = [];
	/** how loud and bouncy the crowd is: jumps on big moments, settles again */
	let hype = 0.2;
	/** the knockout's white flash, 1 → 0 */
	let whiteT = 0;
	function impact(by: 0 | 1, big: boolean, counter: boolean) {
		const sp = st.sparks.find((x) => x.t === 0 && x.kind !== 'block');
		if (!sp) return;
		const dir = st.f[by].facing;
		fx.push({ k: 'ring', x: sp.x, y: sp.y, vx: 0, vy: 0, t: 0, life: big ? 16 : 11, big, counter });
		const n = big ? 9 : 4;
		for (let i = 0; i < n; i++)
			fx.push({ k: 'drop', x: sp.x, y: sp.y, vx: dir * (1.4 + Math.random() * (big ? 4 : 2.6)), vy: -(0.8 + Math.random() * 3), t: 0, life: 20 + Math.floor(Math.random() * 14), big: Math.random() < 0.4 });
		if (big && !reduce) fx.push({ k: 'smear', x: sp.x, y: sp.y, vx: 0, vy: 0, t: 0, life: 9, big, dir });
		const cams = big ? 2 + Math.floor(Math.random() * 3) : Math.random() < 0.25 ? 1 : 0;
		for (let i = 0; i < cams; i++) fx.push({ k: 'cam', x: Math.random() * STAGE_W, y: FLOOR_Y - 64 - Math.random() * 34, vx: 0, vy: 0, t: -Math.floor(Math.random() * 10), life: 7, big: false });
	}
	function stepFx() {
		for (const f of fx) {
			f.t++;
			if (f.k === 'drop' && f.t > 0) {
				f.x += f.vx;
				f.y += f.vy;
				f.vy += 0.32;
				f.vx *= 0.97;
			}
		}
		fx = fx.filter((f) => f.t < f.life && (f.k !== 'drop' || f.y < FLOOR_Y));
		hype = Math.max(0.2, hype * 0.985);
		if (whiteT > 0) whiteT = Math.max(0, whiteT - 0.07);
	}
	function drawFx(c: CanvasRenderingContext2D) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const f of fx) {
			if (f.t < 0 || f.k === 'cam') continue;
			const k = f.t / f.life;
			if (f.k === 'ring') {
				const rad = (f.big ? 10 : 6) + k * (f.big ? 40 : 24);
				c.globalAlpha = (1 - k) * 0.85;
				c.strokeStyle = f.counter ? '#ffb24a' : '#fff4d6';
				c.lineWidth = (f.big ? 4 : 2.5) * (1 - k) + 0.5;
				c.beginPath();
				c.ellipse(f.x, f.y, rad, rad * 0.62, 0, 0, Math.PI * 2);
				c.stroke();
			} else if (f.k === 'drop') {
				c.globalAlpha = (1 - k) * 0.9;
				c.strokeStyle = 'rgb(200,230,255)';
				c.lineWidth = f.big ? 2.2 : 1.4;
				c.lineCap = 'round';
				c.beginPath();
				c.moveTo(f.x, f.y);
				c.lineTo(f.x - f.vx * 1.6, f.y - f.vy * 1.6);
				c.stroke();
			} else if (f.k === 'smear') {
				// a tapered streak the way the blow travelled
				const d = f.dir ?? 1;
				const len = 46 * (1 - k * 0.5);
				const g = c.createLinearGradient(f.x - d * len, f.y, f.x, f.y);
				g.addColorStop(0, 'rgba(255,255,255,0)');
				g.addColorStop(1, `rgba(255,250,230,${0.75 * (1 - k)})`);
				c.globalAlpha = 1;
				c.fillStyle = g;
				c.beginPath();
				c.moveTo(f.x - d * len, f.y);
				c.lineTo(f.x, f.y - 7 * (1 - k));
				c.lineTo(f.x + d * 4, f.y);
				c.lineTo(f.x, f.y + 7 * (1 - k));
				c.closePath();
				c.fill();
			}
		}
		c.restore();
	}
	/** camera flashes go off among the crowd (drawn behind the fighters) */
	function drawCams(c: CanvasRenderingContext2D) {
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const f of fx) {
			if (f.k !== 'cam' || f.t < 0) continue;
			const a = 1 - f.t / f.life;
			const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16);
			g.addColorStop(0, `rgba(255,255,255,${a})`);
			g.addColorStop(0.3, `rgba(220,235,255,${a * 0.5})`);
			g.addColorStop(1, 'rgba(220,235,255,0)');
			c.fillStyle = g;
			c.fillRect(f.x - 16, f.y - 16, 32, 32);
			c.strokeStyle = `rgba(255,255,255,${a * 0.8})`;
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(f.x - 9 * a, f.y);
			c.lineTo(f.x + 9 * a, f.y);
			c.moveTo(f.x, f.y - 9 * a);
			c.lineTo(f.x, f.y + 9 * a);
			c.stroke();
		}
		c.restore();
	}

	// the crowd: seeded once
	const r0 = rng(77);
	const crowd = Array.from({ length: 34 }, (_, i) => ({ x: (i / 34) * STAGE_W + r0() * 14, h: 34 + r0() * 22, ph: r0() * 6, fist: r0() < 0.3, row: i % 2 }));

	function draw() {
		const c = ctx;
		if (!c || !canvas) return;
		const t = st.frame / FPS;
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.clearRect(0, 0, canvas.width, canvas.height);
		const sc = Math.min(canvas.width / STAGE_W, canvas.height / STAGE_H);
		const ox = (canvas.width - STAGE_W * sc) / 2;
		const oy = (canvas.height - STAGE_H * sc) / 2;
		c.fillStyle = '#07050a';
		c.fillRect(0, 0, canvas.width, canvas.height);
		const sh = shake && !reduce ? st.shake : 0;
		c.setTransform(sc, 0, 0, sc, ox + (Math.random() - 0.5) * sh * sc, oy + (Math.random() - 0.5) * sh * sc);
		backdrop(c, t);
		// fighters (the one attacking drawn on top)
		const order = st.f[1].state === 'attack' ? [0, 1] : [1, 0];
		for (const i of order) {
			const f = st.f[i];
			contactShadow(c, f.x, FLOOR_Y, 1.55, f.y);
			c.save();
			if (f.flash > 0) c.filter = 'brightness(1.8) saturate(0.6)';
			if (f.state === 'attack' && f.move === 'rage') {
				c.shadowColor = '#7dff3a';
				c.shadowBlur = 18;
			}
			paintFigure(c, i === 0 ? myLook : theirLook, f.x, FLOOR_Y - f.y, 1.55, poseOf(f, t), i === 0 ? 7 : 3);
			c.restore();
		}
		for (const s of st.sparks) spark(c, s);
		drawFx(c);
		c.setTransform(sc, 0, 0, sc, ox, oy);
		hud(c, t);
		if (whiteT > 0 && !reduce) {
			c.setTransform(1, 0, 0, 1, 0, 0);
			c.fillStyle = `rgba(255,250,240,${whiteT * 0.55})`;
			c.fillRect(0, 0, canvas.width, canvas.height);
		}
	}

	function backdrop(c: CanvasRenderingContext2D, t: number) {
		// back wall
		const g = c.createLinearGradient(0, 0, 0, FLOOR_Y);
		g.addColorStop(0, '#120a16');
		g.addColorStop(1, '#2a1620');
		c.fillStyle = g;
		c.fillRect(0, 0, STAGE_W, FLOOR_Y);
		c.strokeStyle = 'rgba(255,255,255,0.04)';
		c.lineWidth = 1;
		for (let y = 20; y < FLOOR_Y - 60; y += 18) {
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(STAGE_W, y);
			c.stroke();
			for (let x = (y / 18) % 2 ? 0 : 20; x < STAGE_W; x += 40) {
				c.beginPath();
				c.moveTo(x, y);
				c.lineTo(x, y + 18);
				c.stroke();
			}
		}
		// neon sign
		c.save();
		c.font = '900 30px Bahnschrift, Impact, sans-serif';
		c.textAlign = 'center';
		const flick = Math.sin(t * 23) > 0.96 ? 0.4 : 1;
		c.shadowColor = '#ff2a6a';
		c.shadowBlur = 16;
		c.fillStyle = `rgba(255,90,140,${flick})`;
		c.fillText('MADNESS BRAWL', STAGE_W / 2, 66);
		c.font = '700 11px Bahnschrift, sans-serif';
		c.shadowColor = '#7dff3a';
		c.fillStyle = '#b6ff8a';
		c.fillText('NO GUNS · NO RULES · BEST OF ONE', STAGE_W / 2, 84);
		c.restore();
		// spotlights
		for (const [x, a] of [
			[150, 0.18],
			[490, -0.18]
		] as const) {
			const sway = Math.sin(t * 0.7 + x) * 0.05;
			c.save();
			c.translate(x, -10);
			c.rotate(a + sway);
			const lg = c.createLinearGradient(0, 0, 0, FLOOR_Y + 30);
			lg.addColorStop(0, 'rgba(255,240,200,0.22)');
			lg.addColorStop(1, 'rgba(255,240,200,0)');
			c.fillStyle = lg;
			c.beginPath();
			c.moveTo(-10, 0);
			c.lineTo(10, 0);
			c.lineTo(90, FLOOR_Y + 30);
			c.lineTo(-90, FLOOR_Y + 30);
			c.closePath();
			c.fill();
			c.restore();
		}
		// crowd
		const cheer = st.stop > 0 || st.phase === 'ko' ? 1 : Math.max(0.35, hype);
		for (const p of crowd) {
			const by = FLOOR_Y - 44 - p.row * 12 + Math.sin(t * (4 + cheer * 6) + p.ph) * 3 * cheer;
			c.fillStyle = p.row ? '#0b0710' : '#140c18';
			c.beginPath();
			c.arc(p.x, by - p.h * 0.6, 7, 0, Math.PI * 2);
			c.fill();
			c.beginPath();
			c.roundRect(p.x - 10, by - p.h * 0.6 + 6, 20, p.h, 6);
			c.fill();
			if (p.fist) {
				c.lineWidth = 4;
				c.strokeStyle = c.fillStyle;
				c.beginPath();
				c.moveTo(p.x + 7, by - p.h * 0.4);
				c.lineTo(p.x + 12, by - p.h * 0.9 - Math.sin(t * 8 + p.ph) * 4 * cheer);
				c.stroke();
			}
		}
		drawCams(c);
		// ring floor
		const fg = c.createLinearGradient(0, FLOOR_Y, 0, STAGE_H);
		fg.addColorStop(0, '#3a2a30');
		fg.addColorStop(1, '#140c10');
		c.fillStyle = fg;
		c.fillRect(0, FLOOR_Y - 4, STAGE_W, STAGE_H - FLOOR_Y + 4);
		c.strokeStyle = 'rgba(255,255,255,0.07)';
		for (let i = -8; i <= 8; i++) {
			c.beginPath();
			c.moveTo(STAGE_W / 2 + i * 40, FLOOR_Y - 4);
			c.lineTo(STAGE_W / 2 + i * 90, STAGE_H);
			c.stroke();
		}
		c.fillStyle = 'rgba(255,60,110,0.55)';
		c.fillRect(0, FLOOR_Y - 5, STAGE_W, 2);
		// ropes
		c.strokeStyle = 'rgba(220,40,60,0.55)';
		c.lineWidth = 2;
		for (const y of [FLOOR_Y - 70, FLOOR_Y - 40]) {
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(STAGE_W, y + 4);
			c.stroke();
		}
	}

	function spark(c: CanvasRenderingContext2D, s: Spark) {
		const k = s.t / 18;
		const big = s.kind === 'heavy' || s.kind === 'counter';
		const col = s.kind === 'block' ? '120,200,255' : s.kind === 'counter' ? '255,140,40' : '255,240,160';
		c.save();
		c.globalCompositeOperation = 'lighter';
		c.globalAlpha = 1 - k;
		if (s.kind === 'block') {
			c.strokeStyle = `rgb(${col})`;
			c.lineWidth = 3;
			c.beginPath();
			c.arc(s.x, s.y, 6 + k * 22, 0, Math.PI * 2);
			c.stroke();
		} else {
			const n = big ? 10 : 7;
			c.strokeStyle = `rgb(${col})`;
			c.lineWidth = big ? 3 : 2;
			for (let i = 0; i < n; i++) {
				const a = (i / n) * Math.PI * 2 + s.x;
				const r1 = 4 + k * 10;
				const r2 = (big ? 26 : 16) * (0.6 + k);
				c.beginPath();
				c.moveTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
				c.lineTo(s.x + Math.cos(a) * r2, s.y + Math.sin(a) * r2);
				c.stroke();
			}
			c.fillStyle = `rgba(${col},0.9)`;
			c.beginPath();
			c.arc(s.x, s.y, (big ? 9 : 6) * (1 - k), 0, Math.PI * 2);
			c.fill();
		}
		c.restore();
	}

	function bar(c: CanvasRenderingContext2D, f: FFighter, left: boolean, label: string, t: number) {
		const w = 240;
		const x = left ? 18 : STAGE_W - 18 - w;
		const y = 16;
		c.fillStyle = 'rgba(0,0,0,0.65)';
		c.beginPath();
		c.roundRect(x - 3, y - 3, w + 6, 20, 4);
		c.fill();
		const hp = f.hp / f.maxHp;
		const tr = f.trail / f.maxHp;
		const fill = (k: number, col: string | CanvasGradient) => {
			c.fillStyle = col;
			const ww = w * k;
			// like the genre: each bar stays anchored at the screen edge and drains towards the middle
			c.fillRect(left ? x : x + w - ww, y, ww, 14);
		};
		fill(tr, '#d8261c');
		const low = hp <= 0.3;
		const hg = c.createLinearGradient(0, y, 0, y + 14);
		hg.addColorStop(0, low ? '#ff9a3a' : '#fff27a');
		hg.addColorStop(1, low ? '#d84a14' : '#e8b416');
		fill(hp, hg);
		c.strokeStyle = 'rgba(255,255,255,0.7)';
		c.lineWidth = 1;
		c.strokeRect(x, y, w, 14);
		c.font = '800 13px Bahnschrift, sans-serif';
		c.textAlign = left ? 'left' : 'right';
		c.fillStyle = '#fff';
		c.shadowColor = '#000';
		c.shadowBlur = 4;
		c.fillText(label.toUpperCase(), left ? x : x + w, y + 32);
		if (f.rage && !f.rageUsed) {
			c.fillStyle = `rgba(125,255,58,${0.6 + Math.sin(t * 10) * 0.4})`;
			c.font = '900 11px Bahnschrift, sans-serif';
			c.fillText(T.rage, left ? x + 4 : x + w - 4, y + 11.5);
		}
		c.shadowBlur = 0;
		// best-of-one: one round light, lit for the winner
		c.beginPath();
		c.arc(left ? x + w - 6 : x + 6, y + 27, 5, 0, Math.PI * 2);
		const won = st.winner !== null && (st.winner === 0) === left && st.phase !== 'fight';
		c.fillStyle = won ? '#ffd23a' : 'rgba(255,255,255,0.15)';
		c.fill();
	}

	function hud(c: CanvasRenderingContext2D, t: number) {
		bar(c, st.f[0], true, name, t);
		bar(c, st.f[1], false, tag, t);
		// clock
		const secs = Math.ceil(st.timer / FPS);
		c.fillStyle = 'rgba(0,0,0,0.7)';
		c.beginPath();
		c.roundRect(STAGE_W / 2 - 24, 8, 48, 34, 6);
		c.fill();
		const endless = !Number.isFinite(st.timer);
		const hurry = !endless && secs <= 10;
		c.strokeStyle = hurry ? '#ff4a3a' : 'rgba(255,255,255,0.5)';
		c.stroke();
		c.font = '900 24px Bahnschrift, sans-serif';
		c.textAlign = 'center';
		c.fillStyle = hurry ? '#ff6a4a' : '#fff';
		c.fillText(endless ? '∞' : String(Math.max(0, secs)), STAGE_W / 2, 34);
		const pr = st.practice;
		if (pr) {
			c.font = '900 10px Bahnschrift, sans-serif';
			c.fillStyle = '#9ef0ff';
			c.fillText(T.practice.title, STAGE_W / 2, 118);
			c.font = '800 11px Bahnschrift, sans-serif';
			c.lineWidth = 3;
			c.strokeStyle = '#000';
			const l1 = T.practice.last(pr.lastHits, pr.lastDmg);
			const l2 = T.practice.best(pr.bestHits, pr.bestDmg);
			c.strokeText(l1, STAGE_W / 2, 133);
			c.fillStyle = '#fff';
			c.fillText(l1, STAGE_W / 2, 133);
			c.strokeText(l2, STAGE_W / 2, 147);
			c.fillStyle = '#ffe14a';
			c.fillText(l2, STAGE_W / 2, 147);
		}
		// callouts by the attacker's side
		for (const co of st.callouts) {
			const a = co.t < 50 ? 1 : 1 - (co.t - 50) / 20;
			const x = co.side === 0 ? 30 : co.side === 1 ? STAGE_W - 30 : STAGE_W / 2;
			const y = 92 + (co.tone === 'combo' ? 0 : co.tone === 'counter' ? 24 : 48);
			c.save();
			c.globalAlpha = Math.max(0, a);
			c.textAlign = co.side === 0 ? 'left' : co.side === 1 ? 'right' : 'center';
			c.font = `900 ${co.tone === 'combo' ? 22 : 16}px Bahnschrift, Impact, sans-serif`;
			c.fillStyle = co.tone === 'combo' ? '#ffe14a' : co.tone === 'counter' ? '#ff8a2a' : co.tone === 'rage' ? '#8dff4a' : '#fff';
			c.strokeStyle = '#000';
			c.lineWidth = 4;
			c.strokeText(co.text, x, y);
			c.fillText(co.text, x, y);
			if (co.sub) {
				c.font = '700 11px Bahnschrift, sans-serif';
				c.strokeText(co.sub, x, y + 14);
				c.fillText(co.sub, x, y + 14);
			}
			c.restore();
		}
		// big centre words
		let big = '';
		let small = '';
		if (st.phase === 'intro') {
			if (st.phaseT < 60) {
				big = T.round;
				small = `${name} ${T.vs} ${tag}`;
			} else big = T.fight;
		} else if (st.phase === 'ko' || st.phase === 'over') {
			big = st.timeUp ? T.time : T.ko;
			if (st.phaseT > 70 || st.phase === 'over') {
				big = st.winner === 0 ? (st.perfect ? T.perfect : T.youWin) : T.youLose;
			}
		}
		if (big) {
			const pop = st.phase === 'intro' ? Math.min(1, ((st.phaseT % 60) + 1) / 8) : 1;
			c.save();
			c.textAlign = 'center';
			c.translate(STAGE_W / 2, 172);
			c.scale(2 - pop, 2 - pop);
			c.font = '900 54px Bahnschrift, Impact, sans-serif';
			c.lineWidth = 8;
			c.strokeStyle = '#1a0408';
			c.strokeText(big, 0, 0);
			const g = c.createLinearGradient(0, -40, 0, 6);
			g.addColorStop(0, '#fff6c8');
			g.addColorStop(0.5, big === T.youLose ? '#ff5a4a' : '#ffcf3a');
			g.addColorStop(1, big === T.youLose ? '#8a1010' : '#e85a14');
			c.fillStyle = g;
			c.fillText(big, 0, 0);
			if (small) {
				c.font = '800 16px Bahnschrift, sans-serif';
				c.lineWidth = 4;
				c.strokeText(small, 0, 30);
				c.fillStyle = '#fff';
				c.fillText(small, 0, 30);
			}
			c.restore();
		}
	}

	onMount(() => {
		resize();
		const ro = new ResizeObserver(resize);
		if (wrap) ro.observe(wrap);
		window.addEventListener('keydown', keydown, true);
		window.addEventListener('keyup', keyup, true);
		const blur = () => !cover && openCover('pause');
		const vis = () => document.hidden && !cover && openCover('pause');
		// never fought before: the guide first, the round starts when you press FIGHT!
		let seen = false;
		try {
			seen = localStorage.getItem(SEEN) === '1';
		} catch {
			/* no storage: show it */
		}
		if (!seen) openCover('first');
		window.addEventListener('blur', blur);
		document.addEventListener('visibilitychange', vis);
		sfx.fight('start');
		wrap?.focus();
		raf = requestAnimationFrame(frame);
		// for the check scripts (read only)
		(window as unknown as { __brawl: FightState }).__brawl = st;
		return () => {
			ro.disconnect();
			window.removeEventListener('keydown', keydown, true);
			window.removeEventListener('keyup', keyup, true);
			window.removeEventListener('blur', blur);
			document.removeEventListener('visibilitychange', vis);
		};
	});
	onDestroy(() => {
		sfx.crowd(null);
		if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
	});
</script>

{#snippet moveList(t: Tab)}
	{#if t === 'tips'}
		<ul class="mf-tips">
			{#each T.guide.tips as tip (tip)}<li>{tip}</li>{/each}
		</ul>
	{:else}
		<ul class="mf-rows">
			{#each T.guide[t] as row (row.k + row.t)}
				<li>
					<span class="mf-combo">
						{#each steps(row.k) as group, gi (gi)}
							{#if gi > 0}<i class="mf-then" aria-label={T.guide.then}>›</i>{/if}
							{#each group as tok, ti (ti)}
								{@const c = cap(tok)}
								{#if ti > 0}<i class="mf-plus">+</i>{/if}<kbd data-k={c.c}>{c.t}</kbd>
							{/each}
						{/each}
					</span>
					<span class="mf-what"><b>{row.t}</b>{#if row.n}<small>{row.n}</small>{/if}</span>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class="mf"
	bind:this={wrap}
	role="application"
	aria-label={T.label(tag, atkL)}
	tabindex="0"
	onpointerdown={mouse}
	oncontextmenu={(e) => e.preventDefault()}
>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	<p class="sr-only" aria-live="assertive">{live}</p>

	{#if !touchy && opts.strip && (phase === 'intro' || phase === 'fight')}
		<p class="mf-keys" aria-hidden="true">
			{#each T.keys as k (k[0])}<span><b>{stripKey(k[0])}</b> {k[1]}</span>{/each}
		</p>
	{/if}

	{#if touchy && phase !== 'over'}
		<div class="mf-touch">
			<div class="mf-pad stick">
				<button type="button" class="mf-b" aria-label={T.touch.left} {...hold('left')}>◀</button>
				<button type="button" class="mf-b" aria-label={T.touch.up} {...hold('up')}>▲</button>
				<button type="button" class="mf-b" aria-label={T.touch.down} {...hold('down')}>▼</button>
				<button type="button" class="mf-b" aria-label={T.touch.right} {...hold('right')}>▶</button>
			</div>
			<div class="mf-pad">
				<div class="mf-extra">
					{#if rageReady}<button type="button" class="mf-b sm rage" aria-label={T.touch.rage} {...hold('rage')}>RAGE</button>{/if}
					<button type="button" class="mf-b sm" aria-label={T.touch.throw} {...hold('throw')}>THROW</button>
				</div>
				<!-- two by two like a pad's face buttons: heavy on top, light below; punches left, kicks right -->
				<div class="mf-four">
					<button type="button" class="mf-b atk h" aria-label={T.touch.h} {...hold('h')}>HP</button>
					<button type="button" class="mf-b atk x" aria-label={T.touch.x} {...hold('x')}>HK</button>
					<button type="button" class="mf-b atk p" aria-label={T.touch.p} {...hold('p')}>LP</button>
					<button type="button" class="mf-b atk k" aria-label={T.touch.k} {...hold('k')}>LK</button>
				</div>
			</div>
		</div>
	{/if}

	{#if pinned && roomy && !cover && phase !== 'over'}
		<aside class="mf-pin" class:prac aria-label={T.guide.pinTitle}>
			<div class="mf-pin-top">
				<div class="mf-pin-tabs" role="tablist">
					{#each TABS as id (id)}
						<button type="button" role="tab" aria-selected={pinned === id} onclick={() => { setPin(id); wrap?.focus(); }}>{T.guide.tabs[id]}</button>
					{/each}
				</div>
				<button type="button" class="mf-pin-x" onclick={() => { setPin(null); wrap?.focus(); }} aria-label={T.guide.unpin} title={T.guide.unpin}>✕</button>
			</div>
			<div class="mf-pin-body">{@render moveList(pinned)}</div>
		</aside>
	{/if}

	{#if phase !== 'over'}
		<button type="button" class="mf-moves" onclick={() => (cover === 'moves' ? closeCover() : openCover('moves'))} aria-label={T.guide.openLabel} title={T.guide.openLabel} aria-expanded={cover === 'moves'}>
			<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 2h5.5c1.4 0 2.5 1 2.5 2.3V14c0-1-.9-1.8-2-1.8H2zM18 2h-5.5C11.1 2 10 3 10 4.3V14c0-1 .9-1.8 2-1.8h6z" /></svg>
			{T.guide.open}
		</button>
		{#if prac}
			<!-- hidden under an open menu (they'd sit on top of it) -->
			<div class="mf-prac" hidden={!!cover}>
				<button type="button" class="mf-pb" onclick={nextDummy} aria-label={T.practice.dummyLabel(T.practice.modes[dummyMode])}>🎯 {T.practice.short[dummyMode]}</button>
				<button type="button" class="mf-pb" onclick={resetSpots} aria-label={T.practice.reset} title={T.practice.reset}>↺</button>
				<button type="button" class="mf-pb leave" onclick={leave} aria-label={T.practice.leave}>✕ {T.practice.leaveShort}</button>
			</div>
		{:else}
		<button type="button" class="mf-gear" onclick={() => (cover === 'settings' ? closeCover() : openCover('settings'))} aria-label={T.set.open} title={T.set.open} aria-expanded={cover === 'settings'}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z" /></svg>
		</button>
		{/if}
		<button type="button" class="mf-pause" class:touchy onclick={() => (cover ? closeCover() : openCover('pause'))} aria-label={paused ? T.resume : T.pause} title={paused ? T.resume : T.pause}>{paused ? '▶' : '❚❚'}</button>
	{/if}

	{#if cover}
		<div class="mf-cover" class:first={cover === 'first'} role="dialog" aria-modal="true" aria-labelledby="mf-guide-h">
			<div class="mf-guide" class:wide={cover === 'settings' && setTab === 'game'}>
				{#if cover === 'settings'}
					<h2 id="mf-guide-h" class="mf-cover-t">{setTab === 'brawl' ? T.set.heading : T.setTabs.game.toUpperCase()}</h2>
					{#if gameSettings}
						<div class="mf-tabs" role="tablist">
							<button type="button" role="tab" class="mf-tab" aria-selected={setTab === 'brawl'} onclick={() => (setTab = 'brawl')}>{T.setTabs.brawl}</button>
							<button type="button" role="tab" class="mf-tab" aria-selected={setTab === 'game'} onclick={() => (setTab = 'game')}>{T.setTabs.game}</button>
						</div>
					{/if}
					<div class="mf-panel mf-set" hidden={setTab !== 'brawl'}>
						<BrawlSettingsBox value={opts} onchange={setOpts} live />
					</div>
					{#if gameSettings}
						<div class="mf-panel mf-set game" hidden={setTab !== 'game'}>{@render gameSettings()}</div>
					{/if}
					<button type="button" class="mf-btn" bind:this={coverBtn} onclick={closeCover}>{T.guide.back}</button>
				{:else}
				{#if cover === 'first'}
					<p class="mf-kick">{T.vs}&nbsp;{tag}</p>
					<h2 id="mf-guide-h" class="mf-cover-t">{T.guide.firstTitle}</h2>
					<p class="mf-sub">{T.guide.firstSub}</p>
				{:else}
					<h2 id="mf-guide-h" class="mf-cover-t">{cover === 'pause' ? T.paused : T.guide.title}</h2>
				{/if}
				<div class="mf-tabs" role="tablist">
					{#each TABS as id (id)}
						<button type="button" role="tab" class="mf-tab" aria-selected={tab === id} onclick={() => (tab = id)}>{T.guide.tabs[id]}</button>
					{/each}
				</div>
				<p class="mf-legend">{touchy ? T.guide.legendTouch : T.guide.legendKeys(atkL)}</p>
				<div class="mf-panel" role="tabpanel">
					{@render moveList(tab)}
				</div>
				<div class="mf-btns">
					<button type="button" class="mf-btn" bind:this={coverBtn} onclick={closeCover}>{cover === 'first' ? T.guide.go : T.guide.back}</button>
					{#if cover === 'pause'}
						<button type="button" class="mf-btn ghost" onclick={() => openCover('settings')}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z" /></svg>
							{T.set.short}
						</button>
					{/if}
					{#if cover !== 'first' && roomy}
						<button type="button" class="mf-btn ghost" onclick={pinNow} aria-label={T.guide.pinLabel} title={T.guide.pinLabel}>
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3l6 6-2 1-3.5 3.5L16 18l-2 2-4-4-5 5H4v-1l5-5-4-4 2-2 4.5.5L15 6z" /></svg>
							{T.guide.pin}
						</button>
					{/if}
				</div>
				{#if cover !== 'first' && !roomy}<p class="mf-later">{T.guide.pinRoom}</p>{/if}
				{#if prac && cover === 'pause'}<button type="button" class="mf-btn" onclick={leave}>✕ {T.practice.leave}</button>{/if}
				{#if cover === 'first'}<p class="mf-later">{T.guide.later}</p>{/if}
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.mf {
		position: absolute;
		inset: 0;
		z-index: 30;
		background: #07050a;
		outline: none;
		touch-action: none;
		user-select: none;
		animation: mf-in 0.35s ease-out;
	}
	@keyframes mf-in {
		from {
			clip-path: inset(0 50% 0 50%);
			filter: brightness(3);
		}
		to {
			clip-path: inset(0 0 0 0);
			filter: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mf {
			animation: none;
		}
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	.mf-keys {
		position: absolute;
		left: 50%;
		bottom: 6px;
		transform: translateX(-50%);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px 12px;
		width: max-content;
		max-width: 96%;
		margin: 0;
		padding: 4px 10px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.55);
		color: #ddd;
		font-size: 11px;
		pointer-events: none;
	}
	.mf-keys b {
		color: #ffd23a;
		font-weight: 800;
	}
	.mf-touch {
		position: absolute;
		inset: auto 0 0 0;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		padding: 6px;
		pointer-events: none;
	}
	.mf-pad {
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-end;
		justify-content: flex-end;
		gap: 5px;
		max-width: 60%;
		pointer-events: auto;
	}
	.mf-pad.stick {
		max-width: 40%;
		justify-content: flex-start;
	}
	.mf-b {
		min-width: 44px;
		height: 44px;
		border-radius: 10px;
		background: rgba(0, 0, 0, 0.5);
		border: 1px solid rgba(255, 255, 255, 0.35);
		color: #fff;
		font-size: 15px;
		font-weight: 800;
		touch-action: none;
	}
	.mf-b.atk {
		border-radius: 50%;
		width: 48px;
		height: 48px;
		font-size: 17px;
	}
	.mf-b.p {
		border-color: #ffd23a;
		color: #ffd23a;
	}
	.mf-b.k {
		border-color: #4ac8ff;
		color: #4ac8ff;
	}
	.mf-b.h {
		border-color: #ff8a2a;
		color: #ff8a2a;
	}
	.mf-b.x {
		border-color: #c48aff;
		color: #c48aff;
	}
	.mf-b.atk {
		font-size: 13px;
	}
	.mf-four {
		display: grid;
		grid-template-columns: repeat(2, 48px);
		gap: 5px;
	}
	.mf-extra {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 5px;
	}
	.mf-b.sm {
		padding: 0 8px;
		font-size: 10px;
		letter-spacing: 0.04em;
	}
	.mf-b.rage {
		border-color: #8dff4a;
		color: #8dff4a;
		box-shadow: 0 0 12px rgba(141, 255, 74, 0.6);
	}
	.mf-pause {
		position: absolute;
		bottom: 8px;
		right: 8px;
		width: 44px;
		height: 44px;
		border-radius: 10px;
		background: rgba(0, 0, 0, 0.45);
		border: 1px solid rgba(255, 255, 255, 0.3);
		color: #fff;
		font-size: 13px;
	}
	.mf-pause.touchy {
		bottom: 6px;
		right: 50%;
		transform: translateX(50%);
	}
	/* the MOVES button: top right, under their health bar's name */
	.mf-moves {
		position: absolute;
		top: 15.5%;
		right: 2.6%;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 999px;
		background: rgba(10, 4, 14, 0.78);
		border: 1.5px solid #ffd23a;
		color: #ffd23a;
		font: 900 13px Bahnschrift, Impact, sans-serif;
		letter-spacing: 0.08em;
		box-shadow: 0 0 14px rgba(255, 210, 58, 0.35);
		cursor: pointer;
	}
	/* practice: dummy mode, reset, leave (top left, under your bar's name) */
	.mf-prac {
		position: absolute;
		top: 15.5%;
		left: 2.6%;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		max-width: 48%;
		z-index: 3;
	}
	.mf-prac[hidden] {
		display: none;
	}
	.mf-pb {
		min-height: 44px;
		min-width: 44px;
		padding: 0 10px;
		border-radius: 10px;
		border: 1px solid rgba(60, 220, 255, 0.6);
		background: rgba(4, 16, 26, 0.85);
		color: #e8fbff;
		font-weight: 800;
		font-size: 13px;
	}
	.mf-pb.leave {
		border-color: rgba(255, 140, 120, 0.6);
		color: #ffd0c8;
	}
	.mf-pb:focus-visible {
		outline: 2px solid #9ef0ff;
		outline-offset: 2px;
	}
	.mf-gear {
		position: absolute;
		top: 15.5%;
		right: calc(2.6% + 118px);
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(10, 4, 14, 0.78);
		border: 1.5px solid rgba(255, 255, 255, 0.55);
		color: #fff;
		cursor: pointer;
	}
	.mf-gear svg {
		width: 22px;
		height: 22px;
		fill: currentColor;
	}
	.mf-gear:hover,
	.mf-gear:focus-visible {
		background: #fff;
		color: #1a0e04;
	}
	.mf-set {
		color: #fff;
		padding-top: 6px;
	}
	.mf-set[hidden] {
		display: none;
	}
	/* the game's settings are wide (keys + options side by side) */
	.mf-guide.wide {
		width: min(1040px, 100%);
	}
	.mf-set.game {
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.mf-legend {
		margin: 0;
		color: #c9bccf;
		font-size: 11.5px;
		text-align: center;
	}
	.mf-moves:hover,
	.mf-moves:focus-visible {
		background: #ffd23a;
		color: #1a0e04;
	}
	.mf-moves svg {
		width: 18px;
		height: 15px;
		fill: currentColor;
	}
	.mf-cover {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 10px;
		background:
			radial-gradient(60% 60% at 50% 45%, rgb(0 0 0 / 0.3), rgb(0 0 0 / 0.8)),
			rgb(8 3 12 / 0.5);
		backdrop-filter: blur(5px) saturate(0.75);
		-webkit-backdrop-filter: blur(5px) saturate(0.75);
		color: #fff;
		z-index: 2;
	}
	.mf-guide {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		width: min(640px, 100%);
		max-height: 100%;
		padding: 18px 20px;
		border-radius: 18px;
		background:
			radial-gradient(90% 140px at 50% 0%, rgb(255 58 122 / 0.16), transparent),
			linear-gradient(180deg, #1e1024, #0e0712);
		border: 1px solid rgb(255 90 140 / 0.3);
		box-shadow:
			inset 0 1px 0 rgb(255 180 210 / 0.12),
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 30px 60px -20px rgb(0 0 0 / 0.9),
			0 0 40px -10px rgb(255 42 106 / 0.3);
		animation: mf-pop 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes mf-pop {
		from {
			opacity: 0;
			transform: scale(0.95);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mf-guide {
			animation: none;
		}
	}
	.mf-kick {
		margin: 0;
		color: #ff7aa4;
		font: 800 12px Bahnschrift, sans-serif;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.mf-cover-t {
		margin: 0;
		font: 900 26px Bahnschrift, Impact, sans-serif;
		color: #ffd23a;
		letter-spacing: 0.06em;
		text-align: center;
		text-shadow:
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 20px rgb(255 210 58 / 0.4);
	}
	.mf-sub {
		margin: 0;
		max-width: 52ch;
		text-align: center;
		color: #e6dce8;
		font-size: 13px;
	}
	/* the tabs: a sunken rail, the open one a raised pink pill */
	.mf-tabs {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 3px;
		padding: 3px;
		border-radius: 13px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.45), rgb(0 0 0 / 0.28));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.mf-tab {
		min-height: 42px;
		padding: 0 15px;
		border-radius: 10px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(230 220 232 / 0.7);
		font: 800 13px Bahnschrift, sans-serif;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.mf-tab:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.mf-tab[aria-selected='true'] {
		border-color: #ff9ac0;
		background: linear-gradient(180deg, #ff86b0, #ff3a7a 60%, #d01e5c);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px rgb(255 58 122 / 0.6);
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
	}
	.mf-panel {
		width: 100%;
		min-height: 0;
		flex: 1 1 auto;
		overflow: auto;
		overscroll-behavior: contain;
	}
	.mf-rows,
	.mf-tips {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}
	.mf-rows li {
		display: grid;
		grid-template-columns: minmax(118px, auto) 1fr;
		align-items: center;
		gap: 4px 12px;
		padding: 7px 10px;
		border-radius: 10px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.055), rgb(255 255 255 / 0.02));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.05);
	}
	.mf-combo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 3px;
	}
	kbd {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 26px;
		height: 26px;
		padding: 0 6px;
		border-radius: 7px;
		background: linear-gradient(180deg, #3a2e42, #241b2a);
		border: 1px solid rgb(255 255 255 / 0.3);
		border-bottom-width: 3px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 2px 3px rgb(0 0 0 / 0.5);
		color: #fff;
		font: 800 12px Bahnschrift, sans-serif;
		white-space: nowrap;
	}
	kbd[data-k='p'] {
		color: #ffd23a;
		border-color: #ffd23a;
	}
	kbd[data-k='k'] {
		color: #4ac8ff;
		border-color: #4ac8ff;
	}
	kbd[data-k='h'] {
		color: #ff8a2a;
		border-color: #ff8a2a;
	}
	kbd[data-k='x'] {
		color: #c48aff;
		border-color: #c48aff;
	}
	.mf-plus,
	.mf-then {
		font-style: normal;
		color: #aaa;
		font-weight: 800;
		font-size: 12px;
	}
	.mf-then {
		color: #ff7aa4;
		font-size: 16px;
		padding: 0 1px;
	}
	.mf-what {
		display: flex;
		flex-direction: column;
		font-size: 13px;
		line-height: 1.3;
	}
	.mf-what b {
		color: #fff;
	}
	.mf-what small {
		color: #b9aec0;
		font-size: 12px;
	}
	.mf-tips li {
		padding: 7px 10px 7px 26px;
		position: relative;
		border-radius: 10px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.055), rgb(255 255 255 / 0.02));
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.05);
		font-size: 13px;
		line-height: 1.35;
	}
	.mf-tips li::before {
		content: '◆';
		position: absolute;
		left: 9px;
		color: #ff5a8a;
		font-size: 10px;
		top: 9px;
	}
	.mf-later {
		margin: 0;
		color: #a99fb0;
		font-size: 11px;
		text-align: center;
	}
	@media (max-height: 420px) {
		.mf-guide {
			padding: 8px 10px;
			gap: 5px;
		}
		.mf-cover-t {
			font-size: 18px;
		}
		.mf-sub {
			font-size: 12px;
		}
		.mf-rows li {
			padding: 4px 6px;
		}
		.mf-later {
			display: none;
		}
	}
	@media (max-width: 480px) {
		.mf-rows li {
			grid-template-columns: 1fr;
		}
	}
	.mf-btn {
		min-height: 46px;
		padding: 0 24px;
		border-radius: 13px;
		border: 1px solid #ffe58a;
		background: linear-gradient(180deg, #ffe58a, #ffd23a 55%, #e0a812);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.55),
			0 3px 0 #7a5600,
			0 8px 20px -6px rgb(255 210 58 / 0.55);
		color: #1a0e04;
		font-weight: 900;
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.mf-btn:hover {
		transform: translateY(-1px);
	}
	.mf-btn:active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.3);
	}
	@media (prefers-reduced-motion: reduce) {
		.mf-btn {
			transition: none;
			transform: none !important;
		}
	}
	/* the guide's buttons: back (gold) and pin to the corner (glass) side by side */
	.mf-btns {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.mf-btn.ghost {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		border-color: rgb(255 255 255 / 0.28);
		background: linear-gradient(180deg, rgb(255 255 255 / 0.14), rgb(255 255 255 / 0.04));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			0 3px 0 rgb(0 0 0 / 0.55),
			0 8px 18px -8px rgb(0 0 0 / 0.8);
		color: #fff;
	}
	.mf-btn.ghost:hover {
		border-color: #ff9ac0;
		background: linear-gradient(180deg, rgb(255 134 176 / 0.3), rgb(255 58 122 / 0.12));
	}
	.mf-btn.ghost svg {
		width: 17px;
		height: 17px;
		fill: currentColor;
	}
	/* the pinned list: see-through glass in the top left corner under your health bar; the fight shows through */
	.mf-pin {
		position: absolute;
		top: 15.5%;
		left: 2.6%;
		z-index: 1;
		display: flex;
		flex-direction: column;
		gap: 5px;
		width: min(330px, 46%);
		max-height: 48%;
		padding: 6px;
		border-radius: 14px;
		background: linear-gradient(180deg, rgb(30 16 36 / 0.5), rgb(14 7 18 / 0.36));
		border: 1px solid rgb(255 90 140 / 0.22);
		box-shadow:
			inset 0 1px 0 rgb(255 180 210 / 0.1),
			0 10px 24px -12px rgb(0 0 0 / 0.8);
		backdrop-filter: blur(2px);
		-webkit-backdrop-filter: blur(2px);
		color: #fff;
		opacity: 0.72;
		pointer-events: none;
		transition: opacity 0.2s;
	}
	.mf-pin.prac {
		top: calc(15.5% + 54px);
	}
	.mf-pin:hover,
	.mf-pin:focus-within {
		opacity: 1;
	}
	.mf-pin-top {
		display: flex;
		align-items: center;
		gap: 4px;
		pointer-events: auto;
	}
	.mf-pin-tabs {
		flex: 1;
		display: flex;
		gap: 2px;
		padding: 2px;
		border-radius: 10px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.24));
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		overflow-x: auto;
		scrollbar-width: none;
	}
	.mf-pin-tabs button,
	.mf-pin-x {
		min-height: 44px;
		border-radius: 8px;
		border: 1px solid transparent;
		background: transparent;
		color: rgb(230 220 232 / 0.75);
		font: 800 11.5px Bahnschrift, sans-serif;
		cursor: pointer;
	}
	.mf-pin-tabs button {
		flex: 1 0 auto;
		padding: 0 8px;
		white-space: nowrap;
	}
	.mf-pin-tabs button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.06);
	}
	.mf-pin-tabs button[aria-selected='true'] {
		border-color: #ff9ac0;
		background: linear-gradient(180deg, #ff86b0, #ff3a7a 60%, #d01e5c);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4);
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
	}
	.mf-pin-x {
		flex: none;
		width: 44px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.03));
		border-color: rgb(255 255 255 / 0.2);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.15);
		color: #fff;
		font-size: 14px;
	}
	.mf-pin-x:hover {
		border-color: #ff9ac0;
		color: #ffd0de;
	}
	.mf-pin-tabs button:focus-visible,
	.mf-pin-x:focus-visible {
		outline: 2px solid #ffd23a;
		outline-offset: 1px;
	}
	/* the list itself scrolls with the wheel when you point at it, otherwise clicks fall through to the fight */
	.mf-pin-body {
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
	}
	.mf-pin:hover .mf-pin-body {
		pointer-events: auto;
	}
	.mf-pin .mf-rows,
	.mf-pin .mf-tips {
		gap: 3px;
	}
	.mf-pin .mf-rows li {
		grid-template-columns: auto 1fr;
		gap: 2px 8px;
		padding: 4px 7px;
		background: rgb(0 0 0 / 0.22);
	}
	.mf-pin kbd {
		min-width: 20px;
		height: 20px;
		padding: 0 4px;
		border-radius: 5px;
		border-bottom-width: 2px;
		font-size: 10.5px;
	}
	.mf-pin .mf-what {
		font-size: 11.5px;
		text-shadow: 0 1px 2px rgb(0 0 0 / 0.9);
	}
	.mf-pin .mf-what small {
		display: none;
	}
	.mf-pin .mf-tips li {
		padding: 4px 7px 4px 20px;
		font-size: 11.5px;
		background: rgb(0 0 0 / 0.22);
	}
	.mf-pin .mf-tips li::before {
		left: 7px;
		top: 6px;
	}
	@media (max-width: 480px) {
		.mf-pin {
			width: min(250px, 62%);
			max-height: 40%;
		}
		.mf-pin .mf-rows li {
			grid-template-columns: 1fr;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mf-pin {
			transition: none;
		}
	}
</style>
