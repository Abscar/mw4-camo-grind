<script lang="ts">
	import MadIcon from './MadIcon.svelte';
	/**
	 * Madness Knockout's screen (knockout.ts has the rules; 2026-12-02, the user: "bygg ett 'super smash' type spel
	 * inuti Abscars Madness"): our own platform fight on a floating helipad. You + up to three squad mates run by
	 * bots, percent plates along the bottom, a camera that keeps everyone in view, 3 · 2 · 1 · GO, the final table.
	 * Art: the sky and the platforms are GPT pictures (ritningar/till-designer/30-knockout), the fighters are the
	 * game's own painted figures (painter.ts) in the brawl's poses; the covers and buttons wear the brawl's war-film skin.
	 * Sounds: only the brawl's existing ones.
	 */
	import { onDestroy, onMount, untrack } from 'svelte';
	import { KNOCK_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { BODY_H, FPS, KMOVES, KnockBot, NO_KIN, SHIELD_MAX, inPlay, knockStep, newKnockout, standings, type KEvent, type KFighter, type KIn, type KPose, type KnockSettings, type KnockState } from '#lib/mayhem/knockout.ts';
	import { rng } from '#lib/mayhem/engine.ts';
	import { keyLabel, type BrawlSettings, type Keys } from '#lib/mayhem/controls.ts';
	import { KNOCK_PAD, PadReader, menuStep } from '#lib/mayhem/gamepad.ts';
	import { LOOKS, contactShadow, paintFigure, type Look, type Pose } from '#lib/mayhem/painter.ts';
	import { paintTauntHolk, tauntFrame } from '#lib/mayhem/tauntArt.ts';
	import { myLook as ownLook } from '#lib/mayhem/myLook.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';
	import { WF, WF_FONT, fireGlow } from '#lib/mayhem/warfilm.ts';
	import { fireText, roomGrade, roomGrain, sparkBurst } from '#lib/mayhem/roomFx.ts';
	import backUrl from '#lib/assets/mayhem/knockout/back.webp';
	import mainUrl from '#lib/assets/mayhem/knockout/main.webp';
	import platUrl from '#lib/assets/mayhem/knockout/plat.webp';

	interface Props {
		op: string;
		/** callsigns by operator id: the pool the rivals are drawn from */
		names: Record<string, string>;
		keys: Keys;
		atk: BrawlSettings['atk'];
		sfx: MayhemSound;
		touchy: boolean;
		shake: boolean;
		setup: KnockSettings;
		/** the match is over: save it, and say what it paid */
		onresult: (place: number, kos: number) => { pay: number };
		onclose: () => void;
	}
	let { op, names, keys, atk, sfx, touchy, shake, setup, onresult, onclose }: Props = $props();

	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const cfg = untrack(() => ({ ...setup, op }));
	/** where the pictures' flat tops and ends are (px in the cut pictures), so the art sits on the rules' platforms */
	const MAIN_ART = { w: 1624, h: 321, left: 36, right: 1591, top: 84 };
	const PLAT_ART = { w: 503, h: 252, left: 12, right: 492, top: 193 };
	/** the top of the platform picture is only chain: repeated upward so the platforms hang from the sky */
	const CHAIN_H = 120;
	const COLORS = ['#ffc43c', '#4ac8ff', '#ff6a4a', '#b98aff'];
	const SCALE = 0.82;
	const VW = 960;
	const VH = 540;

	// ---------- a match ----------
	let st: KnockState = newKnockout({ ...cfg, practice: cfg.diff === 'dummy' });
	let bots: (KnockBot | null)[] = [];
	let looks: Look[] = [];
	let who: string[] = [];
	function boot() {
		st = newKnockout({ ...cfg, practice: cfg.diff === 'dummy' });
		const pool = Object.keys(names).filter((o) => o !== cfg.op && LOOKS[o]);
		for (let i = pool.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[pool[i], pool[j]] = [pool[j], pool[i]];
		}
		const ids = [cfg.op, ...pool.slice(0, st.f.length - 1)];
		who = ids.map((o, i) => (i === 0 ? T.you : (names[o] ?? o)));
		looks = ids.map((o, i) => (i === 0 ? ownLook(o) : (LOOKS[o] ?? LOOKS.random)));
		const r = rng(Date.now() & 0xffff);
		bots = st.f.map((_, i) => (i === 0 ? null : new KnockBot(cfg.diff, r)));
		fx = [];
		cam = { x: 0, y: -110, z: 0.9 };
		result = null;
		ended = false;
		big = { text: '', t: 0 };
		syncHud(true);
		(window as unknown as { __knock: KnockState }).__knock = st;
	}

	const you: KIn = { ...NO_KIN };
	const tapped: Partial<KIn> = {};
	let wrap: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let ctx: CanvasRenderingContext2D | null = null;
	let cover = $state<'first' | 'pause' | null>(null);
	const paused = $derived(cover !== null);
	type Tab = 'basics' | 'attacks' | 'defence' | 'tips';
	const TABS: Tab[] = ['basics', 'attacks', 'defence', 'tips'];
	let tab = $state<Tab>('basics');
	const SEEN = 'mw4-camo-grind:knock-guide';
	let ended = false;
	let live = $state('');
	interface Row {
		name: string;
		color: string;
		place: number;
		kos: number;
		falls: number;
		dmg: number;
		you: boolean;
	}
	let result = $state<{ place: number; pay: number; rows: Row[] } | null>(null);
	interface Plate {
		name: string;
		color: string;
		pct: number;
		stocks: number;
		out: boolean;
		hot: boolean;
	}
	let hud = $state<Plate[]>([]);
	let hudKey = '';
	function syncHud(force = false) {
		const key = st.f.map((f) => `${Math.floor(f.percent)}:${f.stocks}:${f.flash > 0 ? 1 : 0}`).join('|');
		if (!force && key === hudKey) return;
		hudKey = key;
		hud = st.f.map((f, i) => ({ name: who[i], color: COLORS[i], pct: Math.floor(f.percent), stocks: f.stocks, out: f.stocks <= 0, hot: f.flash > 0 }));
	}
	const pctCol = (p: number) => (p < 40 ? '#fff0dc' : p < 80 ? '#ffd27a' : p < 120 ? '#ff8a2a' : '#ff3b2f');

	// ---------- keys ----------
	const dir = (a: 'left' | 'right' | 'jump' | 'down') => keys[a].filter(Boolean);
	const keyOf = $derived.by(() => {
		const m = new Map<string, keyof KIn>();
		// dash: either Shift (set first, so a key you bound to something else keeps its job); two taps of a direction work too
		m.set('ShiftLeft', 'd');
		m.set('ShiftRight', 'd');
		for (const k of [...dir('left'), 'ArrowLeft']) m.set(k, 'left');
		for (const k of [...dir('right'), 'ArrowRight']) m.set(k, 'right');
		for (const k of [...dir('jump'), 'ArrowUp']) m.set(k, 'up');
		for (const k of [...dir('down'), 'ArrowDown']) m.set(k, 'down');
		// the brawl's four attack keys, in the same places: light punch = attack, heavy punch = smash, light kick =
		// special, heavy kick = shield (number pad 4 5 / 1 2 too)
		for (const k of [atk.p, 'Numpad4']) if (k) m.set(k, 'a');
		for (const k of [atk.h, 'Numpad5']) if (k) m.set(k, 'b');
		for (const k of [atk.k, 'Numpad1']) if (k) m.set(k, 's');
		for (const k of [atk.x, 'Numpad2']) if (k) m.set(k, 'g');
		if (atk.t) m.set(atk.t, 't');
		return m;
	});
	/** a controller has been used: the key caps show its buttons */
	let padOn = $state(false);
	const lab = $derived(padOn && !touchy ? { a: '□', b: '△', s: '○', g: 'R1', d: 'L2' } : { a: keyLabel(atk.p), b: keyLabel(atk.h), s: keyLabel(atk.k), g: keyLabel(atk.x), d: 'Shift' });
	function press(k: keyof KIn, on: boolean) {
		you[k] = on;
		if (on) tapped[k] = true;
	}
	// ---------- a PlayStation controller (gamepad.ts): read once a frame ----------
	const pad = new PadReader(KNOCK_PAD);
	function pollPad() {
		const r = pad.poll();
		if (!r) return;
		if (r.hit.length && !padOn) padOn = true;
		if (result) {
			if (r.hit.includes('circle')) onclose();
			else menuStep(wrap?.querySelector('.kn-cover'), r.hit);
			return;
		}
		if (r.hit.includes('options')) {
			if (cover) closeCover();
			else openCover('pause');
			return;
		}
		if (cover) {
			if (r.hit.includes('circle')) closeCover();
			else menuStep(wrap?.querySelector('.kn-cover'), r.hit);
			return;
		}
		for (const [k, on] of r.changes) {
			if (on) press(k, true);
			else you[k] = false;
		}
	}
	function keydown(e: KeyboardEvent) {
		if (result) {
			if (e.code === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				onclose();
			}
			return;
		}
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
		const k = keyOf.get(e.code);
		if (!k) return;
		e.stopPropagation();
		you[k] = false;
	}
	let coverBtn: HTMLButtonElement | undefined = $state();
	function openCover(c: 'first' | 'pause') {
		if (result || st.phase === 'over') return;
		cover = c;
		Object.assign(you, NO_KIN);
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
	function mouse(e: PointerEvent) {
		if (touchy || e.pointerType === 'touch' || paused || result || (e.target as HTMLElement).closest('button')) return;
		const k = e.button === 0 ? 'a' : e.button === 2 ? 's' : null;
		if (!k) return;
		press(k, true);
		setTimeout(() => (you[k] = false), 60);
	}
	function hold(k: keyof KIn | 'grab') {
		const set = (on: boolean) => {
			if (k === 'grab') {
				press('g', on);
				press('a', on);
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
	/** a key token in the guide → what to press on this device */
	function cap(tok: string): { t: string; c: string } {
		const L = (a: 'left' | 'right' | 'jump' | 'down', arrow: string) => (!touchy && !padOn && keys[a][0] ? `${keyLabel(keys[a][0])} ${arrow}` : arrow);
		switch (tok) {
			case 'L':
				return { t: touchy || padOn ? '◀ ▶' : `${L('left', '◀')} / ${L('right', '▶')}`, c: '' };
			case 'U':
				return { t: padOn && !touchy ? '✕ ▲' : L('jump', '▲'), c: '' };
			case 'D':
				return { t: L('down', '▼'), c: '' };
			case 'A':
				return { t: touchy ? 'ATK' : lab.a, c: 'a' };
			case 'B':
				return { t: touchy ? 'SMASH' : lab.b, c: 'b' };
			case 'S':
				return { t: touchy ? 'SPEC' : lab.s, c: 's' };
			case 'G':
				return { t: touchy ? 'SHIELD' : lab.g, c: 'g' };
			case 'X':
				return { t: touchy ? 'DASH' : lab.d, c: 'd' };
		}
		return { t: tok, c: '' };
	}
	const steps = (k: string) => k.split(' ').map((g) => g.split('+'));

	// ---------- loop ----------
	let raf = 0;
	let last = 0;
	let acc = 0;
	let slowTick = 0;
	let hype = 0.2;
	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		pollPad();
		if (!paused && !result) {
			const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / FPS;
			acc += dt;
			let n = 0;
			while (acc >= 1 / FPS && n++ < 6) {
				acc -= 1 / FPS;
				// the last knockout plays at half speed
				if (st.phase === 'end' && slowTick++ % 2) continue;
				const inp = { ...you };
				for (const k of Object.keys(tapped) as (keyof KIn)[]) inp[k] = true;
				for (const k of Object.keys(tapped)) delete tapped[k as keyof KIn];
				knockStep(
					st,
					st.f.map((f, i) => (i === 0 ? inp : bots[i]!.input(st, f.i)))
				);
				for (const e of st.events) onEvent(e);
				stepFx();
			}
		}
		last = now;
		sfx.crowd(paused || result ? null : hype);
		draw();
		syncHud();
		if (st.phase === 'over' && !ended) {
			ended = true;
			finish();
		}
	}
	function finish() {
		const me = st.f[0];
		const place = me.place || st.f.length;
		const paid = onresult(place, me.kos);
		const rows = standings(st).map((f) => ({ name: who[f.i], color: COLORS[f.i], place: f.place, kos: f.kos, falls: f.falls, dmg: Math.round(f.dealt), you: f.i === 0 }));
		result = { place, pay: paid.pay, rows };
		live = `${T.resultTitle(place)} ${T.place(place)}`;
		setTimeout(() => coverBtn?.focus(), 0);
	}
	function again() {
		boot();
		last = 0;
		wrap?.focus();
	}

	// ---------- effects (only for the eye) ----------
	type Fx = { k: 'ring' | 'burst' | 'ko' | 'dust' | 'word'; x: number; y: number; t: number; life: number; big: boolean; ang?: number; col?: string; text?: string };
	/** a finishing blow's flash over the whole screen, 1 → 0 */
	let killT = 0;
	let fx: Fx[] = [];
	let shakeT = 0;
	let big = { text: '', t: 0 };
	function onEvent(e: KEvent) {
		switch (e.t) {
			case 'hit': {
				const hard = e.heavy || e.speed > 8;
				sfx.fight(hard ? 'heavy' : 'hit');
				fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, life: hard ? 16 : 10, big: hard });
				fx.push({ k: 'burst', x: e.x, y: e.y, t: 0, life: hard ? 22 : 14, big: hard });
				hype = Math.min(1, hype + (hard ? 0.3 : 0.08));
				if (e.kill) {
					// a finishing blow: the screen flashes, the camera punches in
					killT = 1;
					shakeT = 16;
					if (!reduce) cam.z = Math.min(1.35, cam.z + 0.12);
					sfx.brawlCrowd('ooh');
				}
				if (hard) {
					shakeT = Math.max(shakeT, Math.min(10, 3 + e.speed * 0.5));
					if (e.speed > 9) sfx.brawlCrowd('ooh');
				}
				break;
			}
			case 'parry':
				sfx.fight('counter');
				sfx.brawlCrowd('cheer');
				hype = Math.min(1, hype + 0.3);
				fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, life: 18, big: true, col: '#ffffff' });
				fx.push({ k: 'word', x: st.f[e.to].x, y: st.f[e.to].y - BODY_H - 26, t: 0, life: 50, big: false, text: T.perfect });
				if (e.to === 0) live = T.perfect;
				break;
			case 'dash':
				if (e.who === 0) sfx.fight('whiff');
				if (e.air) fx.push({ k: 'ring', x: st.f[e.who].x, y: st.f[e.who].y - BODY_H / 2, t: 0, life: 12, big: false, col: COLORS[e.who] });
				else fx.push({ k: 'dust', x: st.f[e.who].x, y: st.f[e.who].y, t: 0, life: 14, big: true });
				break;
			case 'tech':
				fx.push({ k: 'dust', x: st.f[e.who].x, y: st.f[e.who].y, t: 0, life: 14, big: true });
				break;
			case 'shield':
				sfx.fight('block');
				fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, life: 9, big: false, col: COLORS[e.to] });
				break;
			case 'break':
				sfx.fight('counter');
				sfx.brawlCrowd('ooh');
				shakeT = 8;
				break;
			case 'whiff':
				if (e.who === 0 || e.heavy) sfx.fight('whiff');
				break;
			case 'throw':
				sfx.fight('throw');
				break;
			case 'land':
				if (e.hard) sfx.fight('land');
				fx.push({ k: 'dust', x: st.f[e.who].x, y: st.f[e.who].y, t: 0, life: 14, big: e.hard });
				break;
			case 'count':
				big = { text: String(e.n), t: 0 };
				if (e.n === 3) sfx.fight('bell');
				break;
			case 'go':
				big = { text: T.go, t: 0 };
				sfx.fight('fight');
				sfx.brawlCrowd('start');
				live = T.go;
				break;
			case 'ko': {
				sfx.fight('ko');
				sfx.brawlCrowd(e.last ? 'ko' : 'cheer');
				hype = 1;
				shakeT = 14;
				const ang = e.side === 'l' ? 0 : e.side === 'r' ? Math.PI : e.side === 't' ? Math.PI / 2 : -Math.PI / 2;
				fx.push({ k: 'ko', x: e.x, y: e.y, t: 0, life: 46, big: true, ang, col: COLORS[e.who] });
				live = `${who[e.who]} ${T.lose}`;
				break;
			}
			case 'over':
				sfx.fight('endbell');
				break;
			case 'taunt':
				sfx.brawlCrowd('cheer');
				break;
		}
		if (e.t === 'ko' && st.f.filter((f) => f.stocks > 0).length <= 1) big = { text: T.game, t: 0 };
	}
	function stepFx() {
		for (const f of fx) f.t++;
		fx = fx.filter((f) => f.t < f.life);
		hype = Math.max(0.2, hype * 0.99);
		if (shakeT > 0) shakeT *= 0.86;
		if (shakeT < 0.3) shakeT = 0;
		if (killT > 0) killT = Math.max(0, killT - 0.07);
		big.t++;
		aimCam();
	}

	// ---------- the camera: everyone in play in view, never past the edge of the world ----------
	let cam = { x: 0, y: -110, z: 0.9 };
	function aimCam() {
		const B = st.stage.blast;
		let x0 = -230;
		let x1 = 230;
		let y0 = -210;
		let y1 = 40;
		for (const f of st.f) {
			if (!inPlay(f)) continue;
			const x = Math.max(B.l + 110, Math.min(B.r - 110, f.x));
			const y = Math.max(B.t + 150, Math.min(B.b - 110, f.y - 40));
			x0 = Math.min(x0, x);
			x1 = Math.max(x1, x);
			y0 = Math.min(y0, y);
			y1 = Math.max(y1, y);
		}
		const z = Math.max(0.6, Math.min(1.2, Math.min(VW / (x1 - x0 + 300), VH / (y1 - y0 + 250))));
		const k = reduce ? 1 : 0.07;
		cam.x += ((x0 + x1) / 2 - cam.x) * k;
		cam.y += ((y0 + y1) / 2 - 10 - cam.y) * k;
		cam.z += (z - cam.z) * k;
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
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(cssW * dpr);
		canvas.height = Math.round(cssH * dpr);
		ctx = canvas.getContext('2d');
	}
	const pic = (url: string) => {
		if (typeof Image === 'undefined') return null;
		const i = new Image();
		i.src = url;
		return i;
	};
	const backImg = pic(backUrl);
	const mainImg = pic(mainUrl);
	const platImg = pic(platUrl);
	const ready = (i: HTMLImageElement | null): i is HTMLImageElement => !!i && i.complete && i.naturalWidth > 0;

	type P = [number, number];
	const GUARD = { hf: [13, -74] as P, hb: [6, -71] as P, ff: [10, 0] as P, fb: [-10, 0] as P };
	const mix = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
	/** the brawl's strike poses (MadnessFight), by pose name */
	function strikeOf(pose: KPose, wind: number): { hf?: P; hb?: P; ff?: P; fb?: P; drop?: number; lean?: number } {
		switch (pose) {
			case 'jab':
				return { hf: [34, -69], lean: 0.06 };
			case 'heavy':
				return { hb: wind > 0 ? [-16, -72] : [35, -72], hf: [6, -80], lean: wind > 0 ? -0.15 : 0.3 };
			case 'upper':
				return wind > 0 ? { hf: [10, -38], hb: [2, -66], drop: 16, lean: 0.14 } : { hf: [18, -98], hb: [4, -76], lean: -0.08 };
			case 'kick':
				return wind > 0 ? { ff: [-8, -30], hf: [16, -74], lean: 0.12 } : { ff: [34, -44], lean: -0.18 };
			case 'round':
				return wind > 0 ? { ff: [12, -32], hb: [-10, -70], lean: -0.14 } : { ff: [-32, -62], hb: [14, -66], lean: 0.3 };
			case 'axe':
				return { ff: wind > 0 ? [18, -84] : [22, -30], lean: -0.22 };
			case 'sweep':
				return wind > 0 ? { ff: [-4, -4], fb: [-12, 0], hf: [14, -44], drop: 26, lean: 0.2 } : { ff: [42, -2], fb: [-6, 0], drop: 24, lean: -0.12 };
			case 'lowkick':
				return wind > 0 ? { ff: [-2, -16], fb: [-8, 0], drop: 16, lean: 0.1 } : { ff: [38, -10], fb: [-8, 0], drop: 14, lean: -0.1 };
			case 'throw':
				return wind > 0 ? { hf: [-6, -74], hb: [-12, -68], lean: -0.12 } : { hf: [26, -64], hb: [24, -60], lean: 0.18 };
			case 'jumpkick':
				return wind > 0 ? { ff: [2, -38], fb: [-4, -32], lean: 0.14 } : { ff: [30, -28], fb: [-6, -20], lean: -0.25 };
			case 'jumpheavy':
				return wind > 0 ? { ff: [-8, -32], fb: [-6, -22], hb: [-18, -92], lean: 0.22 } : { ff: [36, -34], fb: [-10, -14], hb: [-12, -70], lean: -0.4 };
			case 'spin':
				return { ff: wind > 0 ? [-10, -40] : [34, -72], hb: [-14, -64], hf: [-6, -70], lean: wind > 0 ? 0.2 : -0.45 };
			case 'rage':
				return { hb: wind > 0 ? [-18, -76] : [38, -70], hf: [30, -78], lean: wind > 0 ? -0.2 : 0.32 };
		}
		return {};
	}
	function poseOf(f: KFighter, t: number): Pose {
		const base: Pose = { facing: f.facing, aim: 0, walk: f.walk, onGround: f.grounded, vx: f.state === 'run' ? f.vx * 40 : 0, recoil: 0, gun: null, punch: 0, t };
		const guard = { hf: GUARD.hf, hb: GUARD.hb, ff: GUARD.ff, fb: GUARD.fb };
		const bob = Math.sin(t * 5 + f.i * 2) * 1.2;
		switch (f.state) {
			case 'idle':
				return { ...base, drop: f.crouch ? 18 : 2 + bob, strike: guard };
			case 'run':
				return { ...base, strike: { hf: guard.hf, hb: guard.hb } };
			case 'squat':
				return { ...base, drop: 12, strike: guard };
			case 'air':
			case 'airdodge':
				return { ...base, onGround: false, strike: { hf: f.helpless ? [8, -60] : guard.hf, hb: f.helpless ? [-8, -62] : guard.hb, ff: [10, -16], fb: [-4, -10] } };
			case 'burst':
				// the dash: leaning hard into it, one arm back
				return { ...base, onGround: f.grounded, drop: 9, lean: 0.5, strike: { hf: [18, -64], hb: [-16, -60], ff: [15, f.grounded ? 0 : -8], fb: [-17, f.grounded ? 0 : -4] } };
			case 'shield':
				return { ...base, drop: 6, lean: -0.06, strike: { hf: [11, -82], hb: [9, -78], ff: GUARD.ff, fb: [-13, 0] } };
			case 'stun':
				return { ...base, drop: 6, lean: Math.sin(t * 4) * 0.18, strike: { hf: [8, -50], hb: [-8, -52], ff: [8, 0], fb: [-10, 0] } };
			case 'hurt':
			case 'held':
				return { ...base, onGround: false, lean: -0.5, strike: { hf: [12, -52], hb: [-6, -56], ff: [16, -10], fb: [8, -4] } };
			case 'lag':
				if (f.lie) return { ...base, onGround: true, lie: true, lean: -1.45, drop: 34 };
				return { ...base, drop: 10, strike: guard };
			case 'roll':
				return { ...base, drop: 26, lean: 0.5, strike: { hf: [10, -40], hb: [4, -38], ff: [12, 0], fb: [-8, 0] } };
			case 'spot':
				return { ...base, drop: 8, lean: -0.2, strike: guard };
			case 'ledge':
				return { ...base, onGround: false, strike: { hf: [10, -100], hb: [6, -99], ff: [4, -6], fb: [-2, -2] } };
			case 'climb':
				return { ...base, onGround: false, drop: 14, lean: 0.3, strike: { hf: [16, -70], hb: [12, -66], ff: [10, -10], fb: [-4, 0] } };
			case 'hold':
				return { ...base, strike: { hf: [26, -64], hb: [24, -60], ff: GUARD.ff, fb: GUARD.fb }, lean: 0.12 };
			case 'taunt': {
				const fr = tauntFrame(f.t, 44);
				return { ...base, drop: 0, lean: fr.lean, strike: { hf: fr.hf, hb: fr.hb, ff: [9, 0], fb: [-9, 0] } };
			}
			case 'halo':
				return { ...base, onGround: true, drop: 2 + bob, strike: guard };
			case 'attack': {
				const m = KMOVES[f.move!];
				const tt = f.t;
				const k = tt < m.start ? (m.start <= 3 ? (tt / m.start) * 0.35 : Math.min(1, tt / Math.max(3, m.start * 0.4))) : tt < m.start + m.active ? 1 : Math.max(0, 1 - (tt - m.start - m.active) / m.recover);
				const wind = tt < m.start ? Math.max(0.01, tt / m.start) : 0;
				const s = strikeOf(m.pose, wind);
				const out = {
					hf: s.hf ? mix(guard.hf, s.hf, k) : guard.hf,
					hb: s.hb ? mix(guard.hb, s.hb, k) : guard.hb,
					ff: s.ff ? mix(guard.ff, s.ff, k) : f.grounded ? guard.ff : ([10, -16] as P),
					fb: s.fb ? mix(guard.fb, s.fb, k) : f.grounded ? guard.fb : ([-4, -10] as P)
				};
				return { ...base, drop: (s.drop ?? 0) * Math.max(k, wind > 0 ? 0.6 : 0), lean: (s.lean ?? 0) * k, strike: out };
			}
		}
		return { ...base, strike: guard };
	}

	function drawFighter(c: CanvasRenderingContext2D, f: KFighter, t: number) {
		if (f.state === 'dead' || f.state === 'out') return;
		const col = COLORS[f.i];
		if (f.grounded) contactShadow(c, f.x, f.y, SCALE, 0);
		if (f.state === 'halo') {
			// the way back in: standing on a glowing plate until you move
			fireGlow(c, f.x, f.y + 4, 46, 0.55);
			c.fillStyle = 'rgba(255,220,150,0.85)';
			c.beginPath();
			c.ellipse(f.x, f.y + 3, 26, 5, 0, 0, Math.PI * 2);
			c.fill();
		}
		c.save();
		const ghost = f.state === 'roll' || f.state === 'spot' || f.state === 'airdodge';
		if (ghost) c.globalAlpha = 0.45;
		else if (f.inv > 0 && f.state !== 'halo') c.globalAlpha = 0.55 + 0.3 * Math.sin(st.frame * 0.9);
		if (f.flash > 0) c.filter = 'brightness(1.8) saturate(0.6)';
		if (f.state === 'attack' && (f.move === 'nspec' || f.charge > 0)) {
			c.shadowColor = f.move === 'nspec' ? '#7dff3a' : WF.fire2;
			c.shadowBlur = f.move === 'nspec' ? 16 : 6 + f.charge * 0.3;
		} else if (f.state === 'attack' && f.move && KMOVES[f.move].heavy && f.t < KMOVES[f.move].start) {
			// a heavy move winding up glows a little: the tell you can answer
			c.shadowColor = WF.fire2;
			c.shadowBlur = 4 + (f.t / KMOVES[f.move].start) * 8;
		}
		// flying from a big hit: tumbling head over heels
		const speed = Math.hypot(f.vx, f.vy);
		if (f.state === 'hurt' && speed > 5 && !reduce) {
			c.translate(f.x, f.y - BODY_H / 2);
			c.rotate(f.t * 0.3 * Math.sign(f.vx || 1));
			c.translate(-f.x, -(f.y - BODY_H / 2));
		}
		// frozen by a hit: the one who took it shakes; charging a smash trembles
		if (!reduce) {
			if (f.lag > 0 && f.state === 'hurt') c.translate(st.frame % 2 ? 2.2 : -2.2, 0);
			else if (f.state === 'attack' && f.charge > 0) c.translate(st.frame % 2 ? 0.9 : -0.9, 0);
		}
		paintFigure(c, looks[f.i], f.x, f.y, SCALE, poseOf(f, t), 3 + f.i * 4);
		if (f.state === 'taunt') {
			c.translate(f.x, f.y);
			c.scale(SCALE * f.facing, SCALE);
			paintTauntHolk(c, tauntFrame(f.t, 44), t);
		}
		c.restore();
		if (f.state === 'shield') {
			// the shield: a bubble in the fighter's colour that shrinks as it wears down
			const r = 22 + 26 * (f.shield / SHIELD_MAX);
			const cy = f.y - BODY_H * 0.5;
			const g = c.createRadialGradient(f.x - r * 0.3, cy - r * 0.3, r * 0.1, f.x, cy, r);
			g.addColorStop(0, 'rgba(255,255,255,0.3)');
			g.addColorStop(0.7, col + '55');
			g.addColorStop(1, col + 'cc');
			c.fillStyle = g;
			c.beginPath();
			c.arc(f.x, cy, r, 0, Math.PI * 2);
			c.fill();
		}
		if (f.state === 'stun') {
			c.save();
			c.globalCompositeOperation = 'lighter';
			sparkBurst(c, f.x, f.y - BODY_H - 8, ((st.frame % 30) + 1) / 31, 7, 16, f.i + 1, 2);
			c.restore();
		}
	}

	/** name tags over the heads, and an arrow at the edge of the screen for anyone out of view */
	function drawTags(c: CanvasRenderingContext2D, sc: number, ox: number, oy: number) {
		c.setTransform(sc, 0, 0, sc, ox, oy);
		c.textAlign = 'center';
		c.font = `800 11px ${WF_FONT}`;
		for (const f of st.f) {
			if (!inPlay(f)) continue;
			const sx = VW / 2 + (f.x - cam.x) * cam.z;
			const sy = VH / 2 + (f.y - BODY_H - 12 - cam.y) * cam.z;
			const col = COLORS[f.i];
			const off = sx < 14 || sx > VW - 14 || sy < 20 || sy > VH - 60;
			if (off) {
				const px = Math.max(26, Math.min(VW - 26, sx));
				const py = Math.max(30, Math.min(VH - 86, sy + 40));
				c.fillStyle = 'rgba(8,10,10,0.7)';
				c.beginPath();
				c.arc(px, py, 17, 0, Math.PI * 2);
				c.fill();
				c.lineWidth = 2;
				c.strokeStyle = col;
				c.stroke();
				c.fillStyle = col;
				c.fillText(`${Math.floor(f.percent)}%`, px, py + 4);
				const a = Math.atan2(sy + 40 - py, sx - px);
				c.beginPath();
				c.moveTo(px + Math.cos(a) * 25, py + Math.sin(a) * 25);
				c.lineTo(px + Math.cos(a + 0.5) * 17, py + Math.sin(a + 0.5) * 17);
				c.lineTo(px + Math.cos(a - 0.5) * 17, py + Math.sin(a - 0.5) * 17);
				c.closePath();
				c.fill();
				continue;
			}
			c.lineWidth = 3;
			c.strokeStyle = 'rgba(0,0,0,0.75)';
			c.strokeText(who[f.i], sx, sy);
			c.fillStyle = col;
			c.fillText(who[f.i], sx, sy);
			c.beginPath();
			c.moveTo(sx - 4, sy + 3);
			c.lineTo(sx + 4, sy + 3);
			c.lineTo(sx, sy + 8);
			c.closePath();
			c.fill();
		}
	}

	function draw() {
		const c = ctx;
		if (!c || !canvas) return;
		const t = st.frame / FPS;
		const moving = !reduce && shake;
		c.setTransform(1, 0, 0, 1, 0, 0);
		const sc = Math.min(canvas.width / VW, canvas.height / VH);
		const ox = (canvas.width - VW * sc) / 2;
		const oy = (canvas.height - VH * sc) / 2;
		c.fillStyle = WF.bar;
		c.fillRect(0, 0, canvas.width, canvas.height);
		const sh = moving ? shakeT : 0;
		const jx = (Math.random() - 0.5) * sh;
		const jy = (Math.random() - 0.5) * sh;
		c.save();
		c.setTransform(sc, 0, 0, sc, ox, oy);
		c.beginPath();
		c.rect(0, 0, VW, VH);
		c.clip();
		// the sky: a painted picture, drifting a little against the camera
		if (ready(backImg)) {
			const k = 1.14;
			const px = Math.max(-VW * 0.07, Math.min(VW * 0.07, -cam.x * 0.07));
			const py = Math.max(-VH * 0.07, Math.min(VH * 0.07, -(cam.y + 110) * 0.06));
			c.drawImage(backImg, (VW - VW * k) / 2 + px, (VH - VH * k) / 2 + py, VW * k, VH * k);
		} else {
			c.fillStyle = WF.bar;
			c.fillRect(0, 0, VW, VH);
		}
		// the world
		c.setTransform(sc * cam.z, 0, 0, sc * cam.z, ox + (VW / 2 - cam.x * cam.z + jx) * sc, oy + (VH / 2 - cam.y * cam.z + jy) * sc);
		const S = st.stage;
		for (const p of S.plats) {
			if (ready(platImg)) {
				const k = (p.x1 - p.x0) / (PLAT_ART.right - PLAT_ART.left);
				const px = p.x0 - PLAT_ART.left * k;
				const py = p.y - PLAT_ART.top * k;
				for (let n = 1; py - n * CHAIN_H * k > S.blast.t - 80; n++) c.drawImage(platImg, 0, 0, PLAT_ART.w, CHAIN_H, px, py - n * CHAIN_H * k, PLAT_ART.w * k, CHAIN_H * k + 0.5);
				c.drawImage(platImg, px, py, PLAT_ART.w * k, PLAT_ART.h * k);
			} else {
				c.fillStyle = '#2a2c26';
				c.fillRect(p.x0, p.y, p.x1 - p.x0, 8);
			}
		}
		if (ready(mainImg)) {
			const k = (S.main.x1 - S.main.x0) / (MAIN_ART.right - MAIN_ART.left);
			c.drawImage(mainImg, S.main.x0 - MAIN_ART.left * k, -MAIN_ART.top * k, MAIN_ART.w * k, MAIN_ART.h * k);
		} else {
			c.fillStyle = '#2a2c26';
			c.fillRect(S.main.x0, 0, S.main.x1 - S.main.x0, S.main.depth);
		}
		// whoever is attacking is drawn on top
		const order = [...st.f].sort((a, b) => (a.state === 'attack' ? 1 : 0) - (b.state === 'attack' ? 1 : 0));
		for (const f of order) drawFighter(c, f, t);
		// hits
		c.save();
		c.globalCompositeOperation = 'lighter';
		for (const f of fx) {
			const k = f.t / f.life;
			if (f.k === 'ring') {
				c.globalAlpha = (1 - k) * 0.85;
				c.lineWidth = (f.big ? 4 : 2.5) * (1 - k) + 0.5;
				c.strokeStyle = f.col ?? (f.big ? WF.fire2 : WF.fire3);
				c.beginPath();
				c.arc(f.x, f.y, (f.big ? 10 : 6) + k * (f.big ? 44 : 24), 0, Math.PI * 2);
				c.stroke();
			} else if (f.k === 'burst') sparkBurst(c, f.x, f.y, k, f.big ? 16 : 8, f.big ? 60 : 30, f.t + 1, f.big ? 2.6 : 1.8);
			else if (f.k === 'dust') {
				c.globalAlpha = (1 - k) * 0.3;
				c.fillStyle = '#d8c8a8';
				for (const d of [-1, 1]) {
					c.beginPath();
					c.ellipse(f.x + d * (8 + k * (f.big ? 26 : 14)), f.y - 2 - k * 4, 5 + k * 6, 2.5 + k * 3, 0, 0, Math.PI * 2);
					c.fill();
				}
			}
		}
		c.globalAlpha = 1;
		c.restore();
		// words over a fighter (a perfect shield)
		for (const f of fx) {
			if (f.k !== 'word' || !f.text) continue;
			const k = f.t / f.life;
			c.save();
			c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
			c.lineWidth = 3;
			c.lineJoin = 'round';
			c.strokeStyle = 'rgba(10,6,4,0.85)';
			c.font = `800 15px ${WF_FONT}`;
			c.textAlign = 'center';
			c.strokeText(f.text, f.x, f.y - k * 14);
			fireText(c, f.text, f.x, f.y - k * 14, 15, 'center');
			c.restore();
		}
		// a knockout: a column of fire light shooting back in from where they left
		c.setTransform(sc, 0, 0, sc, ox, oy);
		for (const f of fx) {
			if (f.k !== 'ko') continue;
			const k = f.t / f.life;
			const sx = Math.max(0, Math.min(VW, VW / 2 + (f.x - cam.x) * cam.z));
			const sy = Math.max(0, Math.min(VH, VH / 2 + (f.y - cam.y) * cam.z));
			c.save();
			c.globalCompositeOperation = 'lighter';
			c.translate(sx, sy);
			c.rotate(f.ang ?? 0);
			const len = 520 * Math.min(1, k * 3);
			const wd = 70 * (1 - k);
			const g = c.createLinearGradient(0, 0, len, 0);
			g.addColorStop(0, `rgba(255,244,200,${0.95 * (1 - k)})`);
			g.addColorStop(0.3, `rgba(255,150,40,${0.7 * (1 - k)})`);
			g.addColorStop(1, 'rgba(255,60,10,0)');
			c.fillStyle = g;
			c.beginPath();
			c.moveTo(0, -wd);
			c.lineTo(len, -wd * 0.15);
			c.lineTo(len, wd * 0.15);
			c.lineTo(0, wd);
			c.closePath();
			c.fill();
			sparkBurst(c, 0, 0, k, 26, 240, f.t + 3, 3.4);
			c.restore();
		}
		c.restore();
		c.save();
		c.setTransform(sc, 0, 0, sc, ox, oy);
		c.beginPath();
		c.rect(0, 0, VW, VH);
		c.clip();
		roomGrade(c, VW, VH, 0.34);
		c.restore();
		roomGrain(c, canvas.width, canvas.height, moving);
		drawTags(c, sc, ox, oy);
		if (killT > 0 && !reduce) {
			c.save();
			c.setTransform(sc, 0, 0, sc, ox, oy);
			c.fillStyle = `rgba(255,236,204,${killT * 0.5})`;
			c.fillRect(0, 0, VW, VH);
			c.restore();
		}
		// the big words: 3 · 2 · 1 · GO! and GAME!
		if (big.text && big.t < 70) {
			const pop = Math.min(1, (big.t + 1) / 7);
			c.save();
			c.setTransform(sc, 0, 0, sc, ox, oy);
			c.translate(VW / 2, VH * 0.4);
			c.scale(2 - pop, 2 - pop);
			c.globalAlpha = big.t > 50 ? Math.max(0, 1 - (big.t - 50) / 20) : 1;
			c.textBaseline = 'middle';
			c.lineWidth = 9;
			c.lineJoin = 'round';
			c.strokeStyle = 'rgba(10,6,4,0.85)';
			c.font = `800 96px ${WF_FONT}`;
			c.textAlign = 'center';
			c.strokeText(big.text, 0, 0);
			fireText(c, big.text, 0, 0, 96, 'center');
			c.restore();
		}
	}

	onMount(() => {
		boot();
		resize();
		const ro = new ResizeObserver(resize);
		if (wrap) ro.observe(wrap);
		window.addEventListener('keydown', keydown, true);
		window.addEventListener('keyup', keyup, true);
		const blur = () => !cover && openCover('pause');
		const vis = () => document.hidden && !cover && openCover('pause');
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
		<ul class="kn-tips">
			{#each T.guide.tips as tip (tip)}<li>{tip}</li>{/each}
		</ul>
	{:else}
		<ul class="kn-rows">
			{#each T.guide[t] as row (row.t)}
				<li>
					<span class="kn-combo">
						{#each steps(row.k) as group, gi (gi)}
							{#if gi > 0}<i class="kn-then" aria-label={T.then}>›</i>{/if}
							{#each group as tok, ti (ti)}
								{@const c = cap(tok)}
								{#if ti > 0}<i class="kn-plus">+</i>{/if}<kbd data-k={c.c}>{c.t}</kbd>
							{/each}
						{/each}
					</span>
					<span class="kn-what"><b>{row.t}</b>{#if row.n}<small>{row.n}</small>{/if}</span>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="kn" bind:this={wrap} role="application" aria-label={T.label} tabindex="0" onpointerdown={mouse} oncontextmenu={(e) => e.preventDefault()}>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	<p class="sr-only" aria-live="assertive">{live}</p>

	<!-- the percent plates -->
	<ul class="kn-hud" class:touchy aria-label={T.name}>
		{#each hud as p, i (i)}
			<li class="kn-plate" class:out={p.out} class:hot={p.hot} style:--kc={p.color}>
				<span class="kn-name">{p.name}</span>
				<span class="kn-pct num" style:color={p.out ? '#6a665c' : pctCol(p.pct)}>{p.pct}<small>%</small></span>
				<span class="kn-stocks" aria-label={`${T.stocks}: ${p.stocks}`}>
					{#each { length: cfg.stocks } as _, s (s)}<i class:gone={s >= p.stocks}></i>{/each}
				</span>
			</li>
		{/each}
	</ul>

	{#if !touchy && !result}
		<p class="kn-keys" aria-hidden="true">
			<span><b>{lab.a}</b> {T.strip.a}</span><span><b>{lab.b}</b> {T.strip.b}</span><span><b>{lab.s}</b> {T.strip.s}</span><span><b>{lab.g}</b> {T.strip.g}</span><span><b>{lab.d}</b> {T.strip.d}</span>
		</p>
	{/if}

	{#if touchy && !result}
		<div class="kn-touch">
			<div class="kn-pad stick">
				<button type="button" class="kn-b" aria-label={T.touch.left} {...hold('left')}>◀</button>
				<button type="button" class="kn-b" aria-label={T.touch.up} {...hold('up')}>▲</button>
				<button type="button" class="kn-b" aria-label={T.touch.down} {...hold('down')}>▼</button>
				<button type="button" class="kn-b" aria-label={T.touch.right} {...hold('right')}>▶</button>
			</div>
			<div class="kn-pad">
				<div class="kn-extra">
					<button type="button" class="kn-b sm" aria-label={T.touch.grab} {...hold('grab')}>GRAB</button>
					<button type="button" class="kn-b sm" aria-label={T.touch.t} {...hold('t')}>TAUNT</button>
					<button type="button" class="kn-b sm d" aria-label={T.touch.d} {...hold('d')}>DASH</button>
				</div>
				<div class="kn-four">
					<button type="button" class="kn-b atk b" aria-label={T.touch.b} {...hold('b')}>SMASH</button>
					<button type="button" class="kn-b atk g" aria-label={T.touch.g} {...hold('g')}>SHIELD</button>
					<button type="button" class="kn-b atk a" aria-label={T.touch.a} {...hold('a')}>ATK</button>
					<button type="button" class="kn-b atk s" aria-label={T.touch.s} {...hold('s')}>SPEC</button>
				</div>
			</div>
		</div>
	{/if}

	{#if !result}
		<button type="button" class="kn-pause" onclick={() => (cover ? closeCover() : openCover('pause'))} aria-label={paused ? T.resume : T.pause} title={paused ? T.resume : T.pause}>{#if paused}<MadIcon id="play" />{:else}<MadIcon id="pause" />{/if}</button>
	{/if}

	{#if cover && !result}
		<div class="kn-cover" role="dialog" aria-modal="true" aria-labelledby="kn-h">
			<div class="kn-box">
				<h2 id="kn-h" class="kn-t">{cover === 'pause' ? T.paused : T.howTitle}</h2>
				{#if cover === 'first'}<p class="kn-sub">{T.howSub}</p>{/if}
				<div class="kn-tabs" role="tablist">
					{#each TABS as id (id)}
						<button type="button" role="tab" class="kn-tab" aria-selected={tab === id} onclick={() => (tab = id)}>{T.tabs[id]}</button>
					{/each}
				</div>
				<div class="kn-panel" role="tabpanel">{@render moveList(tab)}</div>
				<div class="kn-btns">
					<button type="button" class="kn-btn" bind:this={coverBtn} onclick={closeCover}>{cover === 'first' ? T.howGo : T.resume}</button>
					{#if cover === 'pause'}<button type="button" class="kn-btn ghost" onclick={onclose}><MadIcon id="close" /> {T.leave}</button>{/if}
				</div>
			</div>
		</div>
	{/if}

	{#if result}
		<div class="kn-cover" role="dialog" aria-modal="true" aria-labelledby="kn-r">
			<div class="kn-box">
				<p class="kn-kick">{T.name}</p>
				<h2 id="kn-r" class="kn-t" class:lost={result.place !== 1}>{T.place(result.place)} · {T.resultTitle(result.place)}</h2>
				<table class="kn-table">
					<thead>
						<tr><th></th><th>{T.cols.who}</th><th>{T.cols.kos}</th><th>{T.cols.falls}</th><th>{T.cols.dmg}</th></tr>
					</thead>
					<tbody>
						{#each result.rows as r (r.name)}
							<tr class:you={r.you}>
								<td class="num">{T.place(r.place)}</td>
								<td><i class="kn-dot" style:background={r.color}></i>{r.name}</td>
								<td class="num">{r.kos}</td>
								<td class="num">{r.falls}</td>
								<td class="num">{r.dmg}%</td>
							</tr>
						{/each}
					</tbody>
				</table>
				<p class="kn-pay" class:got={result.pay > 0}>{result.pay > 0 ? T.paid(result.pay) : T.noPay}</p>
				<div class="kn-btns">
					<button type="button" class="kn-btn" bind:this={coverBtn} onclick={again}>{T.again}</button>
					<button type="button" class="kn-btn ghost" onclick={onclose}><MadIcon id="close" /> {T.leave}</button>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	/* the brawl's war-film skin (MadnessFight): war-green buttons with a thin yellow glow edge, amber for the main
	   one, dark warm panels with a lit top edge, Bahnschrift */
	.kn {
		--kn-font: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Arial Narrow', sans-serif;
		--kn-edge: rgb(255 196 60 / 0.75);
		--kn-glow: rgb(255 120 24 / 0.35);
		--kn-text: #f0e4c6;
		position: absolute;
		inset: 0;
		z-index: 30;
		background: #050606;
		font-family: var(--kn-font);
		outline: none;
		touch-action: none;
		user-select: none;
		animation: kn-in 0.35s ease-out;
	}
	@keyframes kn-in {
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
		.kn {
			animation: none;
		}
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	/* the percent plates: slanted gunmetal with the fighter's colour along the top, the percent big */
	.kn-hud {
		position: absolute;
		left: 50%;
		bottom: 3.4%;
		transform: translateX(-50%);
		display: flex;
		gap: clamp(6px, 1.6vw, 18px);
		margin: 0;
		padding: 0;
		list-style: none;
		pointer-events: none;
	}
	.kn-hud.touchy {
		bottom: auto;
		top: 2.5%;
	}
	.kn-plate {
		position: relative;
		display: grid;
		grid-template-columns: auto auto;
		grid-template-rows: auto auto;
		align-items: end;
		column-gap: 8px;
		min-width: clamp(84px, 13.5vw, 150px);
		padding: 5px 12px 6px;
		border-radius: 5px;
		transform: skewX(-8deg);
		background:
			linear-gradient(90deg, rgb(255 190 120 / 0.07), transparent 55%, rgb(29 58 66 / 0.25)),
			linear-gradient(180deg, rgb(52 50 42 / 0.94), rgb(18 19 15 / 0.94));
		border: 1px solid rgb(0 0 0 / 0.6);
		box-shadow:
			inset 0 3px 0 var(--kc),
			inset 0 4px 0 rgb(255 255 255 / 0.12),
			0 6px 16px -6px rgb(0 0 0 / 0.85),
			0 0 14px -6px var(--kc);
		color: var(--kn-text);
		transition: transform 0.08s;
	}
	.kn-plate > * {
		transform: skewX(8deg);
	}
	.kn-plate.hot {
		transform: skewX(-8deg) translateY(-3px) scale(1.04);
	}
	.kn-plate.out {
		opacity: 0.5;
		filter: saturate(0.3);
	}
	.kn-name {
		grid-column: 1 / -1;
		max-width: 12ch;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: 800 clamp(9px, 1.25vw, 12px) var(--kn-font);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--kc);
	}
	.kn-pct {
		font: 800 clamp(20px, 3.6vw, 36px) / 1 var(--kn-font);
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.7),
			0 0 12px rgb(0 0 0 / 0.5);
	}
	.kn-pct small {
		font-size: 0.5em;
		margin-left: 1px;
		opacity: 0.8;
	}
	.kn-stocks {
		display: flex;
		gap: 3px;
		justify-self: end;
		padding-bottom: 4px;
	}
	.kn-stocks i {
		width: clamp(6px, 0.9vw, 9px);
		height: clamp(6px, 0.9vw, 9px);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff, var(--kc) 55%, rgb(0 0 0 / 0.5));
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.6);
	}
	.kn-stocks i.gone {
		background: rgb(0 0 0 / 0.45);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.8);
	}
	.kn-keys {
		position: absolute;
		left: 8px;
		top: 8px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		max-width: 60%;
		margin: 0;
		padding: 4px 10px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(42 40 32 / 0.8), rgb(14 15 12 / 0.8));
		box-shadow: inset 0 1px 0 rgb(255 220 170 / 0.1);
		color: #d8d2c4;
		font: 600 11px var(--kn-font);
		pointer-events: none;
	}
	.kn-keys b {
		color: #ffc43c;
		font-weight: 800;
	}
	.kn-touch {
		position: absolute;
		inset: auto 0 0 0;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		padding: 6px;
		pointer-events: none;
	}
	.kn-pad {
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-end;
		justify-content: flex-end;
		gap: 5px;
		max-width: 60%;
		pointer-events: auto;
	}
	.kn-pad.stick {
		max-width: 40%;
		justify-content: flex-start;
	}
	.kn-b {
		min-width: 44px;
		height: 44px;
		border-radius: 8px;
		background: linear-gradient(180deg, rgb(83 86 63 / 0.8), rgb(42 44 34 / 0.85));
		border: 1px solid rgb(255 196 60 / 0.5);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.18),
			0 2px 6px rgb(0 0 0 / 0.5);
		color: var(--kn-text);
		font: 800 15px var(--kn-font);
		touch-action: none;
	}
	.kn-b:active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45);
	}
	.kn-b.atk {
		border-radius: 50%;
		width: 52px;
		height: 52px;
		font-size: 10px;
		letter-spacing: 0.02em;
	}
	.kn-b.a {
		border-color: #ffc43c;
		color: #ffd27a;
	}
	.kn-b.s {
		border-color: #4ac8ff;
		color: #4ac8ff;
	}
	.kn-b.b {
		border-color: #ff8a2a;
		color: #ff8a2a;
	}
	.kn-b.g {
		border-color: #c48aff;
		color: #c48aff;
	}
	.kn-b.d {
		border-color: #9fe8b0;
		color: #9fe8b0;
	}
	.kn-four {
		display: grid;
		grid-template-columns: repeat(2, 52px);
		gap: 5px;
	}
	.kn-extra {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 5px;
	}
	.kn-b.sm {
		padding: 0 8px;
		font-size: 10px;
		letter-spacing: 0.04em;
	}
	.kn-pause {
		position: absolute;
		top: 8px;
		right: 8px;
		width: 44px;
		height: 44px;
		border-radius: 8px;
		background: linear-gradient(180deg, rgb(83 86 63 / 0.75), rgb(42 44 34 / 0.8));
		border: 1px solid rgb(255 196 60 / 0.45);
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.16);
		color: var(--kn-text);
		font-size: 13px;
		cursor: pointer;
		z-index: 3;
	}
	.kn-pause:hover,
	.kn-pause:focus-visible {
		border-color: var(--kn-edge);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 0 12px var(--kn-glow);
	}
	.kn-pause:active {
		transform: translateY(2px);
	}
	.kn-cover {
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
		color: var(--kn-text);
		z-index: 2;
	}
	.kn-box {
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
		animation: kn-pop 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	@keyframes kn-pop {
		from {
			opacity: 0;
			transform: scale(0.95);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.kn-box {
			animation: none;
		}
	}
	.kn-kick {
		margin: 0;
		color: #ffb46a;
		font: 700 12px var(--kn-font);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.kn-t {
		margin: 0;
		font: 800 26px var(--kn-font);
		letter-spacing: 0.06em;
		text-align: center;
		background: linear-gradient(180deg, #fff0a0, #ffb43a 55%, #ff4418);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 2px 0 rgb(0 0 0 / 0.5)) drop-shadow(0 0 10px rgb(255 90 26 / 0.45));
	}
	.kn-t.lost {
		background: linear-gradient(180deg, #ffe0c8, #ff6a3a 55%, #9a140c);
		-webkit-background-clip: text;
		background-clip: text;
	}
	.kn-sub {
		margin: 0;
		max-width: 52ch;
		text-align: center;
		color: #ddd4c2;
		font-size: 13px;
	}
	.kn-tabs {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(0 0 0 / 0.45), rgb(0 0 0 / 0.28));
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.kn-tab {
		min-height: 44px;
		padding: 0 15px;
		border-radius: 4px;
		background: transparent;
		border: 1px solid transparent;
		color: rgb(216 210 196 / 0.72);
		font: 700 13px var(--kn-font);
		letter-spacing: 0.04em;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.kn-tab:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.kn-tab[aria-selected='true'] {
		border-color: #ffc46a;
		background: linear-gradient(180deg, #f0b860, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 12px -2px rgb(255 120 24 / 0.6);
		color: #1e1206;
		text-shadow: 0 1px 0 rgb(255 230 180 / 0.35);
	}
	.kn-panel {
		width: 100%;
		min-height: 0;
		flex: 1 1 auto;
		overflow: auto;
		overscroll-behavior: contain;
	}
	.kn-rows,
	.kn-tips {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 6px;
	}
	.kn-rows li {
		display: grid;
		grid-template-columns: minmax(128px, auto) 1fr;
		align-items: center;
		gap: 4px 12px;
		padding: 7px 10px;
		border-radius: 4px;
		background: linear-gradient(180deg, rgb(255 230 180 / 0.055), rgb(255 230 180 / 0.018));
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.06);
	}
	.kn-combo {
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
		color: var(--kn-text);
		font: 800 12px var(--kn-font);
		white-space: nowrap;
	}
	kbd[data-k='a'] {
		color: #ffd27a;
		border-color: #ffc43c;
	}
	kbd[data-k='s'] {
		color: #4ac8ff;
		border-color: #4ac8ff;
	}
	kbd[data-k='b'] {
		color: #ff8a2a;
		border-color: #ff8a2a;
	}
	kbd[data-k='d'] {
		color: #9fe8b0;
		border-color: #9fe8b0;
	}
	kbd[data-k='g'] {
		color: #c48aff;
		border-color: #c48aff;
	}
	.kn-plus,
	.kn-then {
		font-style: normal;
		color: #aaa;
		font-weight: 800;
		font-size: 12px;
	}
	.kn-then {
		color: #ffb43a;
		font-size: 16px;
		padding: 0 1px;
	}
	.kn-what {
		display: flex;
		flex-direction: column;
		font-size: 13px;
		line-height: 1.3;
	}
	.kn-what b {
		color: var(--kn-text);
	}
	.kn-what small {
		color: #b8ae9c;
		font-size: 12px;
	}
	.kn-tips li {
		padding: 7px 10px 7px 26px;
		position: relative;
		border-radius: 4px;
		background: linear-gradient(180deg, rgb(255 230 180 / 0.055), rgb(255 230 180 / 0.018));
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.06);
		font-size: 13px;
		line-height: 1.35;
	}
	.kn-tips li::before {
		content: '◆';
		position: absolute;
		left: 9px;
		color: #ff8a1a;
		font-size: 10px;
		top: 9px;
	}
	.kn-btns {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.kn-btn {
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
		font: 800 14px var(--kn-font);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.kn-btn:hover {
		transform: translateY(-1px);
	}
	.kn-btn:focus-visible {
		outline: 2px solid #ffc43c;
		outline-offset: 2px;
	}
	.kn-btn:active {
		transform: translateY(2px);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.3);
	}
	.kn-btn.ghost {
		border-color: var(--kn-edge);
		background: linear-gradient(180deg, #53563f, #2a2c22);
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 12px var(--kn-glow);
		color: var(--kn-text);
	}
	.kn-btn.ghost:hover {
		border-color: #ffc43c;
		background: linear-gradient(180deg, #64684c, #34372a);
	}
	@media (prefers-reduced-motion: reduce) {
		.kn-btn {
			transition: none;
			transform: none !important;
		}
	}
	/* the final table */
	.kn-table {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0 4px;
		font-size: 14px;
	}
	.kn-table th {
		padding: 2px 10px;
		text-align: left;
		color: #a89e8c;
		font: 700 11px var(--kn-font);
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.kn-table td {
		padding: 8px 10px;
		background: linear-gradient(180deg, rgb(255 230 180 / 0.055), rgb(255 230 180 / 0.018));
		box-shadow: inset 0 1px 0 rgb(255 230 180 / 0.06);
	}
	.kn-table td:first-child {
		border-radius: 4px 0 0 4px;
		font-weight: 800;
		color: #ffd27a;
	}
	.kn-table td:last-child {
		border-radius: 0 4px 4px 0;
	}
	.kn-table tr.you td {
		background: linear-gradient(180deg, rgb(255 196 60 / 0.2), rgb(255 150 40 / 0.08));
		box-shadow:
			inset 0 1px 0 rgb(255 230 180 / 0.2),
			inset 0 -1px 0 rgb(255 196 60 / 0.25);
	}
	.kn-dot {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 8px;
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.6);
	}
	.kn-pay {
		margin: 0;
		color: #a89e8c;
		font-size: 13px;
	}
	.kn-pay.got {
		color: #b3bd7e;
		font: 800 16px var(--kn-font);
		letter-spacing: 0.04em;
	}
	@media (max-height: 420px) {
		.kn-box {
			padding: 8px 10px;
			gap: 5px;
		}
		.kn-t {
			font-size: 18px;
		}
		.kn-sub {
			font-size: 12px;
		}
		.kn-rows li,
		.kn-table td {
			padding: 4px 6px;
		}
		.kn-btn {
			min-height: 44px;
		}
	}
	@media (max-width: 480px) {
		.kn-rows li {
			grid-template-columns: 1fr;
		}
	}
</style>
