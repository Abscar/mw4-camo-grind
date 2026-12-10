<script lang="ts">
	/**
	 * A trip on the highway (trips.ts, carRun.ts "A TRIP"; 2026-12-02, the user: "man kör ut ur garaget och kör på
	 * motorvägen, navigatorn säger åt dig när du ska svänga av, du kan ju visa navigatorns vita linje som guidar dig,
	 * subtil men tydlig"). Over everything, like the Brawl Club's fights: the drive there, the place's painted
	 * picture with what it says, the drive home (or fast travel once you know the way), back in your garage.
	 * The road is the car run's own drawing (carRunArt.ts); the navigator's voice is recorded (soundMap 'gps-…').
	 * Every drive opens with a cutscene (2026-12-02, the user: "en cutscene så fort man lämnar garaget eller ska åka
	 * någonstans … börjar så som vi har det på main-menyn. Att man först ser oss åka från sidan och sen pannar det bak
	 * till att vi ser bilen i röven och sen börjar vi köra"): the title screen's shot from the side (TitleDrive), a
	 * whip of the camera past the car seen from its rear quarter (GPT, tripPics 'v70-34'), and it lands behind the car
	 * on the road as the drive starts. Space / Enter / a click skips it; reduced motion has none.
	 * 2026-12-03 (the user: "zooma in i bilen där det dunkas o han tar sista blosset på en holk innan han gasar upp o vevar
	 * upp rutan"): between the side shot and the whip the camera dives into the driver's window and we're inside (CarCabin).
	 * No music of its own: the HQ's song (the desktop game's title music) simply plays on while you drive.
	 */
	import { onDestroy, onMount, untrack } from 'svelte';
	import { TRIP_TEXT as T } from '#lib/i18n/mayhem.ts';
	import { CarRun, cleanHeat, TRIP_VMAX, V0 } from '#lib/mayhem/carRun.ts';
	import { drawCarRun } from '#lib/mayhem/carRunArt.ts';
	import type { Keys } from '#lib/mayhem/controls.ts';
	import type { RideDraw } from '#lib/mayhem/garage.ts';
	import type { MayhemSound } from '#lib/mayhem/sound.ts';
	import { HOME, placeOf, planTo, POLAREN, type Place } from '#lib/mayhem/trips.ts';
	import { SOPPA_PAY, SOPPA_TEXT as S, type SoppaStage } from '#lib/mayhem/soppa.ts';
	import { tripPic, tripUrl } from '#lib/mayhem/tripPics.ts';
	import TitleDrive from './TitleDrive.svelte';
	import CarCabin, { CABIN_MS, preloadCabin } from './CarCabin.svelte';
	import MadnessSkeddbar from './MadnessSkeddbar.svelte';
	import type { DrinkId } from '#lib/mayhem/barDrinks.ts';
	import type { BarEvent } from '#lib/mayhem/barWalk.ts';
	import type { Look } from '#lib/mayhem/painter.ts';
	import { SCENE_GATE, readScenes, sceneForPlace, type Scene } from '#lib/mayhem/scenes.ts';
	import MadnessScenePlay from './MadnessScenePlay.svelte';

	interface Props {
		place: Place;
		/** fast travel: straight to the place (no drive there) */
		skip: boolean;
		ride: RideDraw | null;
		keys: Keys;
		sfx: MayhemSound;
		touchy: boolean;
		shake: boolean;
		/** you got there by driving: fast travel opens for this place */
		onseen: (id: string) => void;
		/** the police fined you: the page takes it off the wallet */
		onfine: (n: number) => void;
		/** the game's cash, and where Skeddbar's slot machine books what it takes and pays */
		wallet: number;
		onslot: (net: number) => void;
		/** a drink bought at Skeddbar's counter (barDrinks.ts): true = paid */
		ondrinkbuy?: (id: DrinkId) => boolean;
		/** your operator (and his gym size), walking inside the place (Skeddbar, 2026-12-03) */
		look: Look;
		grow?: number;
		onclose: () => void;
		/** on the road (true) or at the place (false): the page plays the highway song only while you drive (music.ts) */
		onroad?: (on: boolean) => void;
		/** walking around inside the place (Skeddbar): its song plays (music.ts) */
		onbar?: (on: boolean) => void;
		/** Soppatorsk (soppa.ts): how far the quest has come, the page saving the next stage, and paying the reward */
		soppa?: SoppaStage;
		onsoppa?: (s: SoppaStage) => void;
		onpay?: (n: number) => void;
	}
	let { place, skip, ride, keys, sfx, touchy, shake, onseen, onfine, wallet, onslot, ondrinkbuy, look, grow = 0, onclose, onroad, onbar, soppa, onsoppa, onpay }: Props = $props();

	const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	const dest = untrack(() => place);
	type Phase = 'out' | 'there' | 'back';
	let phase = $state<Phase>(untrack(() => (skip ? 'there' : 'out')));
	let paused = $state(false);
	$effect(() => {
		onroad?.(phase !== 'there');
	});
	/** the black between the scenes: 1 = black */
	let dark = $state(1);
	let stats = $state('');
	/** where you got to: the place you set off for, or (a free drive) the hidden spot whose exit you took */
	let there = $state<Place>(untrack(() => place));
	const pic = $derived(tripUrl(there.id));
	/** more painted pictures of the place (`<id>-2` pulling in, `<id>-3` …; the stash's own three, 2026-12-04): the arrival
	 *  fades slowly from one to the next, `-2` first, then the main picture, then the rest */
	const slides = $derived(
		[tripUrl(`${there.id}-2`), pic, tripUrl(`${there.id}-3`)].filter((u): u is string => !!u)
	);

	let canvas: HTMLCanvasElement | undefined = $state();
	let run: CarRun | null = null;
	let raf = 0;
	let last = 0;
	const held = { left: false, right: false, hand: false, gas: false, brake: false };
	/** the wanted level (carRun.ts "THE POLICE, REBUILT": escapes so far) is kept between drives, on this device */
	const HEAT_KEY = 'mw4-camo-grind:madness-heat';
	let heatSaved = 0;
	function loadHeat() {
		try {
			return cleanHeat(Number(localStorage.getItem(HEAT_KEY) ?? 0));
		} catch {
			return 0;
		}
	}
	function saveHeat(n: number) {
		heatSaved = n;
		try {
			localStorage.setItem(HEAT_KEY, String(n));
		} catch {
			/* private mode: the heat is only for this drive */
		}
	}
	const seedNow = () => (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0;

	/** the drive came out of the cutscene: no fade from black, the engine has already started */
	let cut = false;
	function startDrive(to: Place, fromIntro = false) {
		run = new CarRun(seedNow(), { ...planTo(to, { soppa }), heat: loadHeat() });
		heatSaved = run.heat;
		// for the check scripts (read only; like the page's window.__mayhem)
		(window as unknown as { __mhTrip: CarRun | null }).__mhTrip = run;
		last = 0;
		cut = fromIntro;
		dark = fromIntro ? 0 : 1;
		if (!fromIntro) sfx.play({ t: 'car', e: 'start' });
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(frame);
	}

	// ---------- the cutscene before a drive ----------
	/** the shot from the side this long, then the camera dives into the driver's window (ZOOM_MS) and we're inside
	 *  the car (CarCabin, CABIN_MS: the holk, the bass, the window up, the rev), then it whips round behind the car;
	 *  the road is under it from CUT_MS into the whip */
	const SIDE_MS = 2000;
	const ZOOM_MS = 700;
	const CUT_MS = 430;
	const WHIP_MS = 950;
	let intro = $state<'side' | 'zoom' | 'cabin' | 'swing' | null>(null);
	/** the cabin has started (it stays under the whip once it has) */
	let inCab = $state(false);
	/** where the driver's window is on screen in the title's side shot (the zoom aims at it) */
	let winAt = $state('76% 78%');
	let introEl: HTMLDivElement | undefined = $state();
	/** TitleDrive's stage (1920 × 1080, covered, pushed 82 % to the right) and its front side window at (1469, 840) */
	function aimAtWindow() {
		const w = introEl?.clientWidth ?? 0;
		const h = introEl?.clientHeight ?? 0;
		if (!w || !h) return;
		const sc = Math.max(w / 1920, h / 1080);
		const x = (w - 1920 * sc) * 0.82 + 1469 * sc;
		const y = (h - 1080 * sc) * 0.5 + 840 * sc;
		winAt = `${Math.round(x)}px ${Math.round(y)}px`;
	}
	/** the road view eases into place as the camera lands behind the car */
	let settle = $state(false);
	let introTo = $state<Place>(dest);
	let introTimers: ReturnType<typeof setTimeout>[] = [];
	const quarter = tripUrl('v70-34');
	function clearIntro() {
		for (const t of introTimers) clearTimeout(t);
		introTimers = [];
	}
	/** set off for a place: the cutscene, then the drive. The cutscene only plays when you leave the HQ (2026-12-09, the user:
	 *  "när man lämnar HQ räcker"): the drive home and on to Polaren just fade in on the road. */
	function leave(to: Place, scene = true) {
		clearIntro();
		introTo = to;
		if (reduce || !scene) {
			startDrive(to);
			return;
		}
		run = null;
		cancelAnimationFrame(raf);
		intro = 'side';
		inCab = false;
		settle = false;
		dark = 1;
		requestAnimationFrame(() => {
			dark = 0;
			aimAtWindow();
		});
		sfx.play({ t: 'car', e: 'start' });
		preloadCabin().catch(() => {});
		const out = SIDE_MS + ZOOM_MS + CABIN_MS;
		introTimers = [
			setTimeout(() => (intro = 'zoom'), SIDE_MS),
			setTimeout(() => (inCab = true), SIDE_MS + ZOOM_MS * 0.55),
			setTimeout(() => (intro = 'cabin'), SIDE_MS + ZOOM_MS),
			setTimeout(() => {
				intro = 'swing';
				sfx.play({ t: 'car', e: 'pass' });
			}, out),
			setTimeout(() => {
				settle = true;
				startDrive(to, true);
			}, out + CUT_MS),
			setTimeout(() => {
				intro = null;
				inCab = false;
			}, out + WHIP_MS),
			setTimeout(() => (settle = false), out + CUT_MS + 1000)
		];
	}
	function skipIntro() {
		if (!intro) return;
		clearIntro();
		intro = null;
		inCab = false;
		settle = false;
		if (!run) startDrive(introTo, true);
	}
	function arrive() {
		const r = run;
		run = null;
		cancelAnimationFrame(raf);
		quiet();
		if (phase === 'back') {
			onclose();
			return;
		}
		// the drive to Polaren: delivered or too late, over the last frame of the road
		if (r?.trip?.mate?.rescue) {
			rescueEnd = r.rescued ? 'saved' : 'late';
			try {
				lastFrame = canvas?.toDataURL('image/jpeg', 0.86) ?? null;
			} catch {
				lastFrame = null;
			}
			onsoppa?.(rescueEnd);
			if (rescueEnd === 'saved') onpay?.(SOPPA_PAY);
			there = POLAREN;
			stats = '';
			phase = 'there';
			requestAnimationFrame(() => (dark = 0));
			return;
		}
		if (r) stats = T.stats(Math.round(r.t), r.wrecks, r.missed) + (r.fines ? ` · ${T.fined(r.fineTotal)}` : '');
		// (a free drive ends where its exit led)
		const spot = r?.trip?.free ? placeOf(r.exitTo) : null;
		if (spot) there = spot;
		onseen(there.id);
		phase = 'there';
		sceneOnArrival();
		requestAnimationFrame(() => (dark = 0));
	}
	/** a scene made in the Studio to play when you arrive here ("Plays when … I arrive somewhere with the car", 2026-12-10) */
	let arrScene = $state.raw<Scene | null>(null);
	function sceneOnArrival() {
		try {
			arrScene = sceneForPlace(readScenes(localStorage), there.id, SCENE_GATE.cleared);
		} catch {
			arrScene = null;
		}
	}
	/** how the drive to Polaren ended, and the road's last frame behind his plate */
	let rescueEnd = $state<'saved' | 'late' | null>(null);
	let lastFrame = $state<string | null>(null);
	/** Macken: grab the can, then set off for Polaren from here */
	function grabCan() {
		onsoppa?.('can');
		sfx.play({ t: 'car', e: 'start' });
		requestAnimationFrame(() => toHimBtn?.focus());
	}
	let toHimBtn: HTMLButtonElement | undefined = $state();
	function driveToHim() {
		inside = false;
		stats = '';
		phase = 'out';
		leave(POLAREN, false);
	}
	function quiet() {
		sfx.ambience(null);
		sfx.drift(null);
	}
	function goHome(fast: boolean) {
		if (fast) {
			onclose();
			return;
		}
		phase = 'back';
		leave(HOME, false);
	}

	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		const r = run;
		const cv = canvas;
		if (!r || !cv) return;
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
		last = now;
		if (!paused && !document.hidden) {
			r.step(dt, held.left, held.right, held.hand, held.gas, held.brake);
			if (r.trip && r.heat !== heatSaved) saveHeat(r.heat);
			for (const e of r.events) {
				if (e.t === 'crash') sfx.play({ t: 'car', e: 'crash' });
				else if (e.t === 'respawn') sfx.play({ t: 'car', e: 'start' });
				else if (e.t === 'fine') onfine(e.n);
				else if (e.t === 'cop' && e.k === 'wreck') sfx.play({ t: 'car', e: 'crash' });
				else if (e.t === 'near' || e.t === 'pass') sfx.play({ t: 'car', e: 'pass' });
				else if (e.t === 'soppa') {
					if (e.k === 'late') sfx.play({ t: 'car', e: 'crash' });
					else sfx.clip('gps-exit', false);
				}
				// (the voice says "on the right": a left exit gets the words on screen, not that line)
				else if (e.t === 'nav' && !(e.k === 'soon' && r.exitSide < 0)) sfx.clip(`gps-${e.k}`, false);
			}
			// fade in from black at the start, out to black down the exit
			const want = r.exiting ? Math.min(1, Math.max(0, (r.hold - 1.1) / 0.8)) : cut ? 0 : Math.max(0, 1 - r.t / 0.7);
			if (Math.abs(want - dark) > 0.01) dark = want;
		}
		const k = Math.max(0, Math.min(1, (r.v - V0) / (TRIP_VMAX - V0)));
		const on = !paused && !r.ended;
		const engine = on && !r.crashed;
		sfx.hold(paused);
		// the siren follows the patrol car: louder the closer it is, gone when they give up
		const cop = r.cop;
		const near = cop && !cop.gone ? Math.max(0.25, 1 - Math.abs(cop.z - r.dist - 4) / 70) : 0;
		sfx.ambience(
			on
				? {
						...(engine ? { 'bil-motor': { vol: r.exiting ? 0.55 : 0.75 + 0.2 * k, rate: 0.82 + 0.26 * k } } : {}),
						...(near > 0 ? { 'polis-siren': { vol: near, rate: 1 } } : {})
					}
				: null
		);
		sfx.drift(engine && r.skid > 0.02 ? { speed: 0, skid: r.skid, drifting: true, finished: false, skidOnly: true } : null);
		// the road fills the box (the same 16:9 as the game's stage)
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
		if (w && h) {
			if (cv.width !== w || cv.height !== h) {
				cv.width = w;
				cv.height = h;
			}
			const c = cv.getContext('2d');
			if (c) drawCarRun(c, r, w, h, shake && !reduce && !paused, ride);
		}
		if (r.ended) arrive();
	}

	// ---------- keys ----------
	const keyOf = $derived.by(() => {
		const m = new Map<string, keyof typeof held>();
		for (const k of [...keys.left, 'ArrowLeft']) if (k) m.set(k, 'left');
		for (const k of [...keys.right, 'ArrowRight']) if (k) m.set(k, 'right');
		// (2026-12-04: up = gas, down = brake / back up; W is the gas here, so the handbrake keeps Space)
		for (const k of [...keys.jump, 'Space']) if (k && k !== 'KeyW') m.set(k, 'hand');
		for (const k of ['ArrowUp', 'KeyW']) m.set(k, 'gas');
		for (const k of [...keys.down, 'ArrowDown']) if (k) m.set(k, 'brake');
		return m;
	});
	let pauseBtn: HTMLButtonElement | undefined = $state();
	let homeBtn: HTMLButtonElement | undefined = $state();
	/** inside the place (Skeddbar: the bar and Abscar's Fortune) */
	let inside = $state(false);
	$effect(() => {
		onbar?.(inside && phase === 'there');
	});
	let insideEl = $state<{ back: () => void }>();
	/** walking in the bar: the HQ's jump / land / dash sounds (footsteps stay silent, like at home) */
	function barSound(e: BarEvent) {
		if (e.t === 'jump') sfx.play({ t: 'jump', n: e.n });
		else if (e.t === 'land') sfx.play({ t: 'land', hard: true });
		else if (e.t === 'dash') sfx.play({ t: 'dash' });
	}
	function leaveInside() {
		inside = false;
		requestAnimationFrame(() => homeBtn?.focus());
	}
	function setPaused(p: boolean) {
		if (phase === 'there') return;
		paused = p;
		held.left = held.right = held.hand = held.gas = held.brake = false;
		if (p) requestAnimationFrame(() => pauseBtn?.focus());
	}
	function keydown(e: KeyboardEvent) {
		// a Studio scene on arrival takes the keys itself (MadnessScenePlay)
		if (arrScene) return;
		if (intro) {
			// the cutscene: any of the usual keys skips it
			if (['Space', 'Enter', 'Escape', 'NumpadEnter'].includes(e.code)) {
				e.preventDefault();
				e.stopPropagation();
				if (!e.repeat) skipIntro();
			}
			return;
		}
		if (inside) {
			// inside the place its own buttons take the keys; Esc steps back out
			if (e.code === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				if (!e.repeat) insideEl?.back();
			}
			return;
		}
		if (e.code === 'Escape' || (e.code === 'KeyP' && phase !== 'there')) {
			e.preventDefault();
			e.stopPropagation();
			if (e.repeat) return;
			if (phase === 'there') onclose();
			else setPaused(!paused);
			return;
		}
		if (phase === 'there' || paused) return;
		const k = keyOf.get(e.code);
		if (!k) return;
		e.preventDefault();
		e.stopPropagation();
		held[k] = true;
	}
	function keyup(e: KeyboardEvent) {
		// inside the place (walking in Skeddbar) the keys are its own: don't swallow their key-ups here
		if (inside) return;
		const k = keyOf.get(e.code);
		if (!k) return;
		e.stopPropagation();
		held[k] = false;
	}
	const hold = (k: keyof typeof held) => ({
		onpointerdown: (e: PointerEvent) => {
			e.preventDefault();
			held[k] = true;
		},
		onpointerup: () => (held[k] = false),
		onpointercancel: () => (held[k] = false),
		onpointerleave: () => (held[k] = false)
	});

	$effect(() => {
		if (phase === 'there') requestAnimationFrame(() => homeBtn?.focus());
	});

	onMount(() => {
		sfx.unlock();
		sfx.preload(['bil-motor', 'bil-start', 'bil-forbi', 'bil-krasch', 'polis-siren', 'gps-start', 'gps-soon', 'gps-now', 'gps-miss', 'gps-exit', 'kupe-ruta', 'kupe-gas', 'rok-in', 'rok-storpuff']);
		tripPic('skylt');
		window.addEventListener('keydown', keydown, true);
		window.addEventListener('keyup', keyup, true);
		const blur = () => (held.left = held.right = held.hand = held.gas = held.brake = false);
		window.addEventListener('blur', blur);
		if (phase === 'out') leave(dest);
		else {
			// (fast travel: straight there, and its scene too)
			sceneOnArrival();
			requestAnimationFrame(() => (dark = 0));
		}
		return () => {
			window.removeEventListener('keydown', keydown, true);
			window.removeEventListener('keyup', keyup, true);
			window.removeEventListener('blur', blur);
		};
	});
	onDestroy(() => {
		cancelAnimationFrame(raf);
		clearIntro();
		sfx.hold(false);
		quiet();
	});
