<script lang="ts">
	/**
	 * Madness Brawl's screen (fight.ts has the rules): an underground side-view arena over the level, both fighters
	 * painted by painter.ts in fighting poses, health bars, the clock, combo / counter callouts, ROUND 1 · FIGHT! · K.O.
	 * Keys: the game's own move keys (left / right / jump / down) + J punch · K kick · L heavy (also U I O, or the mouse:
	 * left = punch, right = kick). Esc pauses. Touch: a stick on the left, P K H + THROW (+ RAGE) on the right.
	 * War-film look since 2026-11-30 (ritningar/art-style/STILGUIDE.md): a fight pit in a brick warehouse at dusk (high
	 * windows + a burning barrel on the left, two caged work lamps), the film grade, grain and letterbox over the arena,
	 * slanted health bars with the yellow hot edge, fire-gradient words; the covers and buttons in the war-film skin.
	 */
	import { onDestroy, onMount, untrack, type Snippet } from 'svelte';
	import { FIGHT_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { CHORD_KEYS, STYLES, pickStyle } from '#lib/mayhem/fightStyles.ts';
	import { DUMMY_MODES, FIN_WINDOW, FightAi, FLOOR_Y, FPS, MOVES, chordMoves, NO_FIN, STAGE_H, STAGE_W, TAUNT_F, dummyInput, fightStep, newFight, newPractice, practiceDiff, withDiff, type DummyMode, type FFighter, type FIn, type FightState, type Spark, type BrawlDiff } from '#lib/mayhem/fight.ts';
	import BrawlSettingsBox from './BrawlSettings.svelte';
	import { rng } from '#lib/mayhem/engine.ts';
	import { keyLabel, type BrawlSettings, type Keys } from '#lib/mayhem/controls.ts';
	import { FIGHT_KEYS, FIGHT_PAD, PadReader, menuStep, padLabel, padMap, type FightKey } from '#lib/mayhem/gamepad.ts';
	import { LOOKS, contactShadow, paintFigure, type Pose } from '#lib/mayhem/painter.ts';
	import { paintPuff, paintTauntHolk, tauntEmber, tauntFrame, tauntMouth } from '#lib/mayhem/tauntArt.ts';
	import { myLook as ownLook } from '#lib/mayhem/myLook.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';
	import { WF, WF_FONT, baked, dust, fireGlow, flame, hotEdge, memoGrad, sideGrad, sparks } from '#lib/mayhem/warfilm.ts';
	import { drawBackdrop } from '#lib/mayhem/miniPics.ts';
	import { fireText, letterbox, roomGrade, roomGrain, sparkBurst } from '#lib/mayhem/roomFx.ts';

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
		onend: (won: boolean, perfect: boolean, finisher?: boolean) => void;
		/** practice mode (the Simulation room): a dummy that never hits back or blocks, no clock; onend = leave */
		practice?: { dummy: DummyMode; foe: string; refill: boolean; rage: boolean } | null;
		/** story mode (the Brawl Club, brawlStory.ts): this fight's own difficulty + round time (the settings don't change them) */
		story?: { diff: BrawlDiff; secs: number } | null;
		/** the game's own settings (keys, sound …), drawn by the page: a second tab in the brawl's settings */
		gameSettings?: Snippet;
	}
	let { op, name, kind, tag, keys, sfx, touchy, shake, opts, onopts, onend, practice = null, story = null, gameSettings }: Props = $props();
	/** the settings cover's two halves (2026-11-30, the user: "välja mellan vanliga inställningar och Madness Brawl-inställningar") */
	let setTab = $state<'brawl' | 'game'>('brawl');

	// a brawl is set up once from who you are and who you walked into (the page makes a new one for the next brawl)
	const prac = untrack(() => (practice ? { ...practice } : null));
	const fixed = untrack(() => (story ? { ...story } : null));
	const start = untrack(() => ({ kind: prac ? prac.foe : kind, op, diff: prac ? (practiceDiff(prac.dummy) ?? 'normal') : (fixed?.diff ?? opts.diff), secs: prac ? 0 : (fixed?.secs ?? opts.secs) }));
	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** the opponent's skill + body (practice swaps it when you pick another difficulty) */
	let skill = withDiff(start.kind, start.diff);
	/** your fighting style: the one picked in the brawl settings, or your operator's own */
	const myStyle = untrack(() => pickStyle(opts.style, start.op));
	const sty = STYLES[myStyle];
	const st: FightState = newFight({ style: myStyle }, skill, start.secs);
	if (prac) st.practice = newPractice(prac as { dummy: DummyMode; refill: boolean; rage: boolean });
	/** practice: the dummy's mode (a copy for the button) */
	let dummyMode = $state<DummyMode>(prac?.dummy ?? 'stand');
	/** the opponent's name on screen: DUMMY, or OPPONENT once it fights back */
	const foeTag = $derived(prac && practiceDiff(dummyMode) ? T.practice.sparTag : tag);
	function nextDummy() {
		if (!st.practice) return;
		const i = DUMMY_MODES.indexOf(st.practice.dummy);
		const was = practiceDiff(st.practice.dummy);
		st.practice.dummy = dummyMode = DUMMY_MODES[(i + 1) % DUMMY_MODES.length];
		const now = practiceDiff(dummyMode);
		// a real opponent at a new difficulty: its brain and body change, and both start fresh from their marks
		if (now || was) {
			skill = withDiff(start.kind, now ?? 'normal');
			ai.skill = skill;
			resetSpots();
		}
		wrap?.focus();
	}
	/** practice: both fighters back to their marks (the combo records stay) */
	function resetSpots() {
		const fresh = newFight({ style: myStyle }, skill, 0);
		st.fin = null;
		st.finisher = null;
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
		if (o.diff !== opts.diff && !fixed && !prac) {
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
		if (A.t) m.set(A.t, 't');
		return m;
	});
	function press(k: keyof FIn, on: boolean) {
		you[k] = on;
		if (on) tapped[k] = true;
	}
	/** a settings screen is waiting for a new key: leave the key to it */
	const binding = () => !!document.querySelector('[data-bind-wait]');
	// ---------- a PlayStation controller (gamepad.ts): read once a frame ----------
	const pad = new PadReader<FightKey>(FIGHT_PAD);
	$effect(() => pad.setMap(padMap(opts.pad.fight, FIGHT_KEYS)));
	/** a controller has been used: the key caps show its buttons */
	let padOn = $state(false);
	function pollPad() {
		const r = pad.poll();
		if (!r) return;
		if (r.hit.length && !padOn) padOn = true;
		if (binding() || ended) return;
		if (r.hit.includes('options')) {
			if (cover) closeCover();
			else openCover('pause');
			return;
		}
		// the settings: the controller is being tested / given new buttons there, so it steers nothing
		if (cover === 'settings') return;
		if (cover) {
			if (r.hit.includes('circle')) closeCover();
			else menuStep(wrap?.querySelector('.mf-cover'), r.hit);
			return;
		}
		for (const [k, on] of r.changes) {
			if (on) press(k, true);
			else you[k] = false;
		}
	}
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
		// a direction still held on the controller counts again
		pad.forget(['left', 'right', 'down']);
		wrap?.focus();
	}
	const atkL = $derived(padOn && !touchy ? { p: padLabel(opts.pad.fight.p), h: padLabel(opts.pad.fight.h), k: padLabel(opts.pad.fight.k), x: padLabel(opts.pad.fight.x), t: padLabel(opts.pad.fight.t) } : { p: keyLabel(opts.atk.p), h: keyLabel(opts.atk.h), k: keyLabel(opts.atk.k), x: keyLabel(opts.atk.x), t: keyLabel(opts.atk.t) });
	/** a key strip token → its key (back / down as arrows, short) */
	const stripKey = (tok: string) => tok.split('+').map((t) => (t === 'B' ? '◀' : t === 'D' ? '▼' : cap(t).t)).join('+');
	/** a key token in the guide → what to press on this device */
	function cap(tok: string): { t: string; c: string } {
		if (touchy) return { t: ({ F: '▶', B: '◀', U: '▲', D: '▼', P: 'LP', H: 'HP', K: 'LK', X: 'HK', T: 'TAUNT' } as Record<string, string>)[tok] ?? tok, c: tok.toLowerCase() };
		const L = (a: 'left' | 'right' | 'jump' | 'down', arrow: string) => (!padOn && keys[a][0] ? `${keyLabel(keys[a][0])} ${arrow}` : arrow);
		const m: Record<string, string> = { F: L('right', '▶'), B: L('left', '◀'), U: L('jump', '▲'), D: L('down', '▼'), P: atkL.p, H: atkL.h, K: atkL.k, X: atkL.x, T: atkL.t };
		return { t: m[tok] ?? tok, c: tok.toLowerCase() };
	}
	/** what a move is like, in a few words for the guide (a multi-hit move counts its hits) */
	function moveNote(id: string): string {
		const N = T.guide.moveNote;
		const m = MOVES[id];
		let last = m;
		let n = 1;
		while (last.then) {
			last = MOVES[last.then];
			n++;
		}
		const bits: string[] = [N[m.level]];
		if (n > 1) bits.push(N.hits(n));
		if (last.down) bits.push(N.down);
		if (m.launch) bits.push(N.launch);
		if (m.armor) bits.push(N.armor);
		return bits.join(' · ');
	}
	/** the guide's lists for your style: its four buttons, its combos, its three specials and its finisher */
	const rows: Record<'basics' | 'combos' | 'specials', { k: string; t: string; n: string }[]> = {
		basics: [...(['p', 'h', 'k', 'x'] as const).map((b) => ({ k: b.toUpperCase(), t: `${T.guide.btn[b]}: ${MOVES[sty.neutral[b]].name}`, n: moveNote(sty.neutral[b]) })), ...T.guide.basics.slice(4)],
		combos: [...sty.combos, T.guide.punish],
		specials: [
			...chordMoves(myStyle).map(({ chord, move }) => ({ k: CHORD_KEYS[chord], t: move.name, n: `${T.guide.chordNote[chord]} · ${moveNote(sty.chords[chord])}` })),
			{ k: sty.finisher.keys.join(' '), ...T.guide.finRow(MOVES[sty.finisher.move].name) },
			...T.guide.specials
		]
	};
	/** 'D+H P P K' → groups of keys pressed together, one after the other */
	const steps = (k: string) => k.split(' ').map((g) => g.split('+'));
	function mouse(e: PointerEvent) {
		if (touchy || e.pointerType === 'touch' || paused || (e.target as HTMLElement).closest('button')) return;
		const k = e.button === 0 ? 'p' : e.button === 2 ? 'k' : null;
		if (!k) return;
		press(k, true);
		setTimeout(() => (you[k] = false), 60);
	}
	/** a touch button: one key, or two at once (the throw and the three specials) */
	const BOTH: Record<string, [keyof FIn, keyof FIn]> = { throw: ['p', 'k'], ph: ['p', 'h'], kx: ['k', 'x'], hx: ['h', 'x'] };
	function hold(k: keyof FIn | 'throw' | 'ph' | 'kx' | 'hx') {
		const set = (on: boolean) => {
			const two = BOTH[k];
			if (two) {
				press(two[0], on);
				press(two[1], on);
			} else press(k as keyof FIn, on);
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
		pollPad();
		if (!paused) {
			const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / FPS;
			acc += dt;
			let n = 0;
			while (acc >= 1 / FPS && n++ < 6) {
				acc -= 1 / FPS;
				const inp = { ...you };
				for (const k of Object.keys(tapped) as (keyof FIn)[]) inp[k] = true;
				for (const k of Object.keys(tapped)) delete tapped[k as keyof FIn];
				fightStep(st, inp, st.practice && !practiceDiff(st.practice.dummy) ? dummyInput(st) : ai.input(st));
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
			setTimeout(() => onend(st.winner === 0, st.perfect && st.winner === 0, st.finisher === 0), 900);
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
			case 'taunt':
				sfx.brawlCrowd('cheer');
				hype = Math.min(1, hype + 0.25);
				break;
			case 'special': {
				// its own recorded sound per kind of special (both punches / both kicks / both heavies)
				const f = st.f[e.by];
				const ch = STYLES[f.style].chords;
				sfx.clip(f.move === ch.ph ? 'brawl-special-slag' : f.move === ch.kx ? 'brawl-special-spark' : 'brawl-special-tung');
				sfx.brawlCrowd('ooh');
				hype = Math.min(1, hype + 0.3);
				break;
			}
			case 'finisher':
				sfx.fight('rage');
				sfx.brawlCrowd('cheer');
				hype = 1;
				live = T.guide.finisher;
				break;
			case 'finhit':
				if (!sfx.clip('brawl-finisher-traff', false)) {
					sfx.fight('ko');
					sfx.fight('heavy');
				}
				sfx.brawlCrowd('ko');
				hype = 1;
				whiteT = 1;
				impact(e.by, true, true);
				for (let i = 0; i < 12; i++) fx.push({ k: 'cam', x: Math.random() * STAGE_W, y: FLOOR_Y - 64 - Math.random() * 34, vx: 0, vy: 0, t: -Math.floor(Math.random() * 40), life: 7, big: false });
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
				// your finisher window is open: a rising sting while the time runs out
				if (e.t === 'ko' && st.winner === 0 && st.fin) sfx.clip('brawl-finisher-fonster');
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
			case 'taunt': {
				// pull out a holk, a drag with the chest out, the hand comes down as the smoke goes out (tauntArt.ts)
				const fr = tauntFrame(f.t, f.tauntEnd ?? TAUNT_F);
				return { ...base, drop: 0, lean: fr.lean, strike: { hf: fr.hf, hb: fr.hb, ff: [9, 0], fb: [-9, 0] } };
			}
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
			// the styles' own moves (fightStyles.ts)
			case 'hook':
				return { hb: wind > 0 ? [-8, -70] : [30, -75], hf: [8, -80], lean: wind > 0 ? -0.1 : 0.26 };
			case 'body':
				return { hb: wind > 0 ? [-6, -58] : [31, -52], hf: [10, -79], drop: 9, lean: 0.24 };
			case 'elbow':
				return { hf: wind > 0 ? [2, -82] : [23, -77], hb: [4, -72], lean: 0.2 };
			case 'chop':
				return { hf: wind > 0 ? [8, -98] : [33, -66], hb: [4, -70], lean: wind > 0 ? -0.06 : 0.14 };
			case 'boot':
				return { ff: wind > 0 ? [14, -30] : [39, -52], hb: [-10, -66], hf: [2, -72], lean: -0.32 };
			case 'charge':
				return { hf: [21, -66], hb: [17, -62], fb: [-16, 0], drop: 9, lean: 0.46 };
			case 'dropkick':
				return { ff: [41, -50], fb: [36, -44], hb: [-12, -62], hf: [-6, -68], lean: -0.72 };
			case 'flipkick':
				return { ff: wind > 0 ? [12, -18] : [22, -94], hf: [-8, -66], hb: [-12, -62], lean: wind > 0 ? -0.1 : -0.55 };
			case 'double':
				return { hf: wind > 0 ? [-10, -72] : [37, -71], hb: wind > 0 ? [-14, -68] : [36, -66], lean: wind > 0 ? -0.2 : 0.34 };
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
	/** the taunt's smoke: a thin wisp off the ember, then a cloud breathed out at the end */
	type Puff = { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number };
	let puffs: Puff[] = [];
	function stepPuffs() {
		for (const f of st.f) {
			if (f.state !== 'taunt') continue;
			const fr = tauntFrame(f.t, f.tauntEnd ?? TAUNT_F);
			const at = (pt: [number, number]) => [f.x + pt[0] * 1.55 * f.facing, FLOOR_Y - f.y + pt[1] * 1.55] as const;
			if (fr.shown && f.t % 4 === 0) {
				const [x, y] = at(tauntEmber(fr));
				puffs.push({ x, y, vx: (Math.random() - 0.5) * 0.2, vy: -0.45 - Math.random() * 0.2, r: 2.2, t: 0, life: 34 });
			}
			if (fr.exhale > 0 && fr.exhale < 0.75) {
				const [x, y] = at(tauntMouth(fr));
				for (let n = 0; n < 2; n++)
					puffs.push({ x, y, vx: f.facing * (0.9 + Math.random() * 0.8), vy: -0.25 - Math.random() * 0.35, r: 5 + Math.random() * 3.5, t: 0, life: 44 + Math.floor(Math.random() * 18) });
			}
		}
		for (const p of puffs) {
			p.t++;
			p.x += p.vx;
			p.y += p.vy;
			p.vx *= 0.96;
			p.vy = p.vy * 0.98 - 0.006;
		}
		puffs = puffs.filter((p) => p.t < p.life);
		if (puffs.length > 140) puffs.splice(0, puffs.length - 140);
	}
	function stepFx() {
		stepPuffs();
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
				c.strokeStyle = f.counter ? '#ff9a3a' : '#ffe6c0';
				c.lineWidth = (f.big ? 4 : 2.5) * (1 - k) + 0.5;
				c.beginPath();
				c.ellipse(f.x, f.y, rad, rad * 0.62, 0, 0, Math.PI * 2);
				c.stroke();
			} else if (f.k === 'drop') {
				c.globalAlpha = (1 - k) * 0.9;
				c.strokeStyle = 'rgb(236,228,210)';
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
				g.addColorStop(1, `rgba(255,236,200,${0.75 * (1 - k)})`);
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
	/** camera flashes go off among the crowd (drawn behind the fighters): a warm white pop and a short star */
	function drawCams(c: CanvasRenderingContext2D) {
		c.save();
		c.globalCompositeOperation = 'screen';
		for (const f of fx) {
			if (f.k !== 'cam' || f.t < 0) continue;
			const a = 1 - f.t / f.life;
			const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16);
			g.addColorStop(0, `rgba(255,248,232,${a})`);
			g.addColorStop(0.3, `rgba(255,226,190,${a * 0.45})`);
			g.addColorStop(1, 'rgba(255,220,180,0)');
			c.fillStyle = g;
			c.fillRect(f.x - 16, f.y - 16, 32, 32);
			c.strokeStyle = `rgba(255,246,230,${a * 0.8})`;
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
	/** the burning barrel at the far left behind the ropes (low, so it never sits behind a fighter's head) */
	const CROWD = ['#262420', '#1e2220', '#2a241e', '#202224', '#141614', '#121412', '#16140f', '#121416'];
	const BARREL = { x: 22, foot: FLOOR_Y - 34, w: 22, h: 26 };
	/** where the barrel stands in the painted pit (measured on the picture) */
	const PAINT_BARREL = { x: 573, foot: 287, w: 52, h: 84 }; // measured on fight-arena.webp (1672×941 → 640×360)
	/** the letterbox bars, in stage units */
	const BAR = 14;

	function draw() {
		const c = ctx;
		if (!c || !canvas) return;
		const t = st.frame / FPS;
		const moving = !reduce && shake;
		c.setTransform(1, 0, 0, 1, 0, 0);
		const sc = Math.min(canvas.width / STAGE_W, canvas.height / STAGE_H);
		const ox = (canvas.width - STAGE_W * sc) / 2;
		const oy = (canvas.height - STAGE_H * sc) / 2;
		c.fillStyle = WF.bar;
		c.fillRect(0, 0, canvas.width, canvas.height);
		const sh = shake && !reduce ? st.shake : 0;
		c.setTransform(sc, 0, 0, sc, ox + (Math.random() - 0.5) * sh * sc, oy + (Math.random() - 0.5) * sh * sc);
		backdrop(c, t, sc, moving);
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
			if (f.state === 'taunt') {
				c.translate(f.x, FLOOR_Y - f.y);
				c.scale(1.55 * f.facing, 1.55);
				paintTauntHolk(c, tauntFrame(f.t, f.tauntEnd ?? TAUNT_F), t);
			}
			c.restore();
		}
		for (const p of puffs) paintPuff(c, p.x, p.y, p.r * (0.6 + (p.t / p.life) * 1.1), p.t / p.life);
		for (const s of st.sparks) spark(c, s);
		drawFx(c);
		c.setTransform(sc, 0, 0, sc, ox, oy);
		// the war-film finish over the arena (STILGUIDE §8), then the bars, then the HUD on top
		c.save();
		c.beginPath();
		c.rect(0, 0, STAGE_W, STAGE_H);
		c.clip();
		roomGrade(c, STAGE_W, STAGE_H);
		c.restore();
		roomGrain(c, canvas.width, canvas.height, moving);
		letterbox(c, STAGE_W, STAGE_H, BAR);
		hud(c, t);
		if (whiteT > 0 && !reduce) {
			c.setTransform(1, 0, 0, 1, 0, 0);
			c.fillStyle = `rgba(255,244,226,${whiteT * 0.55})`;
			c.fillRect(0, 0, canvas.width, canvas.height);
		}
	}

	/** the still part of the pit behind the crowd, baked once per canvas size: a brick warehouse at dusk, the sign, the barrel */
	function arenaBack(c: CanvasRenderingContext2D) {
		// back wall: old brick in the dark, warm from the left, teal on the right
		c.fillStyle = lg2(c, 0, 0, STAGE_W, 0, [[0, '#4a3a2c'], [0.45, '#2e2822'], [1, '#1a2224']]);
		c.fillRect(0, 0, STAGE_W, FLOOR_Y);
		c.fillStyle = lg2(c, 0, 0, 0, FLOOR_Y, [[0, 'rgba(8,8,6,0.55)'], [0.4, 'rgba(8,8,6,0.1)'], [1, 'rgba(8,8,6,0.35)']]);
		c.fillRect(0, 0, STAGE_W, FLOOR_Y);
		c.strokeStyle = 'rgba(8,6,4,0.35)';
		c.lineWidth = 1;
		for (let y = 24; y < FLOOR_Y - 50; y += 14) {
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(STAGE_W, y);
			c.stroke();
			for (let x = (y / 14) % 2 ? 0 : 18; x < STAGE_W; x += 36) {
				c.beginPath();
				c.moveTo(x, y);
				c.lineTo(x, y + 14);
				c.stroke();
			}
		}
		c.fillStyle = 'rgba(255,205,150,0.035)';
		for (let y = 25; y < FLOOR_Y - 50; y += 14) c.fillRect(0, y, STAGE_W * 0.5, 0.8);
		// high factory windows on the left: the dusk outside, a soft beam slanting down to the right
		for (const wx of [34, 104]) {
			c.fillStyle = '#16120e';
			c.fillRect(wx - 3, 22, 58, 52);
			const sky = lg2(c, 0, 25, 0, 71, [[0, WF.skyMid], [0.6, WF.skyLow], [1, WF.skyHorizon]]);
			c.fillStyle = sky;
			c.fillRect(wx, 25, 52, 46);
			c.fillStyle = WF.ruinNear;
			c.beginPath();
			c.moveTo(wx, 71);
			for (let i = 0; i <= 8; i++) c.lineTo(wx + i * 6.5, 60 + ((i * 37 + wx) % 9));
			c.lineTo(wx + 52, 71);
			c.closePath();
			c.fill();
			c.strokeStyle = '#16120e';
			c.lineWidth = 2;
			c.beginPath();
			for (const k of [1, 2, 3]) (c.moveTo(wx + k * 13, 25), c.lineTo(wx + k * 13, 71));
			c.moveTo(wx, 48);
			c.lineTo(wx + 52, 48);
			c.stroke();
			c.fillStyle = 'rgba(16,18,16,0.85)';
			c.fillRect(wx + 26, 25, 13, 23);
		}
		c.save();
		c.globalCompositeOperation = 'screen';
		c.filter = `blur(${Math.max(1, Math.round(8 * c.getTransform().a))}px)`;
		const beam = lg2(c, 40, 0, 420, 0, [[0, 'rgba(255,196,120,0.3)'], [1, 'rgba(255,180,110,0)']]);
		c.fillStyle = beam;
		c.beginPath();
		c.moveTo(30, 30);
		c.lineTo(160, 30);
		c.lineTo(470, FLOOR_Y);
		c.lineTo(170, FLOOR_Y);
		c.closePath();
		c.fill();
		c.filter = 'none';
		c.restore();
		// the sign: a steel plate on two chains, the words painted in the fire's colours, lit by a bulb above
		const sx = STAGE_W / 2, sy = 62;
		c.strokeStyle = '#1a1814';
		c.lineWidth = 1.4;
		c.beginPath();
		c.moveTo(sx - 120, 0);
		c.lineTo(sx - 110, sy - 34);
		c.moveTo(sx + 120, 0);
		c.lineTo(sx + 110, sy - 34);
		c.stroke();
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.roundRect(sx - 132, sy - 32, 268, 62, 4);
		c.fill();
		c.fillStyle = lg2(c, sx - 134, 0, sx + 134, 0, [[0, '#5a5446'], [0.5, '#3a3830'], [1, '#262c2c']]);
		c.beginPath();
		c.roundRect(sx - 134, sy - 34, 268, 62, 4);
		c.fill();
		c.strokeStyle = 'rgba(10,14,14,0.5)';
		c.lineWidth = 0.6;
		c.stroke();
		c.fillStyle = 'rgba(255,215,160,0.18)';
		c.fillRect(sx - 130, sy - 33.4, 260, 1);
		c.fillStyle = 'rgba(255,215,160,0.3)';
		for (const [bx, by] of [[sx - 128, sy - 28], [sx + 126, sy - 28], [sx - 128, sy + 22], [sx + 126, sy + 22]]) c.fillRect(bx, by, 2, 2);
		c.font = `800 30px ${WF_FONT}`;
		c.textAlign = 'center';
		c.textBaseline = 'alphabetic';
		c.fillStyle = 'rgba(10,6,4,0.55)';
		c.fillText('BRADDAH', sx + 1.5, sy + 6);
		const tg = lg2(c, 0, sy - 20, 0, sy + 4, [[0, WF.scoreTop], [0.5, WF.scoreMid], [1, WF.scoreBot]]);
		c.fillStyle = tg;
		c.shadowColor = 'rgba(255,90,26,0.6)';
		c.shadowBlur = 10 * c.getTransform().a;
		c.fillText('BRADDAH', sx, sy + 4);
		c.shadowBlur = 0;
		c.font = `700 11px ${WF_FONT}`;
		c.fillStyle = WF.hudText;
		c.fillText('NO GUNS · NO RULES · BEST OF ONE', sx, sy + 21);
		// the barrel (its fire burns every frame)
		const { x, foot, w, h } = BARREL;
		c.fillStyle = sideGrad(c, x - w / 2, x + w / 2, '#5a4430');
		c.beginPath();
		c.roundRect(x - w / 2, foot - h, w, h, 2);
		c.fill();
		c.fillStyle = 'rgba(16,10,6,0.6)';
		c.fillRect(x - w / 2, foot - h + 6, w, 1.6);
		c.fillRect(x - w / 2, foot - 7, w, 1.6);
		c.fillStyle = 'rgba(255,190,90,0.5)';
		c.fillRect(x - w / 2 + 1, foot - h, w - 2, 0.8);
	}
	/** the still part in front of the crowd: the lamps' light, the mat, the ropes */
	function arenaFront(c: CanvasRenderingContext2D, painted = false) {
		// two caged work lamps over the ring, their warm cones
		for (const [x, a] of [
			[170, 0.16],
			[470, -0.16]
		] as const) {
			c.save();
			c.translate(x, 0);
			c.rotate(a);
			c.globalCompositeOperation = 'screen';
			const cg = lg2(c, 0, 14, 0, FLOOR_Y + 30, [[0, 'rgba(255,214,150,0.26)'], [1, 'rgba(255,200,130,0)']]);
			c.fillStyle = cg;
			c.beginPath();
			c.moveTo(-9, 14);
			c.lineTo(9, 14);
			c.lineTo(86, FLOOR_Y + 30);
			c.lineTo(-86, FLOOR_Y + 30);
			c.closePath();
			c.fill();
			c.globalCompositeOperation = 'source-over';
			c.strokeStyle = '#141412';
			c.lineWidth = 1;
			c.beginPath();
			c.moveTo(0, -10);
			c.lineTo(0, 6);
			c.stroke();
			c.fillStyle = sideGrad(c, -10, 10, WF.steelDark);
			c.beginPath();
			c.moveTo(-10, 14);
			c.lineTo(10, 14);
			c.lineTo(5, 6);
			c.lineTo(-5, 6);
			c.closePath();
			c.fill();
			c.fillStyle = '#fff0c8';
			c.beginPath();
			c.ellipse(0, 14, 6, 1.6, 0, 0, Math.PI * 2);
			c.fill();
			c.restore();
		}
		// ring floor: a worn canvas mat, warm left → teal right, stains, the apron's hot edge (the painted pit has its own)
		if (!painted) {
		c.fillStyle = lg2(c, 0, FLOOR_Y - 4, STAGE_W, STAGE_H, [[0, '#5a4c3a'], [0.5, '#3a3228'], [1, '#1e2222']]);
		c.fillRect(0, FLOOR_Y - 4, STAGE_W, STAGE_H - FLOOR_Y + 4);
		c.strokeStyle = 'rgba(10,8,6,0.25)';
		c.lineWidth = 1;
		for (let i = -8; i <= 8; i++) {
			c.beginPath();
			c.moveTo(STAGE_W / 2 + i * 40, FLOOR_Y - 4);
			c.lineTo(STAGE_W / 2 + i * 90, STAGE_H);
			c.stroke();
		}
		for (const [px, py, pr] of [[180, 334, 18], [420, 346, 24], [300, 326, 12]] as const) {
			const sg = c.createRadialGradient(px, py, 0, px, py, pr);
			sg.addColorStop(0, 'rgba(60,16,10,0.25)');
			sg.addColorStop(1, 'rgba(60,16,10,0)');
			c.fillStyle = sg;
			c.fillRect(px - pr, py - pr, pr * 2, pr * 2);
		}
		hotEdge(c, 0, STAGE_W, FLOOR_Y - 4.5, 0.8);
		}
		// ropes: dark red, a warm highlight on top, steel posts at the ends
		for (const y of [FLOOR_Y - 70, FLOOR_Y - 40]) {
			c.strokeStyle = '#4a1a16';
			c.lineWidth = 2.6;
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(STAGE_W, y + 4);
			c.stroke();
			c.strokeStyle = 'rgba(255,170,110,0.35)';
			c.lineWidth = 0.8;
			c.beginPath();
			c.moveTo(0, y - 0.8);
			c.lineTo(STAGE_W * 0.6, y + 1.6);
			c.stroke();
		}
		for (const px of [6, STAGE_W - 6]) {
			c.fillStyle = sideGrad(c, px - 4, px + 4, WF.steel);
			c.fillRect(px - 4, FLOOR_Y - 80, 8, 76);
			c.fillStyle = 'rgba(255,196,60,0.5)';
			c.fillRect(px - 4, FLOOR_Y - 80, 8, 0.8);
		}
	}
	/** a gradient from stops (the arena's own little helper) */
	function lg2(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
		const g = c.createLinearGradient(x0, y0, x1, y1);
		for (const [o, col] of stops) g.addColorStop(o, col);
		return g;
	}

	function backdrop(c: CanvasRenderingContext2D, t: number, sc: number, moving: boolean) {
		const key = Math.round(sc * 100);
		// the GPT-painted pit (2026-12-02 omgång 2, ritningar/till-designer/36-omgang2); the drawing is the fallback
		const painted = drawBackdrop(c, 'fight-arena', STAGE_W, STAGE_H);
		if (!painted) {
			const back = baked(`brawl-back-${key}`, STAGE_W, STAGE_H, sc, arenaBack);
			if (back) c.drawImage(back, 0, 0, STAGE_W, STAGE_H);
			else arenaBack(c);
		}
		const tt = moving ? t : 0;
		// the barrel's fire + its light, a few sparks
		const { x, foot, h } = painted ? PAINT_BARREL : BARREL;
		fireGlow(c, x, foot - h - 6, 80, 0.32 + 0.05 * Math.sin(tt * 11));
		flame(c, x, foot - h + 1, painted ? 30 : 19, painted ? 22 : 16, tt, 5); // the painted drum is wider
		sparks(c, x - 14, foot - h - 70, 40, 66, t, 7, 4, moving);
		// crowd: dark figures behind the ropes, a warm rim on the side facing the windows (one path per colour, one
		// stroke per row for the rims with a gradient that fades from the warm left to the cool right)
		const cheer = st.stop > 0 || st.phase === 'ko' ? 1 : Math.max(0.35, hype);
		const bodies = CROWD.map(() => new Path2D());
		const fists = new Path2D();
		const rims = [new Path2D(), new Path2D()];
		for (const p of crowd) {
			const by = FLOOR_Y - 44 - p.row * 12 + (moving ? Math.sin(t * (4 + cheer * 6) + p.ph) * 3 * cheer : 0);
			const hy = by - p.h * 0.6;
			const path = bodies[(p.row ? 4 : 0) + (Math.floor(p.ph * 0.66) % 4)];
			path.moveTo(p.x + 7, hy);
			path.arc(p.x, hy, 7, 0, Math.PI * 2);
			path.roundRect(p.x - 10, hy + 6, 20, p.h, 6);
			if (p.fist) {
				fists.moveTo(p.x + 7, by - p.h * 0.4);
				fists.lineTo(p.x + 12, by - p.h * 0.9 - (moving ? Math.sin(t * 8 + p.ph) * 4 * cheer : 0));
			}
			const rim = rims[p.row];
			rim.moveTo(p.x + Math.cos(Math.PI * 0.75) * 6.3, hy + Math.sin(Math.PI * 0.75) * 6.3);
			rim.arc(p.x, hy, 6.3, Math.PI * 0.75, Math.PI * 1.45);
			rim.moveTo(p.x - 9.4, hy + 11);
			rim.lineTo(p.x - 9.4, hy + 6 + p.h * 0.5);
		}
		// the back row first, then the front row over it
		for (const row of [1, 0]) {
			for (let k = 0; k < 4; k++) {
				c.fillStyle = CROWD[row * 4 + k];
				c.fill(bodies[row * 4 + k]);
			}
		}
		c.lineCap = 'round';
		c.lineWidth = 4;
		c.strokeStyle = CROWD[0];
		c.stroke(fists);
		c.lineWidth = 1.4;
		for (const row of [1, 0]) {
			c.strokeStyle = memoGrad(c, `brawl-rim-${row}`, () => {
				const g = c.createLinearGradient(0, 0, STAGE_W, 0);
				g.addColorStop(0, `rgba(255,170,90,${row ? 0.45 : 0.75})`);
				g.addColorStop(1, `rgba(255,170,90,${row ? 0.1 : 0.16})`);
				return g;
			});
			c.stroke(rims[row]);
		}
		drawCams(c);
		const front = baked(`brawl-front-${key}${painted ? '-p' : ''}`, STAGE_W, STAGE_H, sc, (b) => arenaFront(b, painted));
		if (front) c.drawImage(front, 0, 0, STAGE_W, STAGE_H);
		else arenaFront(c, painted);
		// dust in the beam
		dust(c, 120, 60, 320, 220, t, 14, 7, moving);
	}

	function spark(c: CanvasRenderingContext2D, s: Spark) {
		const k = s.t / 18;
		const big = s.kind === 'heavy' || s.kind === 'counter';
		c.save();
		c.globalCompositeOperation = 'screen';
		c.globalAlpha = 1 - k;
		if (s.kind === 'block') {
			// a blocked hit: a cool steel ring (the guard took it)
			c.strokeStyle = '#a8d8dc';
			c.lineWidth = 3;
			c.beginPath();
			c.arc(s.x, s.y, 6 + k * 22, 0, Math.PI * 2);
			c.stroke();
		} else {
			const n = big ? 10 : 7;
			c.strokeStyle = s.kind === 'counter' ? WF.fire2 : WF.fire3;
			c.lineWidth = big ? 2.6 : 1.8;
			c.lineCap = 'round';
			for (let i = 0; i < n; i++) {
				const a = (i / n) * Math.PI * 2 + s.x;
				const r1 = 4 + k * 10;
				const r2 = (big ? 26 : 16) * (0.6 + k);
				c.beginPath();
				c.moveTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
				c.lineTo(s.x + Math.cos(a) * r2, s.y + Math.sin(a) * r2);
				c.stroke();
			}
			const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, (big ? 12 : 8) * (1 - k * 0.5));
			g.addColorStop(0, 'rgba(255,246,208,0.95)');
			g.addColorStop(0.45, s.kind === 'counter' ? 'rgba(255,120,30,0.7)' : 'rgba(255,200,80,0.6)');
			g.addColorStop(1, 'rgba(255,90,20,0)');
			c.fillStyle = g;
			c.fillRect(s.x - 14, s.y - 14, 28, 28);
			c.globalAlpha = 1;
			sparkBurst(c, s.x, s.y, k, big ? 9 : 5, big ? 34 : 22, s.x, 2);
		}
		c.restore();
	}

	function bar(c: CanvasRenderingContext2D, f: FFighter, left: boolean, label: string, t: number) {
		const w = 240;
		const x = left ? 18 : STAGE_W - 18 - w;
		const y = 16;
		const hp = f.hp / f.maxHp;
		const tr = f.trail / f.maxHp;
		// a slanted plate, the red trail, then the health in red → orange (amber → hot when low), the thin yellow edge
		const sl = 8;
		const path = (xx: number, ww: number) => {
			c.beginPath();
			if (left) {
				c.moveTo(xx + sl, y);
				c.lineTo(xx + ww, y);
				c.lineTo(xx + ww - sl, y + 14);
				c.lineTo(xx, y + 14);
			} else {
				c.moveTo(xx, y);
				c.lineTo(xx + ww - sl, y);
				c.lineTo(xx + ww, y + 14);
				c.lineTo(xx + sl, y + 14);
			}
			c.closePath();
		};
		c.fillStyle = 'rgba(0,0,0,0.55)';
		path(x - 3, w + 6);
		c.fill();
		c.save();
		path(x, w);
		c.clip();
		c.fillStyle = 'rgba(255,255,255,0.06)';
		c.fillRect(x, y, w, 14);
		const fill = (k: number, col: string | CanvasGradient) => {
			c.fillStyle = col;
			const ww = w * k;
			// like the genre: each bar stays anchored at the screen edge and drains towards the middle
			c.fillRect(left ? x : x + w - ww, y, ww, 14);
		};
		fill(tr, '#8a1a10');
		const low = hp <= 0.3;
		const hg = c.createLinearGradient(left ? x : x + w, 0, left ? x + w : x, 0);
		hg.addColorStop(0, low ? WF.red : '#e8401a');
		hg.addColorStop(1, low ? WF.redHot : WF.fire3);
		fill(hp, hg);
		c.fillStyle = 'rgba(255,240,200,0.3)';
		c.fillRect(left ? x : x + w - w * hp, y + 1.5, w * hp, 2.5);
		c.restore();
		path(x, w);
		c.strokeStyle = 'rgba(255,196,60,0.85)';
		c.lineWidth = 1;
		c.stroke();
		c.font = `800 13px ${WF_FONT}`;
		c.textAlign = left ? 'left' : 'right';
		c.fillStyle = 'rgba(0,0,0,0.6)';
		c.fillText(label.toUpperCase(), (left ? x : x + w) + 1, y + 33);
		c.fillStyle = WF.hudText;
		c.fillText(label.toUpperCase(), left ? x : x + w, y + 32);
		if (f.rage && !f.rageUsed) {
			// Holk Rage keeps its own green
			c.fillStyle = `rgba(141,255,74,${0.6 + Math.sin(t * 10) * 0.4})`;
			c.font = `800 11px ${WF_FONT}`;
			c.fillText(T.rage, left ? x + 10 : x + w - 10, y + 11.5);
		}
		// best-of-one: one round light, lit for the winner
		c.beginPath();
		c.arc(left ? x + w - 6 : x + 6, y + 27, 5, 0, Math.PI * 2);
		const won = st.winner !== null && (st.winner === 0) === left && st.phase !== 'fight';
		c.fillStyle = won ? WF.gold : 'rgba(216,210,196,0.16)';
		c.fill();
		if (won) {
			c.strokeStyle = 'rgba(255,196,60,0.9)';
			c.lineWidth = 0.8;
			c.stroke();
		}
	}

	/** big outlined words: a soft dark edge, then the fill (a gradient or a colour) */
	function inked(c: CanvasRenderingContext2D, s: string, x: number, y: number, fill: string | CanvasGradient, lw: number) {
		c.lineJoin = 'round';
		c.strokeStyle = 'rgba(12,8,6,0.85)';
		c.lineWidth = lw;
		c.strokeText(s, x, y);
		c.fillStyle = fill;
		c.fillText(s, x, y);
	}

	function hud(c: CanvasRenderingContext2D, t: number) {
		bar(c, st.f[0], true, name, t);
		bar(c, st.f[1], false, foeTag, t);
		// clock: a gunmetal plate, the seconds in the fire gradient (red-hot when it's running out)
		const secs = Math.ceil(st.timer / FPS);
		const endless = !Number.isFinite(st.timer);
		const hurry = !endless && secs <= 10;
		c.fillStyle = 'rgba(0,0,0,0.4)';
		c.beginPath();
		c.roundRect(STAGE_W / 2 - 24, 9.5, 48, 34, 6);
		c.fill();
		c.fillStyle = lg2(c, 0, 8, 0, 42, [[0, '#3e392c'], [0.5, '#1f1e19'], [1, '#121310']]);
		c.beginPath();
		c.roundRect(STAGE_W / 2 - 24, 8, 48, 34, 6);
		c.fill();
		c.strokeStyle = hurry ? 'rgba(255,74,40,0.95)' : 'rgba(255,196,60,0.75)';
		c.lineWidth = 1;
		c.stroke();
		c.fillStyle = 'rgba(255,220,170,0.12)';
		c.fillRect(STAGE_W / 2 - 19, 9.2, 38, 1);
		c.textAlign = 'center';
		c.textBaseline = 'alphabetic';
		if (hurry) {
			c.font = `800 24px ${WF_FONT}`;
			c.fillStyle = '#ff6a3a';
			c.fillText(String(Math.max(0, secs)), STAGE_W / 2, 34);
		} else fireText(c, endless ? '∞' : String(Math.max(0, secs)), STAGE_W / 2, 34, 24, 'center');
		const pr = st.practice;
		if (pr) {
			c.font = `800 10px ${WF_FONT}`;
			c.fillStyle = '#9fd4d8';
			const pd = practiceDiff(pr.dummy);
			c.fillText(pd ? T.practice.sparTitle(T.practice.diff[pd]) : T.practice.title, STAGE_W / 2, 118);
			c.font = `800 11px ${WF_FONT}`;
			const l1 = T.practice.last(pr.lastHits, pr.lastDmg);
			const l2 = T.practice.best(pr.bestHits, pr.bestDmg);
			inked(c, l1, STAGE_W / 2, 133, WF.hudText, 3);
			inked(c, l2, STAGE_W / 2, 147, WF.scoreMid, 3);
		}
		// callouts by the attacker's side
		for (const co of st.callouts) {
			const a = co.t < 50 ? 1 : 1 - (co.t - 50) / 20;
			const x = co.side === 0 ? 30 : co.side === 1 ? STAGE_W - 30 : STAGE_W / 2;
			const y = 92 + (co.tone === 'combo' ? 0 : co.tone === 'counter' ? 24 : 48);
			const size = co.tone === 'combo' ? 22 : 16;
			c.save();
			c.globalAlpha = Math.max(0, a);
			c.textAlign = co.side === 0 ? 'left' : co.side === 1 ? 'right' : 'center';
			c.font = `800 ${size}px ${WF_FONT}`;
			let fillC: string | CanvasGradient = WF.hudText;
			if (co.tone === 'combo') {
				const g = c.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.1);
				g.addColorStop(0, WF.scoreTop);
				g.addColorStop(0.5, WF.scoreMid);
				g.addColorStop(1, WF.scoreBot);
				fillC = g;
			} else if (co.tone === 'counter') fillC = WF.fire2;
			else if (co.tone === 'rage') fillC = '#8dff4a';
			inked(c, co.text, x, y, fillC, 4);
			if (co.sub) {
				c.font = `700 11px ${WF_FONT}`;
				inked(c, co.sub, x, y + 14, WF.hudText, 3);
			}
			c.restore();
		}
		// big centre words
		let big = '';
		let small = '';
		if (st.phase === 'intro') {
			if (st.phaseT < 60) {
				big = T.round;
				small = `${name} ${T.vs} ${foeTag}`;
			} else big = T.fight;
		} else if (st.phase === 'ko' || st.phase === 'over') {
			big = st.timeUp ? T.time : T.ko;
			if (st.phaseT > 70 || st.phase === 'over') {
				big = st.winner === 0 ? (st.perfect ? T.perfect : T.youWin) : T.youLose;
			} else if (st.finisher !== null && st.finisher !== undefined) big = T.guide.finisher;
		}
		// the finisher window: your style's keys, lit as you press them, and how long is left
		const fin = st.fin;
		if (st.phase === 'ko' && fin && fin.by === null && fin.t <= FIN_WINDOW && st.winner === 0) {
			const labels = sty.finisher.keys.map((k) => cap(k).t);
			c.save();
			c.textAlign = 'center';
			c.font = `800 13px ${WF_FONT}`;
			inked(c, T.guide.finish, STAGE_W / 2, 208, '#8dff4a', 4);
			c.font = `800 17px ${WF_FONT}`;
			const ws = labels.map((l) => c.measureText(l).width + 18);
			let x = STAGE_W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
			labels.forEach((l, i) => {
				inked(c, l, x + ws[i] / 2, 230, i < fin.prog ? '#8dff4a' : WF.hudText, 4);
				x += ws[i];
			});
			const left = 1 - fin.t / FIN_WINDOW;
			c.fillStyle = 'rgba(0,0,0,0.55)';
			c.fillRect(STAGE_W / 2 - 61, 237, 122, 5);
			c.fillStyle = '#8dff4a';
			c.fillRect(STAGE_W / 2 - 60, 238, 120 * left, 3);
			c.restore();
		}
		if (big) {
			const pop = st.phase === 'intro' ? Math.min(1, ((st.phaseT % 60) + 1) / 8) : 1;
			c.save();
			c.textAlign = 'center';
			c.translate(STAGE_W / 2, 172);
			c.scale(2 - pop, 2 - pop);
			c.font = `800 54px ${WF_FONT}`;
			const lose = big === T.youLose;
			const g = c.createLinearGradient(0, -40, 0, 6);
			g.addColorStop(0, lose ? '#ffe0c8' : WF.scoreTop);
			g.addColorStop(0.5, lose ? '#ff6a3a' : WF.scoreMid);
			g.addColorStop(1, lose ? '#9a140c' : WF.scoreBot);
			c.shadowColor = lose ? 'rgba(255,40,20,0.55)' : 'rgba(255,90,26,0.6)';
			c.shadowBlur = 18;
			inked(c, big, 0, 0, g, 7);
			c.shadowBlur = 0;
			if (small) {
				c.font = `700 16px ${WF_FONT}`;
				inked(c, small, 0, 30, WF.hudText, 4);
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
		sfx.preloadGroups('brawl');
		wrap?.focus();
		raf = requestAnimationFrame(frame);
		// for the check scripts (read only)
		(window as unknown as { __brawl: FightState }).__brawl = st;
		(window as unknown as { __brawlSfx: MayhemSound }).__brawlSfx = sfx;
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
			{#each rows[t] as row (row.k + row.t)}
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
	aria-label={T.label(foeTag, atkL)}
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
					<button type="button" class="mf-b sm sp" aria-label={T.touch.ph} {...hold('ph')}>PP</button>
					<button type="button" class="mf-b sm sp" aria-label={T.touch.kx} {...hold('kx')}>KK</button>
					<button type="button" class="mf-b sm sp" class:rage={rageReady} aria-label={rageReady ? T.touch.rage : T.touch.hx} {...hold('hx')}>{rageReady ? 'RAGE' : 'HH'}</button>
					<button type="button" class="mf-b sm" aria-label={T.touch.throw} {...hold('throw')}>THROW</button>
					<button type="button" class="mf-b sm taunt" aria-label={T.touch.t} {...hold('t')}>TAUNT</button>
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
				<button type="button" class="mf-pb" onclick={nextDummy} aria-label={T.practice.dummyLabel(T.practice.modes[dummyMode])}>{practiceDiff(dummyMode) ? '🥊' : '🎯'} {T.practice.short[dummyMode]}</button>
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
					<p class="mf-kick">{T.vs}&nbsp;{foeTag}</p>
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
				<p class="mf-legend"><b>{T.guide.style(sty.name)}</b> · {sty.blurb}</p>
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
	/* the war-film skin (ritningar/art-style/STILGUIDE.md §7): war-green buttons with a thin yellow glow edge, amber for
	   the main one, dark warm panels with a lit top edge, Bahnschrift */
	.mf {
		--mf-font: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif;
		--mf-edge: rgb(255 196 60 / 0.75);
		--mf-glow: rgb(255 120 24 / 0.35);
		--mf-text: #f0e4c6;
		position: absolute;
		inset: 0;
		z-index: 30;
		background: #050606;
		font-family: var(--mf-font);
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
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(42 40 32 / 0.8), rgb(14 15 12 / 0.8));
		box-shadow: inset 0 1px 0 rgb(255 220 170 / 0.1);
		color: #d8d2c4;
		font: 600 11px var(--mf-font);
		pointer-events: none;
	}
	.mf-keys b {
		color: #ffc43c;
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
		border-radius: 8px;
		background: linear-gradient(180deg, rgb(83 86 63 / 0.8), rgb(42 44 34 / 0.85));
		border: 1px solid rgb(255 196 60 / 0.5);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.18),
			0 2px 6px rgb(0 0 0 / 0.5);
		color: var(--mf-text);
		font: 800 15px var(--mf-font);
		touch-action: none;
	}
	.mf-b:active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45);
	}
	.mf-b.atk {
		border-radius: 50%;
		width: 48px;
		height: 48px;
		font-size: 17px;
	}
	.mf-b.p {
		border-color: #ffc43c;
		color: #ffd27a;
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
		display: grid;
		grid-template-columns: repeat(2, auto);
		align-content: end;
		gap: 5px;
	}
	.mf-b.sp {
		border-color: #ff8a2a;
		color: #ffb36b;
	}
	/* a phone held upright: no room beside the attack buttons, so the small ones sit in a row above the arrows */
	@media (max-width: 520px) {
		.mf-extra {
			position: absolute;
			left: 6px;
			bottom: 55px;
			grid-template-columns: repeat(5, 44px);
		}
		.mf-b.sm {
			padding: 0;
			font-size: 9px;
		}
	}
	.mf-b.sm {
		padding: 0 8px;
		font-size: 10px;
		letter-spacing: 0.04em;
	}
	.mf-b.taunt {
		border-color: #9fe8b0;
		color: #9fe8b0;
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
		border-radius: 8px;
		background: linear-gradient(180deg, rgb(83 86 63 / 0.75), rgb(42 44 34 / 0.8));
		border: 1px solid rgb(255 196 60 / 0.45);
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.16);
		color: var(--mf-text);
		font-size: 13px;
		cursor: pointer;
	}
	.mf-pause:hover,
	.mf-pause:focus-visible {
		border-color: var(--mf-edge);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 0 12px var(--mf-glow);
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
		border-radius: 4px;
		background: linear-gradient(180deg, #5a5d44, #2a2c22);
		border: 1px solid var(--mf-edge);
		color: var(--mf-text);
		font: 800 13px var(--mf-font);
		letter-spacing: 0.1em;
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 2px 8px rgb(0 0 0 / 0.55),
			0 0 12px var(--mf-glow);
		cursor: pointer;
		transition:
			background 0.15s,
			box-shadow 0.15s,
			transform 0.1s;
	}
	.mf-moves:active,
	.mf-gear:active,
	.mf-pb:active {
		transform: translateY(2px);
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
		border-radius: 4px;
		border: 1px solid rgb(255 196 60 / 0.55);
		background: linear-gradient(180deg, #4e5140, #24261e);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.18),
			0 2px 6px rgb(0 0 0 / 0.5);
		color: var(--mf-text);
		font: 800 13px var(--mf-font);
		cursor: pointer;
	}
	.mf-pb:hover {
		background: linear-gradient(180deg, #5e624c, #2e3026);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.22),
			0 0 12px var(--mf-glow);
	}
	.mf-pb.leave {
		border-color: rgb(255 130 80 / 0.65);
		color: #ffd8c4;
	}
	.mf-pb:focus-visible {
		outline: 2px solid #ffc43c;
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
		background: linear-gradient(180deg, #5a5d44, #2a2c22);
		border: 1px solid var(--mf-edge);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 2px 8px rgb(0 0 0 / 0.55);
		color: var(--mf-text);
		cursor: pointer;
	}
	.mf-gear svg {
		width: 22px;
		height: 22px;
		fill: currentColor;
	}
	.mf-gear:hover,
	.mf-gear:focus-visible {
		background: linear-gradient(180deg, #6a6e52, #34372a);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.25),
			0 0 14px rgb(255 120 24 / 0.5);
	}
	.mf-set {
		color: var(--mf-text);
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
		color: #c8bfae;
		font-size: 11.5px;
		text-align: center;
	}
	.mf-moves:hover,
	.mf-moves:focus-visible {
		background: linear-gradient(180deg, #6a6e52, #34372a);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.25),
			0 2px 8px rgb(0 0 0 / 0.55),
			0 0 18px rgb(255 120 24 / 0.55);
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
			radial-gradient(60% 60% at 50% 45%, rgb(10 8 6 / 0.3), rgb(5 6 6 / 0.85)),
			rgb(14 22 24 / 0.45);
		backdrop-filter: blur(5px) saturate(0.7);
		-webkit-backdrop-filter: blur(5px) saturate(0.7);
		color: var(--mf-text);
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
		border-radius: 6px;
		background:
			radial-gradient(90% 140px at 20% 0%, rgb(255 150 60 / 0.12), transparent),
			linear-gradient(90deg, rgb(255 190 120 / 0.04), transparent 50%, rgb(29 58 66 / 0.18)),
			linear-gradient(180deg, #2c2a22, #16170f 60%, #101210);
		border: 1px solid rgb(255 196 60 / 0.5);
		box-shadow:
			inset 0 1px 0 rgb(255 220 170 / 0.14),
			0 0 0 1px rgb(0 0 0 / 0.6),
			0 30px 60px -20px rgb(0 0 0 / 0.9),
			0 0 34px -10px rgb(255 120 24 / 0.4);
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
		color: #ffb46a;
		font: 700 12px var(--mf-font);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.mf-cover-t {
		margin: 0;
		font: 800 26px var(--mf-font);
		letter-spacing: 0.06em;
		text-align: center;
		/* the score's fire gradient, top to bottom, with a soft orange glow */
		background: linear-gradient(180deg, #fff0a0, #ffb43a 55%, #ff4418);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 2px 0 rgb(0 0 0 / 0.5)) drop-shadow(0 0 10px rgb(255 90 26 / 0.45));
	}
	.mf-sub {
		margin: 0;
		max-width: 52ch;
		text-align: center;
		color: #ddd4c2;
		font-size: 13px;
	}
	/* the tabs: a sunken rail, the open one a raised pink pill */
	.mf-tabs {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.45), rgb(0 0 0 / 0.28));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.mf-tab {
		min-height: 44px;
		padding: 0 15px;
		border-radius: 4px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(216 210 196 / 0.72);
		font: 700 13px var(--mf-font);
		letter-spacing: 0.04em;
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
		border-color: #ffc46a;
		background: linear-gradient(180deg, #f0b860, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 12px -2px rgb(255 120 24 / 0.6);
		color: #1e1206;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.35);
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
		border-radius: 4px;
		background: linear-gradient(180deg, rgb(255 230 180 / 0.055), rgb(255 230 180 / 0.018));
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.06);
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
		border-radius: 4px;
		background: linear-gradient(180deg, #403e33, #24231d);
		border: 1px solid rgb(216 210 196 / 0.32);
		border-bottom-width: 3px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 2px 3px rgb(0 0 0 / 0.5);
		color: var(--mf-text);
		font: 800 12px var(--mf-font);
		white-space: nowrap;
	}
	kbd[data-k='p'] {
		color: #ffd27a;
		border-color: #ffc43c;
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
		color: #ffb43a;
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
		color: var(--mf-text);
	}
	.mf-what small {
		color: #b8ae9c;
		font-size: 12px;
	}
	.mf-tips li {
		padding: 7px 10px 7px 26px;
		position: relative;
		border-radius: 4px;
		background: linear-gradient(180deg, rgb(255 230 180 / 0.055), rgb(255 230 180 / 0.018));
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.06);
		font-size: 13px;
		line-height: 1.35;
	}
	.mf-tips li::before {
		content: '◆';
		position: absolute;
		left: 9px;
		color: #ff8a1a;
		font-size: 10px;
		top: 9px;
	}
	.mf-later {
		margin: 0;
		color: #a89e8c;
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
		border-radius: 4px;
		border: 1px solid #ffc46a;
		background: linear-gradient(180deg, #f0b860, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 3px 0 #5a3410,
			0 8px 20px -6px rgb(255 140 40 / 0.5);
		color: #1e1206;
		font: 800 14px var(--mf-font);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.mf-btn:hover {
		transform: translateY(-1px);
	}
	.mf-btn:focus-visible {
		outline: 2px solid #ffc43c;
		outline-offset: 2px;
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
		border-color: var(--mf-edge);
		background: linear-gradient(180deg, #53563f, #2a2c22);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 12px var(--mf-glow);
		color: var(--mf-text);
	}
	.mf-btn.ghost:hover {
		border-color: #ffc43c;
		background: linear-gradient(180deg, #64684c, #34372a);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.25),
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 18px rgb(255 120 24 / 0.55);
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
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(42 40 32 / 0.55), rgb(16 17 14 / 0.38));
		border: 1px solid rgb(255 196 60 / 0.25);
		box-shadow:
			inset 0 1px 0 rgb(255 220 170 / 0.1),
			0 10px 24px -12px rgb(0 0 0 / 0.8);
		backdrop-filter: blur(2px);
		-webkit-backdrop-filter: blur(2px);
		color: var(--mf-text);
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
		border-radius: 5px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.42), rgb(0 0 0 / 0.24));
		box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.45);
		overflow-x: auto;
		scrollbar-width: none;
	}
	.mf-pin-tabs button,
	.mf-pin-x {
		min-height: 44px;
		border-radius: 4px;
		border: 1px solid transparent;
		background: transparent;
		color: rgb(216 210 196 / 0.75);
		font: 700 11.5px var(--mf-font);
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
		border-color: #ffc46a;
		background: linear-gradient(180deg, #f0b860, #e2a24c 45%, #a85f1e);
		box-shadow: inset 0 1px 0 rgb(255 240 200 / 0.45);
		color: #1e1206;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.3);
	}
	.mf-pin-x {
		flex: none;
		width: 44px;
		background: linear-gradient(180deg, #4e5140, #24261e);
		border-color: rgb(255 196 60 / 0.45);
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.15);
		color: var(--mf-text);
		font-size: 14px;
	}
	.mf-pin-x:hover {
		border-color: #ffc43c;
		color: #ffe0b0;
	}
	.mf-pin-tabs button:focus-visible,
	.mf-pin-x:focus-visible {
		outline: 2px solid #ffc43c;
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
