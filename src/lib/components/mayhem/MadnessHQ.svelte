<!--
	Abscars Madness: the headquarters you walk around instead of a menu (2026-11-28, the user: "remove the main menu,
	you walk around your own headquarters and picking things takes you to different places in it", "a bit
	Metroidvania"). hq.ts = the rules, hqRender.ts = the drawing. Walk (A/D), jump and double jump (Space), dash (C),
	ladders (W/S), use a station (E or Enter, or tap the prompt). Tap anywhere to walk there; tap a station to walk to
	it and open it. The map (top right) fast-travels to rooms you have seen.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { RideDraw } from '#lib/mayhem/garage.ts';
	import { Hq, HQ_NO_INPUT, FLOORS, HQ_W, MAP_CELL, ROOM_BY_ID, SPOTS, CHAIR_SPOT, VIEW_H, ZONES, areaAtWorld, offOf, rowBox, tierOf, zoneOf, type HqEvent, type HqInput, type RoomId, type Station, RIDES } from '#lib/mayhem/hq.ts';
	import { hqBeds } from '#lib/mayhem/hqSound.ts';
	import type { ClipName, LoopWant } from '#lib/mayhem/soundMap.ts';
	import { drawHq } from '#lib/mayhem/hqRender.ts';
	import { loadCarSprites } from '#lib/mayhem/carSprites.ts';
	import type { GunKind } from '#lib/mayhem/guns.ts';
	import type { GunPic, Look } from '#lib/mayhem/painter.ts';
	import { keyLabel, type Action } from '#lib/mayhem/controls.ts';
	import type { WsDeco } from '#lib/mayhem/workshop.ts';
	import type { HqMate } from '#lib/mayhem/hqWorkshopArt.ts';
	import { mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { REP_T } from '#lib/mayhem/gym.ts';
	import type { GymInfo } from '#lib/mayhem/gymArt.ts';
	import type { ClubDraw } from '#lib/mayhem/brawlClubArt.ts';
	import { HolkRun } from '#lib/mayhem/holkQuestRun.svelte.ts';
	import { STEPS as HOLK_STEPS } from '#lib/mayhem/holkQuest.ts';
	import HolkQuest from './HolkQuest.svelte';
	import { nearRoof, ROOF_STAIRS } from '#lib/mayhem/rooftop.ts';
	import { drawFireEscape } from '#lib/mayhem/rooftopArt.ts';
	import RooftopView from './RooftopView.svelte';
	import { countAt, rateOf, type Clicker } from '#lib/mayhem/burgerClicker.ts';
	import { PAD_SCREEN } from '#lib/mayhem/hqPadArt.ts';
	import { TV_X } from '#lib/mayhem/hqTvArt.ts';
	import { QUEST_NEAR, QUEST_TEXT, dailyQuests, dayKey, type DailyQuest } from '#lib/mayhem/dailyQuests.ts';
	import { drawQuestMates } from '#lib/mayhem/dailyQuestArt.ts';
	import { PadReader, type PadMap } from '#lib/mayhem/gamepad.ts';
	import type { SquadOp } from '#lib/squad-codec.ts';
	import DailyQuestCard from './DailyQuestCard.svelte';
	import { WHEEL_ICON, slicePos, wheelPick, wheelRooms, wheelStep } from '#lib/mayhem/hqWheel.ts';
	import { ICON } from '#lib/mayhem/uiIcons.ts';
	import { LOOKS, type Pose } from '#lib/mayhem/painter.ts';
	import { between, frameAt, moveOf, readMoves, toPose, type Frame } from '#lib/mayhem/moves.ts';
	import { readTakes, takeOf } from '#lib/mayhem/takes.ts';
	import { ANCHOR, backdropOf } from '#lib/mayhem/sceneEdit.ts';
	import { SCENE_GATE, markPlayed, readScenes, sceneAt, sceneFor, writeScenes, type Lib, type Scene } from '#lib/mayhem/scenes.ts';
	import { lookAt, type CamLook } from '#lib/mayhem/sceneCam.ts';
	import { playerGunPic } from '#lib/mayhem/playerGuns.ts';
	import { POSE_TEXT } from '#lib/i18n/mayhem.ts';

	let {
		active = true,
		look,
		gun,
		gunKind,
		keys,
		pickLabel = 'E',
		stats,
		startAt = 'war',
		go = null,
		seen = [],
		secret = false,
		deco = null,
		mates = [],
		ride = null,
		carsOwned = [],
		club = null,
		gym = null,
		grow = 0,
		clicker = null,
		quests = null,
		me = 'abscar',
		onclaim,
		onrep,
		onuse,
		onseen,
		onsound,
		ontv,
		pressFull = false,
		onchill
	}: {
		active?: boolean;
		look: Look;
		gun: GunPic | null;
		gunKind: GunKind | null;
		keys: Map<string, Action>;
		pickLabel?: string;
		stats: { cleared: number; total: number; free: number; levelName: string };
		startAt?: RoomId;
		/** jump to a room's station (fast travel); a new n = go again */
		go?: { n: number; id: RoomId } | null;
		seen?: string[];
		secret?: boolean;
		/** what the Workshop has bought (drawn in the rooms) */
		deco?: WsDeco | null;
		/** squad mates hanging out in the HQ */
		mates?: HqMate[];
		/** the car hall (garage.ts): your active car on the garage lift, the cars you own */
		ride?: RideDraw | null;
		carsOwned?: string[];
		/** the Brawl Club's story ladder + belt (brawlStory.ts) */
		club?: ClubDraw | null;
		/** the gym's numbers, how big your operator is drawn, and one rep done (the page saves it and says what it gave; grow = how built up you look, 0 … 1) */
		gym?: GymInfo | null;
		grow?: number;
		/** the Burger Clicker (burgerClicker.ts): the big screen under the Helipad's platform shows its count */
		clicker?: Clicker | null;
		/** the daily squad quests (dailyQuests.ts): the saved `camp.quests`, the operator you play, take a quest's cash (returns the pay) */
		quests?: unknown;
		me?: SquadOp;
		onclaim?: (id: string) => number;
		onrep?: () => { gained: number; capped: boolean; levelUp: number | null };
		onuse: (s: Station) => void;
		onseen?: (seen: RoomId[], secret: boolean) => void;
		onsound?: (e: HqEvent) => void;
		/** how loud the War room's info screen hisses right now (0 = not at all), every frame (hqTvArt.ts) */
		/** the HQ's looping sounds this frame (hqSound.ts): room beds, the printer, boots, the TV static */
		ontv?: (beds: Partial<Record<ClipName, LoopWant>>) => void;
		/** the money printer is full (it rustles instead of clacking) */
		pressFull?: boolean;
		/** sat down in / got up from the Admin room's chair (the page hides its buttons) */
		onchill?: (on: boolean) => void;
	} = $props();

	const hq = new Hq(untrack(() => startAt));
	// checks (headless, .claude/testing/hq-pieces): the HQ you walk in
	if (typeof window !== 'undefined') (window as unknown as { __mhHq?: Hq }).__mhHq = hq;
	/** Operation Holk, the hidden side quest (holkQuest.ts) */
	const holk = new HolkRun();
	/** the rooftop easter egg (rooftop.ts): standing at the fire escape, and up on the roof */
	let roofNear = $state(false);
	let onRoof = $state(false);
	const roofUnder = (c: CanvasRenderingContext2D, t: number, h: Hq) => {
		drawFireEscape(c, t);
		holk.under(c, t, h);
		if (qList.length) drawQuestMates(c, qList, t, h.p);
	};
	/** the daily squad quests (dailyQuests.ts): today's mates, the one you stand at (-1 = none), his card */
	let qDay = $state(dayKey(Date.now()));
	const qList = $derived<DailyQuest[]>(dailyQuests(quests, qDay, me));
	let qNear = $state(-1);
	let qOpen = $state(-1);
	let qTick = 0;
	const qCard = $derived(qOpen >= 0 ? (qList[qOpen] ?? null) : null);
	function qAt(): number {
		const p = hq.p;
		const r = hq.at.room;
		if (!r || p.climbing !== null || p.ride || !p.onGround) return -1;
		return qList.findIndex((q) => q.q.room === r.id && Math.abs(p.y - q.y) < 3 && Math.abs(p.x - q.x) < QUEST_NEAR);
	}
	function qClaim() {
		const q = qCard;
		if (!q || !q.done || q.got) return;
		const pay = onclaim?.(q.q.id) ?? 0;
		if (pay > 0) pop(`+$${pay}`, 'gain');
	}
	/**
	 * A PlayStation pad in the HQ (gamepad.ts, 2026-12-08 with the daily quests): stick / d-pad walks, ✕ or up jumps
	 * (and climbs), down drops, R1 dashes, □ is E (talk / use). On a quest card: ✕ takes the cash (or closes), ○ closes.
	 */
	const HQ_PAD: PadMap<'left' | 'right' | 'jump' | 'down' | 'dash'> = { left: ['left'], right: ['right'], up: ['jump'], cross: ['jump'], down: ['down'], r1: ['dash'] };
	const pad = new PadReader(HQ_PAD);
	let padSeen = $state(false);
	function padTick() {
		const r = pad.poll();
		if (!r) return;
		if (r.hit.length && !padSeen) padSeen = true;
		if (qOpen >= 0) {
			if (r.hit.includes('circle')) qOpen = -1;
			else if (r.hit.includes('cross') || r.hit.includes('square')) {
				if (qCard?.done && !qCard.got) qClaim();
				else qOpen = -1;
			}
			pad.forget(['left', 'right', 'jump', 'down', 'dash']);
			return;
		}
		if (!active || onRoof) return;
		if (holk.frozen) {
			if (r.hit.includes('cross') || r.hit.includes('square')) holk.use();
			return;
		}
		for (const [k, on] of r.changes) input[k] = on;
		if (r.hit.includes('square')) use();
	}
	hq.repT = REP_T;
	let lifting = $state(false);
	/** standing to attention (hq.ts togglePose) */
	let posing = $state(false);
	const poseLabel = $derived(keyLabel([...keys].find(([, a]) => a === 'emote')?.[0] ?? ''));
	/** the quick wheel (hqWheel.ts): open while its key is held, the slice you point at (-1 = none = stay) */
	let wheelOpen = $state(false);
	let wheelSel = $state(-1);
	let wheelBox: HTMLDivElement | undefined = $state();
	const wheelLabel = $derived(keyLabel([...keys].find(([, a]) => a === 'wheel')?.[0] ?? ''));
	function openWheel() {
		if (wheelOpen) return;
		wheelOpen = true;
		wheelSel = -1;
		mapOpen = false;
		Object.assign(input, HQ_NO_INPUT);
	}
	/** let go: land at the room you point at (nothing picked = stay where you are) */
	function closeWheel(go: boolean) {
		if (!wheelOpen) return;
		const id = go && wheelSel >= 0 ? wheelList[wheelSel] : null;
		wheelOpen = false;
		wheelSel = -1;
		if (id) travel(id);
	}
	function travel(id: RoomId) {
		if (hq.lift) stopLift();
		if (hq.posing) posing = hq.togglePose();
		hq.teleport(id);
	}
	function wheelPoint(e: PointerEvent) {
		if (!wheelBox) return;
		const r = wheelBox.getBoundingClientRect();
		const i = wheelPick(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width / 2, wheelList.length);
		if (i >= 0 || Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width * 0.15) wheelSel = i;
	}
	let pops = $state<{ id: number; text: string; tone: 'gain' | 'cooked' | 'lv' }[]>([]);
	let popN = 0;
	function pop(text: string, tone: 'gain' | 'cooked' | 'lv') {
		const id = ++popN;
		pops = [...pops.slice(-4), { id, text, tone }];
		window.setTimeout(() => (pops = pops.filter((p) => p.id !== id)), tone === 'lv' ? 3200 : 1300);
	}
	hq.secretFound = untrack(() => secret);
	// (rooms that share a place on the map count as that place: zoneOf; rooms that are gone are dropped)
	const seenSet = new Set<RoomId>(untrack(() => seen.filter((s): s is RoomId => ROOM_BY_ID.has(s as RoomId)).map(zoneOf)));
	seenSet.add(hq.room);
	let seenList = $state<RoomId[]>([...seenSet]);
	const wheelList = $derived(wheelRooms(seenList));
	// the page reads its save after this component starts: take in what it remembers when it arrives
	$effect(() => {
		const s = seen;
		const sec = secret;
		untrack(() => {
			let grew = false;
			for (const id of s)
				if (ROOM_BY_ID.has(id as RoomId) && !seenSet.has(zoneOf(id as RoomId))) {
					seenSet.add(zoneOf(id as RoomId));
					grew = true;
				}
			if (grew) seenList = [...seenSet];
			if (sec) hq.secretFound = true;
		});
	});
	// the page sends you somewhere (the Barbershop on the first start, or from the Locker)
	let goneN = 0;
	$effect(() => {
		const g = go;
		if (g && g.n !== goneN) {
			goneN = g.n;
			untrack(() => hq.teleport(g.id));
		}
	});
	// the vault door and the gold pile follow what the Workshop has bought
	$effect(() => {
		hq.vaultOpen = !!deco?.lv.vault;
		hq.pile = deco?.pile ?? 0;
	});
	let room = $state<RoomId>(hq.room);
	let near = $state<Station | null>(null);
	let banner = $state<{ n: number; id: RoomId } | null>({ n: 0, id: hq.room });
	let found = $state(false);
	let touchy = $state(false);
	/** smaller screens: the map folds into one button (CSS decides when); this is whether it is unfolded */
	let mapOpen = $state(false);
	let box: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let w = $state(960);
	let h = $state(540);
	const viewW = $derived(Math.min(HQ_W, (VIEW_H * w) / Math.max(1, h)));
	const cam = { x: 0, y: 0 };
	let camX = $state(0);
	let camY = $state(0);
	let reduce = false;
	const input: HqInput = { ...HQ_NO_INPUT };

	const STATION_NAME = $derived<Record<Station, string>>({ ...M.hq.stations, deploy: M.hq.deployTo(stats.levelName) });

	function camTarget() {
		// along the stretch of rooms you are on (a stretch narrower than the screen sits in the middle), and at the height
		// of the floor of the place you are in: each room fills the screen's height like before, wherever it is in the building
		const row = rowBox(hq.at.key);
		const tx = row.x1 - row.x0 <= viewW ? (row.x0 + row.x1 - viewW) / 2 : Math.max(row.x0, Math.min(row.x1 - viewW, hq.wx - viewW / 2));
		const ty = hq.wFloor - (hq.at.floor === 0 ? FLOORS[0] : FLOORS[1] - VIEW_H);
		return { tx, ty };
	}

	// ---------- a scene from the Director (scenes.ts): it plays where you stand, you get the controls back after ----------
	const sceneStore = (() => {
		try {
			return typeof localStorage === 'undefined' ? null : localStorage;
		} catch {
			return null;
		}
	})();
	type SceneDraw = { look: Look; x: number; y: number; scale: number; pose: Pose; gun: GunPic | null; rag?: { pts: { x: number; y: number }[]; s: number; facing: 1 | -1 } };
	/** the scene that is playing: its clock (ms), where it is anchored (art space of the area you are in), what it looks up */
	let cut: { s: Scene; t: number; ax: number; ay: number; lib: Lib } | null = null;
	/** a scene that waits for you to stand on the floor */
	let cutWait: Scene | null = null;
	let sceneDraw: SceneDraw[] | null = null;
	/** the recorded shots and effects of the scene that is playing */
	let sceneFx: { at: [number, number]; fx: ReturnType<typeof sceneAt>['fx'] } | null = null;
	let cutOn = $state(false);
	/** where the scene's actors stand (world), for its camera row (sceneCam.ts: zoom in on someone, shake, flash, freeze) */
	let cutAt: { x: number; y: number }[] = [];
	let cutFlash = $state(0);
	let cutCap = $state<string | null>(null);
	/** the HQ's view while a scene with a camera row plays: the shot's rectangle instead of the usual one */
	function filmView(): { scale: number; cam: { x: number; y: number } } {
		const base = { scale: (canvas?.width ?? 1) / viewW, cam };
		if (!cut || (!cut.s.cam?.length && !cut.s.efx?.length)) return base;
		const lk: CamLook = lookAt(cut.s, cut.t, cutAt, { x: cam.x, y: cam.y, w: viewW, h: VIEW_H });
		const fl = Math.round(lk.flash * 100) / 100;
		if (fl !== cutFlash) cutFlash = fl;
		const cp = lk.freeze ? lk.freeze.text : null;
		if (cp !== cutCap) cutCap = cp;
		return { scale: (canvas?.width ?? 1) / lk.view.w, cam: { x: lk.view.x, y: lk.view.y } };
	}
	let cutLines = $state<{ who: string; text: string }[]>([]);
	const whoName = (w: string) => (w === 'you' ? (POSE_TEXT.who[me] ?? POSE_TEXT.who.abscar) : (POSE_TEXT.who[w] ?? w));
	function startScene(s: Scene) {
		const moves = readMoves(sceneStore), takes = readTakes(sceneStore);
		// a scene made on this very room's painting plays on the same spot of the room as in the Studio; else from where you stand
		const bd = backdropOf(s), r = hq.at.room;
		const ax = r && bd.group === 'hq' && bd.id === `hq-${r.id}` && bd.w ? r.x0 + ANCHOR * Math.min(bd.w, r.x1 - r.x0) : hq.p.x;
		cut = { s, t: 0, ax, ay: hq.p.y, lib: { move: (id) => moveOf(moves, id), take: (id) => takeOf(takes, id) } };
		cutWait = null;
		Object.assign(input, HQ_NO_INPUT);
		closeWheel(false);
		cutLines = [];
		cutOn = true;
	}
	function endScene() {
		if (!cut) return;
		const s = cut.s;
		cut = null;
		sceneDraw = null;
		sceneFx = null;
		cutAt = [];
		cutFlash = 0;
		cutCap = null;
		cutOn = false;
		cutLines = [];
		if (s.when.k === 'room' && s.when.once) writeScenes(sceneStore, markPlayed(readScenes(sceneStore), s.id));
	}
	// ---- the Admin room's chair (hqChill.ts): E sits you down in the room as it is, the screens switch on, any key gets you up ----
	let chair: { t: number } | null = null;
	let chairOn = $state(false);
	let chillOn = 0;
	/** the painted chair's seat is higher than the floor the "Sit down" move sits him on (art px) */
	const CHAIR_SEAT = 27;
	/** ...so a pose sunk this far (`drop`) sits right on it: the figure is lifted by drop − this, his hips stay on the seat
	 *  whatever the pose (gaming sinks less and has his feet on the real floor) */
	const CHAIR_SEAT_DROP = 38 - CHAIR_SEAT;
	/** what he does in the chair (ms after sitting down): feet up, then a round of gaming, feet up again, then he dozes off (the user: "Spela + sova i stolen") */
	const CHAIR_PLAN: { at: number; id: string }[] = [
		{ at: 0, id: 'mv-feetup' },
		{ at: 25000, id: 'mv-gaming' },
		{ at: 70000, id: 'mv-feetup' },
		{ at: 100000, id: 'mv-sleep' }
	];
	/** how long one pose slides over into the next (ms) */
	const CHAIR_BLEND = 1400;
	// (checks: jump the chair's clock to see the later poses)
	if (typeof window !== 'undefined') (window as unknown as { __mhChairAt?: (ms: number) => void }).__mhChairAt = (ms) => { if (chair) chair.t = ms; };
	function chairFrame(t: number): Frame | null {
		let i = 0;
		while (i + 1 < CHAIR_PLAN.length && t >= CHAIR_PLAN[i + 1].at) i++;
		const p = CHAIR_PLAN[i];
		const m = moveOf(readMoves(sceneStore), p.id);
		if (!m) return null;
		// (a move that starts from standing would pop up out of the chair: after the first one it starts on its seated pose)
		const into = i === 0 ? t - p.at : Math.max(m.loop ? 0 : m.frames[0].ms, t - p.at);
		let f = frameAt(m, into);
		if (i > 0 && t - p.at < CHAIR_BLEND) {
			const was = chairFrame(p.at - 1);
			if (was) f = between(was, f, (t - p.at) / CHAIR_BLEND);
		}
		// asleep: he breathes
		if (p.id === 'mv-sleep') f = { ...f, lean: f.lean + Math.sin(t / 900) * 0.012, nod: f.nod + Math.sin(t / 900 - 0.6) * 0.02 };
		return f;
	}
	function sitDown() {
		chair = { t: 0 };
		Object.assign(input, HQ_NO_INPUT);
		closeWheel(false);
		chairOn = true;
		onchill?.(true);
	}
	function standUp() {
		if (!chair) return;
		chair = null;
		sceneDraw = null;
		chairOn = false;
		onchill?.(false);
	}
	function chairTick(dt: number) {
		chillOn = chair ? Math.min(1, chillOn + dt * 1.6) : Math.max(0, chillOn - dt * 3);
		if (!chair) return;
		if (hq.at.room?.id !== 'admin') return standUp();
		chair.t += dt * 1000;
		const f = chairFrame(chair.t);
		if (!f) return;
		sceneDraw = [{ look, x: CHAIR_SPOT.sx + 1, y: hq.p.y - Math.max(0, f.drop - CHAIR_SEAT_DROP), scale: 1, pose: toPose(f, -1, chair.t / 1000), gun: null }];
	}
	function sceneTick(dt: number) {
		if (cutWait && !cut && active && hq.p.onGround && hq.p.climbing === null && !hq.p.ride && !hq.lift) startScene(cutWait);
		if (!cut) return;
		cut.t += dt * 1000;
		const shot = sceneAt(cut.s, cut.t, cut.lib);
		const { ax, ay } = cut;
		sceneDraw = shot.actors.map((a) => ({
			look: a.who === 'you' ? look : (LOOKS[a.who] ?? look),
			x: ax + a.x,
			y: ay + a.y,
			scale: a.scale,
			pose: a.pose,
			gun: a.gun?.id ? playerGunPic(a.gun.id, a.gun.kind, null, () => {}) : null,
			rag: a.rag
		}));
		sceneFx = shot.fx.length ? { at: [ax, ay], fx: shot.fx } : null;
		// (in the house's world units, like the camera: the room's own spot + where the room is)
		const off = offOf(hq.at.key);
		cutAt = shot.actors.map((a) => ({ x: ax + a.x + off.dx, y: ay + a.y + off.dy }));
		if (shot.lines.length !== cutLines.length || shot.lines.some((l, i) => l.text !== cutLines[i].text)) cutLines = shot.lines.map((l) => ({ who: whoName(l.who), text: l.text }));
		if (shot.done) endScene();
	}
	// for the Director's "try it in the HQ" and the check scripts
	if (typeof window !== 'undefined') {
		(window as unknown as { __mhScene?: (id: string) => boolean }).__mhScene = (id) => {
			const s = readScenes(sceneStore).scenes.find((x) => x.id === id);
			if (s) cutWait = s;
			return !!s;
		};
	}

	let raf = 0;
	let last = 0;
	let bannerTimer = 0;
	function frame(now: number) {
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
		last = now;
		padTick();
		// a panel opened over the card: it goes; a new day: new quests (checked about once a second)
		if (qOpen >= 0 && !active) qOpen = -1;
		if (++qTick % 60 === 0) {
			const d = dayKey(Date.now());
			if (d !== qDay) {
				qDay = d;
				qOpen = -1;
			}
		}
		sceneTick(dt);
		chairTick(dt);
		hq.step(dt, active && !cut && !chair && !holk.frozen && !onRoof && qOpen < 0 && !wheelOpen ? input : HQ_NO_INPUT);
		holk.tick(hq, dt);
		const rn = !onRoof && !holk.frozen && !holk.near && nearRoof(hq.p);
		if (rn !== roofNear) roofNear = rn;
		for (const e of hq.events) handle(e);
		const { tx, ty } = camTarget();
		const k = reduce ? 1 : Math.min(1, dt * 6);
		cam.x += (tx - cam.x) * k;
		cam.y += (ty - cam.y) * k;
		const n = hq.near();
		const ns = n?.station ?? null;
		if (ns !== near) near = ns;
		const qn = holk.near || holk.frozen || roofNear ? -1 : qAt();
		if (qn !== qNear) qNear = qn;
		camX = cam.x;
		camY = cam.y;
		draw();
		ontv?.(
			hqBeds({
				room: hq.at.key as RoomId,
				onRoof,
				x: hq.p.x,
				vx: hq.p.vx,
				onGround: hq.p.onGround,
				climbing: hq.p.climbing !== null,
				ride: hq.p.ride ? (RIDES[hq.p.ride.i]?.kind ?? null) : null,
				active: active && !document.hidden,
				tv: tvHiss(),
				pressLv: deco?.lv.press ?? 0,
				pressFull: !!pressFull,
				mates: mates?.length ?? 0
			})
		);
		raf = requestAnimationFrame(frame);
	}

	/** the info screen's static: only in the War room, louder the nearer you stand, softer while a panel / menu covers the HQ */
	function tvHiss() {
		if (onRoof || document.hidden || hq.at.key !== 'war' || hq.p.climbing !== null) return 0;
		const near = Math.max(0, 1 - Math.abs(hq.p.x - TV_X) / 330);
		return (0.15 + 0.85 * near * near) * (active ? 1 : 0.35);
	}

	function handle(e: HqEvent) {
		onsound?.(e);
		if (e.t === 'room') {
			room = e.id;
			// a scene the Director set to start in this room
			if (!cut && !reduce) cutWait = sceneFor(readScenes(sceneStore), e.id, SCENE_GATE.cleared);
			banner = { n: performance.now(), id: e.id };
			clearTimeout(bannerTimer);
			bannerTimer = window.setTimeout(() => (banner = null), 2200);
			if (!seenSet.has(e.id)) {
				seenSet.add(e.id);
				seenList = [...seenSet];
				onseen?.(seenList, hq.secretFound);
			}
		} else if (e.t === 'arrive') useStation(e.station);
		else if (e.t === 'rep') {
			const r = onrep?.();
			if (r?.levelUp) pop(M.gym.levelUp(r.levelUp), 'lv');
			else if (r?.capped) pop(M.gym.cooked, 'cooked');
			else if (r) pop(M.gym.gain(r.gained), 'gain');
		}
		else if (e.t === 'secret') {
			found = true;
			onseen?.(seenList, true);
			window.setTimeout(() => (found = false), 4500);
		}
	}

	function draw() {
		const c = canvas?.getContext('2d');
		if (!c || !canvas) return;
		const fv = filmView();
		drawHq(c, hq, {
			scale: fv.scale,
			pw: canvas.width,
			ph: canvas.height,
			cam: fv.cam,
			look,
			gun,
			gunKind,
			near: chair ? null : hq.near(),
			seen: seenSet,
			stats: { cleared: stats.cleared, total: stats.total, free: stats.free, secret: hq.secretFound },
			reduce,
			names: M.hq.rooms,
			deco,
			mates,
			ride,
			carsOwned,
			club,
			gym,
			grow,
			clicker: clicker ? { n: countAt(clicker, Date.now()), rate: rateOf(clicker) } : null,
			under: roofUnder,
			over: holk.over,
			scene: sceneDraw,
			chill: chillOn,
			sceneFx
		});
		if (lifting !== !!hq.lift) lifting = !!hq.lift;
		if (posing !== hq.posing) posing = hq.posing;
	}

	function resize() {
		if (!box || !canvas) return;
		const r = box.getBoundingClientRect();
		w = Math.max(100, r.width);
		h = Math.max(60, r.height);
		const d = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(w * d);
		canvas.height = Math.round(h * d);
		const { tx, ty } = camTarget();
		cam.x = tx;
		cam.y = ty;
	}

	onMount(() => {
		// the painted car pictures for the dealer and garage halls
		loadCarSprites();
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		touchy = matchMedia('(pointer: coarse)').matches;
		const ro = new ResizeObserver(resize);
		if (box) ro.observe(box);
		resize();
		bannerTimer = window.setTimeout(() => (banner = null), 2200);
		raf = requestAnimationFrame(frame);
		// a hidden tab stops the frames: the screen's hiss must not keep going on its last level
		const hush = () => document.hidden && ontv?.({});
		document.addEventListener('visibilitychange', hush);
		// for the check scripts (read only)
		(window as unknown as { __hq: Hq }).__hq = hq;
		return () => {
			cancelAnimationFrame(raf);
			ontv?.({});
			document.removeEventListener('visibilitychange', hush);
			clearTimeout(bannerTimer);
			holk.stop();
			ro.disconnect();
		};
	});

	// ---------- input ----------
	function typing(e: Event) {
		const el = e.target as HTMLElement | null;
		return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
	}
	function use() {
		if (holk.use()) return;
		if (qNear >= 0 && qList[qNear]) {
			qOpen = qNear;
			return;
		}
		if (roofNear) {
			onRoof = true;
			return;
		}
		const n = hq.near();
		if (n?.station) useStation(n.station);
		// a secret door next to you (the HQ editor's pieces) opens with E too
		else hq.useSecret();
	}
	/** the gym bench starts training right here; every other station opens its panel */
	function useStation(s: Station) {
		if (s === 'chill') sitDown();
		else if (s === 'gym') {
			if (hq.startLift()) lifting = true;
		} else onuse(s);
	}
	function stopLift() {
		hq.stopLift();
		lifting = false;
	}
	function keydown(e: KeyboardEvent) {
		// a scene is playing: Space / Enter skips it, nothing else gets through
		if (cut && active) {
			if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
				e.preventDefault();
				if (!e.repeat) endScene();
			}
			if (e.code !== 'Escape') return;
		}
		if (!active || onRoof || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
		// in the chair: any key gets you up (and does nothing else)
		if (chair) {
			e.preventDefault();
			if (!e.repeat && chair.t > 500) standUp();
			return;
		}
		const a = keys.get(e.code);
		// a quest card is open: E / Enter takes the cash (or closes), Esc closes (the card holds the page's keys meanwhile)
		if (qOpen >= 0) {
			if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space' || a === 'pick') {
				e.preventDefault();
				if (e.repeat) return;
				if (e.code !== 'Escape' && qCard?.done && !qCard.got) qClaim();
				else qOpen = -1;
			}
			return;
		}
		// the side quest's cutscene / finale takes the keys: use, Enter or Space = the next line
		if (holk.frozen) {
			if (e.code === 'Enter' || e.code === 'Space' || a === 'pick') {
				e.preventDefault();
				if (!e.repeat) holk.use();
			}
			return;
		}
		// the quick wheel: while it is open the keys steer it (A / D / arrows step round, E / Enter lands, Esc closes)
		if (wheelOpen) {
			e.preventDefault();
			if (e.repeat) return;
			if (e.code === 'Escape') closeWheel(false);
			else if (e.code === 'Enter' || a === 'pick') closeWheel(true);
			else if (a === 'left' || a === 'jump' || e.code === 'ArrowUp') wheelSel = wheelStep(wheelSel, wheelList.length, -1);
			else if (a === 'right' || a === 'down' || e.code === 'ArrowDown') wheelSel = wheelStep(wheelSel, wheelList.length, 1);
			return;
		}
		if (a === 'wheel') {
			e.preventDefault();
			if (!e.repeat) openWheel();
			return;
		}
		if (e.code === 'Enter' || a === 'pick') {
			if (e.repeat) return;
			e.preventDefault();
			use();
			return;
		}
		if (a === 'emote') {
			e.preventDefault();
			if (!e.repeat) posing = hq.togglePose();
			return;
		}
		if (a === 'left' || a === 'right' || a === 'jump' || a === 'down' || a === 'dash') {
			e.preventDefault();
			input[a] = true;
		}
	}
	function keyup(e: KeyboardEvent) {
		const a = keys.get(e.code);
		if (a === 'wheel') closeWheel(true);
		if (a === 'left' || a === 'right' || a === 'jump' || a === 'down' || a === 'dash') input[a] = false;
	}
	$effect(() => {
		if (!active) untrack(() => (Object.assign(input, HQ_NO_INPUT), closeWheel(false)));
	});

	/** tap / click: walk there (a station: walk to it and open it) */
	function tap(e: PointerEvent) {
		// a tap anywhere else folds the phone map away again (and still walks there)
		if (mapOpen && !(e.target as HTMLElement).closest('.hq-map')) mapOpen = false;
		if (!active || !box || wheelOpen || (e.target as HTMLElement).closest('button')) return;
		const r = box.getBoundingClientRect();
		const wx = cam.x + ((e.clientX - r.left) / r.width) * viewW;
		const wy = cam.y + ((e.clientY - r.top) / r.height) * VIEW_H;
		if (holk.frozen || onRoof) return;
		if (chair) {
			if (chair.t > 500) standUp();
			return;
		}
		// the room (or stairwell) under the tap, and the spot in its own art space
		const area = areaAtWorld(wx, wy);
		if (!area) return;
		const ax = wx - offOf(area.key).dx;
		const ay = wy - offOf(area.key).dy;
		// the fire escape (an easter egg): walk there, or go up when you're there
		if (area.key === 'heli' && Math.abs(ROOF_STAIRS.x - ax) < 24 && ay < ROOF_STAIRS.y) {
			if (roofNear) onRoof = true;
			else hq.walkTo('heli', ROOF_STAIRS.x);
			return;
		}
		// the side quest's spot (not the hidden bag): walk there, or use it when you're there
		const qs = HOLK_STEPS[holk.step];
		if (qs && qs.id !== 'bag' && qs.room === area.key && Math.abs(qs.x - ax) < 50) {
			if (holk.near) holk.use();
			else hq.walkTo(area.key, qs.x);
			return;
		}
		// a daily quest mate: walk to him, or talk when you're there
		const qi = qList.findIndex((q) => q.q.room === area.key && Math.abs(q.x - ax) < 30 && ay > q.y - 110 && ay < q.y + 6);
		if (qi >= 0) {
			if (qNear === qi) qOpen = qi;
			else hq.walkTo(area.key, qList[qi].x);
			return;
		}
		// a tap on the Burger Clicker's big screen means its button
		const onScreen = area.key === 'heli' && ax > PAD_SCREEN.x0 && ax < PAD_SCREEN.x1 && ay > PAD_SCREEN.y0 && ay < PAD_SCREEN.y1;
		const st = onScreen ? SPOTS.find((x) => x.station === 'clicker') : SPOTS.filter((x) => x.id === area.key && Math.abs(x.sx - ax) < 64).sort((a, b) => Math.abs(a.sx - ax) - Math.abs(b.sx - ax))[0];
		if (hq.lift) {
			if (st?.station === 'gym') return;
			stopLift();
		}
		if (st?.station) {
			if (hq.near()?.station === st.station) useStation(st.station);
			else hq.goTo(st.station);
		} else hq.walkTo(area.key, ax);
	}

	function hold(k: keyof HqInput) {
		return {
			onpointerdown: (e: PointerEvent) => {
				e.preventDefault();
				e.stopPropagation();
				touchy = true;
				input[k] = true;
			},
			onpointerup: () => (input[k] = false),
			onpointercancel: () => (input[k] = false),
			onpointerleave: () => (input[k] = false)
		};
	}

	/* The side quest's and the rooftop's own prompts work in their room's art space (hq.ts): give them the camera in it */
	const HELI_OFF = offOf('heli');
	const questOff = $derived(offOf(HOLK_STEPS[holk.step]?.room ?? 'heli'));
	/** where each place sits on the map: column, row (the roof on top, the cellar at the bottom) */

	/** where the "use" prompt sits on screen (% of the box) */
	const promptAt = $derived.by(() => {
		if (!near) return null;
		const r = SPOTS.find((x) => x.station === near)!;
		// (deploy: a little higher, clear of the Workshop door's sign behind the stairs)
		const off = offOf(r.id);
		return { left: ((r.sx + off.dx - camX) / viewW) * 100, top: ((FLOORS[r.floor] + off.dy - (near === 'deploy' ? 176 : 150) - camY) / VIEW_H) * 100 };
	});
	/** the "talk to …" prompt over a daily quest mate (above his arrow) */
	const qPromptAt = $derived.by(() => {
		const q = qNear >= 0 ? qList[qNear] : null;
		if (!q) return null;
		const off = offOf(q.q.room);
		return { left: ((q.x + off.dx - camX) / viewW) * 100, top: ((q.y + off.dy - 150 - camY) / VIEW_H) * 100 };
	});
</script>

<svelte:window onkeydown={keydown} onkeyup={keyup} onblur={() => closeWheel(false)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="hq" class:chill={chairOn} bind:this={box} onpointerdown={tap}>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>

	{#if cutOn}
		<!-- a scene plays: film bars, what is being said, a tap skips -->
		<div class="hq-cut" role="presentation" onpointerdown={(e) => (e.stopPropagation(), endScene())}>
			<i class="hq-cut-bar top"></i>
			<i class="hq-cut-bar bot"></i>
			{#if cutFlash > 0}<i class="hq-cut-flash" style:opacity={cutFlash}></i>{/if}
			{#if cutCap}<p class="hq-cut-cap">{cutCap}</p>{/if}
			<div class="hq-cut-lines" aria-live="polite">
				{#each cutLines as l (l.who + l.text)}<p><b>{l.who}</b>{l.text}</p>{/each}
			</div>
			<span class="hq-cut-skip">{POSE_TEXT.dir.skip}</span>
		</div>
	{/if}

	{#if banner}
		{#key banner.n}
			<p class="hq-banner font-head" aria-live="polite">
				<small>{M.hq.floorName[tierOf(banner.id)]}</small><span>{M.hq.rooms[banner.id]}</span>
			</p>
		{/key}
	{/if}
	{#if found}<p class="hq-found font-head" aria-live="polite">{M.hq.secret}</p>{/if}

	{#if lifting && gym}
		<div class="hq-gym" aria-live="polite">
			<p class="hq-gym-lv font-head">{M.gym.lv(gym.lv)}{#if !gym.need}<small> {M.gym.max}</small>{/if}</p>
			<div class="hq-gym-bar" role="progressbar" aria-valuemin="0" aria-valuemax={gym.need || 1} aria-valuenow={gym.need ? Math.floor(gym.into) : 1}>
				<i style:width="{gym.need ? Math.min(100, (gym.into / gym.need) * 100) : 100}%"></i>
			</div>
			<p>{M.gym.perks(gym.hp, Math.round(gym.melee * 100))}</p>
			<p class:cooked={gym.today >= gym.cap}>{M.gym.today(Math.min(gym.today, gym.cap), gym.cap)}</p>
			<p class="hq-gym-streak">{M.gym.streak(gym.streak, gym.bonus)}</p>
			<button type="button" class="hq-gym-stop" onclick={stopLift}>{M.gym.stop}</button>
		</div>
		<div class="hq-pops" aria-hidden="true">
			{#each pops as p (p.id)}<span class="hq-pop font-head {p.tone}">{p.text}</span>{/each}
		</div>
	{/if}

	<HolkQuest run={holk} camX={camX - questOff.dx} camY={camY - questOff.dy} {viewW} {touchy} {pickLabel} />
	<RooftopView bind:open={onRoof} near={roofNear && !lifting} {look} grow={grow ?? 0} camX={camX - HELI_OFF.dx} camY={camY - HELI_OFF.dy} {viewW} {touchy} {pickLabel} />

	{#if near && promptAt && !lifting && !holk.near && !holk.frozen && !roofNear && !onRoof}
		<button type="button" class="hq-use" style:left="{promptAt.left}%" style:top="{promptAt.top}%" onclick={use}>
			{#if !touchy}<kbd>{pickLabel}</kbd>{/if}{STATION_NAME[near]}
		</button>
	{/if}
	{#if qPromptAt && qOpen < 0 && !lifting && !onRoof}
		<button type="button" class="hq-use" style:left="{qPromptAt.left}%" style:top="{qPromptAt.top}%" onclick={() => (qOpen = qNear)}>
			{#if padSeen}<kbd>□</kbd>{:else if !touchy}<kbd>{pickLabel}</kbd>{/if}{QUEST_TEXT.talk(qList[qNear]?.name ?? '')}
		</button>
	{/if}
	{#if qCard}
		<!-- data-bind-wait: while the card is open the page leaves the keys to it (MayhemPage keydown), so Esc closes only the card -->
		<div data-bind-wait>
			<DailyQuestCard quest={qCard} {touchy} pad={padSeen} onclaim={qClaim} onclose={() => (qOpen = -1)} />
		</div>
	{/if}

	{#if wheelOpen}
		{@const pick = wheelSel >= 0 ? wheelList[wheelSel] : null}
		{@const pickRoom = pick ? ROOM_BY_ID.get(pick) : null}
		<!-- the quick wheel (hqWheel.ts): data-bind-wait = the page leaves the keys to it while it is open (Esc closes only the wheel) -->
		<div class="hq-wheel" data-bind-wait role="dialog" tabindex="-1" aria-modal="true" aria-label={M.hq.wheel.label} onpointermove={wheelPoint} onpointerdown={(e) => e.stopPropagation()}>
			<div class="hq-wh-ring" bind:this={wheelBox} style:--n={wheelList.length}>
				{#each wheelList as id, i (id)}
					{@const at = slicePos(i, wheelList.length)}
					{@const r = ROOM_BY_ID.get(id)}
					<button
						type="button"
						class="hq-wh-slot"
						class:on={wheelSel === i}
						class:here={hq.at.key === id}
						data-room={id}
						style:left="{50 + at.x * 39}%"
						style:top="{50 + at.y * 39}%"
						aria-label={M.hq.travel(M.hq.rooms[id], r?.station ? STATION_NAME[r.station] : '')}
						onpointerenter={() => (wheelSel = i)}
						onclick={() => ((wheelSel = i), closeWheel(true))}
					>
						<img class="mh-ico" src={ICON[WHEEL_ICON[id]]} alt="" />
						<span class="font-head">{r?.station ? STATION_NAME[r.station] : M.hq.rooms[id]}</span>
					</button>
				{/each}
				<div class="hq-wh-mid" aria-live="polite">
					{#if pick && pickRoom}
						<small class="font-head">{M.hq.floorName[tierOf(zoneOf(pick))]}</small>
						<b class="font-head">{M.hq.rooms[pick]}</b>
						{#if pickRoom.station}<span>{STATION_NAME[pickRoom.station]}</span>{/if}
					{:else}
						<small class="font-head">{M.hq.wheel.title}</small>
						<span>{M.hq.wheel.pick}</span>
					{/if}
					<em><kbd>{wheelLabel}</kbd> {M.hq.wheel.letGo}</em>
				</div>
			</div>
		</div>
	{/if}

	<nav class="hq-map" class:open={mapOpen} aria-label={M.hq.mapLabel}>
		<!-- smaller screens only (CSS): the folded map, the room you are in + MAP -->
		<button type="button" class="hq-map-tog font-head" aria-expanded={mapOpen} aria-controls="hq-map-g" onclick={() => (mapOpen = !mapOpen)}>
			<span aria-hidden="true">{M.hq.icon[room]}</span>{M.hq.map}<i aria-hidden="true"></i>
		</button>
		<span class="hq-map-t font-head">{M.hq.map}</span>
		<div class="hq-map-g" id="hq-map-g">
			{#each ZONES as r (r.id)}
				{@const known = seenList.includes(r.id)}
				<button
					type="button"
					class="hq-cell"
					class:here={room === r.id}
					class:known
					data-room={r.id}
					style:grid-column={MAP_CELL[r.id]?.[0]}
					style:grid-row={MAP_CELL[r.id]?.[1]}
					disabled={!known}
					aria-label={known ? M.hq.travel(M.hq.rooms[r.id], r.station ? M.hq.stations[r.station] : '') : M.hq.unknown}
					title={known ? M.hq.rooms[r.id] : M.hq.unknown}
					onclick={() => (hq.teleport(r.id), (mapOpen = false))}
				>
					{known ? M.hq.icon[r.id] : '?'}
					{#if r.station === 'skills' && stats.free > 0 && known}<i class="num">{stats.free}</i>{/if}
				</button>
			{/each}
		</div>
	</nav>

	{#if touchy}
		<div class="hq-touch">
			<div class="hq-pad">
				<button type="button" class="hq-tb" aria-label={M.touch.left} {...hold('left')}>◀</button>
				<button type="button" class="hq-tb" aria-label={M.touch.right} {...hold('right')}>▶</button>
			</div>
			<div class="hq-pad">
				<button
					type="button"
					class="hq-tb hq-pose font-head"
					class:on={posing}
					aria-label={M.hq.poseLabel}
					aria-pressed={posing}
					disabled={lifting}
					onpointerdown={(e) => e.stopPropagation()}
					onclick={() => (posing = hq.togglePose())}>{M.hq.pose}</button
				>
				<button type="button" class="hq-tb" aria-label={M.hq.down} {...hold('down')}>▼</button>
				<button type="button" class="hq-tb" aria-label={M.touch.jump} {...hold('jump')}>▲</button>
			</div>
		</div>
	{:else}
		<p class="hq-hint">{M.hq.hint(pickLabel, poseLabel, wheelLabel)}</p>
	{/if}
</div>

<style>
	/* in the Admin room's chair: only the room is left (the screens on, him sitting) */
	.hq > :global(:not(canvas)) {
		transition: opacity 0.5s ease;
	}
	.hq.chill > :global(:not(canvas)) {
		opacity: 0;
		pointer-events: none;
	}
	.hq-cut {
		position: absolute;
		inset: 0;
		z-index: 5;
	}
	.hq-cut-bar {
		position: absolute;
		left: 0;
		right: 0;
		height: 11%;
		background: #050505;
		animation: hq-cut-in 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	.hq-cut-bar.top {
		top: 0;
		--from: -100%;
	}
	.hq-cut-bar.bot {
		bottom: 0;
		--from: 100%;
	}
	@keyframes hq-cut-in {
		from {
			transform: translateY(var(--from));
		}
	}
	.hq-cut-lines {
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
	.hq-cut-lines p {
		margin: 0;
		font-size: clamp(14px, 2.1vw, 22px);
		line-height: 1.2;
		color: #f1ead8;
		text-shadow: 0 1px 2px #000;
		animation: hq-cut-say 0.25s ease-out both;
	}
	.hq-cut-lines b {
		margin-right: 0.5em;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-size: 0.72em;
		color: #e8a04a;
	}
	@keyframes hq-cut-say {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
	.hq-cut-flash {
		position: absolute;
		inset: 0;
		background: rgb(255 252 240 / 0.92);
	}
	.hq-cut-cap {
		position: absolute;
		left: 6%;
		top: 16%;
		margin: 0;
		padding: 6px 18px 8px;
		border-left: 4px solid #e8893a;
		background: linear-gradient(90deg, rgb(0 0 0 / 0.72), rgb(0 0 0 / 0.25));
		font-size: clamp(22px, 3.6vw, 46px);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #fff3dc;
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.8);
	}
	.hq-cut-skip {
		position: absolute;
		top: 3%;
		right: 2%;
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgb(241 234 216 / 0.45);
	}
	.hq {
		position: absolute;
		inset: 0;
		cursor: pointer;
		touch-action: manipulation;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	/* the room's name as a film caption in a dark strip along the top (like the levels' top bar), left-aligned so it never
	   runs under the map on the right, above the in-world signs (fix round, QA #6). Shows for 2.2 s when you enter a room. */
	.hq-banner {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: clamp(30px, 4cqw, 46px);
		margin: 0;
		padding: 0 clamp(10px, 1.6cqw, 18px);
		display: flex;
		align-items: center;
		gap: 0.9em;
		pointer-events: none;
		background: linear-gradient(90deg, rgb(5 6 6 / 0.86) 0, rgb(5 6 6 / 0.72) 38%, rgb(5 6 6 / 0.3) 58%, transparent 70%);
		font-family: var(--mx-font);
		font-size: clamp(14px, 1.9cqw, 22px);
		font-weight: 700;
		letter-spacing: 0.14em;
		color: #ece4d0;
		text-transform: uppercase;
		text-shadow: 0 1px 2px rgb(0 0 0 / 0.85);
		white-space: nowrap;
		animation: hq-banner 2.2s ease-out both;
	}
	/* the film's thin warm line under the strip, fading out with it */
	.hq-banner::after {
		content: '';
		position: absolute;
		left: 0;
		right: 30%;
		bottom: 0;
		height: 1px;
		background: linear-gradient(90deg, rgb(255 170 60 / 0.45), rgb(255 170 60 / 0.3) 55%, transparent);
	}
	.hq-banner span {
		min-width: 0;
		max-width: calc(100cqw - 380px);
		overflow: hidden;
		text-overflow: ellipsis;
		animation: hq-banner-in 2.2s ease-out both;
	}
	.hq-banner small {
		flex: none;
		display: flex;
		align-items: center;
		gap: 0.9em;
		font-size: 0.5em;
		letter-spacing: 0.3em;
		color: #e2a24c;
	}
	/* a short amber dash between the floor and the room, like "TAKET · 18:42" */
	.hq-banner small::after {
		content: '';
		width: 1.6em;
		height: 1px;
		background: linear-gradient(90deg, #e2a24c, rgb(226 162 76 / 0.2));
	}
	@keyframes hq-banner {
		0% {
			opacity: 0;
		}
		12%,
		78% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@keyframes hq-banner-in {
		0% {
			transform: translateX(-6px);
		}
		15%,
		100% {
			transform: none;
		}
	}
	.hq-found {
		position: absolute;
		left: 50%;
		top: 30%;
		transform: translateX(-50%);
		margin: 0;
		padding: 10px 16px;
		border-radius: 4px;
		background: linear-gradient(180deg, rgb(48 40 26 / 0.94), rgb(20 17 11 / 0.94));
		border: 0;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.7),
			0 0 22px -4px rgb(255 120 24 / 0.45),
			inset 0 1px 0 rgb(255 230 150 / 0.16),
			0 10px 24px -8px rgb(0 0 0 / 0.8);
		color: #ecc46a;
		font-family: var(--mx-font);
		font-size: clamp(13px, 2.2vw, 20px);
		text-align: center;
		pointer-events: none;
		max-width: 90%;
	}
	.hq-gym {
		position: absolute;
		left: 10px;
		bottom: 64px;
		width: min(240px, calc(100% - 20px));
		padding: 12px 14px;
		border-radius: 8px;
		border: 0;
		background:
			radial-gradient(120% 80px at 0% 0%, rgb(255 170 90 / 0.12), transparent),
			linear-gradient(180deg, rgb(40 37 30 / 0.94), rgb(18 17 13 / 0.94));
		backdrop-filter: blur(4px);
		color: #ece4d0;
		font-size: 12px;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.55),
			0 0 18px -4px rgb(255 120 24 / 0.35),
			inset 0 1px 0 rgb(255 236 204 / 0.1),
			0 16px 30px -12px rgb(0 0 0 / 0.85);
	}
	.hq-gym p {
		margin: 2px 0;
	}
	.hq-gym .cooked {
		color: #e8b84a;
	}
	.hq-gym-lv {
		font-size: 20px;
		letter-spacing: 0.06em;
		color: #fff;
	}
	.hq-gym-lv small {
		font-size: 12px;
		color: #e8b84a;
	}
	.hq-gym-bar {
		height: 9px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.5);
		box-shadow:
			inset 0 1px 2px rgb(0 0 0 / 0.6),
			0 1px 0 rgb(255 255 255 / 0.05);
		overflow: hidden;
		margin: 5px 0 7px;
	}
	.hq-gym-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #ff2a14, #ff8a1a);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.4),
			0 0 8px rgb(255 120 100 / 0.6);
		transition: width 0.3s;
	}
	.hq-gym-streak {
		color: #ffb070;
	}
	.hq-gym-stop {
		margin-top: 6px;
		width: 100%;
		min-height: 44px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #53563f 0%, #3c3e2f 52%, #2a2c22 100%);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.75),
			0 0 12px rgb(255 120 24 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -2px 0 rgb(0 0 0 / 0.25),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.hq-gym-stop:hover,
	.hq-gym-stop:focus-visible {
		filter: brightness(1.14);
	}
	.hq-gym-stop:active {
		transform: translateY(2px);
	}
	.hq-pops {
		position: absolute;
		left: 50%;
		top: 30%;
		transform: translateX(-50%);
		display: grid;
		justify-items: center;
		pointer-events: none;
	}
	.hq-pop {
		font-size: 22px;
		color: #e8c27a;
		font-family: var(--mx-font);
		font-weight: 700;
		text-shadow:
			0 2px 0 #000,
			0 0 12px rgb(255 120 24 / 0.5);
		animation: hq-pop 1.3s ease-out both;
		white-space: nowrap;
	}
	.hq-pop.cooked {
		font-size: 15px;
		color: #e8b84a;
	}
	.hq-pop.lv {
		font-size: clamp(18px, 4vw, 30px);
		color: #ffb43a;
		animation-duration: 3.2s;
	}
	@keyframes hq-pop {
		0% {
			opacity: 0;
			transform: translateY(10px);
		}
		15% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-30px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hq-pop {
			animation: none;
		}
	}
	.hq-use {
		position: absolute;
		transform: translate(-50%, -100%);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 6px 18px;
		border-radius: 4px;
		border: 0;
		background: linear-gradient(180deg, rgb(52 51 41 / 0.95), rgb(22 22 17 / 0.95));
		backdrop-filter: blur(4px);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-weight: 700;
		font-size: 13px;
		letter-spacing: 0.06em;
		white-space: nowrap;
		cursor: pointer;
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.75),
			0 0 16px -2px rgb(255 120 24 / 0.45),
			inset 0 1px 0 rgb(255 236 204 / 0.12),
			0 8px 18px -6px rgb(0 0 0 / 0.8);
		animation: hq-use-bob 1.8s ease-in-out infinite;
	}
	.hq-use:has(kbd) {
		padding-left: 7px;
	}
	/* a little tail pointing down at the station */
	.hq-use::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -6px;
		width: 10px;
		height: 10px;
		margin-left: -5px;
		transform: rotate(45deg);
		background: rgb(22 22 17 / 0.95);
		border-right: 1px solid rgb(255 196 60 / 0.75);
		border-bottom: 1px solid rgb(255 196 60 / 0.75);
	}
	@keyframes hq-use-bob {
		50% {
			margin-top: -3px;
		}
	}
	.hq-use:hover,
	.hq-use:focus-visible {
		background: linear-gradient(180deg, rgb(70 68 54 / 0.97), rgb(30 30 23 / 0.97));
	}
	.hq-use kbd {
		display: inline-grid;
		place-items: center;
		min-width: 28px;
		height: 28px;
		padding: 0 6px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 0 0 1px rgb(255 206 90 / 0.8),
			0 2px 0 #4a2208;
		color: #241405;
		font: inherit;
		font-size: 13px;
		font-weight: 900;
	}
	@media (prefers-reduced-motion: reduce) {
		.hq-use {
			animation: none;
		}
	}
	/* the quick wheel (hqWheel.ts): the HQ dims, the rooms sit round a ring in the painted card frames (uiIcons FRAME via
	   MayhemPage's --ui-card / --ui-card-on / --ui-panel), the middle plate in the painted panel frame says where you land */
	.hq-wheel {
		position: absolute;
		inset: 0;
		z-index: 6;
		container-type: size;
		display: grid;
		place-items: center;
		cursor: default;
		background:
			radial-gradient(closest-side at 50% 50%, rgb(5 6 6 / 0.35), rgb(5 6 6 / 0.78)),
			rgb(5 6 6 / 0.2);
		backdrop-filter: blur(2px) saturate(0.8);
		animation: hq-wh-in 0.14s ease-out both;
	}
	@keyframes hq-wh-in {
		from {
			opacity: 0;
		}
	}
	.hq-wh-ring {
		position: relative;
		width: min(78cqh, 78cqw, 560px);
		aspect-ratio: 1;
		border-radius: 50%;
		background:
			radial-gradient(closest-side, transparent 58%, rgb(255 196 60 / 0.1) 59%, rgb(255 196 60 / 0.03) 72%, transparent 73%),
			radial-gradient(closest-side, rgb(20 20 16 / 0.55), rgb(10 10 8 / 0.2) 80%, transparent);
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.16),
			0 30px 60px -20px rgb(0 0 0 / 0.9);
		animation: hq-wh-grow 0.16s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	@keyframes hq-wh-grow {
		from {
			transform: scale(0.88);
		}
	}
	.hq-wh-slot {
		position: absolute;
		transform: translate(-50%, -50%);
		width: clamp(78px, 15cqh, 112px);
		min-height: 64px;
		padding: 8px 6px 7px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		border: 0;
		border-image: var(--ui-card) 70 / 20px / 0 stretch;
		background: linear-gradient(180deg, rgb(48 46 36 / 0.92), rgb(18 18 14 / 0.94));
		background-clip: padding-box;
		color: var(--mx-dim, #c9c1ad);
		font-family: var(--mx-font);
		cursor: pointer;
		box-shadow: var(--mx-shadow);
		transition:
			transform 0.1s ease-out,
			color 0.1s;
	}
	.hq-wh-slot .mh-ico {
		width: clamp(26px, 5cqh, 36px);
		height: clamp(26px, 5cqh, 36px);
		filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.6));
	}
	.hq-wh-slot span {
		font-size: clamp(10px, 1.7cqh, 12px);
		font-weight: 700;
		letter-spacing: 0.05em;
		line-height: 1.1;
		text-align: center;
		text-transform: uppercase;
	}
	.hq-wh-slot.here span::before {
		content: '● ';
		color: var(--mx-acc, #e2a24c);
	}
	.hq-wh-slot.on,
	.hq-wh-slot:focus-visible {
		border-image: var(--ui-card-on) 80 / 26px / 0 stretch;
		color: var(--mx-ink, #ece4d0);
		transform: translate(-50%, -50%) scale(1.12);
		z-index: 1;
		box-shadow: var(--mx-hot-glow), var(--mx-shadow);
	}
	.hq-wh-mid {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		width: 44%;
		min-height: 30%;
		padding: 18px 14px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		text-align: center;
		border-image: var(--ui-panel) 172 fill / 46px / 10px stretch;
		color: var(--mx-ink, #ece4d0);
		pointer-events: none;
	}
	.hq-wh-mid small {
		font-size: clamp(9px, 1.5cqh, 11px);
		letter-spacing: 0.26em;
		color: var(--mx-acc, #e2a24c);
	}
	.hq-wh-mid b {
		font-size: clamp(15px, 3cqh, 22px);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		line-height: 1.1;
	}
	.hq-wh-mid span {
		font-size: clamp(11px, 1.9cqh, 14px);
		color: var(--mx-dim, #c9c1ad);
	}
	.hq-wh-mid em {
		margin-top: 6px;
		font-style: normal;
		font-size: 11px;
		color: var(--mx-faint, #8f8878);
	}
	.hq-wh-mid kbd {
		display: inline-grid;
		place-items: center;
		min-width: 22px;
		height: 22px;
		padding: 0 5px;
		border-radius: 3px;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 240 200 / 0.5),
			0 0 0 1px rgb(255 206 90 / 0.8),
			0 2px 0 #4a2208;
		color: #241405;
		font: inherit;
		font-weight: 900;
	}
	@media (prefers-reduced-motion: reduce) {
		.hq-wheel,
		.hq-wh-ring {
			animation: none;
		}
		.hq-wh-slot {
			transition: none;
		}
	}
	.hq-map {
		position: absolute;
		right: 8px;
		top: 8px;
		padding: 4px 7px 7px;
		border-radius: 6px;
		background: linear-gradient(180deg, rgba(36, 35, 28, 0.86), rgba(12, 12, 10, 0.86));
		border: 0;
		box-shadow:
			0 0 0 1px rgba(255, 196, 60, 0.45),
			inset 0 1px 0 rgba(255, 236, 204, 0.1),
			0 4px 14px rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(3px);
	}
	.hq-map-tog {
		display: none;
	}
	.hq-map-t {
		display: block;
		font-size: 10px;
		letter-spacing: 0.26em;
		font-family: var(--mx-font);
		font-weight: 700;
		color: #e2a24c;
		text-align: center;
	}
	.hq-map-g {
		display: grid;
		grid-template-columns: repeat(3, 44px);
		gap: 7px 6px;
	}
	/* doors between rooms and the two ladders, drawn like a map */
	.hq-cell::before,
	.hq-cell::after {
		content: '';
		position: absolute;
		pointer-events: none;
	}
	.hq-cell:is([data-room='war'], [data-room='barber'], [data-room='armory'], [data-room='lab'], [data-room='club'])::before {
		left: 100%;
		top: 50%;
		width: 7px;
		height: 3px;
		margin-top: -1.5px;
		background: #3a3a30;
	}
	.hq-cell[data-room='heli']::after,
	.hq-cell[data-room='war']::after,
	.hq-cell[data-room='lab']::after {
		top: 100%;
		left: 50%;
		width: 3px;
		height: 8px;
		margin-left: -1.5px;
		background: repeating-linear-gradient(#c89a20 0 2px, transparent 2px 4px);
	}
	.hq-cell.known::before {
		background: #8a7a58;
	}
	.hq-cell.here {
		animation: hq-here 1.6s ease-in-out infinite;
	}
	@keyframes hq-here {
		50% {
			box-shadow:
				inset 0 0 0 1px #ffc43c,
				0 0 12px rgba(255, 120, 24, 0.6);
		}
	}
	.hq-cell {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 3px;
		border: 1px solid #2c2b24;
		background: #100f0c;
		color: #6a6556;
		font-size: 18px;
		cursor: pointer;
	}
	.hq-cell.known {
		background: linear-gradient(#34332a, #1c1c16);
		border-color: #4a4638;
		color: #ece4d0;
	}
	.hq-cell.known:hover,
	.hq-cell.known:focus-visible {
		border-color: rgb(255 196 60 / 0.75);
	}
	.hq-cell.here {
		border-color: #ffc43c;
		box-shadow:
			inset 0 0 0 1px #ffc43c,
			0 0 8px rgba(255, 120, 24, 0.45);
	}
	.hq-cell:disabled {
		cursor: default;
	}
	.hq-cell i {
		position: absolute;
		top: -5px;
		right: -5px;
		min-width: 16px;
		height: 16px;
		border-radius: 8px;
		background: #ff6a1a;
		color: #fff;
		font-size: 10px;
		font-style: normal;
		line-height: 16px;
	}
	.hq-hint {
		position: absolute;
		left: 8px;
		bottom: 6px;
		margin: 0;
		padding: 3px 8px;
		border-radius: 3px;
		background: rgba(5, 6, 6, 0.72);
		box-shadow: 0 0 0 1px rgba(255, 196, 60, 0.2);
		font-family: var(--mx-font);
		font-size: 11px;
		letter-spacing: 0.04em;
		color: #d8d2c4;
		pointer-events: none;
	}
	.hq-touch {
		position: absolute;
		inset: auto 8px 8px;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}
	.hq-pad {
		display: flex;
		gap: 8px;
	}
	.hq-tb {
		pointer-events: auto;
		width: 48px;
		height: 48px;
		border-radius: 4px;
		border: 0;
		background: linear-gradient(180deg, rgba(58, 60, 46, 0.65), rgba(16, 17, 13, 0.65));
		box-shadow:
			0 0 0 1px rgba(255, 196, 60, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		color: #ece4d0;
		font-size: 18px;
		touch-action: none;
	}
	.hq-pose {
		width: auto;
		min-width: 58px;
		padding: 0 12px;
		border-radius: 4px;
		font-size: 12px;
		letter-spacing: 0.12em;
		background: linear-gradient(180deg, rgba(83, 86, 63, 0.8), rgba(42, 44, 34, 0.8));
		box-shadow:
			0 0 0 1px rgba(255, 196, 60, 0.45),
			inset 0 1px 0 rgba(236, 228, 208, 0.18),
			0 3px 10px rgba(0, 0, 0, 0.45);
		transition:
			background 0.15s,
			transform 0.1s;
	}
	.hq-pose:active {
		transform: scale(0.95);
	}
	.hq-pose.on {
		color: #241405;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			0 0 0 1.5px rgba(255, 206, 90, 0.9),
			inset 0 1px 0 rgba(255, 240, 200, 0.5),
			0 0 14px rgba(255, 120, 24, 0.5);
	}
	.hq-pose:disabled {
		opacity: 0.4;
	}
	/* the HQ box is the container: narrow OR short (a phone held sideways) folds the map */
	.hq {
		container: hq / size;
	}
	@container hq (max-width: 560px) {
		/* the training box: a small column on the left under the map, clear of the operator in the middle */
		.hq-gym {
			top: 132px;
			bottom: auto;
			left: 8px;
			width: calc(50% - 56px);
			padding: 6px 8px;
			font-size: 11px;
		}
		.hq-gym-lv {
			font-size: 14px;
		}
		.hq-gym p:not(.hq-gym-lv) {
			display: none;
		}
		.hq-gym-stop {
			font-size: 11px;
			line-height: 1.2;
			padding: 4px 6px;
		}
		.hq-pops {
			top: 62%;
		}
		/* the strip leaves room for the folded map button on the right */
		.hq-banner {
			font-size: 14px;
			gap: 0.7em;
			background: linear-gradient(90deg, rgb(5 6 6 / 0.88) 0, rgb(5 6 6 / 0.75) 55%, transparent 80%);
		}
		.hq-found {
			top: auto;
			bottom: 68px;
		}
	}
	/* smaller screens (phones, a phone held sideways, a small window): the map folds into one button top right; tap it to
	   unfold the board under it, pick a room or tap anywhere else to fold it again (QA #6: it covered half the HQ view and
	   the use bubble). Big screens keep the open board. */
	@container hq (max-width: 1000px) or (max-height: 460px) {
		.hq-map {
			top: 6px;
			right: 6px;
			padding: 0;
			background: none;
			box-shadow: none;
			backdrop-filter: none;
		}
		.hq-map.open {
			padding: 0 0 7px;
			background: linear-gradient(180deg, rgba(36, 35, 28, 0.94), rgba(12, 12, 10, 0.94));
			box-shadow:
				0 0 0 1px rgba(255, 196, 60, 0.55),
				inset 0 1px 0 rgba(255, 236, 204, 0.1),
				0 10px 24px rgba(0, 0, 0, 0.6);
			backdrop-filter: blur(3px);
		}
		.hq-map-t {
			display: none;
		}
		.hq-map-tog {
			margin-left: auto;
			display: flex;
			align-items: center;
			gap: 7px;
			min-width: 44px;
			height: 44px;
			padding: 0 10px 0 8px;
			border-radius: 4px;
			border: 0;
			background: linear-gradient(180deg, rgba(64, 66, 50, 0.92), rgba(30, 31, 24, 0.92));
			box-shadow:
				0 0 0 1px rgba(255, 196, 60, 0.5),
				inset 0 1px 0 rgba(255, 255, 255, 0.12),
				inset 0 -2px 0 rgba(0, 0, 0, 0.3),
				0 4px 10px -4px rgba(0, 0, 0, 0.8);
			color: #e2a24c;
			font-family: var(--mx-font);
			font-size: 11px;
			font-weight: 700;
			letter-spacing: 0.22em;
			cursor: pointer;
		}
		.hq-map-tog span {
			font-size: 18px;
			letter-spacing: 0;
		}
		/* a small chevron: down when folded, up when open */
		.hq-map-tog i {
			width: 6px;
			height: 6px;
			margin: -3px 0 0 -2px;
			border-right: 1.5px solid currentColor;
			border-bottom: 1.5px solid currentColor;
			transform: rotate(45deg);
			transition: transform 0.15s;
		}
		.hq-map.open .hq-map-tog i {
			margin-top: 3px;
			transform: rotate(-135deg);
		}
		.hq-map.open .hq-map-tog {
			box-shadow:
				0 0 0 1.5px rgba(255, 196, 60, 0.85),
				0 0 12px rgba(255, 120, 24, 0.4),
				inset 0 1px 0 rgba(255, 255, 255, 0.14);
		}
		.hq-map-tog:hover,
		.hq-map-tog:focus-visible {
			filter: brightness(1.15);
		}
		.hq-map-tog:active {
			transform: translateY(2px);
		}
		.hq-map:not(.open) .hq-map-g {
			display: none;
		}
		.hq-map.open .hq-map-g {
			margin: 7px 7px 0;
		}
		.hq-banner span {
			max-width: calc(100cqw - 150px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hq-banner,
		.hq-banner span,
		.hq-cell.here {
			animation: none;
		}
	}
</style>