</script>

<div class="tr" data-phase={phase}>
	{#if phase !== 'there'}
		<canvas bind:this={canvas} class="tr-road" class:settle aria-label={phase === 'out' ? introTo.name : HOME.name}></canvas>
		{#if intro}
			<!-- the cutscene: the title's shot from the side, then the camera whips round behind the car -->
			<div
				class="tr-intro"
				class:swing={intro === 'swing'}
				class:zoom={intro === 'zoom'}
				class:cab={inCab}
				style:--win={winAt}
				bind:this={introEl}
				onpointerdown={skipIntro}
				role="presentation"
			>
				{#if !inCab || intro === 'zoom'}<div class="tr-side"><TitleDrive always /></div>{/if}
				{#if inCab}<div class="tr-cab"><CarCabin {sfx} /></div>{/if}
				{#if quarter}<img class="tr-q" src={quarter} alt="" draggable="false" />{/if}
				<p class="tr-to"><small>{T.headingFor}</small>{(phase === 'out' ? introTo : HOME).name}</p>
				<p class="tr-skip">{T.skipIntro}</p>
			</div>
		{/if}
		{#if touchy && !paused && !intro}
			<div class="tr-touch">
				<button type="button" class="tr-pad" aria-label={T.left} {...hold('left')}>◀</button>
				<button type="button" class="tr-pad hand" aria-label={T.hand} {...hold('hand')}>{T.hand}</button>
				<button type="button" class="tr-pad" aria-label={T.right} {...hold('right')}>▶</button>
				<span class="tr-pedals">
					<button type="button" class="tr-pad" aria-label={T.brake} {...hold('brake')}>{T.brake}</button>
					<button type="button" class="tr-pad hand" aria-label={T.gas} {...hold('gas')}>{T.gas}</button>
				</span>
			</div>
		{/if}
		{#if !paused && !intro}
			<button type="button" class="tr-pause" aria-label={T.paused} onclick={() => setPaused(true)}>II</button>
		{/if}
		{#if paused}
			<div class="tr-cover" role="dialog" aria-modal="true" aria-labelledby="tr-p-h">
				<div class="tr-card">
					<h3 id="tr-p-h" class="font-head">{T.paused}</h3>
					<p class="tr-how">{T.how}</p>
					<div class="tr-btns">
						<button type="button" class="mh-btn primary" bind:this={pauseBtn} onclick={() => setPaused(false)}>{T.resume}</button>
						<button type="button" class="mh-btn" onclick={onclose}>{T.quit}</button>
					</div>
				</div>
			</div>
		{/if}
	{:else}
		<div class="tr-place" class:painted={!!pic || !!(rescueEnd && lastFrame)} style:background-image={rescueEnd && lastFrame ? `url(${lastFrame})` : slides[0] ? `url(${slides[0]})` : null}>
			{#if slides.length > 1}
				{#each slides.slice(1) as url, i (url)}
					<div class="tr-slide" class:of2={slides.length === 2} class:s2={i === 1} style:background-image={`url(${url})`} aria-hidden="true"></div>
				{/each}
			{/if}
			<div class="tr-plate">
				<p class="tr-k">{rescueEnd ? S.title : T.arrived}</p>
				<h2 class="font-head">{rescueEnd === 'saved' ? S.savedTitle : rescueEnd === 'late' ? S.lateTitle : there.name}</h2>
				<p class="tr-hello">{rescueEnd === 'saved' ? S.saved(SOPPA_PAY) : rescueEnd === 'late' ? S.late : there.hello}</p>
				{#if rescueEnd === 'late'}<p class="tr-soon">{S.wreckNote}</p>{/if}
				{#if there.id === 'macken' && !rescueEnd && (soppa === undefined || soppa === 'can')}
					<p class="tr-quest">{soppa === 'can' ? S.bought : S.call}</p>
				{/if}
				{#if there.soon}<p class="tr-soon">{T.soonHere}</p>{/if}
				{#if stats}<p class="tr-stats num">{stats}</p>{/if}
				<div class="tr-btns">
					{#if there.id === 'macken' && !rescueEnd && soppa === undefined}<button type="button" class="mh-btn primary" onclick={grabCan}>{S.buy}</button>{/if}
					{#if there.id === 'macken' && !rescueEnd && soppa === 'can'}<button type="button" class="mh-btn primary" bind:this={toHimBtn} onclick={driveToHim}>{S.toHim}</button>{/if}
					{#if there.inside}<button type="button" class="mh-btn primary" onclick={() => (inside = true)}>{T.goInside}</button>{/if}
					<button type="button" class="mh-btn" class:primary={!there.inside && !(there.id === 'macken' && !rescueEnd && (soppa === undefined || soppa === 'can'))} bind:this={homeBtn} onclick={() => goHome(false)}>{T.home}</button>
					<button type="button" class="mh-btn" onclick={() => goHome(true)}>{T.skipHome}</button>
				</div>
			</div>
		</div>
	{/if}
	{#if arrScene && phase === 'there'}<MadnessScenePlay scene={arrScene} {look} onend={() => ((arrScene = null), requestAnimationFrame(() => homeBtn?.focus()))} />{/if}
	{#if inside && phase === 'there'}<MadnessSkeddbar bind:this={insideEl} {wallet} {look} {grow} {keys} {touchy} onbook={onslot} onorder={(id) => ondrinkbuy?.(id) ?? false} onleave={leaveInside} onsound={barSound} />{/if}
	<div class="tr-dark" style:opacity={dark} aria-hidden="true"></div>
</div>

<style>
	.tr {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #050607;
		color: #fff;
		user-select: none;
		-webkit-user-select: none;
		touch-action: none;
	}
	.tr-road {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	/* the camera lands behind the car: the road slides in from the side and sharpens */
	.tr-road.settle {
		animation: tr-settle 0.95s cubic-bezier(0.12, 0.75, 0.2, 1) both;
	}
	@keyframes tr-settle {
		from {
			transform: translateX(-5%) scale(1.32);
			filter: blur(8px);
		}
		to {
			transform: none;
			filter: blur(0);
		}
	}
	.tr-intro {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #050607;
		cursor: pointer;
	}
	.tr-side {
		position: absolute;
		inset: 0;
		/* the push-in (and the dive) aim at the driver's window, where Abscar sits */
		transform-origin: var(--win, 42% 62%);
		animation: tr-push 2.7s ease-out both;
	}
	@keyframes tr-push {
		from {
			transform: scale(1);
		}
		to {
			transform: scale(1.08);
		}
	}
	/* the whip: the shot from the side smears away to the left, the rear-quarter view of the car sweeps past, and
	   the whole layer lets go of the road underneath */
	.tr-intro.swing {
		animation: tr-letgo 0.95s linear both;
	}
	@keyframes tr-letgo {
		0%,
		55% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	/* the dive: the side shot rushes into the driver's window and the cabin comes up out of it */
	.tr-intro.zoom .tr-side {
		animation: tr-dive 0.7s cubic-bezier(0.6, 0, 0.9, 0.5) both;
	}
	@keyframes tr-dive {
		from {
			transform: scale(1.06);
			filter: blur(0);
		}
		to {
			transform: scale(3.6);
			filter: blur(10px) brightness(1.35);
		}
	}
	.tr-cab {
		position: absolute;
		inset: 0;
		animation: tr-cab-in 0.4s ease-out both;
	}
	@keyframes tr-cab-in {
		from {
			opacity: 0;
			filter: blur(10px) brightness(1.4);
		}
		to {
			opacity: 1;
			filter: blur(0);
		}
	}
	.tr-intro.cab .tr-to {
		opacity: 0;
		animation: none;
		transition: opacity 0.3s;
	}
	.tr-intro.swing .tr-cab,
	.tr-intro.swing .tr-side {
		animation: tr-whip 0.6s cubic-bezier(0.55, 0, 0.9, 0.45) both;
	}
	@keyframes tr-whip {
		from {
			transform: scale(1.08);
			filter: blur(0);
		}
		45% {
			filter: blur(14px) brightness(0.8);
		}
		to {
			transform: translateX(24%) scale(1.6);
			filter: blur(22px) brightness(0.45);
		}
	}
	.tr-q {
		position: absolute;
		left: 50%;
		top: 64%;
		width: 60%;
		height: auto;
		opacity: 0;
		transform: translate(-50%, -50%);
		transform-origin: 50% 90%;
		pointer-events: none;
	}
	/* the car from its rear quarter comes round from the left, holds a beat in the middle, then drops back to where
	   the road view has it (small, low, dead centre) while that view takes over */
	.tr-intro.swing .tr-q {
		animation: tr-quarter 0.95s cubic-bezier(0.25, 0.6, 0.3, 1) both;
	}
	@keyframes tr-quarter {
		0% {
			opacity: 0;
			transform: translate(-135%, -50%) scale(1.15);
			filter: blur(14px);
		}
		18% {
			opacity: 0;
		}
		42% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
			filter: blur(0.6px);
		}
		58% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.97);
			filter: blur(0);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -40%) scale(0.4);
			filter: blur(5px);
		}
	}
	.tr-to {
		position: absolute;
		left: 4.5%;
		bottom: 11%;
		margin: 0;
		font-family: var(--font-head, inherit);
		font-size: clamp(26px, 4.4cqw, 54px);
		font-weight: 800;
		letter-spacing: 0.05em;
		line-height: 1;
		text-transform: uppercase;
		color: #f2f7fa;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.6), 0 0 26px rgb(0 0 0 / 0.7);
		animation: tr-title 0.7s 0.35s ease-out both;
		pointer-events: none;
	}
	.tr-to small {
		display: block;
		margin-bottom: 6px;
		font-size: 0.3em;
		font-weight: 600;
		letter-spacing: 0.22em;
		color: #9ff0c0;
	}
	@keyframes tr-title {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	.tr-skip {
		position: absolute;
		right: 3%;
		bottom: 10%;
		margin: 0;
		font-size: 12px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(230 236 240 / 0.55);
		pointer-events: none;
	}
	.tr-intro.swing .tr-to,
	.tr-intro.swing .tr-skip {
		opacity: 0;
		animation: none;
		transition: opacity 0.15s;
	}
	.tr-dark {
		position: absolute;
		inset: 0;
		background: #000;
		pointer-events: none;
		transition: opacity 0.12s linear;
	}
	.tr[data-phase='there'] .tr-dark {
		transition: opacity 0.9s ease;
	}
	.tr-pause {
		position: absolute;
		top: 9%;
		right: 2.2%;
		width: 44px;
		height: 44px;
		border-radius: 12px;
		border: 1px solid rgb(255 255 255 / 0.16);
		background: linear-gradient(180deg, rgb(38 44 50 / 0.82), rgb(12 15 18 / 0.86));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.14),
			0 6px 16px rgb(0 0 0 / 0.5);
		color: #e8ecee;
		font-weight: 800;
		letter-spacing: 0.08em;
		cursor: pointer;
		transition:
			transform 0.12s,
			background 0.12s;
	}
	.tr-pause:hover {
		background: linear-gradient(180deg, rgb(58 68 76 / 0.9), rgb(18 22 26 / 0.9));
	}
	.tr-pause:active {
		transform: scale(0.94);
	}
	.tr-touch {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 9%;
		display: flex;
		justify-content: space-between;
		align-items: end;
		padding: 0 3%;
		pointer-events: none;
	}
	/* gas and brake: a pair above the right-hand arrow */
	.tr-pedals {
		position: absolute;
		right: 3%;
		bottom: calc(clamp(64px, 12vw, 96px) + 12px);
		display: flex;
		gap: 10px;
		pointer-events: none;
	}
	.tr-pad {
		pointer-events: auto;
		width: clamp(64px, 12vw, 96px);
		height: clamp(64px, 12vw, 96px);
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.2);
		background: radial-gradient(circle at 35% 30%, rgb(70 80 88 / 0.7), rgb(14 17 20 / 0.72));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.18),
			0 8px 20px rgb(0 0 0 / 0.5);
		color: #f2f6f8;
		font-size: 26px;
		touch-action: none;
	}
	.tr-pad.hand {
		width: auto;
		height: 52px;
		padding: 0 18px;
		border-radius: 999px;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.tr-pad:active {
		transform: scale(0.95);
		background: radial-gradient(circle at 35% 30%, rgb(110 126 138 / 0.8), rgb(24 30 34 / 0.8));
	}
	.tr-cover {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: rgb(4 6 8 / 0.62);
		backdrop-filter: blur(3px);
	}
	.tr-card,
	.tr-plate {
		width: min(92%, 460px);
		padding: 22px 26px 24px;
		border-radius: var(--mx-r-lg, 18px);
		background:
			radial-gradient(120% 120% at 0% 0%, rgb(120 220 180 / 0.1), transparent 60%),
			linear-gradient(180deg, rgb(26 30 34 / 0.94), rgb(10 12 14 / 0.96));
		border: 1px solid rgb(255 255 255 / 0.12);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.1),
			0 24px 60px rgb(0 0 0 / 0.65);
	}
	.tr-card h3,
	.tr-plate h2 {
		margin: 0;
		letter-spacing: 0.04em;
		text-shadow: 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.tr-card h3 {
		font-size: 26px;
	}
	.tr-how {
		margin: 8px 0 0;
		font-size: 14px;
		line-height: 1.45;
		color: rgb(226 232 236 / 0.8);
	}
	.tr-btns {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 18px;
	}
	/* the place: its painting fills the box, the plate sits low on the left like a film title */
	.tr-place {
		position: absolute;
		inset: 0;
		display: grid;
		align-items: end;
		justify-items: start;
		padding: 5% 4.5%;
		background:
			radial-gradient(90% 70% at 50% 30%, rgb(40 90 70 / 0.35), transparent 70%),
			linear-gradient(180deg, #10171a, #050708);
		background-position: center;
		background-size: cover;
		overflow: hidden;
	}
	/* (a place with several pictures: they lie on top of the first and fade in one by one, slowly drifting closer) */
	.tr-slide {
		position: absolute;
		inset: 0;
		background-position: center;
		background-size: cover;
		opacity: 0;
		animation: tr-s1 21s ease-in-out infinite;
	}
	.tr-slide.s2 {
		animation-name: tr-s2;
	}
	.tr-slide.of2 {
		animation-name: tr-two;
		animation-duration: 14s;
	}
	@keyframes tr-s1 {
		0%,
		29% {
			opacity: 0;
			transform: scale(1);
		}
		35%,
		69% {
			opacity: 1;
		}
		70%,
		100% {
			opacity: 0;
			transform: scale(1.05);
		}
	}
	@keyframes tr-s2 {
		0%,
		62% {
			opacity: 0;
			transform: scale(1);
		}
		68%,
		94% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: scale(1.05);
		}
	}
	@keyframes tr-two {
		0%,
		42% {
			opacity: 0;
			transform: scale(1);
		}
		50%,
		92% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: scale(1.05);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tr-slide {
			animation: none;
		}
	}
	.tr-place::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, rgb(0 0 0 / 0.55), transparent 55%), linear-gradient(0deg, rgb(0 0 0 / 0.5), transparent 45%);
		pointer-events: none;
	}
	.tr-plate {
		position: relative;
		z-index: 1;
	}
	.tr-k {
		margin: 0 0 2px;
		font-size: 12px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #9ff0c0;
	}
	.tr-plate h2 {
		font-size: clamp(30px, 5cqw, 52px);
		line-height: 1;
	}
	.tr-quest {
		margin: 10px 0 0;
		padding: 8px 10px;
		border-left: 3px solid rgb(255 170 60 / 0.85);
		background: rgb(255 170 60 / 0.08);
		font-size: 14px;
		color: rgb(250 236 214 / 0.95);
	}
	.tr-hello {
		margin: 10px 0 0;
		font-size: 16px;
		color: rgb(236 240 242 / 0.92);
	}
	.tr-soon,
	.tr-stats {
		margin: 6px 0 0;
		font-size: 13px;
		color: rgb(210 218 222 / 0.65);
	}
</style>
