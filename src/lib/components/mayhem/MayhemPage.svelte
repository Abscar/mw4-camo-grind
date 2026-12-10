<!--
	Abscars Madness (2026-11-23; it started as the Squad Mayhem tab of 2026-11-22). The user: "rename it Abscars
	Madness, lots of levels, not stuck in one room with waves, move forward by killing, a bit of puzzle to get on,
	a skill tree with cool abilities to unlock". Our own side-scrolling brawler-shooter: engine.ts = the rules,
	levels.ts = the 12 levels, skills.ts = the skill tree, render.ts + painter.ts = the canvas.
	It opens full screen from its own title button (MadnessLauncher.svelte). Menu: levels (each opens when the one
	before is cleared; skill points come from kills: one per KILLS_PER_POINT, skills.ts), the
	skill tree, your operator, your starting gun (the guns you have a camo on). Progress is kept on this device.
-->
<script lang="ts">
	import { onDestroy, onMount, tick, untrack, type Component } from 'svelte';
	import type { HqEvent, RoomId, Station } from '#lib/mayhem/hq.ts';
	import MadnessHQ from './MadnessHQ.svelte';
	import { GAME_ONLY } from '#lib/browser.ts';
	import MadnessGamble from './MadnessGamble.svelte';
	import MadnessFight from './MadnessFight.svelte';
	import { FreeSpins } from '#lib/mayhem/madMinis.ts';
	import BrawlSettingsBox from './BrawlSettings.svelte';
	import MadnessWorkshop from './MadnessWorkshop.svelte';
	import MadnessBurgerClicker from './MadnessBurgerClicker.svelte';
	import MadnessLevelMaker from './MadnessLevelMaker.svelte';
	import MadnessCreator, { creatorTab } from './MadnessCreator.svelte';
	import MadnessFeel from './MadnessFeel.svelte';
	import MadnessCut from './MadnessCut.svelte';
	import { loadFeel } from '#lib/mayhem/feel.ts';
	import { POSE_TEXT } from '#lib/i18n/mayhem.ts';
	import { RECORDER } from '#lib/mayhem/takes.ts';
	import { saveRecording, saveSceneRecording } from '#lib/mayhem/recSave.ts';
	import { REC_STAGE_ID, recPlan, type RecPlan } from '#lib/mayhem/sceneRec.ts';
	import { SCENE_GATE, readScenes as readDirScenes } from '#lib/mayhem/scenes.ts';
	import { readTakes as readDirTakes, takeOf as dirTakeOf } from '#lib/mayhem/takes.ts';
	import { readMoves as readDirMoves, moveOf as dirMoveOf } from '#lib/mayhem/moves.ts';
	import { claimQuest, dayKey, tickQuests, type QuestRun } from '#lib/mayhem/dailyQuests.ts';
	import { buy as clickerBuy, cleanClicker, newClicker, settle as clickerSettle, tap as clickerTap, type Clicker } from '#lib/mayhem/burgerClicker.ts';
	import MadnessSimLab from './MadnessSimLab.svelte';
	import MadnessBrawlClub from './MadnessBrawlClub.svelte';
	import BrawlStory from './BrawlStory.svelte';
	import MadnessKnockout from './MadnessKnockout.svelte';
	import MadnessNavigator from './MadnessNavigator.svelte';
	import MadnessTrip from './MadnessTrip.svelte';
	import { cleanTrips, markSeen, setSoppa, TRIPS_KEY, type Place, type TripSave } from '#lib/mayhem/trips.ts';
	import type { SoppaStage } from '#lib/mayhem/soppa.ts';
	import { cleanKnock, recordKnock, type KnockSettings } from '#lib/mayhem/knockout.ts';
	import { STORY, cleanBrawl, hasBelt, recordFight } from '#lib/mayhem/brawlStory.ts';
	import { labDefaults, labHomeLevel, type LabGame, type LabSettings } from '#lib/mayhem/simLab.ts';
	import { WS_TEXT } from '#lib/i18n/workshop.ts';
	import { DAILY_CAP, MAX_LV as GYM_MAX_LV, addRep, cleanGym, gymPerks, liveStreak, repsLeft, strength, streakMult } from '#lib/mayhem/gym.ts';
	import type { GymInfo } from '#lib/mayhem/gymArt.ts';
	import { burgerIdsIn, buyWs, cleanWorkshop, decoOf, emptyPress, perksOf, wear, type LookSlot } from '#lib/mayhem/workshop.ts';
	import type { HqMate } from '#lib/mayhem/hqWorkshopArt.ts';
	import MadnessCave from './MadnessCave.svelte';
	import { CAVE_LEVEL } from '#lib/mayhem/caveMap.ts';
	import { HOME_LEVEL, HOME_LIMIT } from '#lib/mayhem/homeRun.ts';
	import { TUTORIAL_ID, TUTORIAL_LEVEL, TUTORIAL_SKILLS, TutorialRun, STEPS as TUT_STEPS, TUT_TEXT, type KeyChip } from '#lib/mayhem/tutorial.ts';
	import { CaveRun, type CaveEvent, type CaveSave } from '#lib/mayhem/cave.ts';
	import { ARMORY_CAMOS, bestCamo, heldGun } from '#lib/armory.ts';
	import { camoLook, muzzleSpot } from '#lib/data/weaponLooks.ts';
	import type { IconCamo } from '#lib/data/camos.ts';
	import { FIGHT_TEXT, mayhemText as M } from '#lib/i18n/mayhem.ts';
	import { t } from '#lib/i18n/en.ts';
	import { H, MADNESS_COOLDOWN, MADNESS_MAX, Mayhem, NO_INPUT, VH, VW, W, type Fighter, type GameEvent, type Input } from '#lib/mayhem/engine.ts';
	import { gunOf, OUT_WEAPONS, STARTER } from '#lib/mayhem/guns.ts';
	import { perkOf } from '#lib/mayhem/perks.ts';
	import { isMelee, MELEE, meleeOf } from '#lib/mayhem/melee.ts';
	import { meleePic } from '#lib/mayhem/meleeArt.ts';
	import MeleeIcon from './MeleeIcon.svelte';
	import { ALL_LEVELS, BONUS, SPEEDRUN, SPEED_BASE, CHAPTERS, chapterOf, LEVEL_BY_ID, LEVELS, levelOpen, pointsOf, secretOf, SIM_LEVEL, SNEAK_LEVEL, type Level, type LevelRecord } from '#lib/mayhem/levels.ts';
	import { KEBAB, KEBAB_TEXT, lineOf, tipOf, verdictOf } from '#lib/mayhem/kebab.ts';
	import { addClear, ATT_BY_ID, ATTACHMENTS, buyPart, canBuyPart, cleanArmory, costOf, equipPart, kitStats, nextRankAt, rankOf, SLOTS, takesParts, type Armory, type Mods, type Slot } from '#lib/mayhem/gunsmith.ts';
	import { bitsOf, difficultyOf, levelMax, levelPay } from '#lib/mayhem/rewards.ts';
	import { boardFor, fmtDiff, fmtRun, medalOf, mergeTimes, recordCount, timesFrom, toCs, type Runner } from '#lib/mayhem/speedrun.ts';
	import { BASIC_FROM, chapterMissing, cleanPicks, effectsOf, KILLS_PER_POINT, killsToNext, MADNESS_RESET, pointsFromKills, SKILL_BY_ID, skillCost, TREE_VERSION, type SkillId } from '#lib/mayhem/skills.ts';
	import MadnessSkillTree from './MadnessSkillTree.svelte';
	import { render } from '#lib/mayhem/render.ts';
	import { cleanTwist, dayKey as twistDayKey, twistDone, twistOf, TWIST_FX, TWIST_NAME, type TwistKind } from '#lib/mayhem/dailyTwist.ts';
	import { beatsGhost, cleanGhosts, decodeGhost, encodeGhost, GhostRecorder, sampleGhost, type GhostRun } from '#lib/mayhem/ghost.ts';
	import { drawRadar } from '#lib/mayhem/radar.ts';
	import { ACTIONS, bind, cleanSettings, DEFAULT_KEYS, DEFAULT_SETTINGS, inputOf, keyLabel, keyMap, PACE, SPEEDS, unbind, type Action, type Settings } from '#lib/mayhem/controls.ts';
	import { LOOKS, type GunPic } from '#lib/mayhem/painter.ts';
	import MadnessCustomize from './MadnessCustomize.svelte';
	import MadnessCarDealer from './MadnessCarDealer.svelte';
	import MadnessGarage from './MadnessGarage.svelte';
	import { buyCar, buyPart as buyGaragePart, cleanGarage, MODEL_BY_ID, OFFER_BY_ID, rideOf, setActive, type Garage, type RideDraw } from '#lib/mayhem/garage.ts';
	import { buyDrink, cleanBar } from '#lib/mayhem/barDrinks.ts';
	import { STOCK_TUNE } from '#lib/mayhem/carModelsArt.ts';
	import { GARAGE_TEXT } from '#lib/i18n/garage.ts';
	import { GUIDES, GUIDE_TEXT, guideFor, type GuideId, type GuideKey, type GuideOpt } from '#lib/mayhem/pauseGuide.ts';
	import { setCarSprite } from '#lib/mayhem/carViewsArt.ts';
	import { loadCarSprites, warmCar } from '#lib/mayhem/carSprites.ts';
	import v70BackPic from '#lib/assets/v70-back.webp';
	import speedBanner from '#lib/assets/mayhem/speedrun-banner.webp';
	import { ICON, FRAME } from '#lib/mayhem/uiIcons.ts';
	import { CHAPTER_CARDS, coverPic, levelPic, type ChapterCard } from '#lib/mayhem/missionPics.ts';
	import { STORY_ON } from '#lib/mayhem/story.ts';
	import { CLIMB_TEST, CLIMB_TEST_ID, CLIMB_TEST_TEXT } from '#lib/mayhem/climbTest.ts';
	import { playerGunPic } from '#lib/mayhem/playerGuns.ts';
	import medalGold from '#lib/assets/mayhem/medal-gold.webp';
	import medalSilver from '#lib/assets/mayhem/medal-silver.webp';
	import medalBronze from '#lib/assets/mayhem/medal-bronze.webp';
	/** the speedrun medals, GPT-painted (ritningar/till-designer/24-speedrun) */
	const MEDAL_PIC = { gold: medalGold, silver: medalSilver, bronze: medalBronze } as const;
	import { applyOutfit, buyGear, cleanBarber, cleanSave, emptyOutfit, isPlain, OUTFIT_KEY, type Outfit, type OutfitSave } from '#lib/mayhem/outfit.ts';
	import { baseLook, setOutfits } from '#lib/mayhem/myLook.ts';
	import { outfitText } from '#lib/i18n/outfit.ts';
	import { madSound } from '#lib/mayhem/sound.ts';
	import { hookMenuClicks, menuClose, menuFilm, menuOpen, menuPreload, panelOut } from '#lib/mayhem/menuFx.ts';
	import { STARTERS, PLAY_CLIPS, wantedLoops, lowHp, type ClipName, type LoopWant } from '#lib/mayhem/soundMap.ts';
	import { musicOn } from '#lib/mayhem/titleMusic.ts';
	import { trackFor } from '#lib/mayhem/music.ts';
	import { setMusic, setMusicVolume, holdMusic, musicState } from '#lib/mayhem/musicPlayer.ts';
	import { progress } from '#lib/progress.svelte.ts';
	import { squad } from '#lib/squad.svelte.ts';
	import { backpack } from '#lib/tokens.svelte.ts';
	import { SQUAD_OPS, type SquadOp } from '#lib/squad-codec.ts';
	import WeaponIcon from '../WeaponIcon.svelte';
	import MadGunIcon from './MadGunIcon.svelte';
	import AttachmentIcon from '../AttachmentIcon.svelte';
	import GunsmithScene from './GunsmithScene.svelte';
	import '#lib/mayhem/madness-ui.css';
	import { applySave, lastSaved, recover, SAVE_KEY, SAVE_TEXT, writeSave, type SaveFile, type SaveWhy } from '#lib/mayhem/saveGame.ts';
	import { diskAllow, diskChooseFile, diskOpen, diskPick, diskWrite, type DiskInfo } from '#lib/mayhem/saveDisk.ts';
	import type { AttachmentSlot } from '#lib/data/loadouts.ts';

	/** pick = the operator chosen on the character-select screen (CharSelect.svelte, desktop game); the site plays as Abscar */
	let { active = false, onclose, pick = 'abscar' }: { active?: boolean; onclose?: () => void; pick?: SquadOp } = $props();

	const KEY = 'mw4-camo-grind:mayhem';
	/** `cash` = every dollar ever looted on this device, `spent` = dollars spent on Armory attachments (wallet = cash − spent); `parts` = the old Gun Parts (no longer used) */
	type Camp = { done?: Record<string, LevelRecord>; skills?: SkillId[]; tree?: number; armory?: unknown; parts?: number; cash?: number; spent?: number; found?: string[]; simBest?: number; kills?: number; ws?: unknown; cave?: CaveSave; homeBest?: number; gym?: unknown; barber?: unknown; garage?: unknown; respec?: number; fines?: number; slotIn?: number; slotOut?: number; tripPay?: number; bar?: unknown; brawl?: unknown; knock?: unknown; boot?: number; clicker?: unknown; ghosts?: unknown; quests?: unknown; twist?: unknown };
	type Saved = { op?: SquadOp; gun?: string; mute?: boolean; level?: string; camp?: Camp; settings?: unknown; hq?: { seen?: string[]; secret?: boolean }; reset?: number; czIntro?: number };
	function readSaved(): Saved {
		try {
			const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
			return v && typeof v === 'object' ? v : {};
		} catch {
			return {};
		}
	}
	function writeSaved(s: Saved) {
		if (loaded) return;
		try {
			localStorage.setItem(KEY, JSON.stringify(s));
		} catch {
			/* private mode: fine */
		}
	}
	let saved = $state<Saved>({});

	// ---------- the save file (saveGame.ts): autosave after every finished run, the Save button ----------
	let savedAt = $state<number | null>(null);
	let saveNote = $state<{ n: number; text: string; fail: boolean; long: boolean } | null>(null);
	let saveNoteN = 0;
	let saveNoteTimer = 0;
	let autoTimer = 0;
	function noteSave(text: string, fail = false, long = fail) {
		saveNote = { n: ++saveNoteN, text, fail, long };
		clearTimeout(saveNoteTimer);
		saveNoteTimer = window.setTimeout(() => (saveNote = null), long ? 4200 : 2200);
	}
	/** write the checkpoint now (the cave's run first, the main save flushed); quiet = no little note */
	function saveGame(why: SaveWhy, quiet = false) {
		if (loaded) return;
		if (game?.cave) saveCave();
		writeSaved(saved);
		const at = writeSave(localStorage, why);
		if (at) savedAt = at;
		if (at) toDisk();
		if (quiet) return;
		if (!at) noteSave(SAVE_TEXT.failed, true);
		else noteSave(why === 'manual' ? (screen === 'play' && !game?.cave ? SAVE_TEXT.inLevel : SAVE_TEXT.manual) : SAVE_TEXT.auto);
	}
	// ---------- the save file as a real file on the PC (saveDisk.ts, desktop game only) ----------
	let disk = $state<DiskInfo>({ st: 'off', name: '' });
	let diskFailN = 0;
	/** the checkpoint just written goes to the picked folder too (a failure is said once, not after every save) */
	function toDisk() {
		if (disk.st !== 'on') return;
		let text: string | null = null;
		try {
			text = localStorage.getItem(SAVE_KEY);
		} catch {
			/* storage blocked */
		}
		void diskWrite(text).then((ok) => {
			if (ok) diskFailN = 0;
			else if (++diskFailN === 1) noteSave(SAVE_TEXT.diskFailed, true);
		});
	}
	async function diskChoose() {
		const d = await diskPick();
		if (!d) return;
		disk = d;
		saveGame('auto', true);
		noteSave(SAVE_TEXT.diskStarted(d.name), false, true);
	}
	async function diskWake() {
		disk = await diskAllow();
		if (disk.st === 'on') saveGame('auto', true);
	}
	/** "Load a save file": pick the file, then a second click on the same button to really replace the game */
	let loadFile = $state<SaveFile | null>(null);
	/** a save file was just loaded: nothing may save the old game over it before the page starts again */
	let loaded = false;
	async function diskLoad() {
		if (loadFile) {
			const f = loadFile;
			loadFile = null;
			if (!applySave(localStorage, f)) return noteSave(SAVE_TEXT.failed, true);
			loaded = true;
			location.reload();
			return;
		}
		const f = await diskChooseFile();
		if (f === 'bad') noteSave(SAVE_TEXT.diskBad, true);
		else if (f) loadFile = f;
	}

	/** a run (or a visit to a station) just ended: save a moment later, once, even if several things end together */
	function autosave() {
		clearTimeout(autoTimer);
		autoTimer = window.setTimeout(() => saveGame('auto'), 350);
	}

	const OP_NAMES: Record<SquadOp, string> = {
		abscar: t.operator.callsign,
		phillestar: t.operator.mate,
		lars: t.operator.lars,
		jeeven: t.operator.jeeven,
		ingman: t.operator.ingman,
		aw: t.operator.aw,
		joker: t.operator.joker,
		meili: t.operator.meili
	};

	let op = $state<SquadOp>('abscar');
	let start = $state<string>(STARTER);

	// ---------- the campaign: levels + skills ----------
	const camp = $derived<Camp>(saved.camp ?? {});
	const done = $derived<Record<string, LevelRecord>>(camp.done && typeof camp.done === 'object' ? camp.done : {});
	/** the tree's picks (skills.ts, 2026-11-30): picks from the old straight-line tree (no `tree` mark) are refunded */
	const skills = $derived(camp.tree === TREE_VERSION ? cleanPicks(camp.skills) : []);
	/** everything the engine can do: the basics chapter 1 taught + what the picks grant */
	const effects = $derived(effectsOf(skills, done));
	const skillSet = $derived(new Set<SkillId>(effects));
	/** the old tree had picks: the new tree says once that the points are back */
	const treeReset = $derived(camp.tree !== TREE_VERSION && Array.isArray(camp.skills) && camp.skills.length > 0);
	/** every enemy killed in campaign / bonus levels on this device (banked the moment it dies) */
	const kills = $derived(typeof camp.kills === 'number' && Number.isFinite(camp.kills) && camp.kills > 0 ? Math.min(Math.floor(camp.kills), 1e9) : 0);
	const earned = $derived(pointsFromKills(kills));
	/** the bonus levels whose secret entrance you have found */
	const found = $derived((Array.isArray(camp.found) ? camp.found : []).filter((id) => BONUS.some((b) => b.id === id)));
	const free = $derived(earned - skillCost(skills));
	// ---------- the Armory (gunsmith.ts): guns you finished a level with + their attachments ----------
	const armory = $derived<Armory>(cleanArmory(camp.armory));
	/** the Ranked tab's attachment cartoons (AttachmentIcon) per Armory slot / part */
	const SLOT_ICON: Record<Slot, AttachmentSlot> = { optic: 'Optic', muzzle: 'Muzzle', barrel: 'Barrel', mag: 'Magazine', stock: 'Stock' };
	const PART_ICON: Record<string, AttachmentSlot> = { hollow: 'Ammunition', grip: 'Underbarrel' };
	/** one gun list: tapping a gun makes it your starting gun, and the panel below shows that gun's attachments.
	    (Until 2026-11-29 the Armory had its own list + a "Start levels with it" button next to the starting-gun list,
	    and that button could put the attachment gun back after you had picked another one.) */
	function pickStart(id: string) {
		start = id;
		gunPicked = true;
		saved = { ...saved, gun: id };
		writeSaved(saved);
	}
	function setArmory(a: Armory) {
		setCamp({ armory: a });
	}
	/** buy an attachment with looted cash (it goes on at once) */
	function buyAttachment(gunId: string, attId: string) {
		const next = buyPart(armory, gunId, attId, wallet);
		if (next === armory) return;
		setCamp({ armory: next, spent: spent + costOf(attId) });
		sfx.clip('gunsmith-montera');
	}
	const FX_KEYS: (keyof Mods)[] = ['dmg', 'rate', 'mag', 'spread', 'reach', 'speed', 'weight', 'noise', 'pierce'];
	/** a part's effect in words: "+12% damage · −4% mobility" (fire rate / accuracy read the other way) */
	function fxText(m: Mods): { text: string; good: boolean }[] {
		const out: { text: string; good: boolean }[] = [];
		for (const k of FX_KEYS) {
			const v = m[k];
			if (v === undefined) continue;
			if (k === 'pierce') {
				out.push({ text: M.armory.fx.pierce, good: true });
				continue;
			}
			const pct = k === 'rate' || k === 'spread' ? Math.round((1 / v - 1) * 100) : Math.round((v - 1) * 100);
			const good = k === 'noise' ? pct < 0 : pct > 0;
			out.push({ text: `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% ${M.armory.fx[k]}`, good });
		}
		return out;
	}
	type StatRow = { k: keyof typeof M.armory.stat; base: number; now: number; max: number; show: (v: number) => string };
	function statRows(id: string, eq: Partial<Record<Slot, string>>): StatRow[] {
		const b = kitStats(id);
		const n = kitStats(id, eq);
		const acc = (x: typeof b) => Math.max(0, 100 - x.spread * 400);
		return [
			{ k: 'dmg', base: b.dmg * Math.max(1, b.pellets), now: n.dmg * Math.max(1, n.pellets), max: 200, show: (v) => String(Math.round(v)) },
			{ k: 'rate', base: 1 / b.rate, now: 1 / n.rate, max: 14, show: (v) => `${v.toFixed(1)}/s` },
			{ k: 'mag', base: b.mag, now: n.mag, max: 160, show: (v) => String(Math.round(v)) },
			{ k: 'acc', base: acc(b), now: acc(n), max: 100, show: (v) => String(Math.round(v)) },
			{ k: 'reach', base: b.reach, now: n.reach, max: 2200, show: (v) => String(Math.round(v)) },
			{ k: 'move', base: b.weight * 100, now: n.weight * 100, max: 115, show: (v) => String(Math.round(v)) },
			{ k: 'noise', base: 100, now: (n.noise ?? 1) * 100, max: 130, show: (v) => `${Math.round(v)}%` }
		];
	}
	const cleared = $derived(LEVELS.filter((l) => done[l.id]?.clear).length);
	// scenes made in the Studio may wait for "after N levels cleared" (any level counts: scenes.ts SCENE_GATE)
	$effect(() => {
		SCENE_GATE.cleared = Object.values(done).filter((r) => r?.clear).length;
	});
	/** every dollar looted, what attachments cost, and what's left to spend */
	const looted = $derived(cleanCash(camp.cash));
	const spent = $derived(cleanCash(camp.spent));
	// ---------- the HQ Workshop (workshop.ts): its purchases come off the wallet too ----------
	const ws = $derived(cleanWorkshop(camp.ws));
	const wsPerks = $derived(perksOf(ws));
	// the HQ gym (gym.ts): train often to grow, get more HP and hit harder
	const gymState = $derived(cleanGym(camp.gym));
	const gymP = $derived(gymPerks(gymState));
	const gymInfo = $derived.by<GymInfo>(() => {
		const now = Date.now();
		const s = strength(gymState.gains);
		const streak = liveStreak(gymState, now);
		return { lv: s.lv, maxLv: GYM_MAX_LV, into: s.into, need: s.need, hp: gymP.hp, melee: gymP.melee, today: DAILY_CAP - repsLeft(gymState, now), cap: DAILY_CAP, streak, bonus: Math.round((streakMult(streak) - 1) * 100) };
	});
	let gymLifts = 0;
	function gymRep() {
		const r = addRep(gymState, Date.now());
		setCamp({ gym: r.state });
		if (r.levelUp) sfx.play({ t: 'sfx', k: 'gym-level', or: { t: 'switch' } });
		else if (!r.capped) {
			sfx.play({ t: 'sfx', k: 'gym-lyft', or: { t: 'land', hard: false } });
			// a grunt on every third lift
			if (++gymLifts % 3 === 0) sfx.clip('gym-ston', false);
		}
		return r;
	}
	// the Brawl Club's story mode (brawlStory.ts): chapters won, the belt; each chapter pays once
	const brawlSave = $derived(cleanBrawl(camp.brawl));
	const clubDraw = $derived({ won: brawlSave.won.filter((id) => STORY.some((c) => c.id === id)).length, total: STORY.length, belt: hasBelt(brawlSave) });
	/** the story on screen (BrawlStory, over everything like practice): which chapter it opened on */
	let story = $state<{ n: number; at: number } | null>(null);
	let storyN = 0;
	function startStory(i: number) {
		sfx.unlock();
		story = { n: ++storyN, at: i };
	}
	// Madness Knockout (knockout.ts): the platform fight in the Brawl Club; a win pays (the first few a day)
	const knockSave = $derived(cleanKnock(camp.knock));
	let knock = $state<{ n: number; setup: KnockSettings } | null>(null);
	let knockN = 0;
	function startKnock(setup: KnockSettings) {
		sfx.unlock();
		knock = { n: ++knockN, setup };
	}
	// A drive (trips.ts): the car in your own garage → the navigator → the highway → the place and back
	let trips = $state<TripSave>(cleanTrips(null));
	try {
		trips = cleanTrips(JSON.parse(localStorage.getItem(TRIPS_KEY) ?? 'null'));
	} catch {
		// (no storage: every place is new each time)
	}
	/* On a drive you are in the car that stands in your own garage (the user, 2026-12-02: "bilen man kör är den som står
	   i HQ, alltså Abscars sänkta familjevagn. baken på den finns att hämta i minigamet"): the lowered estate, untouched,
	   so its rear is his own picture (v70-back.webp); never the car picked for the minigames. */
	const TRIP_CAR = 'v70p2';
	const tripModel = MODEL_BY_ID.get(TRIP_CAR);
	const tripRide: RideDraw | null = tripModel ? { model: tripModel, tune: { ...STOCK_TUNE } } : null;
	let trip = $state<{ n: number; place: Place; skip: boolean } | null>(null);
	let tripN = 0;
	function startTrip(place: Place, skip: boolean) {
		sfx.unlock();
		station = null;
		trip = { n: ++tripN, place, skip };
	}
	/** Soppatorsk (soppa.ts): the quest's next stage, saved with the drives */
	function tripSoppa(stage: SoppaStage) {
		const next = setSoppa(trips, stage);
		if (next === trips) return;
		trips = next;
		try {
			localStorage.setItem(TRIPS_KEY, JSON.stringify(next));
		} catch {
			// (storage off: the quest just starts over next time)
		}
	}
	function tripSeen(id: string) {
		const next = markSeen(trips, id);
		if (next === trips) return;
		trips = next;
		try {
			localStorage.setItem(TRIPS_KEY, JSON.stringify(next));
		} catch {
			// (storage full / off: fast travel just stays closed)
		}
	}
	/** driving on a trip right now (not at the place): the highway song (music.ts) */
	let tripRoad = $state(false);
	/** inside Skeddbar on a trip: its own song (Smoke Room Loop) */
	let tripBar = $state(false);
	function endTrip() {
		trip = null;
		tripRoad = false;
		tripBar = false;
		stage?.focus();
	}
	function knockResult(setup: KnockSettings, place: number, kos: number) {
		const d = new Date();
		const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		const r = recordKnock(knockSave, setup, place, kos, today);
		setCamp({ knock: r.state, ...(r.pay ? { cash: looted + r.pay } : {}) });
		if (r.pay) sfx.play({ t: 'switch' });
		return { pay: r.pay };
	}
	/** a daily squad quest's cash, taken from the mate in the HQ (dailyQuests.ts) */
	function claimDaily(id: string) {
		const r = claimQuest(camp.quests, id, dayKey(Date.now()));
		if (r.pay) {
			setCamp({ quests: r.state, cash: looted + r.pay });
			sfx.play({ t: 'switch' });
		}
		return r.pay;
	}
	function storyResult(id: string, won: boolean, perfect: boolean) {
		const r = recordFight(brawlSave, id, won, perfect);
		setCamp({ brawl: r.state, ...(r.pay ? { cash: looted + r.pay } : {}) });
		if (r.pay) sfx.play({ t: 'switch' });
		return { pay: r.pay, first: r.first, belt: r.belt };
	}
	// the HQ Barbershop (outfit.ts): pieces bought with looted cash come off the wallet too
	const barber = $derived(cleanBarber(camp.barber));
	// the user's own rear picture of his V70 for the car run (carViewsArt.ts draws it while the car is unstyled)
	if (typeof Image !== 'undefined') {
		const pic = new Image();
		pic.src = v70BackPic;
		setCarSprite('v70p2-back', pic);
		// the painted side pictures of the cars (carSprites.ts → carModelsArt.ts)
		loadCarSprites();
	}
	// the car hall (garage.ts): cars and parts come off the wallet too
	const garage = $derived(cleanGarage(camp.garage));
	const ride = $derived(rideOf(garage));
	// your car's painted look, made ready before it shows up in a level (carSprites.ts)
	$effect(() => {
		if (ride) warmCar(ride.model.id, ride.tune);
	});
	// cash paid for taking skills back in the skill tree (skills.ts respecFee)
	const respecPaid = $derived(cleanCash(camp.respec));
	// fines from the police on a drive (carRun.ts "THE POLICE"): never more than you have
	const finesPaid = $derived(cleanCash(camp.fines));
	// Abscar's Fortune in Skeddbar (MadnessSkeddbar; 2026-12-03, the user: "de e spelets currency"): what the machine
	// took (bets, buys, lost gambles) and what it paid, booked the moment each spin is decided
	const slotIn = $derived(cleanCash(camp.slotIn));
	const slotOut = $derived(cleanCash(camp.slotOut));
	// rewards paid on a drive (Soppatorsk's diesel, soppa.ts)
	const tripPaid = $derived(cleanCash(camp.tripPay));
	// drinks at Skeddbar's counter (barDrinks.ts, 2026-12-09): cash paid + how many of each
	const barSave = $derived(cleanBar(camp.bar));
	const wallet = $derived(Math.max(0, looted - spent - ws.spent - barber.spent - garage.spent - respecPaid - finesPaid - slotIn + slotOut + tripPaid - barSave.paid));
	function tripPay(n: number) {
		const add = Math.max(0, Math.round(n));
		if (add > 0) setCamp({ tripPay: tripPaid + add });
	}
	function drinkBuy(id: string): boolean {
		const s = buyDrink(barSave, id, wallet);
		if (!s) return false;
		setCamp({ bar: s });
		return true;
	}
	function slotBook(net: number) {
		const n = Math.round(net);
		if (n < 0) setCamp({ slotIn: slotIn + Math.min(-n, wallet) });
		else if (n > 0) setCamp({ slotOut: slotOut + n });
	}
	function tripFine(n: number) {
		const pay = Math.min(wallet, Math.max(0, Math.round(n)));
		if (pay > 0) setCamp({ fines: finesPaid + pay });
	}
	function carBuy(id: string): boolean {
		const r = buyCar(garage, id, wallet);
		if (r.result !== 'ok') return false;
		setCamp({ garage: r.state });
		sfx.play({ t: 'switch' });
		return true;
	}
	function partBuy(id: string): boolean {
		const r = buyGaragePart(garage, id, wallet);
		if (r.result !== 'ok') return false;
		setCamp({ garage: r.state });
		sfx.play({ t: 'switch' });
		return true;
	}
	function garageSet(next: Garage | null) {
		if (next) setCamp({ garage: next });
	}
	function barberBuy(id: string): boolean {
		const r = buyGear(barber, id, wallet);
		if (!r.ok) return false;
		setCamp({ barber: r.barber });
		sfx.play({ t: 'sfx', k: 'customize-spara', or: { t: 'switch' } });
		return true;
	}
	/** burger items for the HQ (the Workshop's Burgi tab), kept with your BurgiShop items */
	const burgersOwned = $derived(burgerIdsIn(squad.shop?.own));
	let wsNow = $state(Date.now());
	function wsBuy(id: string): boolean {
		const r = buyWs(ws, id, wallet, Date.now());
		if (r.result !== 'ok') return false;
		setCamp({ ws: r.state });
		sfx.play({ t: 'sfx', k: 'workshop-uppgradera', or: { t: 'switch' } });
		return true;
	}
	function wsWear(slot: LookSlot, id: string | null) {
		const next = wear(ws, slot, id, burgersOwned);
		if (next) setCamp({ ws: next });
	}
	function wsBurger(id: string): boolean {
		const ok = squad.buyMadnessBurger(id) === 'ok';
		if (ok) sfx.play({ t: 'switch' });
		return ok;
	}
	function wsPress(): number {
		const now = Date.now();
		wsNow = now;
		const r = emptyPress(ws, now);
		if (r.cash > 0) setCamp({ ws: r.state, cash: looted + r.cash });
		return r.cash;
	}
	$effect(() => {
		// the printer's counter in the HQ moves while you look at it
		if (screen !== 'menu') return;
		const id = window.setInterval(() => (wsNow = Date.now()), 5000);
		return () => clearInterval(id);
	});
	/** where you start: level 1-1, or the first speedrun level while the story levels are put away (story.ts) */
	const START_LEVEL = STORY_ON ? LEVELS[0] : SPEEDRUN[0];
	let levelId = $state(START_LEVEL.id);
	const level = $derived(LEVEL_BY_ID.get(levelId) ?? START_LEVEL);
	const chapterLevels = $derived(LEVELS.filter((l) => chapterOf(l) === chapterOf(level)));
	const levelNo = $derived(chapterLevels.indexOf(level) + 1);
	/** a level's number inside its chapter (chapter 2 shows "2-3") */
	const shortNo = (i: number) => {
		const l = LEVELS[i];
		const n = LEVELS.filter((x, j) => j <= i && chapterOf(x) === chapterOf(l)).length;
		return chapterOf(l) === 1 ? String(n) : `${chapterOf(l)}-${n}`;
	};
	function cleanCash(v: unknown): number {
		return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e12) : 0;
	}
	/** loot is banked the moment you pick it up, so quitting mid-level never loses it (the Workshop's lab + sets add a share) */
	let cashCarry = 0;
	function bankCash(n: number) {
		if (n <= 0) return;
		const x = n * (1 + wsPerks.cash) + cashCarry;
		const whole = Math.floor(x);
		cashCarry = x - whole;
		setCamp({ cash: looted + whole });
	}
	/** a level's number: "3", "2-3" in chapter 2, "B1" for a bonus level */
	/** by id, not by object: a level with gates is a copy in the running game (rooms.ts withRooms), and looking the
	    copy up by object found nothing, so finishing such a level crashed (2026-11-30) */
	const noOf = (l: Level) => {
		if (l.home) return '🏃';
		if (l.id === TUTORIAL_ID) return '🎓';
		if (l.id === CLIMB_TEST_ID) return '🧗';
		if (l.id === REC_STAGE_ID) return '🎬';
		if (l.cave) return '⛏';
		if (l.sim) return 'SIM';
		if (l.bonus) return `B${BONUS.findIndex((x) => x.id === l.id) + 1}`;
		if (l.speedrun) return `S${SPEEDRUN.findIndex((x) => x.id === l.id) + 1}`;
		const i = LEVELS.findIndex((x) => x.id === l.id);
		return i < 0 ? '?' : shortNo(i);
	};
	/** the HUD / cover title: "3. CUBICLE HELL", but no dot after an icon ("⛏ THE CAVE", 2026-11-30) */
	const titleOf = (l: Level) => (l.home || l.cave || l.id === TUTORIAL_ID || l.id === CLIMB_TEST_ID || l.id === REC_STAGE_ID ? `${noOf(l)} ${l.name}` : `${noOf(l)}. ${l.name}`);
	/** the Simulation room's best wave on this device */
	const simBest = $derived(typeof camp.simBest === 'number' && camp.simBest > 0 ? Math.floor(camp.simBest) : 0);
	/** a level's medals that have been paid in burgers: this device's record OR the burger bank's (so a level
	    replayed after the 2026-11-29 progress reset never pays, or can be gambled, twice) */
	const paidBits = (id: string) => (squad.madness?.[id] ?? 0) | bitsOf(done[id]);
	// ---------- speedruns (speedrun.ts): your best per level (this device + your other one) and the squad's board ----------
	const myTimes = $derived(mergeTimes(squad.madTimes, timesFrom(done)) ?? {});
	const runners = $derived.by((): Runner[] => {
		const list: Runner[] = squad.entries.map((e) => ({ id: e.id, name: e.member.name, op: e.member.op, mine: e.mine, times: e.mine ? myTimes : e.member.madTimes }));
		return list.some((r) => r.mine) ? list : [{ id: 'me', name: M.speed.you, mine: true, times: myTimes }];
	});
	/** the speedrun board is open in the War room (instead of the mission list) */
	let speedBoard = $state(false);

	// ---------- the mission select (2026-12-02): first the chapters as painted cards you flip between, then a chapter's levels ----------
	/** the open chapter (null = the chapter cards) */
	let pickCh = $state<ChapterCard | null>(null);
	let chTrack: HTMLDivElement | undefined = $state();
	/** the card nearest the middle of the strip (the dots + the arrows) */
	let chHere = $state(0);
	function chScrolled() {
		const t = chTrack;
		if (!t) return;
		const mid = t.scrollLeft + t.clientWidth / 2;
		let best = 0;
		let bd = Infinity;
		[...t.children].forEach((el, k) => {
			const e = el as HTMLElement;
			const d = Math.abs(e.offsetLeft + e.offsetWidth / 2 - mid);
			if (d < bd) (bd = d), (best = k);
		});
		chHere = best;
	}
	function flipCh(dir: 1 | -1) {
		const t = chTrack;
		if (!t) return;
		const k = Math.max(0, Math.min(CHAPTER_CARDS.length - 1, chHere + dir));
		const el = t.children[k] as HTMLElement | undefined;
		if (el) t.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - t.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
	}
	interface ChStat {
		kicker: string;
		title: string;
		sub: string;
		note: string;
		/** 0–1 how far you are (null = no bar) */
		bar: number | null;
		locked: boolean;
	}
	function chStats(c: ChapterCard): ChStat {
		if (typeof c === 'number') {
			const idx = LEVELS.map((l, i) => (chapterOf(l) === c ? i : -1)).filter((i) => i >= 0);
			const pts = idx.reduce((n, i) => n + pointsOf(done[LEVELS[i].id]), 0);
			const clr = idx.filter((i) => done[LEVELS[i].id]?.clear).length;
			const locked = !idx.some((i) => isOpen(i));
			return { kicker: M.pick.chapterNo(c), title: chapterName(c), sub: locked ? M.pick.locked : M.pick.cleared(clr, idx.length, pts, idx.length * 4), note: M.chapterNote[c] ?? '', bar: clr / Math.max(1, idx.length), locked };
		}
		if (c === 'speed') {
			const got = SPEEDRUN.filter((l) => medalOf(l.par, myTimes[l.id])).length;
			return { kicker: M.pick.speedK, title: M.speed.sectionTitle, sub: M.pick.medals(got, SPEEDRUN.length), note: M.speed.sectionNote, bar: got / SPEEDRUN.length, locked: false };
		}
		if (c === 'bonus') return { kicker: M.pick.secretK, title: M.pick.bonusT, sub: M.bonus.title(found.length, BONUS.length), note: M.bonus.note, bar: found.length / BONUS.length, locked: found.length === 0 };
		if (c === 'smyg') return { kicker: M.pick.testK, title: SNEAK_LEVEL.name, sub: M.pick.sneakSub, note: M.pick.sneakNote, bar: null, locked: false };
		if (c === 'climb') return { kicker: CLIMB_TEST_TEXT.kicker, title: CLIMB_TEST.name, sub: CLIMB_TEST_TEXT.sub, note: CLIMB_TEST_TEXT.note, bar: null, locked: false };
		if (c === 'home') return { kicker: M.home.sideTitle, title: HOME_LEVEL.name, sub: homeBest ? M.home.best(homeBest.toFixed(1)) : M.home.noBest, note: M.home.sideNote, bar: null, locked: false };
		return { kicker: M.pick.bootK, title: TUTORIAL_LEVEL.name, sub: bootDone ? TUT_TEXT.cardDone : TUT_TEXT.cardNew, note: TUT_TEXT.card(TUT_STEPS.length), bar: null, locked: false };
	}
	function openCh(c: ChapterCard) {
		if (c === 'home') return begin(HOME_LEVEL.id);
		if (c === 'boot') return begin(TUTORIAL_ID);
		if (c === 'smyg') return begin(SNEAK_LEVEL.id);
		if (c === 'climb') return begin(CLIMB_TEST_ID);
		pickCh = c;
	}
	// dev only (tests): jump straight to an HQ station, e.g. __mhStation('levels')
	if (typeof window !== 'undefined') (window as unknown as { __mhStation: (s: Station) => void }).__mhStation = (s) => openStation(s);
	// (check scripts: start a level by id)
	if (typeof window !== 'undefined') (window as unknown as { __mhBegin: (id: string) => void }).__mhBegin = (id) => begin(id);
	/** the station opens on the chapter you're playing in */
	$effect(() => {
		if (station !== 'levels' || pickCh !== null || !chTrack) return;
		const k = CHAPTER_CARDS.indexOf(level.speedrun ? 'speed' : level.bonus ? 'bonus' : chapterOf(level));
		tick().then(() => {
			const t = chTrack;
			const el = t?.children[Math.max(0, k)] as HTMLElement | undefined;
			if (t && el) t.scrollLeft = el.offsetLeft + el.offsetWidth / 2 - t.clientWidth / 2;
			chScrolled();
		});
	});
	/** kills since the last bank, per run */
	let bankedKills = 0;
	let runKills0 = 0;
	// what the HQ draws from the Workshop: upgrades, looks, the gold pile, trophies, squad mates on their bunks
	const hqDeco = $derived(decoOf(ws, burgersOwned, wallet, { cleared, total: LEVELS.length, secrets: found.length, sim: simBest }, wsNow));
	const hqMates = $derived<HqMate[]>(
		SQUAD_OPS.filter((o) => o !== op)
			.slice(0, wsPerks.mates)
			.map((o, i) => ({ look: LOOKS[o] ?? LOOKS.abscar, name: OP_NAMES[o], line: WS_TEXT.mateLines[i % WS_TEXT.mateLines.length] }))
	);
	function setCamp(c: Camp, run?: QuestRun) {
		const next: Camp = { ...camp, ...c };
		// the daily squad quests move on by what this write changed (dailyQuests.ts); a payout sets them itself
		if (!('quests' in c)) {
			const q = tickQuests(camp.quests, dayKey(Date.now()), camp, next, run);
			if (q) next.quests = q;
		}
		saved = { ...saved, camp: next };
		writeSaved(saved);
	}
	/** open = the one before it cleared AND (for a new chapter) the movement it's built around unlocked */
	const isOpen = (i: number, rec: Record<string, LevelRecord> = done, have: Set<SkillId> = skillSet) =>
		levelOpen(i, rec) && chapterMissing(chapterOf(LEVELS[i]), have).length === 0;
	const missingNames = (l: Level) => chapterMissing(chapterOf(l), skillSet).map((id) => SKILL_BY_ID.get(id)?.name ?? id);
	function setPicks(next: SkillId[], fee = 0) {
		if (fee > wallet) return;
		setCamp({ skills: next, tree: TREE_VERSION, ...(fee > 0 ? { respec: respecPaid + fee } : {}) });
	}
	function pickLevel(id: string) {
		const i = LEVELS.findIndex((l) => l.id === id);
		// speedrun levels are always open (everyone races them with the same moves)
		if (i < 0 ? !found.includes(id) && !SPEEDRUN.some((l) => l.id === id) : !STORY_ON || !isOpen(i)) return;
		levelId = id;
		saved = { ...saved, level: id };
		writeSaved(saved);
	}
	const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

	// ---------- your look and your camos ----------
	const CAMO_RANK: IconCamo[] = ['gold', 'platinum', 'harmonicBreak', 'divergence', 'mercurialDrift', 'polyatomicReforged', 'orionReforged'];
	const CAMO_NAME: Record<IconCamo, string> = {
		gold: 'Gold',
		platinum: 'Platinum',
		harmonicBreak: 'Harmonic Break',
		divergence: 'Divergence',
		mercurialDrift: 'Mercurial Drift',
		polyatomicReforged: 'Polyatomic',
		orionReforged: 'Orion'
	};
	/** the camo a weapon wears for you: the better of the tracker and the Camo Armory */
	function camoFor(id: string): IconCamo | null {
		const a = progress.ready ? progress.wears(id) : null;
		const i = bestCamo(squad.shop?.own ?? {}, id);
		const b = i >= 0 ? ARMORY_CAMOS[i].id : null;
		if (!a) return b;
		if (!b) return a;
		return CAMO_RANK.indexOf(b) > CAMO_RANK.indexOf(a) ? b : a;
	}

	/** starting guns: the starter pistol, your held Camo Armory gun, and every gun you have a camo on */
	const gunChoices = $derived.by(() => {
		const out = OUT_WEAPONS.map((w) => ({ id: w.id, name: w.name, camo: camoFor(w.id), arm: armory[w.id] ? rankOf(armory[w.id].n) : 0 })).filter((g) => g.camo || g.arm || g.id === STARTER);
		// melee weapons you finished a level with (melee.ts)
		for (const m of MELEE) if (armory[m.id]) out.push({ id: m.id, name: m.name, camo: null, arm: rankOf(armory[m.id].n) });
		out.sort((a, b) => b.arm - a.arm || (b.camo ? CAMO_RANK.indexOf(b.camo) : -1) - (a.camo ? CAMO_RANK.indexOf(a.camo) : -1));
		return out;
	});

	onMount(() => {
		// a damaged save is mended from the save file before anything reads it
		if (recover(localStorage).length) window.setTimeout(() => noteSave(SAVE_TEXT.restored, false, true), 600);
		savedAt = lastSaved(localStorage);
		if (GAME_ONLY)
			void diskOpen().then((d) => {
				disk = d;
				if (d.st === 'on') toDisk();
				// Edge wants a yes for the folder again: ask on the first click / key press (it may only be asked then)
				if (d.st === 'ask') {
					const once = () => {
						window.removeEventListener('pointerdown', once, true);
						window.removeEventListener('keydown', once, true);
						void diskWake();
					};
					window.addEventListener('pointerdown', once, true);
					window.addEventListener('keydown', once, true);
				}
			});
		saved = readSaved();
		if ((saved.reset ?? 0) < MADNESS_RESET) {
			// the user asked (2026-11-29) to reset everyone's levels + skills once; the old save is backed up first
			try {
				const old = localStorage.getItem(KEY);
				if (old && saved.camp) localStorage.setItem(`${KEY}-backup-${MADNESS_RESET}`, old);
			} catch {
				/* private mode: fine */
			}
			const { done: _d, skills: _s, found: _f, kills: _k, ...keep } = saved.camp ?? {};
			saved = { ...saved, reset: MADNESS_RESET, level: undefined, camp: keep };
			writeSaved(saved);
		}
		// you play as Abscar (2026-11-30, the user) unless the desktop game's character select picked someone else
		// (2026-12-02, the user: "choose a character-sida" after Play); an old saved `op` is just ignored
		op = untrack(() => pick);
		clicker = cleanClicker(saved.camp?.clicker);
		outfits = readOutfits();
		// the very first start opens the Barbershop: make your operator yours first (once per device)
		if (!saved.czIntro) {
			czIntro = true;
			goHq = { n: ++goN, id: 'barber' };
			station = 'barber';
		}
		settings = cleanSettings(saved.settings);
		sfx.volume = settings.volume;
		sfx.muted = !!saved.mute;
		muted = sfx.muted;
		const rec = saved.camp?.done ?? {};
		const i = LEVELS.findIndex((l) => l.id === saved.level);
		const have = new Set<SkillId>(effectsOf(saved.camp?.tree === TREE_VERSION ? cleanPicks(saved.camp?.skills) : [], rec));
		const firstNew = LEVELS.findIndex((l, j) => isOpen(j, rec, have) && !rec[l.id]?.clear);
		levelId = !STORY_ON ? (SPEEDRUN.some((l) => l.id === saved.level) ? saved.level! : START_LEVEL.id) : i >= 0 && isOpen(i, rec, have) ? LEVELS[i].id : LEVELS[Math.max(0, firstNew)].id;
		squad.syncMadness(rec);
		squad.syncMadTimes(rec);
	});
	// pick a sensible starting gun once the tracker and shop are read
	let gunPicked = false;
	$effect(() => {
		const choices = gunChoices;
		if (gunPicked && choices.some((c) => c.id === start)) return;
		untrack(() => {
			const held = heldGun(squad.shop);
			const pref = saved.gun && choices.some((c) => c.id === saved.gun) ? saved.gun : held && choices.some((c) => c.id === held.w) ? held.w : choices[0]?.id;
			if (pref) start = pref;
		});
	});

	// ---------- the game ----------
	type Screen = 'menu' | 'play' | 'done';
	let screen = $state<Screen>('menu');
	// tell the page around the game which screen is up (2026-12-01: the desktop game's title song keeps playing in the
	// HQ and goes quiet in a level, GameOnly.svelte)
	$effect(() => {
		window.dispatchEvent(new CustomEvent('mw4:madness-screen', { detail: screen }));
	});
	let paused = $state(false);
	// raw: only a new game counts as a change (the cave screen reads game.cave); the engine is never proxied
	let game = $state.raw<Mayhem | null>(null);
	/** Boot Camp (tutorial.ts, 2026-12-01): the step machine while the tutorial runs, its card on the HUD, the end screen */
	let tut: TutorialRun | null = null;
	let tutCard = $state<{ i: number; done: boolean } | null>(null);
	let tutResult = $state(false);
	const bootDone = $derived(camp.boot === 1);
	/** a key on the tutorial card: the player's own binding (touch: the button's name) */
	function chipLabel(k: KeyChip): string {
		if (k === 'mouse') return touchy ? TUT_TEXT.touchAim : TUT_TEXT.mouse;
		if (k === 'click') return touchy ? TUT_TEXT.touchFire : TUT_TEXT.click;
		if (touchy) return TUT_TEXT.touch[k] ?? k.toUpperCase();
		const [a, b] = settings.keys[k];
		return a || b ? keyLabel(a || b) : TUT_TEXT.unbound;
	}
	function tutSkip() {
		if (tut && game) tut.pass(game);
		stage?.focus();
	}
	function tutFinish() {
		setCamp({ boot: 1 });
		result = null;
		tutResult = true;
		screen = 'done';
	}
	/** a Madness Brawl on screen (MadnessFight): the level holds still until it's settled */
	let brawl = $state<{ n: number; kind: string; tag: string } | null>(null);
	let brawlN = 0;
	function endBrawl(won: boolean, perfect: boolean, finisher = false) {
		game?.endBrawl(won, perfect, finisher);
		brawl = null;
		last = 0;
		Object.assign(input, { left: false, right: false, jump: false, down: false, fire: false, pick: false, dash: false, sprint: false });
		stage?.focus();
	}
	const sfx = madSound;
	let muted = $state(false);
	// ---------- the headquarters (MadnessHQ.svelte): its stations open a panel ----------
	let station = $state<Station | null>(null);
	/** where you stand when the HQ opens: the War room at first, the helipad after a mission */
	let hqAt = $state<RoomId>('war');
	/** the level being played now (the campaign's `level`, or the Simulation room's SIM_LEVEL) */
	// raw: a deep $state proxy is a different object, so LEVELS.indexOf(playing) was -1 and the HUD crashed (shortNo)
	let playing = $state.raw<Level>(LEVELS[0]);
	let simResult = $state<{ wave: number; kills: number; score: number; record: boolean; best: number } | null>(null);
	/** a Simulation-room lab run (simLab.ts): its game and settings (null = a normal run). Nothing pays, no records */
	let lab = $state.raw<{ game: LabGame; s: LabSettings } | null>(null);
	/** the sim room's Fight practice: the Madness Brawl against a dummy, over the sim room (no level) */
	let practice = $state<{ n: number; dummy: LabSettings['dummy']; foe: LabSettings['foe']; refill: boolean; rage: boolean } | null>(null);
	let practiceN = 0;
	function startLab(g: LabGame, s: LabSettings | null) {
		if (g === 'fight') {
			const d = s ?? labDefaults('fight');
			sfx.unlock();
			practice = { n: ++practiceN, dummy: d.dummy, foe: d.foe, refill: d.refill, rage: d.rage };
			return;
		}
		begin(g === 'home' ? HOME_LEVEL.id : SIM_LEVEL.id, s ? { game: g, s } : null);
	}
	/* The small Esc menu (2026-12-01, the user: Esc should open "en liten som vanlig startmeny" instead of dropping full
	   screen and throwing you back to the title). In HQ and on the results screens; in a level Esc is still the pause. */
	let escMenu = $state(false);
	let escFirst: HTMLButtonElement | undefined = $state();
	function openEscMenu(on: boolean) {
		// the menu sounds (menuFx.ts): only when it really changes
		if (on !== escMenu) {
			if (on) {
				sfx.unlock();
				menuPreload();
				menuOpen();
			} else menuClose();
		}
		escMenu = on;
		loadFile = null;
		// in the HQ the menu shows the HQ's how-to card beside it (pauseGuide.ts 'hq', with the quick wheel)
		if (on && screen === 'menu') {
			guideId = 'hq';
			guideTab = 'how';
		}
		if (on) {
			sfx.unlock();
			tick().then(() => escFirst?.focus());
		} else stage?.focus();
	}
	// ---- the Burger Clicker under the Helipad (burgerClicker.ts): its count runs on a time stamp, saved a moment after a tap ----
	let clicker = $state.raw<Clicker>(newClicker());
	/** what the kitchens made while you were away (told once when the panel opens) */
	let clickerAway = $state(0);
	let clickerTimer = 0;
	let clickerDirty = false;
	function flushClicker() {
		clearTimeout(clickerTimer);
		if (!clickerDirty) return;
		clickerDirty = false;
		setCamp({ clicker });
	}
	function setClicker(c: Clicker, soon = true) {
		clicker = c;
		clickerDirty = true;
		clearTimeout(clickerTimer);
		if (soon) clickerTimer = window.setTimeout(flushClicker, 1500);
		else flushClicker();
	}
	function clickerHit(): number {
		const r = clickerTap(clicker, Date.now());
		setClicker(r.c);
		sfx.clip('munchies-tugga');
		return r.gain;
	}
	function clickerShop(id: string): boolean {
		const r = clickerBuy(clicker, id, Date.now());
		if (r.result !== 'ok') return false;
		setClicker(r.c, false);
		sfx.clip('loot-pengar');
		return true;
	}
	/** bank what the kitchens made since the last look; more than a minute's worth away = worth telling */
	function openClicker() {
		const gone = clicker.at ? Date.now() - clicker.at : 0;
		const s = clickerSettle(clicker, Date.now());
		clickerAway = gone > 60_000 ? Math.floor(s.made) : 0;
		sfx.preload(['munchies-tugga', 'loot-pengar']);
		setClicker(s.c, false);
	}
	/* The Level maker (levelMaker.ts, the War room's drawing board): a made level is test-played like a real one, but
	   pays nothing (no cash, kills, medals or records) and comes back to the board when it ends */
	let made = $state.raw<Level | null>(null);
	let makerRun = $state.raw<{ id: string; time: number; won: boolean } | null>(null);
	const isMade = (id: string | undefined) => !!made && id === made.id;
	function playMade(l: Level) {
		made = l;
		makerRun = null;
		begin(l.id);
	}
	let stBack: HTMLButtonElement | undefined = $state();
	// ---- the record button (takes.ts, the Director): the game's drawing feeds RECORDER while this is on ----
	// ---- the feel sliders (feel.ts): F7 on a mission ----
	let feelOpen = $state(false);
	try {
		loadFeel(localStorage);
	} catch {
		// no storage: the game as built
	}
	let recOn = $state(false);
	let recSecs = $state(0);
	let recSay = $state('');
	let recIv: ReturnType<typeof setInterval> | undefined;
	let recSayT: ReturnType<typeof setTimeout> | undefined;
	/** the Director's Record: the real game on a bare stage, and what you do there goes into the scene (sceneRec.ts) */
	let sceneRec: RecPlan | null = null;
	function recordScene(id: string, actor: number) {
		if (recOn) return;
		try {
			const sc = readDirScenes(localStorage).scenes.find((s) => s.id === id);
			if (!sc || !sc.actors.length) return startRec();
			const moves = readDirMoves(localStorage), takes = readDirTakes(localStorage);
			const plan = recPlan(sc, actor, { move: (m) => dirMoveOf(moves, m), take: (t) => dirTakeOf(takes, t) });
			closeStation();
			playMade(plan.level);
			if (!game) return;
			game.skipIntro();
			game.noThink = true;
			game.player.facing = plan.face;
			for (const e of game.enemies) {
				const i = plan.ends.findIndex((en) => en.on && Math.abs(plan.ox + en.x - e.x) < 2);
				if (i >= 0) e.facing = plan.ends[i].face;
			}
			sceneRec = plan;
			startRec();
		} catch {
			sceneRec = null;
		}
	}
	function startRec() {
		if (recOn) return;
		if (station) closeStation();
		escMenu = false;
		RECORDER.start();
		recOn = true;
		recSecs = 0;
		clearInterval(recIv);
		recIv = setInterval(() => {
			recSecs = RECORDER.secs;
			if (RECORDER.full) stopRec();
		}, 200);
		stage?.focus();
	}
	function stopRec() {
		if (!recOn) return;
		clearInterval(recIv);
		recOn = false;
		let said = POSE_TEXT.dir.recNone;
		try {
			// (on a mission everyone near you was recorded too: that becomes a scene in the Director, recSave.ts)
			said = sceneRec ? saveSceneRecording(localStorage, RECORDER, POSE_TEXT, sceneRec) : saveRecording(localStorage, RECORDER, POSE_TEXT);
		} catch {
			RECORDER.cancel();
		}
		recSay = said;
		clearTimeout(recSayT);
		recSayT = setTimeout(() => (recSay = ''), 3200);
		// the Director's own recording: off the stage, back to the scene it went into
		if (sceneRec) {
			const into = sceneRec.scene;
			sceneRec = null;
			toMenu();
			makerRun = null;
			made = null;
			// (straight onto the timeline of the scene it went into: MadnessTimeline)
			creatorTab('edit', into);
			openStation('pose');
			return;
		}
		// back at the Director, where the new take is in the list (only from the HQ: a mission just carries on)
		if (screen === 'menu' && !station) {
			creatorTab('home');
			openStation('pose');
		}
	}

	/** sitting in the Admin room's chair (MadnessHQ): the buttons over the HQ fade away */
	let chilling = $state(false);
	function openStation(s: Station) {
		escMenu = false;
		if (s === 'clicker') openClicker();
		station = s;
		sfx.unlock();
		menuPreload();
		// a station is a big change: the film strip sweeps over the switch (menuFx.ts)
		menuFilm(mhRoot);
		tick().then(() => stBack?.focus());
	}
	/** the look was changed in the Barbershop: leaving it plays the "saved" sound */
	let outfitChanged = false;
	function closeStation() {
		if (station === 'barber' && outfitChanged) sfx.clip('customize-spara');
		if (station === 'clicker') {
			flushClicker();
			autosave();
		}
		outfitChanged = false;
		if (station) menuClose();
		station = null;
		if (czIntro) {
			czIntro = false;
			saved = { ...saved, czIntro: 1 };
			writeSaved(saved);
		}
		listening = null;
		stage?.focus();
	}
	// ---- Customize your character (outfit.ts): the Barbershop's station, per operator, per device ----
	let outfits = $state<OutfitSave>({ v: 1, by: {} });
	/** the first-start welcome in the Barbershop is on screen */
	let czIntro = $state(false);
	/** send the HQ walker somewhere (n changes = go): the Barbershop on the first start / from the Locker */
	let goHq = $state<{ n: number; id: RoomId } | null>(null);
	let goN = 0;
	function toBarber() {
		closeStation();
		goHq = { n: ++goN, id: 'barber' };
	}
	function toClub() {
		closeStation();
		goHq = { n: ++goN, id: 'club' };
	}
	const playerLook = $derived(applyOutfit(baseLook(op), outfits.by[op] ?? emptyOutfit()));
	function readOutfits(): OutfitSave {
		let raw: unknown = null;
		try {
			raw = JSON.parse(localStorage.getItem(OUTFIT_KEY) ?? 'null');
		} catch {
			/* unreadable: start fresh (it only holds looks) */
		}
		const s = cleanSave(raw);
		setOutfits(s);
		return s;
	}
	function changeOutfit(next: Outfit) {
		sfx.clip('customize-byt');
		outfitChanged = true;
		const by = { ...outfits.by };
		if (isPlain(next)) delete by[op];
		else by[op] = next;
		outfits = { v: 1, by };
		setOutfits(outfits);
		try {
			localStorage.setItem(OUTFIT_KEY, JSON.stringify(outfits));
		} catch {
			/* private mode: fine */
		}
	}
	function saveHq(seen: RoomId[], secret: boolean) {
		saved = { ...saved, hq: { ...saved.hq, seen, secret } };
		writeSaved(saved);
	}
	/** the War room's info screen hissing (MadnessHQ tvHiss): the HQ has no other looping sound, so it owns the beds while you are there */
	function hqTv(beds: Partial<Record<ClipName, LoopWant>>) {
		sfx.ambience(Object.keys(beds).length ? beds : null);
		// for the check scripts (read only): what the HQ is playing
		(window as unknown as { __hqSfx?: typeof sfx }).__hqSfx = sfx;
	}
	function hqSound(e: HqEvent) {
		if (e.t === 'jump') sfx.play({ t: 'jump', n: e.n });
		else if (e.t === 'land') sfx.play({ t: 'land', hard: true });
		// footsteps are silent (the user, 2026-12-02: "det ljudet som kommer när man går … kan vi plocka bort")
		else if (e.t === 'dash') sfx.play({ t: 'dash' });
		else if (e.t === 'secret') sfx.play({ t: 'switch' });
		else if (e.t === 'room') {
			// the first room is where you already stand: no door
			if (hqRooms++ > 0) sfx.clip('hq-rum');
			// the money printer is full: banknotes rustling as you come in
			if (e.id === 'workshop' && hqPressFull) sfx.clip('hq-pengamaskin-full');
		} else if (e.t === 'ride' && e.on) {
			if (e.kind === 'lift') sfx.clip('hiss-galler');
			else if (e.kind === 'pole') sfx.clip('stang-glid');
		} else if (e.t === 'liftEnd') sfx.clip('gym-vikter');
		else if (e.t === 'arrive' && e.station === 'gym') sfx.preloadGroups('gym');
	}
	let hqRooms = 0;
	/** the money printer holds all it can (the HQ's rustle instead of clacking) */
	const hqPressFull = $derived(wsPerks.pressCap > 0 && hqDeco.press >= wsPerks.pressCap);

	// ---------- settings (controls.ts): keys, volume, shake, hints, short hop ----------
	let settings = $state<Settings>(DEFAULT_SETTINGS);
	/** waiting for a key press to bind */
	let listening = $state<{ a: Action; slot: 0 | 1 } | null>(null);
	/** the settings opened from the pause screen */
	let pauseSettings = $state(false);
	/** "Are you sure?" before a leave button throws a run away (Idébank, 2026-12-09): what happens on a yes, and the line under the question */
	let leaveAsk = $state<{ go: () => void; cave: boolean } | null>(null);
	function askLeave(go: () => void, cave = false) {
		leaveAsk = { go, cave };
	}
	/** which half of the settings shows: the game's own or Madness Brawl's (2026-11-30) */
	let setTab = $state<'game' | 'brawl'>('game');
	/** the pause screen's own card (pauseGuide.ts, 2026-12-01): how to play whatever was on screen + its settings */
	let guideId = $state<GuideId>('level');
	let guideTab = $state<'how' | 'set'>('how');
	const guide = $derived(GUIDES[guideId]);
	function saveSettings(s: Settings) {
		settings = s;
		saved = { ...saved, settings: s };
		writeSaved(saved);
		sfx.volume = s.volume;
		if (game) {
			game.shortHop = s.shortHop;
			game.pace = PACE[s.speed] * (lab?.s.pace ?? 1) * (twistRun ? TWIST_FX[twistRun.kind].pace : 1);
			game.brawlOn = s.brawl.on;
		}
	}
	const keysChanged = $derived(JSON.stringify(settings.keys) !== JSON.stringify(DEFAULT_KEYS));

	let stage: HTMLDivElement | undefined = $state();
	/** the game's root (.mh): the film strip lives in it, and one listener gives every .mh-btn its tick (menuFx.ts) */
	let mhRoot: HTMLElement | undefined = $state();
	$effect(() => (mhRoot ? hookMenuClicks(mhRoot) : undefined));
	let canvas: HTMLCanvasElement | undefined = $state();
	let ctx: CanvasRenderingContext2D | null = null;
	let cssW = $state(960);
	let dpr = 1;
	const layerScale = $derived(cssW / VW);
	let layerEl: HTMLDivElement | undefined = $state();
	/** the radar in the HUD's top-left corner (radar.ts), drawn every frame */
	let radarEl: HTMLCanvasElement | undefined = $state();
	let radarCtx: CanvasRenderingContext2D | null = null;
	/** where the mouse is on the stage (0–1), so the aim follows the camera even when the mouse stands still */
	let mfx = 0.75;
	let mfy = 0.6;
	let reduce = false;

	// HUD (copied from the game a few times a second)
	let hud = $state({
		hp: 100,
		maxHp: 100,
		ammo: 0,
		mag: 0,
		gun: '',
		gunId: '',
		melee: false,
		score: 0,
		combo: 0,
		holk: 0,
		holkOn: false,
		stamina: 100,
		winded: false,
		stamFlash: false,
		madness: 0,
		madCool: 0,
		sativa: 0,
		sativaOn: false,
		sativaReady: false,
		kebab: -1,
		buffs: '',
		driving: false,
		kills: 0,
		total: 0,
		wave: 0,
		keys: '',
		nades: 0,
		knives: 0,
		calls: 0,
		ally: false,
		cash: 0,
		cp: 0,
		dead: false,
		hint: '',
		// for the letterbox HUD: the level clock (seconds) and whether the canvas gadget readout is showing
		time: 0,
		/** the same clock in hundredths, for the speedrun readout */
		cs: 0,
		gadget: false,
		/** the Showdown or the MADNESS BAR FULL title card is on: they keep the film bars but draw their own picture
		    (title, fuse), so the meters, rounds, pockets, hint and radar step aside (display only) */
		cine: false
	});
	let drops = $state<{ uid: number; id: string; empty: boolean }[]>([]);
	let dropKey = '';
	const dropEls = new Map<number, HTMLElement>();
	type Result = {
		/** the level id (the speedrun board on the result screen) */
		id: string;
		name: string;
		no: string;
		/** the run, in hundredths */
		time: number;
		/** your best before this run (hundredths, 0 = first clear) and whether this run beat it */
		pbBefore: number;
		newPb: boolean;
		/** beat everyone in the squad (only counted in a squad) */
		squadRecord: boolean;
		kills: number;
		total: number;
		deaths: number;
		score: number;
		heads: number;
		acc: number;
		combo: number;
		gained: number;
		gun: { id: string; name: string; fresh: boolean; rank: number; up: boolean } | null;
		cash: number;
		all: boolean;
		clean: boolean;
		bestTime: boolean;
		next: string | null;
		bonus: boolean;
		/** burgers this clear added (0 = already paid) and what the level still holds */
		burgers: number;
		burgersLeft: number;
		/** chapter 1 teaches a basic move with this first clear (skills.ts BASIC_FROM) */
		learned?: string | null;
		/** the clear's burgers were gambled: what was kept (0 = lost) */
		gambled?: number;
		/** a Lucky Coin dropped (tokens.ts, used in BurgiCasino) */
		luck?: boolean;
		/** Kebabrundan (kebab.ts): how hot it got there, Da Jeeven's tip and line */
		kebab?: { heat: number; tip: number; line: string };
	};
	let result = $state<Result | null>(null);
	/** the result screen's speedrun board (speedrun.ts) */
	const resultBoard = $derived(result ? boardFor(result.id, runners) : []);
	const resultMine = $derived(resultBoard.find((r) => r.mine));
	const resultLevel = $derived(result ? LEVEL_BY_ID.get(result.id) : undefined);
	/** the card gamble over the result screen is open (MadnessGamble) */
	let gambling = $state(false);
	/** a secret entrance was found: which bonus level it opened */
	/** Dagens snedtändning (dailyTwist.ts): today's level + rule, the run being played with it, its finish card */
	const twistDay = twistDayKey(new Date());
	const twistToday = $derived(twistOf(twistDay, SPEEDRUN.map((l) => l.id)));
	const twistSaved = $derived(cleanTwist(camp.twist, twistDay));
	let twistNext: TwistKind | null = null;
	let twistRun = $state<{ day: string; level: string; kind: TwistKind } | null>(null);
	let twistResult = $state<{ id: string; name: string; kind: TwistKind; time: number; before: number; newBest: boolean } | null>(null);
	function playTwist() {
		if (!twistToday) return;
		twistNext = twistToday.kind;
		begin(twistToday.level);
	}
	let secretResult = $state<{ id: string; name: string; no: string; isNew: boolean } | null>(null);

	function place(node: HTMLElement, uid: number) {
		dropEls.set(uid, node);
		return { destroy: () => dropEls.delete(uid) };
	}

	const input: Input = { ...NO_INPUT };

	// ---------- the gun in their hands: the WeaponIcon (in your camo) as a picture for the painter ----------
	/** where the fist holds each kind of cartoon, in WeaponIcon's 64 × 24 units */
	function grip(id: string): [number, number] {
		const l = camoLook(id);
		if (!l) return [24, 17];
		if (l.kind === 'rifle') return [(l.bullpup ? 29 : 25) + 2.2, 17.4];
		if (l.kind === 'pistol') return [24, 18];
		if (l.kind === 'launcher') return [24.6, 16.8];
		return [14, 12.6];
	}
	/** world units for the 64-unit picture. 2026-12-02 (the user: "min handpistol är ju större än mitt huvud"): sized per kind,
	 * a pistol about as long as the head is wide, a long gun a bit over half the body's height */
	function gunW(id: string): number {
		const k = camoLook(id)?.kind;
		return k === 'pistol' ? 30 : k === 'launcher' ? 50 : 46;
	}
	const pics = new Map<string, GunPic | 'loading'>();
	let gunSrc: HTMLDivElement | undefined = $state();
	let picTick = $state(0);
	const picKey = (id: string) => `${id}:${camoFor(id) ?? '-'}`;
	/** the picture for a gun (null until it's ready; the painter draws a plain gun meanwhile) */
	function gunPic(id: string): GunPic | null {
		if (!id) return null;
		if (isMelee(id)) return meleePic(id, () => picTick++);
		// the GPT-painted cartoon (playerGuns.ts, 2026-12-02) when there is one
		const painted = playerGunPic(id, gunOf(id).kind, camoFor(id), () => picTick++);
		if (painted) return painted;
		const key = picKey(id);
		const hit = pics.get(key);
		if (hit && hit !== 'loading') return hit;
		if (!hit && gunSrc) {
			const svg = gunSrc.querySelector(`[data-pic="${CSS.escape(key)}"] svg`);
			if (svg) {
				pics.set(key, 'loading');
				const clone = svg.cloneNode(true) as SVGSVGElement;
				clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
				clone.setAttribute('width', '256');
				clone.setAttribute('height', '96');
				const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
				const img = new Image();
				img.onload = () => {
					const [gx, gy] = grip(id);
					const W = gunW(id);
					pics.set(key, { img, w: W, h: (W * 24) / 64, px: (gx * W) / 64, py: (gy * W) / 64 });
					picTick++;
				};
				img.onerror = () => pics.delete(key);
				img.src = url;
			}
		}
		return null;
	}
	/** where the drawn gun's barrel tip is from the fist, [ahead, down] in world units (only once its picture is drawn) */
	function gunTip(id: string): [number, number] | null {
		const painted = isMelee(id) ? null : playerGunPic(id, gunOf(id).kind, camoFor(id), () => picTick++);
		if (painted) return painted.tip;
		const hit = pics.get(picKey(id));
		const l = camoLook(id);
		const tip = hit && hit !== 'loading' && l ? muzzleSpot(l) : null;
		if (!tip) return null;
		const [gx, gy] = grip(id);
		const W = gunW(id);
		return [((tip[0] - gx) * W) / 64, ((tip[1] - gy) * W) / 64];
	}
	/** the guns whose pictures we need: the one in hand + the starting gun */
	const picIds = $derived([...new Set([hud.gunId, start].filter(Boolean))]);

	// ---------- the starting gun's picture: held by your operator in the HQ and on the armory bench ----------
	let startPic = $state<GunPic | null>(null);
	$effect(() => {
		void picTick;
		const id = start;
		if (!gunSrc) return;
		// the hidden WeaponIcon for it is drawn in the same update: look for it after that
		requestAnimationFrame(() => (startPic = gunPic(id)));
	});

	/**
	 * the levels whose opening cutscene (intro.ts) has played since you picked your operator (2026-12-03, the user: the first
	 * time you play a map, and every time you've picked him; never on a restart / play again). The page is made fresh for
	 * each pick on the character select, so this starts empty then.
	 */
	const introSeen = new Set<string>();
	function begin(id: string = levelId, labRun: { game: LabGame; s: LabSettings } | null = null) {
		const sim = id === SIM_LEVEL.id;
		const inCave = id === CAVE_LEVEL.id || id === HOME_LEVEL.id;
		const tutor = id === TUTORIAL_ID;
		// the test rooms aren't remembered as the level you're on (the War room keeps showing your real one)
		const test = id === SNEAK_LEVEL.id;
		// the climbing test room (climbTest.ts): like Boot Camp it is its own course, pays nothing and saves nothing
		const ctest = id === CLIMB_TEST_ID;
		lab = labRun && (sim || id === HOME_LEVEL.id) ? labRun : null;
		const mine = made && made.id === id ? made : null;
		const custom = mine ?? (lab?.game === 'home' ? labHomeLevel(lab.s) : null);
		playing = tutor ? TUTORIAL_LEVEL : ctest ? CLIMB_TEST : custom ?? LEVEL_BY_ID.get(id) ?? (id === CAVE_LEVEL.id ? CAVE_LEVEL : id === HOME_LEVEL.id ? HOME_LEVEL : LEVELS[0]);
		homeResult = null;
		simResult = null;
		twistResult = null;
		// a twisted run: started from the twist card, or a restart of one (the same level)
		twistRun = twistNext && twistToday && id === twistToday.level ? { ...twistToday, kind: twistNext } : twistRun && twistRun.level === id ? twistRun : null;
		twistNext = null;
		caveScreen = null;
		caveResult = null;
		if (!sim && !inCave && !tutor && !ctest && !mine && !test) levelId = id;
		saved = { ...saved, op, gun: start, ...(sim || inCave || tutor || ctest || mine || test ? {} : { level: id }) };
		writeSaved(saved);
		// Boot Camp: the basic moves only (no path skills changing what the keys do), on its own course
		// speedrun levels: the same moves for everyone (levels.ts SPEED_BASE + the level's kit), never the skill tree
		// the test room: your own moves, plus the speedruns' base ones so dash, double jump and wall jump are always there
		const moves = tutor ? TUTORIAL_SKILLS : ctest ? [...new Set([...SPEED_BASE, ...effects])] : playing.speedrun ? [...SPEED_BASE, ...(playing.kit ?? [])] : effects;
		game = new Mayhem(id, start, moves, Date.now(), armory[start] ? kitStats(start, armory[start].eq) : null, tutor ? TUTORIAL_LEVEL : ctest ? CLIMB_TEST : custom);
		if (!mine) made = null;
		game.lab = lab ? { ...lab.s } : null;
		bankedKills = 0;
		runKills0 = kills;
		// the HQ Workshop's upgrades: more HP (helipad, + the simulation room's emitters), more knives (armory)
		const bonusHp = wsPerks.hp + (sim ? wsPerks.simHp : 0) + gymP.hp;
		if (bonusHp > 0) game.player.hp = game.player.maxHp = game.player.maxHp + bonusHp;
		game.bonusKnives = wsPerks.knives;
		game.gymPower = gymP.melee;
		game.gymGrow = gymP.grow;
		game.ride = ride;
		game.knives = game.knivesStart;
		game.shortHop = settings.shortHop;
		game.pace = PACE[settings.speed] * (lab?.s.pace ?? 1) * (twistRun ? TWIST_FX[twistRun.kind].pace : 1);
		if (twistRun) game.gravK = TWIST_FX[twistRun.kind].grav;
		game.brawlOn = settings.brawl.on && !tutor && !playing.speedrun && !playing.stealth && !ctest;
		game.cave?.load(camp.cave);
		game.me = op;
		game.tipOf = gunTip;
		// speedruns: record this run, play back the best one kept for the level (ghost.ts)
		ghostRec = playing.speedrun && !mine && !twistRun ? new GhostRecorder() : null;
		ghostRun = ghostRec ? decodeGhost(cleanGhosts(camp.ghosts)[id]) : null;
		pauseSettings = false;
		station = null;
		// for the check scripts (read only; like the frame cap's window.__mw4fx)
		(window as unknown as { __mayhem: Mayhem }).__mayhem = game;
		(window as unknown as { __mayhemSound: typeof sfx }).__mayhemSound = sfx;
		result = null;
		secretResult = null;
		tutResult = false;
		tut = tutor ? new TutorialRun() : null;
		tut?.setup(game);
		if (!sim && !inCave && !tutor && !ctest && !lab && !introSeen.has(id)) {
			introSeen.add(id);
			game.startIntro();
			sfx.preload(['rok-tandare', 'rok-in', 'rok-puff']);
		}
		tutCard = tut ? { i: tut.i, done: false } : null;
		drops = [];
		dropKey = '';
		// into a level from the menus: the film strip over the switch (a restart inside the level just restarts)
		const fromMenu = screen === 'menu';
		screen = 'play';
		paused = false;
		Object.assign(input, NO_INPUT, { aimX: game.player.x + 200, aimY: game.player.y - 60 });
		sprintOn = false;
		mfx = 0.75;
		mfy = 0.6;
		sfx.unlock();
		sfx.hold(false);
		if (fromMenu) menuFilm(mhRoot);
		sfx.preload(PLAY_CLIPS);
		// this level's recorded sounds: Run Home's gardens, the Cave, portals and the rooms behind the gates
		if (game.home) sfx.preloadGroups('hem');
		if (game.cave) sfx.preloadGroups('grotta');
		if (game.portals.length) sfx.preloadGroups('portal');
		if (game.rooms.length) sfx.preloadGroups('port');
		last = 0;
		loop();
		stage?.focus();
	}

	function toMenu(at: RoomId = 'heli') {
		// (leaving the Director's recording stage any other way also ends the recording and keeps it)
		if (sceneRec && recOn) return stopRec();
		twistRun = null;
		// a test run of a made level: back to the drawing board (a run that didn't reach the exit says so)
		if (made && game?.level.id === made.id) {
			makerRun ??= { id: made.id, time: 0, won: false };
			made = null;
			sfx.hush();
			sfx.hold(false);
			hqAt = 'war';
			brawl = null;
			screen = 'menu';
			paused = false;
			sfx.drift(null);
			carMusic(false);
			cancelAnimationFrame(raf);
			station = 'maker';
			return;
		}
		hqRooms = 0;
		const fromPlay = screen !== 'menu';
		sfx.hush();
		sfx.hold(false);
		if (fromPlay) {
			menuPreload();
			menuFilm(mhRoot);
		}
		hqAt = at;
		brawl = null;
		station = null;
		secretResult = null;
		tut = null;
		tutCard = null;
		screen = 'menu';
		paused = false;
		sfx.drift(null);
		carMusic(false);
		cancelAnimationFrame(raf);
	}

	/** the Madness Slot's free spins (madMinis.ts FreeSpins): while set, MadnessFreeSpins plays a casino machine over the game */
	let freeMini = $state.raw<FreeSpins | null>(null);

	let raf = 0;
	let last = 0;
	let startersAsked = false;
	function loop() {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(frame);
	}

	/* The car run plays the title song (2026-12-01, the user: "spela den musiken som vi har i mainmenyn också i
	   bakgrunden"): on the loop's beat while you drive, quiet when the run ends, the game pauses or the sound is off. */
	let carSong = $state(false);
	function carMusic(on: boolean) {
		if (on === carSong) return;
		carSong = on;
	}

	/* The background music (2026-12-03, the user: "fixa lite musik till spelet"; music.ts + musicPlayer.ts): lo-fi in the
	   HQ, the highway song on a drive and in the car run, one song per chapter in the missions, boss music in Braddah.
	   Quieter while paused; off with the sound switch or the title's Music button. */
	$effect(() => {
		const lvl = playing;
		const mission = !lvl.sim && !lvl.cave && !lvl.home && lvl.id !== TUTORIAL_ID && !isMade(lvl.id);
		const id = trackFor({
			screen,
			fight: !!brawl || !!story || !!practice,
			road: (!!trip && tripRoad) || carSong,
			// in Super Snapa Smash and outside at a place you drove to there is no song (yet); inside Skeddbar its own
			silent: !!knock || (!!trip && !tripBar),
			bar: !!trip && tripBar,
			chapter: mission ? chapterOf(lvl) : null,
			speedrun: !!lvl.speedrun
		});
		setMusicVolume(settings.music);
		setMusic(active && !muted && musicOn() ? id : null, paused && !brawl ? 0.45 : 1);
	});
	$effect(() => {
		const vis = () => holdMusic(document.hidden);
		document.addEventListener('visibilitychange', vis);
		(window as unknown as { __mhMusic: typeof musicState }).__mhMusic = musicState;
		return () => {
			document.removeEventListener('visibilitychange', vis);
			setMusic(null);
		};
	});

	function frame(now: number) {
		if (!game || screen === 'menu') {
			sfx.drift(null);
			sfx.ambience(null);
			carMusic(false);
			return;
		}
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
		last = now;
		if (!paused && !brawl && !caveScreen) {
			input.aimX = game.cam.x + mfx * VW;
			input.aimY = game.cam.y + mfy * VH;
			// touch screens have no mouse to swing a throw with: holding USE winds up by itself there
			input.autoSwing = touchy;
			extraApi.tick?.(game, dt);
			game.step(dt, input);
			if (ghostRec && !game.complete) ghostRec.tick(game.time, game.player);
			if (tut) {
				tut.tick(game, dt);
				const done = tut.doneT > 0 || tut.finished;
				if (!tutCard || tutCard.i !== tut.i || tutCard.done !== done) tutCard = { i: tut.i, done };
			}
			for (const e of game.events) onEvent(e);
			bankKills(game);
			if (game.cave) for (const e of game.cave.events.splice(0)) onCave(e);
			if (game.home?.events.some((e) => e.t === 'late')) setTimeout(() => homeFinish(false), 1500);
		}
		const fm = game.special?.mini;
		const wantFree = fm instanceof FreeSpins && !fm.done ? fm : null;
		if (wantFree !== freeMini) freeMini = wantFree;
		// the drift run's engine + tyre squeal follow the car (silent while paused)
		const dr = game.special?.drift;
		const hb = game.special?.run;
		// (the car run's handbrake squeals with the drift run's recorded tyres, 2026-12-01)
		const hbSkid = hb && !hb.ended && hb.skid > 0.02 ? { speed: 0, skid: hb.skid, drifting: true, finished: false, skidOnly: true } : null;
		sfx.drift(!paused && !brawl && !caveScreen ? (dr && !dr.ended ? dr : hbSkid) : null);
		// the recorded sounds (soundMap.ts): the looping beds follow the game, everything goes quiet while paused, and
		// the specials that sound the moment they start are fetched while the bar fills
		sfx.hold(paused);
		const run = game.special?.run;
		carMusic(!!run && !run.ended && !paused && !brawl && !muted && screen === 'play' && (carSong || musicOn()));
		sfx.ambience(!paused && !brawl && screen === 'play' ? wantedLoops(game) : null);
		// low HP (2026-12-08): red pulsing edges, greyer colours, a duller mix (+ the heartbeat in wantedLoops)
		const lk = !paused && !brawl && screen === 'play' ? lowHp(game) : 0;
		if (Math.abs(lk - lowK) > 0.03 || (lk === 0) !== (lowK === 0)) {
			// healed out of the danger zone: the colours come flooding back for a moment
			if (lk === 0 && lowK > 0 && game.player.hp > 0) {
				healed = false;
				requestAnimationFrame(() => (healed = true));
				clearTimeout(healedTimer);
				healedTimer = setTimeout(() => (healed = false), 1100);
				if (!muted) sfx.clip('hp-suck');
			}
			lowK = lk;
			sfx.muffle(lk);
		}
		if (!startersAsked && game.madness > 50) {
			startersAsked = true;
			sfx.preload(STARTERS);
		}
		// While the free spins' casino machine covers the game (2026-12-02, the user: it lagged a lot there), the canvas
		// under it is drawn once and then left still: repainting the whole game every frame behind the dimmed machine
		// made the browser re-layer the machine's lights and shadows each frame too. The engine keeps stepping.
		if (!wantFree) frozenDrawn = false;
		if (!frozenDrawn) {
			draw();
			if (wantFree) frozenDrawn = true;
		}
		raf = requestAnimationFrame(frame);
	}
	/** how close to dying (0 = fine … 1 = one hit left): drives the low-HP edges, the grey and the muffle */
	let lowK = $state(0);
	/** just healed out of low HP: the canvas gets a short burst of colour */
	let healed = $state(false);
	let healedTimer: ReturnType<typeof setTimeout> | undefined;
	/** the game was drawn once under the free spins and is held still (see frame()) */
	let frozenDrawn = false;

	/** the hitmarker: an X at the crosshair when your shot lands (white), red on a kill (2026-11-24, the user's ask) */
	let hm = $state<{ n: number; x: number; y: number; kind: 'hit' | 'head' | 'kill' } | null>(null);
	let hmTimer = 0;
	function hitmark(kind: 'hit' | 'head' | 'kill') {
		// a kill keeps its red X even if a hit lands in the same frame
		if (hm && hm.kind === 'kill' && kind !== 'kill' && performance.now() - hm.n < 120) return;
		hm = { n: performance.now(), x: mfx * 100, y: mfy * 100, kind };
		clearTimeout(hmTimer);
		hmTimer = window.setTimeout(() => (hm = null), kind === 'kill' ? 420 : 300);
	}

	/** kills are banked as they happen (like loot), so quitting mid-level keeps them; the Simulation room doesn't count */
	function bankKills(g: Mayhem) {
		const k = g.stats.kills;
		if (g.level.sim || g.level.id === TUTORIAL_ID || isMade(g.level.id) || k <= bankedKills) return;
		setCamp({ kills: kills + (k - bankedKills) });
		bankedKills = k;
	}

	function onEvent(e: GameEvent) {
		sfx.play(e);
		// home: the front door
		if (e.t === 'complete' && game?.home) sfx.clip('hem-dorr');
		if (e.t === 'hit' && e.mine) hitmark(e.head ? 'head' : 'hit');
		else if (e.t === 'kill') hitmark('kill');
		if (e.t === 'complete') setTimeout(finish, 1500);
		if (e.t === 'simOver') setTimeout(simFinish, 1200);
		if (e.t === 'cash' && !tut && !isMade(game?.level.id)) bankCash(e.n);
		if (e.t === 'brawl' && game?.brawl) {
			const en = game.brawl;
			Object.assign(input, { left: false, right: false, jump: false, down: false, fire: false, pick: false, dash: false, sprint: false, dive: false, slide: false });
			sprintOn = false;
			brawl = { n: ++brawlN, kind: en.kind, tag: en.tag || en.kind.toUpperCase() };
		}
	}

	function finish() {
		if (game?.home) return homeFinish(true);
		if (tut) return screen === 'play' ? tutFinish() : undefined;
		if (!game || screen !== 'play' || game.cave) return;
		const g = game;
		const id = g.level.id;
		if (id === CLIMB_TEST_ID) {
			toMenu('war');
			return;
		}
		if (isMade(id)) {
			makerRun = { id, time: Math.round(g.time * 100) / 100, won: true };
			toMenu('war');
			return;
		}
		// a test room: no records, no rewards, straight back to the War room
		if (id === SNEAK_LEVEL.id) {
			bankKills(g);
			toMenu('war');
			return;
		}
		if (twistRun && twistRun.level === id) {
			const cs = toCs(Math.round(g.time * 100) / 100);
			const r = twistDone(twistSaved, twistRun, cs);
			if (r.newBest) setCamp({ twist: r.save });
			ghostRec = null;
			bankKills(g);
			twistResult = { id, name: g.level.name, kind: twistRun.kind, time: cs, before: r.before, newBest: r.newBest };
			result = null;
			screen = 'done';
			return;
		}
		const old = done[id] ?? {};
		const all = g.stats.kills >= g.totalEnemies;
		const clean = g.deaths === 0;
		// speedruns: the best is kept to the hundredth (whole seconds before 2026-11-30)
		const time = Math.round(g.time * 100) / 100;
		const cs = toCs(time);
		const pbBefore = myTimes[id] ?? 0;
		const recBefore = boardFor(id, runners).find((r) => !r.mine);
		const rec: LevelRecord = { ...old, clear: 1 };
		if (all) rec.all = 1;
		if (clean) rec.clean = 1;
		bankKills(g);
		const paid = paidBits(id);
		const bestTime = !old.best || time < old.best;
		// the speedrun ghost: a run faster than the one kept takes its place
		if (ghostRec && g.level.speedrun && !ghostRec.full) {
			const ghosts = cleanGhosts(camp.ghosts);
			const keep = beatsGhost(ghosts[id], cs) ? encodeGhost(ghostRec.frames, cs) : null;
			if (keep) setCamp({ ghosts: { ...ghosts, [id]: keep } });
		}
		ghostRec = null;
		if (bestTime) rec.best = time;
		const i = LEVELS.findIndex((l) => l.id === id);
		// stepped into a secret entrance: the bonus level opens (this level isn't cleared that way)
		if (g.foundSecret) {
			const b = LEVEL_BY_ID.get(g.foundSecret);
			if (b) {
				const isNew = !found.includes(b.id);
				setCamp({ found: isNew ? [...found, b.id] : found });
				secretResult = { id: b.id, name: b.name, no: noOf(b), isNew };
				result = null;
				screen = 'done';
				return;
			}
		}
		// the knife in your hand doesn't count: the gun on your back does (weapon slots, 2026-12-08)
		const heldId = g.mainGun()?.id ?? null;
		const before = heldId ? armory[heldId] : undefined;
		const nextArmory = heldId ? addClear(armory, heldId) : armory;
		const gun = heldId
			? { id: heldId, name: gunOf(heldId).name, fresh: !before, rank: rankOf(nextArmory[heldId].n), up: !!before && rankOf(nextArmory[heldId].n) > rankOf(before.n) }
			: null;
		// Kebabrundan: Da Jeeven tips a hot kebab (kebab.ts)
		const kb = g.kebab ? { heat: Math.round(g.kebab.heat), tip: tipOf(g.kebab.heat), line: lineOf(g.kebab.heat, g.time * 7) } : undefined;
		const tip = kb?.tip ?? 0;
		result = {
			id,
			name: g.level.name,
			no: noOf(g.level),
			time: cs,
			pbBefore,
			newPb: !pbBefore || cs < pbBefore,
			squadRecord: !!squad.me && !!recBefore && cs < recBefore.cs && (!pbBefore || cs < pbBefore),
			kills: g.stats.kills,
			total: g.totalEnemies,
			deaths: g.deaths,
			score: g.score,
			heads: g.stats.heads,
			acc: g.stats.shots ? Math.round((g.stats.hits / g.stats.shots) * 100) : 0,
			combo: g.stats.bestCombo,
			gained: pointsFromKills(kills) - pointsFromKills(runKills0),
			learned: !old.clear && BASIC_FROM[id] ? (SKILL_BY_ID.get(BASIC_FROM[id])?.name ?? null) : null,
			gun,
			cash: g.cash + wsPerks.warBonus + tip,
			all,
			clean,
			bestTime: bestTime && !!old.best,
			next: i >= 0 ? (LEVELS[i + 1]?.id ?? null) : g.level.speedrun ? (SPEEDRUN[SPEEDRUN.findIndex((l) => l.id === id) + 1]?.id ?? null) : null,
			bonus: !!g.level.bonus || !!g.level.speedrun,
			burgers: levelPay(id, paid | bitsOf(rec)) - levelPay(id, paid),
			burgersLeft: levelMax(id) - levelPay(id, paid | bitsOf(rec)),
			luck: backpack.drop(difficultyOf(id), all),
			kebab: kb
		};
		// the War room's bounty board: a little extra for every level cleared
		setCamp({ done: { ...done, [id]: rec }, armory: nextArmory, ...(wsPerks.warBonus || tip ? { cash: looted + wsPerks.warBonus + tip } : {}) }, { id, time });
		squad.syncMadness({ ...done, [id]: rec });
		squad.syncMadTimes({ ...done, [id]: rec });
		screen = 'done';
	}

	// ---------- The Cave (cave.ts, MadnessCave.svelte) ----------
	/** the camp screen or the map over the paused game */
	let caveScreen = $state<{ mode: 'camp' | 'map'; camp: string | null } | null>(null);
	let caveV = $state(0);
	let caveResult = $state<{ time: number; deaths: number; pct: number; best: number; newBest: boolean } | null>(null);
	let caveAsk = $state(false);
	let caveHud = $state({ pct: 0, iron: 0, gold: 0, shroom: 0, food: 0, pick: false, lamp: false });
	const caveSave = $derived<CaveSave | null>(camp.cave && typeof camp.cave === 'object' ? camp.cave : null);
	const caveBest = $derived(typeof caveSave?.best === 'number' ? caveSave.best : 0);
	const caveMapPct = $derived(typeof caveSave?.pct === 'number' ? Math.min(100, Math.max(0, Math.round(caveSave.pct))) : 0);
	function saveCave() {
		if (game?.cave) setCamp({ cave: game.cave.toSave() });
	}
	function freshCave() {
		setCamp({ cave: CaveRun.fresh(caveSave) });
		caveAsk = false;
	}
	function openCave(mode: 'camp' | 'map', at: string | null = null) {
		if (!game?.cave || game.player.hp <= 0) return;
		Object.assign(input, { left: false, right: false, jump: false, down: false, fire: false, pick: false, holk: false, dash: false, nade: false, knife: false, gadget: false, sprint: false, dive: false, slide: false });
		sprintOn = false;
		caveScreen = { mode, camp: at };
		caveV++;
	}
	function closeCave() {
		caveScreen = null;
		last = 0;
		stage?.focus();
	}
	function leaveCave() {
		saveCave();
		caveScreen = null;
		toMenu('armory');
	}
	function caveEat() {
		if (game?.cave?.eat()) for (const e of game.events.splice(0)) sfx.play(e);
	}
	function onCave(e: CaveEvent) {
		if (e.t === 'camp' && !e.found) openCave('camp', e.id);
		else if (e.t === 'crystal') {
			saveCave();
			setTimeout(caveFinish, 1500);
		} else saveCave();
	}
	function caveFinish() {
		if (!game?.cave || screen !== 'play') return;
		const cv = game.cave;
		const s = cv.toSave();
		const before = caveBest;
		caveResult = { time: s.time ?? 0, deaths: s.deaths ?? 0, pct: cv.percent, best: cv.best, newBest: !!cv.best && (!before || cv.best < before) };
		setCamp({ cave: s });
		result = null;
		screen = 'done';
	}

	// ---------- Run Home (homeRun.ts): the side job's result and best time ----------
	let homeResult = $state<{ won: boolean; time: number; flips: number; drops: number; cash: number; best: number; newBest: boolean } | null>(null);
	const homeBest = $derived(typeof camp.homeBest === 'number' && camp.homeBest > 0 ? Math.min(camp.homeBest, 9999) : 0);
	function homeFinish(won: boolean) {
		if (!game?.home || screen !== 'play') return;
		const h = game.home;
		const time = Math.round(game.time * 10) / 10;
		const cash = won && !lab ? h.cash(time) : 0;
		const newBest = won && !lab && (!homeBest || time < homeBest);
		if (cash) bankCash(cash);
		if (newBest) setCamp({ homeBest: time });
		homeResult = { won, time, flips: h.flips, drops: h.drops, cash, best: lab ? 0 : newBest ? time : homeBest, newBest: newBest && homeBest > 0 };
		result = null;
		screen = 'done';
	}

	/** the Simulation room's run is over: show the wave you reached, keep the best */
	function simFinish() {
		if (!game || screen !== 'play' || !game.level.sim) return;
		const g = game;
		const before = simBest;
		// a lab run (own settings) keeps no record
		const record = !lab && g.wave > before;
		if (record) setCamp({ simBest: g.wave });
		simResult = { wave: g.wave, kills: g.stats.kills, score: g.score, record: record && before > 0, best: lab ? before : Math.max(before, g.wave) };
		result = null;
		screen = 'done';
	}

	/** the speedrun ghost (ghost.ts): this run's recorder, the best run kept for the level, the figure it is painted as */
	let ghostRec: GhostRecorder | null = null;
	let ghostRun: GhostRun | null = null;
	let ghostFig: Fighter | null = null;
	function ghostNow(g: Mayhem): { f: Fighter; a: number } | null {
		if (!ghostRun || !settings.ghost || !g.level.speedrun) return null;
		const s = sampleGhost(ghostRun, g.time);
		if (!s) return null;
		// at the finish it lingers a moment, then fades
		const a = s.done ? Math.max(0, 1 - (g.time - ghostRun.cs / 100) / 0.8) : 1;
		if (a <= 0) return null;
		const f = (ghostFig ??= { ...g.player, held: null });
		Object.assign(f, { x: s.x, y: s.y, vx: s.vx, vy: 0, facing: s.facing, aim: s.facing > 0 ? 0 : Math.PI, onGround: s.onGround, walk: s.walk, stance: s.stance, sprint: s.sprint, diveDir: s.facing, scale: g.player.scale, held: null, recoil: 0, punch: 0, kick: 0, spinT: 0 });
		return { f, a };
	}
	function draw() {
		if (!game || !ctx || !canvas) return;
		const g = game;
		const ghost = ghostNow(g);
		if (reduce || !settings.shake) g.shake = 0;
		render(ctx, g, { op, scale: (cssW * dpr) / VW, pw: canvas.width, ph: canvas.height, gun: g.player.held ? gunPic(g.player.held.id) : null, back: g.backs[0] && g.handSlot() !== 1 ? gunPic(g.backs[0].id) : null, grabKey: touchy ? 'PICK' : keyLabel(settings.keys.pick[0] || settings.keys.pick[1]), gadgetKey: touchy ? 'GADGET' : keyLabel(settings.keys.gadget[0] || settings.keys.gadget[1]), shake: !(reduce || !settings.shake), ghost: ghost?.f, ghostA: ghost?.a });
		if (layerEl) {
			layerEl.style.transform = `scale(${layerScale}) translate(${-g.cam.x}px, ${-g.cam.y}px)`;
			// a full-screen special (car run, breach, loot rush): no guns on the floor over it
			layerEl.style.visibility = g.takeover ? 'hidden' : '';
		}
		// the radar: sized to its box (sharp on high-DPI screens), hidden at home (the HQ run has no enemies)
		if (radarEl && !g.takeover) {
			const px = Math.round((radarEl.clientWidth || 96) * dpr);
			if (radarEl.width !== px) {
				radarEl.width = radarEl.height = px;
				radarCtx = null;
			}
			radarCtx ??= radarEl.getContext('2d');
			if (radarCtx && px > 0) drawRadar(radarCtx, g, px, reduce);
		}
		const p = g.player;

		// guns on the floor
		const key = g.pickups
			.filter((k) => k.gun)
			.map((k) => `${k.uid}:${k.heal < 0 ? 'e' : ''}`)
			.join(',');
		if (key !== dropKey) {
			dropKey = key;
			drops = g.pickups.filter((k) => k.gun).map((k) => ({ uid: k.uid, id: k.gun!.id, empty: k.heal < 0 }));
		}
		for (const k of g.pickups) {
			const el = dropEls.get(k.uid);
			if (!el) continue;
			const fade = k.life < 3 ? (Math.floor(k.life * 6) % 2 ? 0.35 : 1) : 1;
			el.style.opacity = String(k.heal < 0 ? Math.max(0, k.life) : fade);
			el.style.transform = `translate(${k.x - 21}px, ${k.y - 10}px) rotate(${k.onGround ? 0 : g.t * k.spin}rad)`;
		}

		// HUD
		const gun = p.held ? g.statsOf(p.held) : null;
		const h = hud;
		const next = {
			hp: Math.max(0, Math.ceil(p.hp)),
			maxHp: p.maxHp,
			ammo: p.held?.ammo ?? 0,
			mag: gun ? Math.round(gun.mag * (skillSet.has('mags') ? 1.5 : 1)) : 0,
			gun: g.munchT > 0 ? 'HOLK CANNON' : (gun?.name ?? M.hud.fists),
			gunId: p.held?.id ?? '',
			melee: gun?.kind === 'melee',
			score: g.score,
			combo: g.combo,
			holk: Math.round(g.holk),
			holkOn: g.holkOn,
			stamina: Math.round((g.stamina / g.staminaMax) * 100),
			winded: g.winded,
			stamFlash: g.staminaFlash > 0,
			madness: Math.round(g.madness),
			madCool: Math.ceil(g.madnessCool),
			sativa: Math.round(g.sativa),
			sativaOn: g.sativaT > 0,
			sativaReady: g.sativaReady,
			kebab: g.kebab ? Math.round(g.kebab.heat) : -1,
			buffs: g.buffs.map((b) => `${b.id}:${Math.ceil(b.left)}:${Math.round((b.left / b.max) * 100)}`).join(','),
			driving: g.takeover,
			kills: g.stats.kills,
			total: g.totalEnemies,
			wave: g.wave,
			keys: [...g.have].sort().join(','),
			nades: g.grenades,
			knives: g.knives,
			calls: g.calls,
			ally: g.allies.length > 0,
			cash: wallet,
			cp: g.checkpoint,
			dead: p.hp <= 0,
			time: Math.floor(g.time),
			cs: Math.floor(g.time * 100),
			gadget: !!g.kit.slot || g.kit.fuel > 0,
			// (the Studio's recording stage too: no level HUD while you play a piece of a scene)
			cine: g.special?.kind === 'showdown' || g.madnessCard >= 0 || !!g.intro || !!g.cut || g.level.id === REC_STAGE_ID,
			hint: g.takeover || tut || g.cut ? '' : settings.hints && g.time < (g.level.id === LEVELS[0].id ? 12 : 8) ? (g.level.id === LEVELS[0].id ? `${g.level.hint} ${M.hud.stealthTip}` : g.level.hint) : !p.held && p.hp > 0 && !g.carry && !g.home ? FIGHT_TEXT.hint : ''
		};
		for (const k of Object.keys(next) as (keyof typeof next)[]) if (h[k] !== next[k]) (h as Record<string, unknown>)[k] = next[k];
		if (g.cave) {
			const cv = g.cave;
			const ch = { pct: cv.percent, iron: cv.inv.iron, gold: cv.inv.gold, shroom: cv.inv.shroom, food: cv.inv.food, pick: cv.has('pick'), lamp: cv.has('lamp') };
			for (const k of Object.keys(ch) as (keyof typeof ch)[]) if (caveHud[k] !== ch[k]) (caveHud as Record<string, unknown>)[k] = ch[k];
		}
	}

	// ---------- size ----------
	function resize() {
		if (!stage || !canvas) return;
		const r = stage.getBoundingClientRect();
		cssW = Math.max(200, r.width);
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(cssW * dpr);
		canvas.height = Math.round(((cssW * VH) / VW) * dpr);
		ctx = canvas.getContext('2d');
		if (game) draw();
	}

	let ro: ResizeObserver | null = null;
	onMount(() => {
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		touchy = matchMedia('(pointer: coarse)').matches;
		full = !!document.fullscreenElement;
		ro = new ResizeObserver(resize);
		if (stage) ro.observe(stage);
		const onVis = () => {
			if (document.hidden) flushClicker();
			if (document.hidden) pause(true);
		};
		const onBlur = () => pause(true);
		const onFs = () => {
			full = !!document.fullscreenElement;
			escLock();
		};
		escLock();
		document.addEventListener('visibilitychange', onVis);
		window.addEventListener('blur', onBlur);
		document.addEventListener('fullscreenchange', onFs);
		return () => {
			document.removeEventListener('visibilitychange', onVis);
			window.removeEventListener('blur', onBlur);
			document.removeEventListener('fullscreenchange', onFs);
		};
	});
	$effect(() => {
		if (stage && ro) {
			ro.observe(stage);
			resize();
		}
	});
	onDestroy(() => {
		clearInterval(recIv);
		clearTimeout(recSayT);
		RECORDER.cancel();
		// closing the game saves too (not while prerendering)
		if (typeof window !== 'undefined') {
			clearTimeout(autoTimer);
			clearTimeout(saveNoteTimer);
			saveGame('auto', true);
		}
		// (onDestroy also runs while prerendering, where there are no frames)
		if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
		sfx.drift(null);
		ro?.disconnect();
		// leaving the game frees its sound too (every open makes a new one, and browsers allow only a few)
		if (typeof window !== 'undefined') sfx.close();
	});

	// autosave: a level / simulation / cave / run home ends (the results screen), a fight ends, a station panel closes
	let wasDone = false;
	$effect(() => {
		const d = screen === 'done';
		if (d && !wasDone) untrack(autosave);
		wasDone = d;
	});
	let wasBrawl = false;
	$effect(() => {
		const b = !!brawl || !!practice || !!story || !!knock;
		if (!b && wasBrawl) untrack(autosave);
		wasBrawl = b;
	});
	let wasStation = false;
	$effect(() => {
		const st = !!station;
		if (!st && wasStation) untrack(autosave);
		wasStation = st;
	});

	// closing the game pauses
	$effect(() => {
		if (!active) untrack(() => pause(true));
	});

	/* In full screen the browser itself takes Esc (it leaves full screen before the page hears it). The Keyboard Lock
	   API (Edge / Chrome) hands a short Esc press to the game instead; holding Esc still leaves full screen. Only while
	   the game is open and full screen; elsewhere (and in browsers without it) nothing changes. */
	type KbLock = { lock?: (keys: string[]) => Promise<void>; unlock?: () => void };
	function escLock() {
		const kb = (navigator as Navigator & { keyboard?: KbLock }).keyboard;
		if (!kb?.lock) return;
		if (active && document.fullscreenElement) kb.lock(['Escape']).catch(() => {});
		else kb.unlock?.();
	}
	$effect(() => {
		void active;
		untrack(escLock);
	});
	onDestroy(() => {
		if (typeof navigator !== 'undefined') (navigator as Navigator & { keyboard?: KbLock }).keyboard?.unlock?.();
	});
	// the Esc menu closes when the screen changes (a level starts, a station opens) or the game closes
	$effect(() => {
		void screen;
		if (!active) escMenu = false;
		untrack(() => {
			if (screen === 'play') escMenu = false;
		});
	});

	function pause(on: boolean) {
		if (screen !== 'play' || game?.over || brawl) return;
		paused = on;
		if (!on) leaveAsk = null;
		if (on) {
			const g = game;
			guideId = guideFor({
				special: g?.special,
				munching: (g?.munchT ?? 0) > 0,
				squadIn: !!g?.allies.length,
				speedrun: !!playing.speedrun,
				cave: !!playing.cave,
				sim: !!playing.sim,
				home: !!playing.home,
				tutorial: playing.id === TUTORIAL_ID,
				stealth: !!playing.stealth,
				climb: playing.id === CLIMB_TEST_ID
			});
			guideTab = 'how';
			sfx.drift(null);
			Object.assign(input, { left: false, right: false, jump: false, down: false, fire: false, pick: false, holk: false, dash: false, nade: false, knife: false, gadget: false, sprint: false, dive: false });
			sprintOn = false;
		}
		else {
			last = 0;
			stage?.focus();
		}
	}

	// ---------- input ----------
	/** the key bindings from the settings: key code → action */
	const keymap = $derived(keyMap(settings.keys));
	function typing(e: Event) {
		const el = e.target as HTMLElement | null;
		return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
	}
	/** during an arcade or minigame special an unbound ↑ is jump (the hack game and the joint roll ask for arrow keys) */
	function arcKey(code: string): keyof Input | null {
		return code === 'ArrowUp' && !keymap.get(code) && (game?.special?.arc || game?.special?.mini) ? 'jump' : null;
	}
	/** the last letters typed in a level, for the secret pee */
	const SECRET = 'cousinsfavoritecolor';
	let secret = '';
	/** speedruns: start the level over at once, no pause menu (HUD ↻ button, Backspace). Not in the cave (it keeps its run). */
	function quickRestart() {
		if (!game || screen !== 'play' || playing.cave || brawl) return;
		begin(playing.id, lab);
	}
	function keydown(e: KeyboardEvent) {
		if (e.code === 'F7' && active && !e.repeat && (screen === 'play' || feelOpen)) {
			e.preventDefault();
			feelOpen = !feelOpen;
			return;
		}
		// F8: the record button (start anywhere, stop anywhere)
		if (e.code === 'F8' && active && !e.repeat) {
			e.preventDefault();
			if (recOn) stopRec();
			else if (screen === 'play' || (screen === 'menu' && !station)) startRec();
			return;
		}
		// the brawl settings are waiting for a new attack key: that key (Esc too) is theirs
		if (!listening && document.querySelector('[data-bind-wait]')) return;
		if (!active) return;
		// waiting for a new key in the settings
		if (listening) {
			e.preventDefault();
			e.stopPropagation();
			if (e.code !== 'Escape') saveSettings({ ...settings, keys: bind(settings.keys, listening.a, listening.slot, e.code) });
			listening = null;
			return;
		}
		if (typing(e)) return;
		if (screen !== 'play') {
			sfx.unlock();
			// the result screen: Backspace = play it again (speedruns)
			if (e.code === 'Backspace' && screen === 'done' && result && !gambling) {
				e.preventDefault();
				begin(levelId);
				return;
			}
			if (e.code === 'Escape' && !e.repeat) {
				e.preventDefault();
				if (station) closeStation();
				else if (!practice) openEscMenu(!escMenu);
			}
			return;
		}
		// the brawl screen reads its own keys
		if (brawl) return;
		// the Madness Slot's free spins read their own keys (MadnessFreeSpins); Esc still pauses
		if (freeMini && e.code !== 'Escape' && keymap.get(e.code) !== 'pause') return;
		// a secret (the user, 2026-11-30): type "cousins favorite color" (letters only, spaces don't matter) and you pee
		if (/^[a-z]$/i.test(e.key)) {
			secret = (secret + e.key.toLowerCase()).slice(-SECRET.length);
			if (secret === SECRET && !paused && game?.startPee()) secret = '';
		}
		const act = keymap.get(e.code);
		// the cave's camp / map screens, H to eat, M for the map
		if (caveScreen) {
			if (e.code === 'Escape' || (e.code === 'KeyM' && caveScreen.mode === 'map')) {
				e.preventDefault();
				closeCave();
			}
			return;
		}
		if (game?.cave && !paused && !act && (e.code === 'KeyH' || e.code === 'KeyM')) {
			e.preventDefault();
			if (e.code === 'KeyH') caveEat();
			else openCave('map');
			return;
		}
		if (e.code === 'Backspace' && !act && !playing.cave) {
			e.preventDefault();
			quickRestart();
			return;
		}
		if (e.code === 'Escape' || act === 'pause') {
			e.preventDefault();
			if (paused && pauseSettings) pauseSettings = false;
			else pause(!paused);
			return;
		}
		// the drift run's pedals by raw key (W / ↑ gas, Space handbrake), next to whatever W and Space are bound to
		if (!paused && (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space')) {
			if (e.code === 'Space') input.hb = true;
			else input.gas = true;
			if (game?.special?.drift) e.preventDefault();
		}
		const k = act ? inputOf(act) : arcKey(e.code);
		if (!k || paused) return;
		e.preventDefault();
		(input as unknown as Record<string, boolean>)[k] = true;
	}
	function keyup(e: KeyboardEvent) {
		if (e.code === 'Space') input.hb = false;
		if (e.code === 'KeyW' || e.code === 'ArrowUp') input.gas = false;
		const act = keymap.get(e.code);
		const k = act ? inputOf(act) : e.code === 'ArrowUp' ? 'jump' : null;
		if (k) (input as unknown as Record<string, boolean>)[k] = false;
	}

	function aimAt(e: PointerEvent) {
		if (!stage) return;
		const r = stage.getBoundingClientRect();
		mfx = (e.clientX - r.left) / r.width;
		mfy = (e.clientY - r.top) / r.height;
		if (game) {
			input.aimX = game.cam.x + mfx * VW;
			input.aimY = game.cam.y + mfy * VH;
		}
	}
	let firePointer: number | null = null;
	let rightHeld = false;
	function down(e: PointerEvent) {
		// the brawl screen handles its own clicks (capturing the pointer here would steal its checkboxes' clicks)
		if (screen !== 'play' || paused || brawl) return;
		if ((e.target as HTMLElement).closest('button')) return;
		e.preventDefault();
		aimAt(e);
		if (e.button === 2) {
			// right click = E, held too (hold + swing + let go throws)
			input.pick = true;
			rightHeld = true;
			return;
		}
		firePointer = e.pointerId;
		input.fire = true;
		try {
			stage?.setPointerCapture(e.pointerId);
		} catch {
			/* a pointer the browser no longer knows */
		}
	}
	function move(e: PointerEvent) {
		// right button let go while the left one is still down: no pointerup for that, only a move
		if (rightHeld && e.pointerType === 'mouse' && !(e.buttons & 2)) {
			rightHeld = false;
			input.pick = false;
		}
		if (screen !== 'play') return;
		if (e.pointerType === 'mouse' || e.pointerId === firePointer) aimAt(e);
	}
	function up(e: PointerEvent) {
		if (rightHeld && (e.button === 2 || !(e.buttons & 2))) {
			rightHeld = false;
			input.pick = false;
		}
		if (e.pointerId === firePointer) {
			firePointer = null;
			input.fire = false;
		}
	}

	// touch buttons
	let touchy = $state(false);
	// the letterbox HUD packs the meters under the top bar on touch screens and narrow games (the pads cover the bottom bar)
	const hudCompact = $derived(touchy || cssW < 760);
	function release(k: keyof Input) {
		(input as unknown as Record<string, boolean>)[k] = false;
		if (k === 'jump') input.gas = false;
	}
	function hold(k: keyof Input) {
		return {
			onpointerdown: (e: PointerEvent) => {
				e.preventDefault();
				e.stopPropagation();
				touchy = true;
				(input as unknown as Record<string, boolean>)[k] = true;
				// ▲ is the drift run's gas pedal too
				if (k === 'jump') input.gas = true;
			},
			onpointerup: () => release(k),
			onpointercancel: () => release(k),
			onpointerleave: () => release(k)
		};
	}

	/** touch: sprint is a switch (on until you tap it again or pause); ▼ while it's on = slide */
	let sprintOn = $state(false);
	function toggleSprint(e: PointerEvent) {
		e.preventDefault();
		e.stopPropagation();
		touchy = true;
		sprintOn = !sprintOn;
		input.sprint = sprintOn;
	}

	// ---------- full screen + sound ----------
	let full = $state(false);
	function toggleFull() {
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
		else document.documentElement.requestFullscreen?.().catch(() => {});
	}
	function toggleMute() {
		sfx.muted = !sfx.muted;
		muted = sfx.muted;
		saved = { ...saved, mute: muted };
		writeSaved(saved);
	}

	const fmt = (n: number) => n.toLocaleString('en-US');
	/** 62,500 → 62.5k (level cards are narrow) */
	const short = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));
	const hpTone = $derived(hud.hp > hud.maxHp * 0.6 ? 'ok' : hud.hp > hud.maxHp * 0.3 ? 'mid' : 'low');
	const KEY_COL: Record<string, string> = { red: '#ff3b3b', blue: '#3b8bff', yellow: '#ffd23b' };
	const THEME_NAME = { office: 'Office', diner: 'Diner', warehouse: 'Warehouse', tower: 'Skyscraper', depths: 'The Depths', sim: 'Holo-deck', factory: 'Burger Factory', docks: 'The Docks', cave: 'The Cave' } as const;
	const chapterName = (n: number) => CHAPTERS.find((c) => c.n === n)?.name ?? '';

	// machine-local extras: components in src/lib/local-only (never committed), only in the desktop build
	type ExtraApi = typeof extraApi;
	const EXTRAS = import.meta.env.MODE === 'game' ? Object.values(import.meta.glob<{ default: Component<{ api: ExtraApi }> }>('../../local-only/*.svelte')) : [];
	let extras = $state.raw<Component<{ api: ExtraApi }>[]>([]);
	const extraApi = {
		get game() {
			return game;
		},
		get screen() {
			return screen;
		},
		get camp(): Record<string, unknown> {
			return camp;
		},
		get paused() {
			return paused;
		},
		get wallet() {
			return wallet;
		},
		get free() {
			return free;
		},
		get basePace() {
			return PACE[settings.speed] * (lab?.s.pace ?? 1) * (twistRun ? TWIST_FX[twistRun.kind].pace : 1);
		},
		setCamp: (c: Record<string, unknown>) => setCamp(c as Camp),
		pause,
		tick: null as ((g: Mayhem, dt: number) => void) | null
	};
	onMount(() => {
		if (EXTRAS.length) Promise.all(EXTRAS.map((load) => load())).then((m) => (extras = m.map((x) => x.default)), () => {});
	});
</script>

{#snippet settingsUi()}
	<div class="mh-settabs" role="tablist" aria-label={M.tabs.settings}>
		<button type="button" role="tab" aria-selected={setTab === 'game'} class:on={setTab === 'game'} onclick={() => (setTab = 'game')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z" /></svg>
			{FIGHT_TEXT.setTabs.game}
		</button>
		<button type="button" role="tab" aria-selected={setTab === 'brawl'} class:on={setTab === 'brawl'} class="brawl" onclick={() => (setTab = 'brawl')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V6.5a1.5 1.5 0 0 1 3 0V10m0-1V5.5a1.5 1.5 0 0 1 3 0V10m0-1V6.5a1.5 1.5 0 0 1 3 0V11m0-2a1.5 1.5 0 0 1 3 0v4.5a6.5 6.5 0 0 1-6.5 6.5h-1A6.5 6.5 0 0 1 5 13.5V11a1.5 1.5 0 0 1 2-1.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>
			{FIGHT_TEXT.setTabs.brawl}
		</button>
	</div>
	<div class="mh-set-game" hidden={setTab !== 'game'}>{@render gameSet()}</div>
	<div class="mh-set-brawl" hidden={setTab !== 'brawl'}>
		<h3 class="mh-h3 font-head">{FIGHT_TEXT.set.title}</h3>
		<div style="--bs-on: #c84a5e">
			<BrawlSettingsBox value={settings.brawl} onchange={(b) => saveSettings({ ...settings, brawl: b })} />
		</div>
		<p class="mh-note">{M.set.saved}</p>
	</div>
{/snippet}

{#snippet bindRow(act: { a: Action; name: string })}
		<div class="mh-bind" role="listitem">
			<span class="mh-bind-name">{act.name}</span>
			{#each [0, 1] as const as slot (slot)}
				{@const k = settings.keys[act.a][slot]}
				{@const wait = listening?.a === act.a && listening.slot === slot}
				<span class="mh-keycell">
					<button
						type="button"
						class="mh-keybtn"
						class:wait
						class:empty={!k}
						data-bind-wait={wait || undefined}
						aria-label={M.set.bindLabel(act.name, slot + 1, keyLabel(k))}
						onclick={() => (listening = wait ? null : { a: act.a, slot })}
					>
						{wait ? M.set.press : keyLabel(k)}
					</button>
					{#if k && !wait}
						<button type="button" class="mh-keyx" aria-label={M.set.clearLabel(act.name, keyLabel(k))} onclick={() => saveSettings({ ...settings, keys: unbind(settings.keys, act.a, slot) })}>×</button>
					{/if}
				</span>
			{/each}
		</div>
{/snippet}

{#snippet keyCaps(keys: readonly GuideKey[])}
	{#each keys as k (k)}
		{#if k === 'mouse' || k === 'click' || k === 'holdClick' || k === 'arrows' || k === 'gas' || k === 'space'}
			<kbd class="mh-kcap mouse">{GUIDE_TEXT.key[k]}</kbd>
		{:else}
			{@const ks = settings.keys[k].filter(Boolean)}
			{#if ks.length}<kbd class="mh-kcap">{ks.map(keyLabel).join(' / ')}</kbd>{:else}<kbd class="mh-kcap empty">–</kbd>{/if}
		{/if}
	{/each}
{/snippet}

{#snippet guideOpt(o: GuideOpt)}
	{#if o === 'speed'}
		<div class="mh-speed" role="radiogroup" aria-label={M.set.speed}>
			<span class="mh-speed-l">{M.set.speed}<small>{M.set.speedHelp}</small></span>
			<div class="mh-speed-b">
				{#each SPEEDS as sp (sp)}
					<button type="button" role="radio" aria-checked={settings.speed === sp} class:on={settings.speed === sp} onclick={() => saveSettings({ ...settings, speed: sp })}>{M.set.speeds[sp]}</button>
				{/each}
			</div>
		</div>
	{:else if o === 'shortHop'}
		<label class="mh-check">
			<input type="checkbox" checked={settings.shortHop} onchange={(e) => saveSettings({ ...settings, shortHop: e.currentTarget.checked })} />
			<span>{M.set.shortHop}<small>{M.set.shortHopHelp}</small></span>
		</label>
	{:else if o === 'shake'}
		<label class="mh-check">
			<input type="checkbox" checked={settings.shake} onchange={(e) => saveSettings({ ...settings, shake: e.currentTarget.checked })} />
			<span>{M.set.shake}</span>
		</label>
	{:else if o === 'ghost'}
		<label class="mh-check">
			<input type="checkbox" checked={settings.ghost} onchange={(e) => saveSettings({ ...settings, ghost: e.currentTarget.checked })} />
			<span>{M.set.ghost}<small>{M.set.ghostHelp}</small></span>
		</label>
	{:else if o === 'hints'}
		<label class="mh-check">
			<input type="checkbox" checked={settings.hints} onchange={(e) => saveSettings({ ...settings, hints: e.currentTarget.checked })} />
			<span>{M.set.hints}</span>
		</label>
	{:else if o === 'car'}
		<div class="mh-speed" role="radiogroup" aria-label={GARAGE_TEXT.settings.title}>
			<span class="mh-speed-l">{GARAGE_TEXT.settings.title}<small>{garage.own.length ? GARAGE_TEXT.settings.help : GARAGE_TEXT.settings.none}</small></span>
			{#if garage.own.length}
				<div class="mh-speed-b">
					<button type="button" role="radio" aria-checked={!garage.active} class:on={!garage.active} onclick={() => garageSet(setActive(garage, null))}>{GARAGE_TEXT.settings.own}</button>
					{#each garage.own as id (id)}
						<button type="button" role="radio" aria-checked={garage.active === id} class:on={garage.active === id} onclick={() => garageSet(setActive(garage, id))}>{OFFER_BY_ID.get(id)?.nick ?? id}</button>
					{/each}
				</div>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet pauseGuide()}
	<div class="mh-guide">
		<div class="mh-settabs" role="tablist" aria-label={guide.title}>
			<button type="button" role="tab" aria-selected={guideTab === 'how'} class:on={guideTab === 'how'} onclick={() => (guideTab = 'how')}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 14.2a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm1.2-4.6v.6h-2.3v-1c0-1.2.8-1.8 1.5-2.3.5-.4.9-.7.9-1.2 0-.6-.5-1-1.3-1-.8 0-1.3.4-1.5 1.1L8.4 8c.4-1.6 1.8-2.6 3.7-2.6 2.1 0 3.6 1.2 3.6 2.9 0 1.3-.9 2-1.6 2.6-.5.4-.9.7-.9 1.1Z" /></svg>
				{GUIDE_TEXT.tabs.how}
			</button>
			<button type="button" role="tab" aria-selected={guideTab === 'set'} class:on={guideTab === 'set'} onclick={() => (guideTab = 'set')}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z" /></svg>
				{GUIDE_TEXT.tabs.set}
			</button>
		</div>
		{#if guideTab === 'how'}
			<div class="mh-guide-how" data-guide={guideId}>
				<h3 class="mh-h3 font-head">{guide.title}</h3>
				<p class="mh-guide-goal">{guide.goal}</p>
				<ul class="mh-guide-steps">
					{#each guide.steps as st (st.text)}
						<li>
							{#if st.keys.length}<span class="mh-guide-keys">{@render keyCaps(st.keys)}</span>{/if}
							<span class="mh-guide-do">{st.text}</span>
						</li>
					{/each}
				</ul>
				{#if guide.win}<p class="mh-guide-win"><b>{GUIDE_TEXT.win}</b> {guide.win}</p>{/if}
			</div>
		{:else}
			<div class="mh-guide-set">
				<h3 class="mh-h3 font-head">{GUIDE_TEXT.setTitle(guide.title)}</h3>
				<label class="mh-range">
					<span>{M.set.volume} <b class="num">{Math.round(settings.volume * 100)}%</b></span>
					<input type="range" min="0" max="100" step="5" value={Math.round(settings.volume * 100)} oninput={(e) => saveSettings({ ...settings, volume: Number(e.currentTarget.value) / 100 })} />
				</label>
				<label class="mh-range">
					<span>{M.set.music} <b class="num">{Math.round(settings.music * 100)}%</b></span>
					<input type="range" min="0" max="100" step="5" value={Math.round(settings.music * 100)} oninput={(e) => saveSettings({ ...settings, music: Number(e.currentTarget.value) / 100 })} />
				</label>
				<label class="mh-check">
					<input type="checkbox" checked={!muted} onchange={toggleMute} />
					<span>{M.set.sound}</span>
				</label>
				{#each guide.opts as o (o)}{@render guideOpt(o)}{/each}
				<p class="mh-guide-sub">{GUIDE_TEXT.keysFor}</p>
				{#if guide.binds.length}
					<div class="mh-binds" role="list">
						{#each ACTIONS.filter((a) => guide.binds.includes(a.a)) as act (act.a)}{@render bindRow({ a: act.a, name: guide.names?.[act.a] ?? act.name })}{/each}
					</div>
				{:else}
					<p class="mh-note">{GUIDE_TEXT.noKeys}</p>
				{/if}
				<button type="button" class="mh-btn sm mh-guide-all" onclick={() => (paused ? (pauseSettings = true) : openStation('settings'))}>⚙ {GUIDE_TEXT.allSettings}</button>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet gameSet()}
	<div class="mh-set">
		<div class="mh-set-keys">
			<div class="mh-set-head">
				<h3 class="mh-h3 font-head">{M.set.keys}</h3>
				{#if keysChanged}<button type="button" class="mh-btn sm" onclick={() => saveSettings({ ...settings, keys: DEFAULT_KEYS })}>{M.set.resetKeys}</button>{/if}
			</div>
			<p class="mh-note">{M.set.keysHelp}</p>
			<div class="mh-binds" role="list">
				{#each ACTIONS as act (act.a)}{@render bindRow(act)}{/each}
				<div class="mh-bind locked" role="listitem"><span class="mh-bind-name">{M.set.mouse}</span><span class="mh-fixed">{M.set.mouseKeys}</span></div>
				<div class="mh-bind locked" role="listitem"><span class="mh-bind-name">{M.set.escName}</span><span class="mh-fixed">Esc</span></div>
			</div>
		</div>
		<div class="mh-set-opts">
			<h3 class="mh-h3 font-head">{M.set.game}</h3>
			<label class="mh-range">
				<span>{M.set.volume} <b class="num">{Math.round(settings.volume * 100)}%</b></span>
				<input type="range" min="0" max="100" step="5" value={Math.round(settings.volume * 100)} oninput={(e) => saveSettings({ ...settings, volume: Number(e.currentTarget.value) / 100 })} />
			</label>
			<label class="mh-range">
				<span>{M.set.music} <b class="num">{Math.round(settings.music * 100)}%</b></span>
				<input type="range" min="0" max="100" step="5" value={Math.round(settings.music * 100)} oninput={(e) => saveSettings({ ...settings, music: Number(e.currentTarget.value) / 100 })} />
			</label>
			<label class="mh-check">
				<input type="checkbox" checked={!muted} onchange={toggleMute} />
				<span>{M.set.sound}</span>
			</label>
			<div class="mh-speed" role="radiogroup" aria-label={M.set.speed}>
				<span class="mh-speed-l">{M.set.speed}<small>{M.set.speedHelp}</small></span>
				<div class="mh-speed-b">
					{#each SPEEDS as sp (sp)}
						<button type="button" role="radio" aria-checked={settings.speed === sp} class:on={settings.speed === sp} onclick={() => saveSettings({ ...settings, speed: sp })}>{M.set.speeds[sp]}</button>
					{/each}
				</div>
			</div>
			<label class="mh-check">
				<input type="checkbox" checked={settings.shake} onchange={(e) => saveSettings({ ...settings, shake: e.currentTarget.checked })} />
				<span>{M.set.shake}</span>
			</label>
			<label class="mh-check">
				<input type="checkbox" checked={settings.shortHop} onchange={(e) => saveSettings({ ...settings, shortHop: e.currentTarget.checked })} />
				<span>{M.set.shortHop}<small>{M.set.shortHopHelp}</small></span>
			</label>
			<label class="mh-check">
				<input type="checkbox" checked={settings.hints} onchange={(e) => saveSettings({ ...settings, hints: e.currentTarget.checked })} />
				<span>{M.set.hints}</span>
			</label>
			<!-- the car the minigames use (garage.ts), also picked in the HQ garage -->
			<div class="mh-speed" role="radiogroup" aria-label={GARAGE_TEXT.settings.title}>
				<span class="mh-speed-l">{GARAGE_TEXT.settings.title}<small>{garage.own.length ? GARAGE_TEXT.settings.help : GARAGE_TEXT.settings.none}</small></span>
				{#if garage.own.length}
					<div class="mh-speed-b">
						<button type="button" role="radio" aria-checked={!garage.active} class:on={!garage.active} onclick={() => garageSet(setActive(garage, null))}>{GARAGE_TEXT.settings.own}</button>
						{#each garage.own as id (id)}
							<button type="button" role="radio" aria-checked={garage.active === id} class:on={garage.active === id} onclick={() => garageSet(setActive(garage, id))}>{OFFER_BY_ID.get(id)?.nick ?? id}</button>
						{/each}
					</div>
				{/if}
			</div>
			<p class="mh-note">{M.set.saved}</p>
		</div>
	</div>
{/snippet}

{#snippet pockets()}
	{#each hud.keys ? hud.keys.split(',') : [] as k (k)}<span class="mh-key" style:background={KEY_COL[k]} title="{k} key"></span>{/each}
	<span class="mh-knives num" title={M.hud.knives} aria-label="{M.hud.knives}: {hud.knives}">🔪 {hud.knives}</span><span class="mh-calls num" class:on={hud.ally} title={M.hud.squad}>📣 {hud.calls}{#if !touchy && settings.keys.call?.[0]}<em> · {keyLabel(settings.keys.call[0])}</em>{/if}</span>{#if skillSet.has('frag')}<span class="mh-nades num">💣 {hud.nades}</span>{/if}<span class="mh-cash num" title={M.cash.label}>{M.cash.amount(hud.cash)}</span>
{/snippet}

<svelte:window onkeydown={keydown} onkeyup={keyup} onpointerup={up} />

<section class="mh" bind:this={mhRoot} class:immersive={screen !== 'menu'} class:chill={chilling && screen === 'menu'} aria-labelledby="mh-h" style="--ui-panel: url({FRAME.panel}); --ui-card: url({FRAME.card}); --ui-card-on: url({FRAME.cardOn})">
	<header class="mh-head">
		<div>
			<!-- no line above the logo any more (the user, 2026-11-30: "den texten ska BORT", first the desktop game, then the site too) -->
			<!-- no logo or progress line above the game either (the user, 2026-12-02: "kan du ta bort"); the heading stays for screen readers -->
			<h2 id="mh-h" class="sr-only">{M.title}</h2>
		</div>
		<button type="button" class="mh-save" onclick={() => saveGame('manual')} aria-label={SAVE_TEXT.label} title={SAVE_TEXT.last(savedAt)}>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><path d="M7 3v5h8V3M7 21v-7h10v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>
			<span>{SAVE_TEXT.button}</span>
		</button>
		{#if onclose}<button type="button" class="mh-close" onclick={onclose} aria-label={M.close}>✕ <span>{M.close}</span></button>{/if}
	</header>

	{#if saveNote}
		{#key saveNote.n}
			<p class="mh-saved" class:fail={saveNote.fail} class:long={saveNote.long} role="status">
				<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
					{#if saveNote.fail}<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12 7.5v6M12 16.5v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />{:else}<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><path d="m8 13 3 3 5-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />{/if}
				</svg>
				{saveNote.text}
			</p>
		{/key}
	{/if}

	<div class="mh-shell" inert={station ? true : undefined}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="mh-stage"
			class:playing={screen === 'play'}
			bind:this={stage}
			role="application"
			aria-label={M.stageLabel}
			tabindex="0"
			onpointerdown={down}
			onpointermove={move}
			oncontextmenu={(e) => screen === 'play' && e.preventDefault()}
		>
			<canvas bind:this={canvas} class="mh-canvas" class:healed aria-hidden="true" style:filter={lowK > 0 ? `saturate(${(1 - 0.65 * lowK).toFixed(2)})` : null}></canvas>
			{#if lowK > 0}<div class="mh-lowhp" style:--low={lowK.toFixed(2)} aria-hidden="true"></div>{/if}

			<!-- the SVG layer: world units, scaled to the stage and moved with the camera -->
			<div class="mh-layer" bind:this={layerEl} style:transform="scale({layerScale})" aria-hidden="true" hidden={screen === 'menu'}>
				{#each drops as d (d.uid)}
					{@const l = camoLook(d.id)}
					<div class="mh-drop" class:empty={d.empty} use:place={d.uid}>
						{#if l}<MadGunIcon id={d.id} camo={camoFor(d.id)} />{:else if isMelee(d.id)}<MeleeIcon id={d.id} />{/if}
					</div>
				{/each}
			</div>
			<!-- the weapon pictures the painter turns into images (hidden) -->
			<div class="mh-gunsrc" bind:this={gunSrc} aria-hidden="true">
				{#each picIds as id (picKey(id))}
					{@const l = camoLook(id)}
					{#if l}<div data-pic={picKey(id)}><WeaponIcon look={l} camo={camoFor(id)} /></div>{/if}
				{/each}
			</div>

			{#if screen === 'play' && hm}
				{#key hm.n}
					<svg class="mh-hitmark" data-kind={hm.kind} style:left="{hm.x}%" style:top="{hm.y}%" viewBox="-20 -20 40 40" aria-hidden="true">
						<g>
							<path d="M-14-14L-5-5M14-14L5-5M-14 14L-5 5M14 14L5 5" />
						</g>
					</svg>
				{/key}
			{/if}
			{#if screen === 'play' && !playing.home}
				<!-- the radar (radar.ts): its own element, top left, just under the HUD's top bar -->
				<canvas bind:this={radarEl} class="mh-radar" class:driving={hud.driving || hud.cine || paused} class:compact={hudCompact} aria-hidden="true"></canvas>
			{/if}
			{#if screen === 'play'}
				<!-- HUD: the war film's letterbox (STILGUIDE §7). Two thin film bars, the meters live in them; on touch / narrow
				     screens the meters drop under the top bar (the touch pads cover the bottom one) -->
				<div class="mh-hud" class:driving={hud.driving} class:cine={hud.cine} class:compact={hudCompact} class:tiny={cssW < 520} aria-hidden="true">
					<div class="mh-film top"></div>
					<div class="mh-film bot"></div>
					<div class="mh-place">
						<span class="mh-wave font-head">{titleOf(playing)}</span>
						{#if playing.home || playing.cave || playing.sim || playing.id === TUTORIAL_ID}
							<span class="mh-clock num">{fmtTime(hud.time)}</span>
						{:else}
							{@const pb = myTimes[playing.id] ?? 0}
							{@const top = boardFor(playing.id, runners)[0]}
							<span class="mh-clock run num" class:behind={pb > 0 && hud.cs > pb}>{fmtRun(hud.cs)}</span>
							{#if pb}<span class="mh-pb num"><b>{M.speed.pb}</b> {fmtRun(pb)}{#if top && !top.mine && top.cs < pb}<i> · <img class="mh-ico" src={ICON.crown} alt="" /> {fmtRun(top.cs)}</i>{/if}</span>{/if}
						{/if}
						{#if tutCard}
							<span class="mh-left num">{TUT_TEXT.hud(tutCard.i + 1, TUT_STEPS.length)}</span>
						{:else if playing.home}
							<span class="mh-left num">{M.home.hud}</span>
						{:else if playing.cave}
							<span class="mh-left num">{M.cave.hud(caveHud.pct)}</span>
						{:else if playing.sim}
							<span class="mh-left num">{M.sim.hud(hud.wave, hud.total - hud.kills)}</span>
						{:else}
							<span class="mh-left num">{M.hud.kills(hud.kills, hud.total)} · {M.hud.cp(hud.cp, playing.checkpoints.length)}</span>
						{/if}
					</div>
					<div class="mh-tr">
						<div class="mh-top-r">
							{#if !hudCompact}<div class="mh-inv pockets">{@render pockets()}</div>{/if}
							{#if hud.combo >= 2}<span class="mh-combo font-head">×{Math.min(hud.combo, 6)} COMBO</span>{/if}
							<span class="mh-score num">{fmt(hud.score)}</span>
						</div>
						<span class="mh-ammo">
							<b>{hud.gun}</b>
							{#if hud.gunId && !hud.melee}
								<span class="num" class:out={hud.ammo === 0}>{hud.ammo === 0 ? M.hud.empty : `${hud.ammo} / ${hud.mag}`}</span>
							{/if}
						</span>
					</div>
					<div class="mh-meters">
						<div class="mh-hp" data-tone={hpTone}><i style:width="{(hud.hp / hud.maxHp) * 100}%"></i><span class="num">{hud.hp} HP</span></div>
						<div class="mh-minis">
							<div class="mh-holk" class:on={hud.holkOn} class:ready={hud.holk >= 20}>
								<i style:width="{hud.holk}%"></i><span>{M.hud.holk}{#if !touchy && settings.keys.holk[0]}<em> · {keyLabel(settings.keys.holk[0])}</em>{/if}</span>
							</div>
							<div class="mh-stam" class:winded={hud.winded} class:flash={hud.stamFlash}>
								<i style:width="{hud.stamina}%"></i><span>{hud.winded ? M.hud.winded : M.hud.stamina}</span>
							</div>
							<div class="mh-mad" class:full={hud.madness >= MADNESS_MAX} class:near={hud.madness >= MADNESS_MAX * 0.8 && hud.madness < MADNESS_MAX} class:cool={hud.madCool > 0} data-pct={hud.madness}>
								<i style:width="{hud.madCool > 0 ? (1 - hud.madCool / MADNESS_COOLDOWN) * 100 : (hud.madness / MADNESS_MAX) * 100}%"></i><span>{hud.madCool > 0 ? M.hud.madnessCool(hud.madCool) : hud.madness >= MADNESS_MAX ? M.hud.madnessFull : M.hud.madness}</span>
							</div>
							<!-- "Hitta sativan" (2026-12-08): the Madness bar's own skin, the Holk bar's green fill -->
							<div class="mh-mad sativa" class:full={hud.sativaReady || hud.sativaOn} class:near={!hud.sativaReady && !hud.sativaOn && hud.sativa >= 75} data-pct={hud.sativa}>
								<i style:width="{hud.sativaReady ? 100 : hud.sativa}%"></i><span>{hud.sativaOn ? M.hud.sativaOn : hud.sativaReady ? M.hud.sativaReady : M.hud.sativa}</span>
							</div>
							{#if hud.kebab >= 0}
								<!-- Kebabrundan (kebab.ts): the kebab's heat, the Madness bar's skin; grey when it's gone cold -->
								<div class="mh-mad kebab" class:cool={hud.kebab < KEBAB.warmAt} data-pct={hud.kebab}>
									<i style:width="{hud.kebab}%"></i><span>{KEBAB_TEXT.meter} {KEBAB_TEXT.short[verdictOf(hud.kebab)]}</span>
								</div>
							{/if}
							{#each hud.buffs ? hud.buffs.split(',') : [] as b (b.split(':')[0])}
								{@const [id, s, pct] = b.split(':')}
								<div class="mh-boost" data-buff={id}><i style:width="{pct}%"></i><span>{M.hud.buff[id as 'boost']} · {id === 'hook' ? M.hud.hookKey(touchy ? 'PICK' : keyLabel(settings.keys.pick[0] || settings.keys.pick[1])) : `${s}s`}</span></div>
							{/each}
						</div>
						{#if hudCompact}<div class="mh-inv pockets sub">{@render pockets()}</div>{/if}
					</div>
					{#if playing.cave}
						<div class="mh-inv cave num">
							{#if caveHud.pick}<span title={M.cave.pick}>⛏</span>{/if}{#if caveHud.lamp}<span title={M.cave.lamp}>🔦</span>{/if}
							<span title={M.cave.iron} class="ore iron">● {caveHud.iron}</span><span title={M.cave.gold} class="ore gold">● {caveHud.gold}</span><span title={M.cave.shroom}>🍄 {caveHud.shroom}</span><span title={M.cave.food}>🍢 {caveHud.food}</span>
						</div>
					{/if}
				</div>
				{#if hud.hint && !hud.cine}<p class="mh-hint" class:lift={hud.gadget} aria-live="polite">{hud.hint}</p>{/if}
				{#if tutCard && !hud.cine}
					{@const st = TUT_STEPS[tutCard.i]}
					<div class="mh-tut" class:done={tutCard.done} class:touch={touchy}>
						<div class="mh-tut-top">
							<span class="mh-tut-n num">{TUT_TEXT.step(tutCard.i + 1, TUT_STEPS.length)}</span>
							<b class="mh-tut-t font-head" aria-live="polite">{st.title}</b>
							{#if tutCard.done}<span class="mh-tut-ok" aria-label={TUT_TEXT.done}>✔</span>{/if}
						</div>
						<p class="mh-tut-x">{st.text}</p>
						<div class="mh-tut-keys">
							{#each st.keys as k, j (j)}<kbd>{chipLabel(k)}</kbd>{/each}
							{#if !tutCard.done && st.check.t !== 'exit'}<button type="button" class="mh-tut-skip" onclick={tutSkip}>{TUT_TEXT.skip} ›</button>{/if}
						</div>
						<span class="mh-tut-bar" aria-hidden="true"><i style:width="{((tutCard.i + (tutCard.done ? 1 : 0)) / TUT_STEPS.length) * 100}%"></i></span>
					</div>
				{/if}
				{#if hud.dead && !playing.sim}<p class="mh-respawn font-head" aria-live="polite">{M.respawn}</p>{/if}

				<div class="mh-tools">
					{#if !playing.cave}
						<button type="button" class="mh-tool" onclick={quickRestart} aria-label="{M.quickRestart} (Backspace)" title="{M.quickRestart} (Backspace)">
							<svg class="mh-tool-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /><path d="M20.4 3.6v5.6h-5.6z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" /></svg>
						</button>
					{/if}
						<button type="button" class="mh-tool" onclick={() => pause(true)} aria-label={M.pause} title={M.pause}>❚❚</button>
					<button type="button" class="mh-tool" onclick={toggleMute} aria-pressed={!muted} aria-label={M.sound} title={M.sound}>{muted ? '🔇' : '🔊'}</button>
					<button type="button" class="mh-tool" onclick={toggleFull} aria-label={full ? M.exitFull : M.fullscreen} title={full ? M.exitFull : M.fullscreen}>⛶</button>
				</div>
				{#if playing.cave}
					<div class="mh-cavebtns">
						<button type="button" class="mh-tool wide" onclick={() => openCave('map')} aria-label={M.cave.map} title="{M.cave.map} (M)">{M.cave.map}</button>
							<button type="button" class="mh-tool wide" onclick={caveEat} disabled={caveHud.food === 0} aria-label="{M.cave.eat} ({caveHud.food})" title="{M.cave.eat} (H)">🍢 {caveHud.food}</button>
					</div>
				{/if}

				{#if brawl}
					{#key brawl.n}
						<MadnessFight grow={gymP.grow} op={op} name={OP_NAMES[op] ?? op} kind={brawl.kind} tag={brawl.tag} keys={settings.keys} {sfx} {touchy} shake={settings.shake} opts={settings.brawl} onopts={(b) => saveSettings({ ...settings, brawl: b })} gameSettings={gameSet} onend={endBrawl} />
					{/key}
				{/if}

				{#if touchy && !brawl}
					<div class="mh-touch" class:cine={hud.cine}>
						<div class="mh-pad">
							<button type="button" class="mh-tb" aria-label={M.touch.left} {...hold('left')}>◀</button>
							<button type="button" class="mh-tb" aria-label={M.touch.right} {...hold('right')}>▶</button>
							<button type="button" class="mh-tb" aria-label={M.touch.down} {...hold('down')}>▼</button>
							<button type="button" class="mh-tb" aria-label={M.touch.jump} {...hold('jump')}>▲</button>
						<button type="button" class="mh-tb sm sprint" aria-label={M.touch.sprint} aria-pressed={sprintOn} onpointerdown={toggleSprint}>SPRINT</button>
						</div>
						<div class="mh-pad">
							<button type="button" class="mh-tb sm" aria-label={M.touch.pick} {...hold('pick')}>USE</button>
							{#if skillSet.has('dash')}<button type="button" class="mh-tb sm" aria-label={M.touch.dash} {...hold('dash')}>DASH</button>{/if}
						<button type="button" class="mh-tb sm dive" aria-label={M.touch.dive} {...hold('dive')}>DIVE</button>
							<button type="button" class="mh-tb sm" aria-label={M.touch.knife} {...hold('knife')}>KNIFE</button>
							<button type="button" class="mh-tb sm gadget" aria-label={M.touch.gadget} {...hold('gadget')}>GADGET</button>
							{#if skillSet.has('frag')}<button type="button" class="mh-tb sm" aria-label={M.touch.nade} {...hold('nade')}>NADE</button>{/if}
							<button type="button" class="mh-tb sm holk" aria-label={M.touch.holk} {...hold('holk')}>HOLK</button>
							<button type="button" class="mh-tb sm" aria-label={M.hud.squad} {...hold('call')}>SQUAD</button>
						</div>
					</div>
				{/if}

				{#if caveScreen && game?.cave}
					<MadnessCave run={game.cave} mode={caveScreen.mode} camp={caveScreen.camp} v={caveV} onchange={() => (caveV++, saveCave())} onclose={closeCave} onleave={() => askLeave(leaveCave, true)} />
				{/if}

				{#if paused}
					<div class="mh-cover" class:settings={pauseSettings}>
						{#if pauseSettings}
							<div class="mh-pause-set">
								{@render settingsUi()}
								<button type="button" class="mh-btn primary" onclick={() => (pauseSettings = false)}>{M.set.back}</button>
							</div>
						{:else}
						<div class="mh-pop pause guided">
							<div class="mh-pause-main">
							<p class="mh-cover-k font-head">{titleOf(playing)}</p>
							<p class="mh-cover-t font-head">{M.paused}</p>
							<p class="mh-cover-s">{M.pausedHint}</p>
							<div class="mh-col">
								<button type="button" class="mh-btn primary big" onclick={() => pause(false)}>▶ {M.resume}</button>
								<div class="mh-row two">
									<button type="button" class="mh-btn" onclick={() => (pauseSettings = true)}>⚙ {M.tabs.settings}</button>
									<button type="button" class="mh-btn" onclick={() => saveGame('manual')}>
										<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><path d="M7 3v5h8V3M7 21v-7h10v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>
										{SAVE_TEXT.pauseBtn}
									</button>
								</div>
								<p class="mh-save-last">{SAVE_TEXT.last(savedAt)}</p>
								{#if playing.cave}
									<button type="button" class="mh-btn" onclick={() => askLeave(leaveCave, true)}>{M.cave.leave}</button>
								{:else}
									<div class="mh-row two">
										<button type="button" class="mh-btn" onclick={() => begin(playing.id, lab)}>↻ {M.restart}</button>
										<button type="button" class="mh-btn" onclick={() => askLeave(() => toMenu(playing.sim || lab ? 'sim' : playing.id === TUTORIAL_ID ? 'war' : undefined))}>⌂ {M.menu}</button>
									</div>
								{/if}
							</div>
							</div>
							{@render pauseGuide()}
						</div>
						{/if}
					</div>
				{/if}
				{#if leaveAsk}
					<div class="mh-cover ask" role="alertdialog" aria-modal="true" aria-labelledby="mh-ask-t">
						<div class="mh-pop">
							<p class="mh-cover-t font-head" id="mh-ask-t">{M.leaveAsk.title}</p>
							<p class="mh-cover-s">{leaveAsk.cave ? M.leaveAsk.cave : M.leaveAsk.run}</p>
							<div class="mh-row two">
								<button type="button" class="mh-btn" onclick={() => { const go = leaveAsk?.go; leaveAsk = null; go?.(); }}>{M.leaveAsk.yes}</button>
								<!-- svelte-ignore a11y_autofocus -->
								<button type="button" class="mh-btn primary" autofocus onclick={() => (leaveAsk = null)}>{M.leaveAsk.stay}</button>
							</div>
						</div>
					</div>
				{/if}
			{/if}

			{#if screen === 'done' && tutResult}
				<div class="mh-cover over tut">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{TUT_TEXT.kicker}</p>
						<p class="mh-cover-t font-head lime">{TUT_TEXT.overTitle}</p>
						<p class="mh-cover-s">{TUT_TEXT.overText}</p>
						<p class="mh-cover-s">{TUT_TEXT.overMore}</p>
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={() => begin(START_LEVEL.id)}>{TUT_TEXT.toLevel1} ▶</button>
							<button type="button" class="mh-btn" onclick={() => begin(TUTORIAL_ID)}>↻ {TUT_TEXT.again}</button>
							<button type="button" class="mh-btn" onclick={() => toMenu('war')}>{M.menu}</button>
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && homeResult}
				{@const hr = homeResult}
				<div class="mh-cover over home">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{lab ? M.sim.lab.homeOver : M.home.kicker}</p>
						<p class="mh-cover-t font-head" class:lime={hr.won}>{hr.won ? M.home.won : M.home.late}</p>
						{#if hr.newBest}<p class="mh-newbest font-head">{M.home.newBest}</p>{/if}
						<p class="mh-cover-s">{hr.won ? M.home.wonText : M.home.lateText}</p>
						<dl class="mh-stats">
							<div><dt>{M.home.time}</dt><dd class="num">{hr.won ? `${hr.time.toFixed(1)} s` : '–'}</dd></div>
							<div><dt>{M.home.flips}</dt><dd class="num">{hr.flips}</dd></div>
							<div><dt>{M.home.drops}</dt><dd class="num">{hr.drops}</dd></div>
							{#if hr.cash}<div><dt>{M.home.cash}</dt><dd class="num cash">{M.cash.amount(hr.cash)}</dd></div>{/if}
						</dl>
						{#if hr.best}<p class="mh-cover-s num">{M.home.best(hr.best.toFixed(1))}</p>{/if}
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={() => begin(HOME_LEVEL.id, lab)}>{M.home.again}</button>
							{#if lab}
								<button type="button" class="mh-btn" onclick={() => toMenu('sim')}>{M.sim.lab.toSim}</button>
							{:else}
								<button type="button" class="mh-btn" onclick={() => toMenu('war')}>{M.menu}</button>
							{/if}
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && caveResult}
				{@const cr = caveResult}
				<div class="mh-cover over cave">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{M.cave.overKicker}</p>
						<p class="mh-cover-t font-head lime">{M.cave.overTitle}</p>
						{#if cr.newBest}<p class="mh-newbest font-head">{M.cave.newBest}</p>{/if}
						<p class="mh-cover-s">{M.cave.overText}</p>
						<dl class="mh-stats">
							<div><dt>{M.cave.time}</dt><dd class="num">{fmtTime(cr.time)}</dd></div>
							<div><dt>{M.cave.deaths}</dt><dd class="num">{cr.deaths}</dd></div>
							<div><dt>{M.cave.mapPct}</dt><dd class="num">{cr.pct}%</dd></div>
						</dl>
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={() => begin(CAVE_LEVEL.id)}>{M.cave.explore}</button>
							<button type="button" class="mh-btn" onclick={() => toMenu('armory')}>{M.cave.toHq}</button>
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && simResult}
				{@const sr = simResult}
				<div class="mh-cover over sim">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{M.sim.overKicker}</p>
						<p class="mh-cover-t font-head sim">{M.sim.overTitle(sr.wave)}</p>
						{#if sr.record}<p class="mh-newbest font-head">{M.sim.record}</p>{/if}
						<p class="mh-cover-s">{lab ? M.sim.lab.plainNote : M.sim.best(sr.best)}</p>
						<dl class="mh-stats">
							<div><dt>{M.sim.kills}</dt><dd class="num">{sr.kills}</dd></div>
							<div><dt>{M.done.score}</dt><dd class="num">{fmt(sr.score)}</dd></div>
						</dl>
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={() => begin(SIM_LEVEL.id, lab)}>{M.sim.again}</button>
							<button type="button" class="mh-btn" onclick={() => toMenu('sim')}>{M.sim.toHq}</button>
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && twistResult}
				{@const tr = twistResult}
				<div class="mh-cover over twist">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{M.twist.kicker}</p>
						<p class="mh-cover-t font-head" class:gold={tr.newBest}>{tr.newBest ? M.twist.newBest : M.twist.done}</p>
						<p class="mh-cover-s">{tr.name} · {TWIST_NAME[tr.kind]}</p>
						<p class="mh-cover-s num">{M.twist.time(fmtRun(tr.time))}{#if tr.before} · {M.twist.best(fmtRun(tr.newBest ? tr.time : tr.before))}{/if}</p>
						<p class="mh-cover-s">{M.twist.note}</p>
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={playTwist}>↻ {M.twist.again}</button>
							<button type="button" class="mh-btn" onclick={() => toMenu('war')}>{M.menu}</button>
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && secretResult}
				{@const sr = secretResult}
				<div class="mh-cover over secret">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{M.secret.kicker}</p>
						<p class="mh-cover-t font-head gold">{M.secret.title}</p>
						<p class="mh-cover-s">{sr.isNew ? M.secret.unlocked(sr.no, sr.name) : M.secret.again(sr.no, sr.name)}</p>
						<div class="mh-row">
							<button type="button" class="mh-btn primary" onclick={() => begin(sr.id)}>{M.secret.play}</button>
							<button type="button" class="mh-btn" onclick={() => toMenu('war')}>{M.menu}</button>
						</div>
					</div>
				</div>
			{/if}
			{#if screen === 'done' && result}
				<div class="mh-cover over">
					<div class="mh-pop">
						<p class="mh-cover-k font-head">{M.done.kicker(result.no)}</p>
						<p class="mh-cover-t font-head lime">{M.done.title}</p>
						<p class="mh-cover-s">{result.name}</p>
						{#if result.kebab}
							<p class="mh-speed-msg" class:good={result.kebab.tip > 0}><b>{KEBAB_TEXT.who}:</b> “{result.kebab.line}”</p>
							<p class="mh-armgain" class:new={result.kebab.tip > 0}>{KEBAB_TEXT.meter} {KEBAB_TEXT[verdictOf(result.kebab.heat)]} ({result.kebab.heat}%) · {result.kebab.tip ? KEBAB_TEXT.tip(result.kebab.tip) : KEBAB_TEXT.noTip}</p>
						{/if}
						{#if result.gained > 0}<p class="mh-newbest font-head">{M.done.points(result.gained)}</p>{/if}
						{#if result.burgers > 0}<p class="mh-burgers font-head">{squad.me ? M.done.burgers(fmt(result.burgers)) : M.done.burgersNoSquad(fmt(result.burgers))}</p>{/if}
						{#if result.gambled !== undefined}
							<p class="mh-gambled font-head" class:lost={result.gambled === 0}>{result.gambled > 0 ? M.done.gambleKept(fmt(result.gambled)) : M.done.gambleLost(fmt(result.burgers))}</p>
						{:else if result.burgers > 0 && squad.me}
							<button type="button" class="mh-btn mh-gamble-btn font-head" onclick={() => (gambling = true)}>🃏 {M.done.gambleOffer(fmt(result.burgers))}</button>
						{/if}
						{#if result.luck}<p class="mh-luck font-head">{t.casino.luck.found}</p>{/if}
						<p class="mh-burgers-left">{result.burgersLeft > 0 ? M.done.burgersLeft(fmt(result.burgersLeft)) : M.done.burgersAll}</p>
						{#if result.learned}<p class="mh-armgain new">{M.done.learned(result.learned)}</p>{/if}
						{#if result.gun?.fresh}<p class="mh-armgain new">{M.done.newGun(result.gun.name)}</p>
						{:else if result.gun?.up}<p class="mh-armgain new">{M.done.rankUp(result.gun.name, result.gun.rank)}</p>{/if}
						<dl class="mh-stats">
							<div><dt>{M.done.time}</dt><dd class="num" class:ok={result.newPb}>{fmtRun(result.time)}{#if result.newPb && result.pbBefore}<small> <img class="mh-ico" src={ICON.star} alt="" /></small>{/if}</dd></div>
							<div><dt>{M.done.kills}</dt><dd class="num" class:ok={result.all}>{result.kills}/{result.total}</dd></div>
							<div><dt>{M.done.deaths}</dt><dd class="num" class:ok={result.clean}>{result.deaths}</dd></div>
							<div><dt>{M.done.score}</dt><dd class="num">{fmt(result.score)}</dd></div>
							<div><dt>{M.done.heads}</dt><dd class="num">{result.heads}</dd></div>
							<div><dt>{M.done.acc}</dt><dd class="num">{result.acc}%</dd></div>
							<div><dt>{M.done.cash}</dt><dd class="num cash">{M.cash.amount(result.cash)}</dd></div>
						</dl>
						<div class="mh-speed">
							<p class="mh-speed-h font-head">🏁 {M.speed.boardTitle}</p>
							{#if resultLevel?.speedrun && resultLevel.par}
								{@const md = medalOf(resultLevel.par, result.time)}
								<div class="mh-medal-row">
									{#if md}<img class="mh-medal-pic" src={MEDAL_PIC[md]} alt="" aria-hidden="true" /><b class="font-head">{M.speed.medalGot(M.speed.medal[md])}</b>{:else}<span class="mh-medal none" aria-hidden="true"></span><b class="font-head">{M.speed.noMedal(fmtRun(resultLevel.par[2] * 100))}</b>{/if}
									<small class="num">{M.speed.par(fmtRun(resultLevel.par[0] * 100), fmtRun(resultLevel.par[1] * 100), fmtRun(resultLevel.par[2] * 100))}</small>
								</div>
							{/if}
							{#if result.squadRecord}<p class="mh-speed-big font-head">{M.speed.squadRecord}</p>
							{:else if result.newPb && result.pbBefore}<p class="mh-speed-msg good num">{M.speed.newPb(fmtDiff(result.time - result.pbBefore))}</p>
							{:else if result.pbBefore}<p class="mh-speed-msg num">{M.speed.offPb(fmtDiff(result.time - result.pbBefore))}</p>{/if}
							{#if squad.me}
								{#if resultMine && resultBoard.length > 1}<p class="mh-speed-msg">{M.speed.place(resultMine.place, resultBoard.length)}</p>{/if}
								<ol class="mh-speed-list">
									{#each resultBoard.filter((r, i) => i < 5 || r.mine) as r (r.id)}
										<li class:me={r.mine} class:gold={r.place === 1}><span class="pl num">{#if r.place === 1}<img class="mh-ico" src={ICON.crown} alt="1" />{:else}{r.place}{/if}</span><span class="nm">{r.mine ? M.speed.you : r.name}</span><span class="tm num">{fmtRun(r.cs)}</span><span class="gp num">{r.gap ? fmtDiff(r.gap) : ''}</span></li>
									{/each}
								</ol>
							{:else}
								<p class="mh-speed-msg">{M.speed.noSquad}</p>
							{/if}
						</div>
						<div class="mh-row">
							{#if result.next}
								{@const nx = result.next}
								<button type="button" class="mh-btn primary" onclick={() => begin(nx)}>{M.done.next}</button>
							{:else if result.bonus}
								<button type="button" class="mh-btn primary" onclick={() => toMenu('war')}>{M.menu}</button>
							{:else}
								<p class="mh-newbest font-head">{M.done.allDone}</p>
							{/if}
							<button type="button" class="mh-btn" onclick={() => begin(levelId)}>{M.done.again}</button>
							<button
								type="button"
								class="mh-btn"
								onclick={() => {
									if (result?.next) levelId = result.next;
									toMenu('lab');
									openStation('skills');
								}}>{M.done.skills(free)}</button
							>
							<button
								type="button"
								class="mh-btn"
								onclick={() => {
									if (result?.next) levelId = result.next;
									toMenu('armory');
									openStation('gun');
								}}>{M.done.armory}</button
							>
						</div>
					</div>
					{#if gambling && result.gambled === undefined}
						{@const r = result}
						<MadnessGamble
							amount={r.burgers}
							level={`${M.done.kicker(r.no)} (${r.name})`}
							onend={(kept) => {
								gambling = false;
								if (result === r) result = { ...r, gambled: kept };
							}}
						/>
					{/if}
				</div>
			{/if}

			{#if screen === 'menu'}
				<!-- the headquarters you walk around (MadnessHQ.svelte); its stations open the panels below -->
				<MadnessHQ
					onchill={(on) => (chilling = on)}
					active={active && !station && !listening && !escMenu}
					look={playerLook}
					grow={gymP.grow}
					gym={gymInfo}
					onrep={gymRep}
					gun={startPic}
					gunKind={gunOf(start).kind}
					keys={keymap}
					pickLabel={keyLabel(settings.keys.pick[0] || settings.keys.pick[1])}
					stats={{ cleared, total: LEVELS.length, free, levelName: titleOf(level) }}
					startAt={hqAt}
					go={goHq}
					deco={hqDeco}
					mates={hqMates}
					{ride}
					carsOwned={garage.own}
					club={clubDraw}
					{clicker}
					quests={camp.quests}
					me={op}
					onclaim={claimDaily}
					seen={saved.hq?.seen ?? []}
					secret={!!saved.hq?.secret}
					onuse={openStation}
					onseen={saveHq}
					onsound={hqSound}
					ontv={hqTv}
					pressFull={hqPressFull}
				/>
			{/if}

			{#if escMenu && screen !== 'play'}
				<!-- the small Esc menu: a dim cover, a narrow card with a few buttons (click outside = back) -->
				<div class="mh-cover mh-esc-cover" out:panelOut={{ ms: 150, sink: false }} role="presentation" onpointerdown={(e) => e.target === e.currentTarget && openEscMenu(false)}>
					<div class="mh-pop mh-esc" class:guided={screen === 'menu'} role="dialog" aria-modal="true" aria-labelledby="mh-esc-h">
						<div class="mh-esc-main">
						<p id="mh-esc-h" class="mh-cover-t font-head">{M.escMenu.title}</p>
						<div class="mh-col">
							<button type="button" class="mh-btn primary big" bind:this={escFirst} onclick={() => openEscMenu(false)}>▶ {M.resume}</button>
							{#if screen === 'menu'}
								<button type="button" class="mh-btn" onclick={() => openStation('settings')}>⚙ {M.tabs.settings}</button>
								<button type="button" class="mh-btn" data-pose-open onclick={() => openStation('pose')}>{POSE_TEXT.desk.open}</button>
							{/if}
							<button type="button" class="mh-btn" onclick={() => saveGame('manual')}>
								<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><path d="M7 3v5h8V3M7 21v-7h10v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>
								{SAVE_TEXT.pauseBtn}
							</button>
							{#if disk.st === 'on'}
								<p class="mh-save-last">{SAVE_TEXT.diskOn(disk.name)}</p>
							{:else if disk.st !== 'off'}
								<button type="button" class="mh-btn" onclick={() => void (disk.st === 'ask' ? diskWake() : diskChoose())}>{disk.st === 'ask' ? SAVE_TEXT.diskAllow : SAVE_TEXT.diskPick}</button>
							{/if}
							{#if disk.st !== 'off'}
								<button type="button" class="mh-btn" class:mh-esc-out={!!loadFile} onclick={() => void diskLoad()}>{loadFile ? SAVE_TEXT.diskSure(loadFile.at) : SAVE_TEXT.diskLoad}</button>
							{/if}
							<button type="button" class="mh-btn" onclick={toggleFull} aria-pressed={full}>⛶ {full ? M.exitFull : M.fullscreen}</button>
							{#if onclose}
								<button type="button" class="mh-btn mh-esc-out" onclick={() => (openEscMenu(false), onclose?.())}>⏏ {GAME_ONLY ? M.escMenu.toTitle : M.escMenu.closeGame}</button>
							{/if}
						</div>
						<p class="mh-cover-s mh-esc-hint">{M.escMenu.hint}</p>
						</div>
						{#if screen === 'menu'}{@render pauseGuide()}{/if}
					</div>
				</div>
			{/if}
		</div>
	</div>

	{#if screen === 'play'}<MadnessCut {game} me={op} />{/if}
	{#if feelOpen && screen === 'play'}
		<MadnessFeel off={!!game?.level.speedrun} onclose={() => ((feelOpen = false), stage?.focus())} />
	{/if}
	{#if recOn || recSay}
		<div class="mh-rec" class:on={recOn} role="status">
			{#if recOn}
				<i aria-hidden="true"></i><b class="num">{POSE_TEXT.dir.recOn(recSecs.toFixed(1))}</b>
				<button type="button" class="mh-btn sm" onclick={stopRec}>■ {POSE_TEXT.dir.recStop}</button>
			{:else}
				<b>{recSay}</b>
			{/if}
		</div>
	{/if}
	{#if screen === 'menu' && station === 'pose'}
		<MadnessCreator look={playerLook} onclose={closeStation} onrecord={(id, a) => (id ? recordScene(id, a ?? 0) : startRec())} />
	{:else if screen === 'menu' && station === 'maker'}
		<MadnessLevelMaker {op} run={makerRun} onplay={playMade} onclose={() => ((makerRun = null), closeStation())} />
	{:else if screen === 'menu' && station}
		{@const stTitle = M.hq.panel[station].split(' · ')}
		<div class="mh-station" role="dialog" aria-modal="true" aria-labelledby="mh-st-h" data-station={station} out:panelOut>
			<div class="mh-st-panel">
			<div class="mh-st-head">
				<h3 id="mh-st-h" class="mh-st-t font-head">
					{#if stTitle.length > 1}<small>{stTitle[0]}</small>{/if}<span>{stTitle[stTitle.length - 1]}</span>
				</h3>
				<button type="button" class="mh-btn mh-st-back" bind:this={stBack} onclick={closeStation}><span aria-hidden="true">←</span> {M.hq.back}</button>
			</div>
			<div class="mh-st-body">

			{#if station === 'levels' && pickCh !== null && !speedBoard}
				{@const head = chStats(pickCh)}
				{@const cover = pickCh === 'speed' ? speedBanner : coverPic(pickCh)}
				<div class="mh-chhead" data-ch={pickCh} style={cover ? `--cover: url(${cover})` : ''}>
					<button type="button" class="mh-btn mh-chh-back" onclick={() => (pickCh = null)}><img class="mh-ico" src={ICON.back} alt="" /> {M.pick.back}</button>
					<div class="mh-chh-txt">
						<p class="mh-chc-k font-head">{head.kicker}</p>
						<h3 class="font-head">{head.title}</h3>
						<p>{head.note}</p>
					</div>
				</div>
			{/if}
			{#if (station === 'levels' && pickCh !== null && !speedBoard) || station === 'deploy'}
				<div class="mh-deploy" data-theme-l={level.theme}>
					<div>
						<p class="mh-cover-k font-head">{#if level.bonus}{M.bonus.kicker(noOf(level))}{:else if level.speedrun}{M.speed.kicker(noOf(level))}{:else}{#if chapterOf(level) > 1}{M.chapter(chapterOf(level), chapterName(chapterOf(level)))} · {/if}{M.levelNo(levelNo, chapterLevels.length)}{/if} · {THEME_NAME[level.theme]}</p>
						<p class="mh-deploy-name font-head">{level.name}</p>
						<p class="mh-deploy-hint">{level.hint}</p>
					</div>
					<button type="button" class="mh-btn primary big" onclick={() => begin()}>{done[level.id]?.clear ? M.playAgain : M.play} ▶</button>
				</div>
				{#if !bootDone && cleared === 0 && station === 'deploy'}
					<div class="mh-tut-nudge">
						<p><b class="font-head">{TUT_TEXT.nudgeTitle}</b> {TUT_TEXT.nudgeText}</p>
						<button type="button" class="mh-btn" onclick={() => begin(TUTORIAL_ID)}>🎓 {TUTORIAL_LEVEL.name} ▶</button>
					</div>
				{/if}
			{/if}

			{#if station === 'levels' && pickCh === null}
				<div class="mh-settabs" role="tablist" aria-label={M.speed.boardTitle}>
					<button type="button" role="tab" aria-selected={!speedBoard} class:on={!speedBoard} onclick={() => (speedBoard = false)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h3v3H4zm5 .5h11v2H9zM4 10.5h3v3H4zm5 .5h11v2H9zM4 16h3v3H4zm5 .5h11v2H9z" /></svg> {M.speed.listTab}</button>
					<button type="button" role="tab" aria-selected={speedBoard} class:on={speedBoard} onclick={() => (speedBoard = true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 3h2v18H5zm3 1h12l-2.6 4.5L20 13H8zm2 2v2h2V6zm4 0v2h2V6zm-2 2v2h2V8zm4 0v2h1.2l-.6-1 .6-1zm-6 2v1h2v-1zm4 0v1h2v-1z" /></svg> {M.speed.boardTitle}</button>
				</div>
			{/if}
			{#if station === 'levels' && speedBoard}
				{@const ids = (STORY_ON ? [...SPEEDRUN, ...LEVELS, ...BONUS.filter((b) => found.includes(b.id))] : SPEEDRUN).map((l) => l.id)}
				{@const kings = recordCount(ids, runners)}
				{#if !squad.me}<p class="mh-note">{M.speed.noSquad}</p>{/if}
				{#if kings.length}
					<div class="mh-speed-kings">
						<p class="mh-speed-h font-head">{M.speed.mostRecords}</p>
						<ol>
							{#each kings.slice(0, 8) as k, i (k.id)}
								<li class:me={k.mine} class:gold={i === 0}><span class="pl num">{#if i === 0}<img class="mh-ico" src={ICON.crown} alt="1" />{:else}{i + 1}{/if}</span><span class="nm">{k.mine ? M.speed.you : k.name}</span><span class="tm num">{M.speed.records(k.n)}</span></li>
							{/each}
						</ol>
					</div>
				{/if}
				<div class="mh-speed-grid">
					{#each ids as id (id)}
						{@const l = LEVEL_BY_ID.get(id)!}
						{@const rb = boardFor(id, runners)}
						{@const mine = rb.find((r) => r.mine)}
						<div class="mh-speed-card" data-theme-l={l.theme}>
							<p class="mh-speed-lv"><span class="num">{noOf(l)}</span> <b class="font-head">{l.name}</b></p>
							{#if rb.length}
								<ol class="mh-speed-list">
									{#each rb.filter((r, i) => i < 3 || r.mine) as r (r.id)}
										<li class:me={r.mine} class:gold={r.place === 1}><span class="pl num">{#if r.place === 1}<img class="mh-ico" src={ICON.crown} alt="1" />{:else}{r.place}{/if}</span><span class="nm">{r.mine ? M.speed.you : r.name}</span><span class="tm num">{fmtRun(r.cs)}</span><span class="gp num">{r.gap ? fmtDiff(r.gap) : ''}</span></li>
									{/each}
								</ol>
								{#if !mine}<p class="mh-speed-none">{M.speed.yours}: –</p>{/if}
							{:else}
								<p class="mh-speed-none">{M.speed.nobody}</p>
							{/if}
							{#if l.bonus ? found.includes(id) : isOpen(LEVELS.indexOf(l))}<button type="button" class="mh-btn mh-speed-go" onclick={() => begin(id)}>{M.play} ▶</button>{/if}
						</div>
					{/each}
				</div>
				<p class="mh-note">{M.speed.note}</p>
			{:else if station === 'levels' && pickCh === null}
				<!-- step 1: the chapters, big painted cards you flip between (2026-12-02) -->
				<div class="mh-chsel">
					<button type="button" class="mh-chs-arrow prev" aria-label={M.pick.prev} onclick={() => flipCh(-1)}><img src={ICON.left} alt="" /></button>
					<div class="mh-chs-track" bind:this={chTrack} onscroll={chScrolled}>
						{#each CHAPTER_CARDS as c, k (c)}
							{@const st = chStats(c)}
							{@const pic = coverPic(c)}
							<button type="button" class="mh-chcard" data-ch={c} class:locked={st.locked} class:here={chHere === k} onclick={() => openCh(c)}>
								{#if pic}<img class="mh-chc-pic" src={pic} alt="" decoding="async" />{/if}
								<span class="mh-chc-shade" aria-hidden="true"></span>
								<span class="mh-chc-k font-head">{st.kicker}</span>
								<span class="mh-chc-t font-head">{st.title}</span>
								<span class="mh-chc-s">{st.sub}</span>
								{#if st.bar !== null}<span class="mh-chc-bar" aria-hidden="true"><i style="width: {Math.round(st.bar * 100)}%"></i></span>{/if}
								{#if st.locked}<img class="mh-chc-lock" src={ICON.lock} alt="" />{/if}
							</button>
						{/each}
					</div>
					<button type="button" class="mh-chs-arrow next" aria-label={M.pick.next} onclick={() => flipCh(1)}><img src={ICON.right} alt="" /></button>
				</div>
				<div class="mh-chs-dots" aria-hidden="true">
					{#each CHAPTER_CARDS as c, k (c)}<i class:on={chHere === k}></i>{/each}
				</div>
				<div class="mh-chs-go">
					<button type="button" class="mh-btn primary" onclick={() => begin()}>{done[level.id]?.clear ? M.playAgain : M.pick.go} ▶ <b class="font-head">{level.name}</b></button>
				</div>
			{:else if station === 'levels' && pickCh !== null}
				<!-- step 2: inside a chapter: its banner, then its levels with a small picture each -->
				{#if typeof pickCh === 'number'}
					<div class="mh-levels pics">
						{#each LEVELS as l, i (l.id)}
							{#if chapterOf(l) === pickCh}
								{@const open = isOpen(i)}
								{@const needs = levelOpen(i, done) && !open ? missingNames(l) : []}
								{@const r = done[l.id]}
								{@const top = boardFor(l.id, runners)[0]}
								{@const pic = levelPic(l.id)}
								<button type="button" class="mh-level" data-theme-l={l.theme} aria-pressed={levelId === l.id} disabled={!open} onclick={() => pickLevel(l.id)}>
									<span class="mh-lv-pic" aria-hidden="true">{#if pic}<img src={pic} alt="" loading="lazy" />{/if}</span>
									<span class="mh-lv-no num">{shortNo(i)}</span>
									<span class="mh-lv-name font-head">{l.name}</span>
									<span class="mh-lv-hint">{open ? l.hint : needs.length ? M.needsSkills(needs) : M.locked}</span>
									<span class="mh-lv-stars" aria-label={M.starsLabel(pointsOf(r))}>
										<i class:on={!!r?.clear} title={M.star.clear}><img src={ICON.star} alt="" /></i><i class:on={!!r?.clear} title={M.star.clear}><img src={ICON.star} alt="" /></i><i class:on={!!r?.all} title={M.star.all}><img src={ICON.skull} alt="" /></i><i class:on={!!r?.clean} title={M.star.clean}><img src={ICON.heart} alt="" /></i>
										{#if myTimes[l.id]}<em class="num">{fmtRun(myTimes[l.id])}</em>{/if}
										{#if top && squad.me}<em class="mh-lv-crown num" class:me={top.mine} title={M.speed.holder}><img class="mh-ico" src={ICON.crown} alt="" /> {top.mine ? M.speed.you : top.name} {fmtRun(top.cs)}</em>{/if}
									</span>
									<span class="mh-lv-pay" data-diff={difficultyOf(l.id)} aria-label={M.payLabel(M.diff[difficultyOf(l.id)], fmt(levelPay(l.id, paidBits(l.id))), fmt(levelMax(l.id)))}>
										<b>{M.diff[difficultyOf(l.id)]}</b><span class="num" aria-hidden="true">{M.pay(short(levelPay(l.id, paidBits(l.id))), short(levelMax(l.id)))}</span>
									</span>
									{#if !open}<img class="mh-lv-lock" src={ICON.lock} alt="" />{/if}
								</button>
							{/if}
						{/each}
					</div>
					<p class="mh-note">{M.levelsNote} {M.payNote}</p>
				{:else if pickCh === 'speed'}
					{#if twistToday}
						{@const tl = SPEEDRUN.find((l) => l.id === twistToday.level)}
						<button type="button" class="mh-twist" onclick={playTwist}>
							<span class="mh-twist-k font-head">{M.twist.kicker}</span>
							<span class="mh-twist-t">{tl ? `${noOf(tl)} ${tl.name}` : ''} · <b>{TWIST_NAME[twistToday.kind]}</b></span>
							<span class="mh-twist-s num">{twistSaved && twistSaved.level === twistToday.level && twistSaved.kind === twistToday.kind ? M.twist.best(fmtRun(twistSaved.best)) : M.twist.none}</span>
						</button>
					{/if}
					<div class="mh-levels pics">
						{#each SPEEDRUN as l (l.id)}
							{@const mine = myTimes[l.id]}
							{@const md = medalOf(l.par, mine)}
							{@const top = boardFor(l.id, runners)[0]}
							{@const pic = levelPic(l.id)}
							<button type="button" class="mh-level speed" data-theme-l={l.theme} aria-pressed={levelId === l.id} onclick={() => pickLevel(l.id)}>
								<span class="mh-lv-pic" aria-hidden="true">{#if pic}<img src={pic} alt="" loading="lazy" />{/if}</span>
								<span class="mh-lv-no num">{noOf(l)}</span>
								<span class="mh-lv-name font-head">{l.name}</span>
								<span class="mh-lv-hint">{l.hint}</span>
								<span class="mh-lv-stars">
									{#if md}<img class="mh-medal-pic sm" src={MEDAL_PIC[md]} title={M.speed.medal[md]} alt={M.speed.medalGot(M.speed.medal[md])} />{:else}<span class="mh-medal sm none" aria-hidden="true"></span>{/if}
									{#if mine}<em class="num">{fmtRun(mine)}</em>{:else}<em class="num">{M.speed.goal(fmtRun(l.par![0] * 100))}</em>{/if}
									{#if top && squad.me}<em class="mh-lv-crown num" class:me={top.mine} title={M.speed.holder}><img class="mh-ico" src={ICON.crown} alt="" /> {top.mine ? M.speed.you : top.name} {fmtRun(top.cs)}</em>{/if}
								</span>
							</button>
						{/each}
					</div>
				{:else if pickCh === 'bonus'}
					<div class="mh-levels pics">
						{#each BONUS as l (l.id)}
							{@const open = found.includes(l.id)}
							{@const r = done[l.id]}
							{@const top = boardFor(l.id, runners)[0]}
							{@const from = secretOf(l.id)}
							{@const pic = open ? levelPic(l.id) : null}
							<button type="button" class="mh-level bonus" data-theme-l={l.theme} aria-pressed={levelId === l.id} disabled={!open} onclick={() => pickLevel(l.id)}>
								<span class="mh-lv-pic" aria-hidden="true">{#if pic}<img src={pic} alt="" loading="lazy" />{/if}</span>
								<span class="mh-lv-no num">{noOf(l)}</span>
								<span class="mh-lv-name font-head">{open ? l.name : '???'}</span>
								<span class="mh-lv-hint">{open ? l.hint : M.bonus.clue(from ? noOf(from) : '?', from?.name ?? '')}</span>
								<span class="mh-lv-stars" aria-label={M.starsLabel(pointsOf(r))}>
									<i class:on={!!r?.clear} title={M.star.clear}><img src={ICON.star} alt="" /></i><i class:on={!!r?.clear} title={M.star.clear}><img src={ICON.star} alt="" /></i><i class:on={!!r?.all} title={M.star.all}><img src={ICON.skull} alt="" /></i><i class:on={!!r?.clean} title={M.star.clean}><img src={ICON.heart} alt="" /></i>
									{#if myTimes[l.id]}<em class="num">{fmtRun(myTimes[l.id])}</em>{/if}
									{#if top && squad.me}<em class="mh-lv-crown num" class:me={top.mine} title={M.speed.holder}><img class="mh-ico" src={ICON.crown} alt="" /> {top.mine ? M.speed.you : top.name} {fmtRun(top.cs)}</em>{/if}
								</span>
								<span class="mh-lv-pay" data-diff={difficultyOf(l.id)} aria-label={M.payLabel(M.diff[difficultyOf(l.id)], fmt(levelPay(l.id, paidBits(l.id))), fmt(levelMax(l.id)))}>
									<b>{M.diff[difficultyOf(l.id)]}</b><span class="num" aria-hidden="true">{M.pay(short(levelPay(l.id, paidBits(l.id))), short(levelMax(l.id)))}</span>
								</span>
								{#if !open}<img class="mh-lv-lock" src={ICON.lock} alt="" />{/if}
							</button>
						{/each}
					</div>
				{/if}
			{:else if station === 'deploy'}
				<div class="mh-row">
					<button type="button" class="mh-btn" onclick={() => openStation('levels')}>🗺 {M.hq.toMissions}</button>
				</div>
				<p class="mh-note">{M.hq.deployNote}</p>
			{:else if station === 'clicker'}
				<MadnessBurgerClicker {clicker} away={clickerAway} ontap={clickerHit} onbuy={clickerShop} />
			{:else if station === 'skills'}
				<MadnessSkillTree picks={skills} {free} {earned} {kills} {done} reset={treeReset} {wallet} onchange={setPicks} />
			{:else if station === 'settings'}
				<div class="mh-setwrap">{@render settingsUi()}</div>
				<div class="mh-box">
					<h3 class="mh-h3 font-head">{M.controlsTitle}</h3>
					<dl class="mh-keys">
						{#each ACTIONS as act (act.a)}
							<div><dt><kbd>{settings.keys[act.a].filter(Boolean).map(keyLabel).join(' / ') || '–'}</kbd></dt><dd>{act.name}</dd></div>
						{/each}
						<div><dt><kbd>{M.set.mouseKeys}</kbd></dt><dd>{M.set.mouse}</dd></div>
					</dl>
					<p class="mh-note">{M.touchHint}</p>
				</div>
			{:else if station === 'workshop'}
				<MadnessWorkshop {ws} {wallet} {burgersOwned} burgers={squad.myBank?.balance ?? null} now={wsNow} onbuy={wsBuy} onwear={wsWear} onburger={wsBurger} onpress={wsPress} />
			{:else if station === 'cave'}
				<p class="mh-note">{M.cave.intro}</p>
				<div class="mh-sim-card cave">
					<p class="mh-sim-t font-head">⛏ {CAVE_LEVEL.cave?.name}</p>
					<p class="mh-sim-x num">{M.cave.progress(caveMapPct, caveSave?.camps?.length ?? 0, CAVE_LEVEL.cave?.camps.length ?? 0)}</p>
					{#if caveSave?.crystal}<p class="mh-sim-x">{M.cave.done}</p>{/if}
					{#if caveBest}<p class="mh-sim-best num">{M.cave.best(fmtTime(caveBest))}</p>{/if}
					<p class="mh-sim-x">{M.cave.keys}</p>
					<button type="button" class="mh-btn primary" onclick={() => begin(CAVE_LEVEL.id)}>{caveSave?.camps?.length ? M.cave.goOn : M.cave.enter}</button>
					{#if caveSave?.camps?.length}
						{#if caveAsk}
							<p class="mh-sim-x">{M.cave.freshAsk}</p>
							<div class="mh-row">
								<button type="button" class="mh-btn" onclick={freshCave}>{M.cave.yes}</button>
								<button type="button" class="mh-btn" onclick={() => (caveAsk = false)}>{M.cave.no}</button>
							</div>
						{:else}
							<button type="button" class="mh-btn sm" onclick={() => (caveAsk = true)}>{M.cave.fresh}</button>
						{/if}
					{/if}
				</div>
			{:else if station === 'sim'}
				<p class="mh-note">{M.sim.intro}</p>
				<p class="mh-note">{M.sim.soon}</p>
				<MadnessSimLab {simBest} onstart={startLab} />
				<div class="mh-row mh-moved">
					<p class="mh-note">🥊 {M.sim.fightMoved}</p>
					<button type="button" class="mh-btn sm" onclick={toClub}>{M.sim.toClub}</button>
				</div>
			{:else if station === 'brawl'}
				<MadnessBrawlClub save={brawlSave} opts={settings.brawl} onopts={(b) => saveSettings({ ...settings, brawl: b })} onstory={startStory} onpractice={startLab} knock={knockSave} onknock={startKnock} />
			{:else if station === 'drive'}
				<MadnessNavigator car={OFFER_BY_ID.get(TRIP_CAR)?.nick ?? null} {trips} ondrive={(p) => startTrip(p, false)} onskip={(p) => startTrip(p, true)} />
			{:else if station === 'dealer'}
				<MadnessCarDealer {garage} {wallet} onbuy={carBuy} ongarage={() => openStation('garage')} />
			{:else if station === 'garage'}
				<MadnessGarage {garage} {wallet} onbuy={partBuy} onchange={garageSet} ondealer={() => openStation('dealer')} />
			{:else if station === 'barber'}
				<MadnessCustomize {op} outfit={outfits.by[op]} {wallet} {barber} intro={czIntro} onchange={changeOutfit} onbuy={barberBuy} onback={closeStation} />
				<!-- 2026-11-30, the user: "man bara får spela som abscar": no operator picker any more -->
			{:else if station === 'operator'}
				<button type="button" class="mh-btn primary mh-czopen" onclick={toBarber}>💈 {outfitText.open}</button>
				<p class="mh-note">{outfitText.openHint}</p>
			{:else}
				<!-- the gunsmith at work behind the cash -->
				<div class="mh-forge">
					<div class="mh-forge-art"><GunsmithScene /></div>
					<div class="mh-forge-txt">
						<p class="mh-forge-k">{M.armory.cashLabel}</p>
						<p class="num mh-armcash">{M.cash.amount(wallet)}</p>
						<p class="mh-forge-help">{M.armory.cashHelp}</p>
					</div>
				</div>

				<!-- step 1: the gun you take into the levels (one list, the panel below always shows it) -->
				<h3 class="mh-step font-head"><span>1</span>{M.armory.step1}</h3>
				<div class="mh-guns" role="radiogroup" aria-label={M.pickGun}>
					{#each gunChoices as g (g.id)}
						{@const l = camoLook(g.id)}
						{@const a = armory[g.id]}
						<button type="button" class="mh-gunpick" role="radio" aria-checked={start === g.id} onclick={() => pickStart(g.id)}>
							{#if start === g.id}<span class="mh-gstart">{M.armory.starting}</span>{/if}
							{#if l}<MadGunIcon id={g.id} camo={g.camo} />{:else if isMelee(g.id)}<MeleeIcon id={g.id} />{/if}
							<span class="mh-gn">{g.name}</span>
							{#if isMelee(g.id)}<span class="mh-gc">{M.meleeWeapon.tag}</span>{/if}
							{#if a}
								<span class="mh-garm">{M.armory.rank(rankOf(a.n))}{#if takesParts(g.id)} · {M.armory.on(Object.keys(a.eq).length, SLOTS.length)}{/if}</span>
							{:else}
								<span class="mh-gc" data-camo={g.camo}>{g.camo ? CAMO_NAME[g.camo] : g.id === STARTER ? M.starter : M.noCamo}</span>
							{/if}
							{#if perkOf(g.id)}<span class="mh-secret" title={M.secretGun.label}>{M.secretGun.tag}</span>{/if}
						</button>
					{/each}
				</div>
				<p class="mh-note">{M.armory.pickHelp}</p>
				<p class="mh-note">{M.meleeWeapon.note}</p>

				<!-- step 2: that gun's attachments -->
				{@const a = armory[start]}
				{@const l = camoLook(start)}
				<h3 class="mh-step font-head"><span>2</span>{M.armory.step2}</h3>
				<div class="mh-armbox">
					<div class="mh-armtop">
						{#if l}<div class="mh-armpic"><MadGunIcon id={start} camo={camoFor(start)} /></div>{:else if isMelee(start)}<div class="mh-armpic"><MeleeIcon id={start} /></div>{/if}
						<div class="mh-armtitle">
							<h4 class="mh-armname font-head">{gunOf(start).name}{#if perkOf(start)} <span class="mh-secret" title={M.secretGun.label}>{M.secretGun.tag}</span>{/if}</h4>
							{#if a}
								{@const nx = nextRankAt(a.n)}
								<p class="mh-armsub">{M.armory.rank(rankOf(a.n))} · {M.armory.clears(a.n)}</p>
								<div class="mh-rankbar" aria-hidden="true"><i style:width="{nx ? (a.n / nx) * 100 : 100}%"></i></div>
								<p class="mh-armsub">{nx ? M.armory.nextRank(nx - a.n, rankOf(nx)) : M.armory.maxRank}</p>
							{/if}
						</div>
					</div>
					{#if !a}
						<p class="mh-armempty">{takesParts(start) ? M.armory.notYet : M.armory.melee}</p>
					{:else if !takesParts(start)}
						{#if meleeOf(start)}<p class="mh-armempty mh-meleeblurb">⚔ {meleeOf(start)?.blurb}</p>{/if}
						<p class="mh-armempty">{M.armory.melee}</p>
					{:else}
						<div class="mh-slots">
							{#each SLOTS as slot (slot)}
								{@const onId = a.eq[slot]}
								<section class="mh-slot" aria-label={M.armory.slot[slot]}>
									<header class="mh-slothead">
										<AttachmentIcon slot={SLOT_ICON[slot]} />
										<div>
											<h5 class="mh-armh">{M.armory.slot[slot]}</h5>
											<p class="mh-slotnow" class:empty={!onId}>{onId ? ATT_BY_ID.get(onId)?.name : M.armory.none}</p>
										</div>
									</header>
									{#each ATTACHMENTS.filter((x) => x.slot === slot) as att (att.id)}
										{@const st = canBuyPart(armory, start, att.id, wallet)}
										{@const on = onId === att.id}
										<button
											type="button"
											class="mh-part"
											data-state={on ? 'on' : st}
											aria-pressed={on}
											disabled={st === 'rank' || st === 'poor'}
											aria-label={st === 'ok' ? M.armory.buyLabel(att.name, gunOf(start).name, att.cost) : undefined}
											onclick={() => (on ? setArmory(equipPart(armory, start, slot, null)) : st === 'owned' ? (setArmory(equipPart(armory, start, slot, att.id)), sfx.clip('gunsmith-montera')) : buyAttachment(start, att.id))}
										>
											<AttachmentIcon slot={PART_ICON[att.id] ?? SLOT_ICON[slot]} />
											<span class="mh-ptxt">
												<span class="mh-pn">{att.name}</span>
												<span class="mh-pfx">{#each fxText(att.mods) as fx, i (i)}<em class:good={fx.good}>{fx.text}</em>{/each}</span>
											</span>
											<span class="mh-pst">{#if !on && st === 'rank'}<img class="mh-ico" src={ICON.lock} alt="" /> {M.armory.needRank(att.rank)}{:else}{on ? M.armory.takeOff : st === 'owned' ? M.armory.put : st === 'poor' ? M.armory.poor(att.cost) : M.armory.buy(att.cost)}{/if}</span>
										</button>
									{/each}
								</section>
							{/each}
						</div>
						<details class="mh-statbox" open>
							<summary class="mh-armh">{M.armory.stats}</summary>
							<dl class="mh-armstats">
								{#each statRows(start, a.eq) as r (r.k)}
									{@const better = r.k === 'noise' ? r.now < r.base - 0.5 : r.now > r.base + 0.001}
									{@const worse = r.k === 'noise' ? r.now > r.base + 0.5 : r.now < r.base - 0.001}
									{@const lo = Math.min(100, (Math.min(r.base, r.now) / r.max) * 100)}
									<div>
										<dt>{M.armory.stat[r.k]}</dt>
										<dd>
											<span class="mh-bar" aria-hidden="true"><i style:width="{lo}%"></i><b class:up={better} class:down={worse} style:left="{lo}%" style:width="{Math.min(100 - lo, (Math.abs(r.now - r.base) / r.max) * 100)}%"></b></span>
											<span class="num mh-sv" class:up={better} class:down={worse}>{r.show(r.now)}</span>
										</dd>
									</div>
								{/each}
							</dl>
						</details>
					{/if}
				</div>
				<p class="mh-note">{M.secretGun.note}</p>
			{/if}
			</div>
			</div>
		</div>
	{/if}
	<!-- the sim room's Fight practice (over everything, outside the station panel) -->
	{#if practice}
		{#key practice.n}
			<div class="mh-practice">
				<div class="mh-practice-box">
					<MadnessFight grow={gymP.grow} op={op} name={OP_NAMES[op] ?? op} kind={practice.foe} tag={FIGHT_TEXT.practice.tag} keys={settings.keys} {sfx} {touchy} shake={settings.shake} opts={settings.brawl} onopts={(b) => saveSettings({ ...settings, brawl: b })} gameSettings={gameSet} {practice} onend={() => (practice = null)} />
				</div>
			</div>
		{/key}
	{/if}
	<!-- Madness Knockout, the Brawl Club's platform fight (over everything, like practice) -->
	{#if knock}
		{#key knock.n}
			{@const setup = knock.setup}
			<div class="mh-practice">
				<div class="mh-practice-box">
					<MadnessKnockout {op} names={OP_NAMES} keys={settings.keys} atk={settings.brawl.atk} {sfx} {touchy} shake={settings.shake} {setup} onresult={(place, kos) => knockResult(setup, place, kos)} onclose={() => (knock = null)} />
				</div>
			</div>
		{/key}
	{/if}
	<!-- a drive on the highway (trips.ts; over everything, like practice) -->
	{#if trip}
		{#key trip.n}
			<div class="mh-practice">
				<div class="mh-practice-box">
					<MadnessTrip place={trip.place} skip={trip.skip} ride={tripRide} keys={settings.keys} {sfx} {touchy} shake={settings.shake} onseen={tripSeen} onfine={tripFine} {wallet} onslot={slotBook} ondrinkbuy={drinkBuy} look={playerLook} grow={gymP.grow} onclose={endTrip} onroad={(on) => (tripRoad = on)} onbar={(on) => (tripBar = on)} soppa={trips.soppa} onsoppa={tripSoppa} onpay={tripPay} />
				</div>
			</div>
		{/key}
	{/if}
	<!-- the Brawl Club's story mode (over everything, like practice) -->
	{#if story}
		{#key story.n}
			<div class="mh-practice">
				<div class="mh-practice-box">
					<BrawlStory grow={gymP.grow} {op} name={OP_NAMES[op] ?? op} keys={settings.keys} {sfx} {touchy} shake={settings.shake} opts={settings.brawl} onopts={(b) => saveSettings({ ...settings, brawl: b })} gameSettings={gameSet} at={story.at} save={brawlSave} onresult={storyResult} onclose={() => (story = null)} />
				</div>
			</div>
		{/key}
	{/if}
	<!-- the Madness Slot: a wheel picks a BurgiCasino machine, then 10 free spins on it (hidden while paused) -->
	{#if freeMini && screen === 'play'}
		{@const fm = freeMini}
		<div class="mh-free" hidden={paused}>
			{#await import('./MadnessFreeSpins.svelte') then F}
				{#key fm}<F.default machine={fm.machine} onfinish={(n: number) => fm.finish(n)} />{/key}
			{/await}
		</div>
	{/if}
	{#each extras as Extra, i (i)}<Extra api={extraApi} />{/each}
</section>

<style>
	/* sitting in the Admin room's chair: the buttons over the HQ fade away (and the corner gear) */
	.mh .mh-head,
	.mh .mh-saved {
		transition: opacity 0.5s ease;
	}
	.mh.chill .mh-head,
	.mh.chill .mh-saved {
		opacity: 0;
		pointer-events: none;
	}
	:global(html:has(.mh.chill) .adm-fab) {
		opacity: 0;
		pointer-events: none;
	}
	/* the sim room's Fight practice covers the whole screen */
	.mh-practice {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: grid;
		place-items: center;
		background: #07050a;
	}
	/* the same 16:9 box as the game's stage, so the fight's buttons sit where they do in a real brawl */
	.mh-practice-box {
		position: relative;
		width: min(100vw, calc(100dvh * 16 / 9));
		aspect-ratio: 16 / 9;
	}
	.mh {
		--mh-ink: #ece4d0;
		/* "good / up / new" ink: a muted field sage (war film), was a bright lime */
		--mh-lime: #b3bd7e;
		--mh-red: #ff3b2f;
		color: var(--mh-ink);
		background:
			radial-gradient(120% 80% at 0% 0%, rgba(255, 170, 90, 0.08), transparent 60%),
			linear-gradient(180deg, #1c1c17, #0d0e0b);
		border: 1px solid rgba(255, 196, 60, 0.3);
		border-radius: 6px;
		padding: 14px;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6) inset;
	}
	.mh-head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 10px;
	}
	.mh-shell {
		position: relative;
	}
	.mh-stage {
		position: relative;
		width: 100%;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: 6px;
		background: #0b0d0a;
		outline: none;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
	}
	/* the hitmarker: four short diagonal strokes round the crosshair, a dark edge so it reads on light walls */
	.mh-hitmark {
		position: absolute;
		z-index: 6;
		width: 34px;
		height: 34px;
		margin: -17px 0 0 -17px;
		pointer-events: none;
		overflow: visible;
		animation: mh-hm 0.3s ease-out forwards;
	}
	.mh-hitmark path {
		fill: none;
		stroke: #fff;
		stroke-width: 3.2;
		stroke-linecap: square;
		filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 2px rgba(0, 0, 0, 0.6));
	}
	.mh-hitmark[data-kind='head'] {
		width: 40px;
		height: 40px;
		margin: -20px 0 0 -20px;
	}
	.mh-hitmark[data-kind='kill'] {
		width: 42px;
		height: 42px;
		margin: -21px 0 0 -21px;
		animation-duration: 0.42s;
	}
	.mh-hitmark[data-kind='kill'] path {
		stroke: #ff2a2a;
		stroke-width: 3.6;
	}
	@keyframes mh-hm {
		0% {
			transform: scale(1.35);
			opacity: 1;
		}
		25% {
			transform: scale(1);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-hitmark {
			animation-name: mh-hm-still;
		}
		@keyframes mh-hm-still {
			0%,
			40% {
				opacity: 1;
			}
			100% {
				opacity: 0;
			}
		}
	}
	.mh-stage.playing {
		cursor: crosshair;
		touch-action: none;
	}
	.mh-stage:focus-visible {
		box-shadow: 0 0 0 2px var(--mh-lime);
	}
	/* low HP: red edges that beat with the heart, stronger the closer you are to dying */
	.mh-lowhp {
		position: absolute;
		inset: 0;
		pointer-events: none;
		box-shadow: inset 0 0 calc(30px + 90px * var(--low)) calc(4px + 26px * var(--low)) rgb(170 0 10 / calc(0.3 + 0.45 * var(--low)));
		animation: mh-lowhp-beat calc(1.1s - 0.35s * var(--low)) ease-in-out infinite;
	}
	.mh-canvas.healed {
		animation: mh-healed 1s ease-out;
	}
	@keyframes mh-healed {
		from {
			filter: saturate(1.6) brightness(1.08);
		}
		to {
			filter: none;
		}
	}
	@keyframes mh-lowhp-beat {
		0%,
		100% {
			opacity: 0.7;
		}
		12% {
			opacity: 1;
		}
		26% {
			opacity: 0.8;
		}
		38% {
			opacity: 0.95;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-lowhp,
		.mh-canvas.healed {
			animation: none;
		}
	}
	.mh-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	.mh-layer {
		position: absolute;
		left: 0;
		top: 0;
		width: 960px;
		height: 540px;
		transform-origin: 0 0;
		pointer-events: none;
	}
	.mh-gunsrc {
		position: absolute;
		width: 64px;
		height: 24px;
		left: -9999px;
		top: 0;
		overflow: hidden;
	}
	.mh-drop {
		position: absolute;
		left: 0;
		top: 0;
		will-change: transform;
	}
	.mh-drop :global(.weapon-icon) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.mh-drop {
		width: 42px;
		height: 16px;
		transform-origin: 21px 8px;
		filter: drop-shadow(0 0 4px rgba(255, 186, 80, 0.75));
	}
	.mh-drop.empty {
		filter: grayscale(1) brightness(0.6);
	}

	/* HUD: the war film's letterbox (2026-11-30, STILGUIDE §7). Two thin film bars (~5.7 % of the height each, a bit under
	   the guide's 7 %: gameplay first). They are only really dark at the ends where the words and meters sit; over the
	   middle of the picture they are see-through, so a head on a high ledge or a pit at the bottom still shows (fix round,
	   QA #3). --bar follows the stage width (16:9, so 3.2cqw ≈ 5.7 % of the height); the radar and the page buttons use it too. */
	.mh-stage {
		container-type: inline-size;
		--bar: clamp(18px, 3.2cqw, 44px);
		/* the radar sits just under the top film bar */
		--mh-radar-top: calc(var(--bar) + 6px);
	}
	.mh-hud {
		--hud-font: Bahnschrift, 'DIN Alternate', 'Roboto Condensed', 'Segoe UI', sans-serif;
		position: absolute;
		inset: 0;
		pointer-events: none;
		font-family: var(--hud-font);
		font-size: 12px;
		color: #d8d2c4;
		text-shadow: 0 1px 2px rgb(0 0 0 / 0.8);
	}
	/* the radar (radar.ts, its own canvas): top left, just under the letterbox HUD's top film bar (--mh-radar-top) */
	.mh-radar {
		position: absolute;
		z-index: 2;
		top: var(--mh-radar-top, 8px);
		left: 10px;
		width: 96px;
		height: 96px;
		border-radius: 50%;
		pointer-events: none;
		box-shadow:
			0 4px 12px rgba(0, 0, 0, 0.65),
			0 0 10px rgba(255, 150, 40, 0.22);
	}
	.mh-radar.driving {
		visibility: hidden;
	}
	/* touch / narrow: the meters drop under the top bar on the left, so the radar moves to the right side */
	.mh-radar.compact {
		left: auto;
		right: 10px;
		/* under the page's pause / sound / full-screen buttons (they sit in the top bar now) */
		top: var(--mh-radar-top, 8px);
	}
	/* two layers: a see-through film over the whole width (darker at the screen edge, lighter toward the picture) and a
	   dark pad at each end under the words / meters (--pl / --pr: where the left pad fades out, where the right one starts) */
	.mh-film {
		--pl: 31%;
		--pr: 72%;
		--pad: rgb(5 6 6 / 0.58);
		position: absolute;
		left: 0;
		right: 0;
		height: var(--bar);
	}
	.mh-film.top {
		top: 0;
		background:
			linear-gradient(90deg, var(--pad) 0 var(--pl), transparent calc(var(--pl) + 9%) calc(var(--pr) - 9%), var(--pad) var(--pr)),
			linear-gradient(180deg, rgb(5 6 6 / 0.66), rgb(5 6 6 / 0.4));
	}
	.mh-film.bot {
		bottom: 0;
		background:
			linear-gradient(90deg, var(--pad) 0 var(--pl), transparent calc(var(--pl) + 9%) calc(var(--pr) - 9%), var(--pad) var(--pr)),
			linear-gradient(0deg, rgb(5 6 6 / 0.66), rgb(5 6 6 / 0.4));
	}
	/* the bottom right only holds the gun + rounds: its pad starts later */
	.mh-film.bot {
		--pl: 30%;
		--pr: 82%;
	}
	/* touch / narrow: the top bar holds the place on the left and rounds + score on the right (they meet near the middle);
	   the bottom bar has no words (the touch pads sit on it), so it is only the light film */
	.mh-hud.compact .mh-film.top {
		--pl: 36%;
		--pr: 58%;
	}
	.mh-hud.compact .mh-film.bot {
		--pad: transparent;
	}
	/* the thin warm line where the film bar meets the picture */
	.mh-film::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 1px;
		background: rgb(255 170 60 / 0.35);
	}
	.mh-film.top::after {
		bottom: 0;
	}
	.mh-film.bot::after {
		top: 0;
	}

	/* top left: the place and the clock, like the film's caption ("TAKET · 18:42") */
	.mh-place {
		position: absolute;
		top: 0;
		left: 2.2cqw;
		right: 50%;
		height: var(--bar);
		display: flex;
		align-items: center;
		gap: 0.9em;
		min-width: 0;
		font-size: clamp(9px, 1.05cqw, 14px);
		white-space: nowrap;
	}
	.mh-wave {
		flex: none;
		font-family: var(--hud-font);
		font-size: 1em;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: #d8d2c4;
	}
	.mh-clock {
		flex: none;
		font-weight: 600;
		letter-spacing: 0.08em;
		color: #d8d2c4;
	}
	.mh-clock::before {
		content: '·';
		margin-right: 0.9em;
		color: rgb(216 210 196 / 0.55);
	}
	.mh-left {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.86em;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: rgb(216 210 196 / 0.6);
	}

	/* wide: the wrapper is invisible, its two parts sit in their own corners */
	.mh-tr {
		display: contents;
	}
	/* top right: pockets, combo and the score in fire (left of the page's own buttons) */
	.mh-top-r {
		position: absolute;
		top: 0;
		right: 190px; /* four page buttons now (quick restart, 2026-11-30) */
		height: var(--bar);
		display: flex;
		align-items: center;
		gap: 1.1em;
		font-size: clamp(9px, 1.05cqw, 14px);
		white-space: nowrap;
	}
	.mh-score {
		font-family: var(--hud-font);
		font-size: 1.85em;
		font-weight: 700;
		letter-spacing: 0.04em;
		line-height: 1;
		background: linear-gradient(180deg, #fff0a0 10%, #ffb43a 50%, #ff4418 92%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 0 6px rgb(255 90 26 / 0.55));
	}
	.mh-combo {
		font-family: var(--hud-font);
		font-size: 0.95em;
		font-weight: 700;
		letter-spacing: 0.14em;
		color: #ffc43c;
		text-shadow: 0 0 8px rgb(255 120 24 / 0.7);
	}
	.mh-inv {
		display: flex;
		gap: 0.75em;
		align-items: center;
		min-height: 12px;
	}
	.mh-inv em {
		font-style: normal;
		opacity: 0.6;
	}
	.mh-key {
		width: 15px;
		height: 10px;
		border-radius: 2px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.4),
			0 0 6px currentColor;
		border: 1px solid rgb(0 0 0 / 0.6);
	}
	.mh-cash {
		color: #e8b84a;
	}
	.mh-cash,
	.mh-nades,
	.mh-knives,
	.mh-calls {
		font-size: 1em;
		font-weight: 700;
		letter-spacing: 0.04em;
	}

	/* bottom left: the meters. HP is the slanted red bar with the thin hot edge; Holk, stamina and Madness sit
	   under it as small slanted strips. Slant = skewX on the box, the words are skewed back upright. */
	.mh-meters {
		position: absolute;
		left: 2.2cqw;
		bottom: 0;
		height: var(--bar);
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: max(2px, calc(var(--bar) * 0.07));
		width: min(27cqw, 310px);
		padding-left: 4px;
	}
	.mh-minis {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.mh-minis > * {
		flex: 1 1 0;
		min-width: 0;
	}
	.mh-hp,
	.mh-holk,
	.mh-stam,
	.mh-mad,
	.mh-boost {
		position: relative;
		overflow: hidden;
		transform: skewX(-18deg);
		border-radius: 1px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.04));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.38),
			inset 0 1px 2px rgb(0 0 0 / 0.5);
	}
	.mh-hp {
		height: clamp(11px, calc(var(--bar) * 0.36), 18px);
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.8),
			0 0 8px rgb(255 90 20 / 0.25),
			inset 0 1px 2px rgb(0 0 0 / 0.5);
	}
	.mh-holk,
	.mh-stam,
	.mh-mad,
	.mh-boost {
		height: clamp(8px, calc(var(--bar) * 0.25), 12px);
	}
	.mh-hp i,
	.mh-holk i,
	.mh-stam i,
	.mh-mad i,
	.mh-boost i {
		position: absolute;
		inset: 0 auto 0 0;
		transition: width 0.12s;
	}
	/* Abscar red → orange (the guide's health colour), a soft glow and a light top edge */
	.mh-hp i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.28), transparent 45%),
			linear-gradient(90deg, #ff2a14, #ff8a1a);
		box-shadow: 0 0 8px rgb(255 58 20 / 0.6);
	}
	.mh-hp[data-tone='mid'] i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 45%),
			linear-gradient(90deg, #d8200e, #ff6a14);
	}
	/* low: the bar pulses so you notice */
	.mh-hp[data-tone='low'] {
		animation: mh-hp-low 0.9s ease-in-out infinite;
	}
	.mh-hp[data-tone='low'] i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 45%),
			linear-gradient(90deg, #b8140a, #ff3a14);
	}
	@keyframes mh-hp-low {
		50% {
			box-shadow:
				0 0 0 1px #ffd25a,
				0 0 14px rgb(255 40 20 / 0.8),
				inset 0 1px 2px rgb(0 0 0 / 0.5);
		}
	}
	.mh-hp span,
	.mh-holk span,
	.mh-stam span,
	.mh-mad span,
	.mh-boost span {
		position: relative;
		display: block;
		height: 100%;
		display: flex;
		align-items: center;
		padding-left: 7px;
		transform: skewX(18deg);
		font-family: var(--hud-font);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #fff4e4;
		white-space: nowrap;
		text-shadow: 0 1px 1px rgb(0 0 0 / 0.85);
	}
	.mh-hp span {
		font-size: clamp(9px, calc(var(--bar) * 0.25), 12px);
	}
	.mh-holk span,
	.mh-stam span,
	.mh-mad span,
	.mh-boost span {
		font-size: clamp(7px, calc(var(--bar) * 0.18), 9px);
		letter-spacing: 0.12em;
	}
	.mh-holk em {
		font-style: normal;
		opacity: 0.7;
	}
	/* Holk keeps its green, muted to the film's olive */
	.mh-holk i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 50%),
			linear-gradient(90deg, #4a6a24, #a6cc48);
	}
	/* Kebabrundan: the kebab's heat, a warm orange fill (grey via .cool when it's gone cold) */
	.mh-mad.kebab i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 50%),
			linear-gradient(90deg, #8a3a12, #e8893a 60%, #ffc86a);
	}
	.mh-minis > .mh-mad.kebab {
		flex-grow: 1.4;
	}
	.mh-mad.kebab.cool i {
		background: rgb(200 196 186 / 0.4);
	}
	.mh-mad.sativa i,
	.mh-mad.sativa.full i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 50%),
			linear-gradient(90deg, #4a6a24, #a6cc48);
		animation: none;
	}
	.mh-holk:not(.ready) i {
		filter: saturate(0.45) brightness(0.75);
	}
	.mh-holk.on {
		box-shadow:
			0 0 0 1px #c8e86a,
			0 0 10px rgb(170 220 80 / 0.7);
	}
	/* stamina (2026-11-28): sprint, slide and dives use it */
	.mh-stam i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 50%),
			linear-gradient(90deg, #a87420, #f0c464);
	}
	.mh-stam.winded i {
		background: linear-gradient(90deg, #7a2214, #e8503a);
	}
	.mh-stam.flash {
		animation: mh-stam-flash 0.25s steps(2) 2;
	}
	@keyframes mh-stam-flash {
		50% {
			box-shadow:
				0 0 0 1px #ff6a3a,
				0 0 8px #ff5a3a;
		}
	}
	/* the Madness bar (2026-11-29): kills fill it, full = a special. Deep crimson-magenta, full = it catches fire */
	.mh-mad i {
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 50%),
			linear-gradient(90deg, #5a1236, #b8285e 60%, #e8508a);
		transition: width 0.2s;
	}
	/* the rest after a special: a grey bar filling back up with the seconds on it */
	.mh-mad.cool i {
		background: rgb(200 196 186 / 0.4);
	}
	.mh-mad.full {
		height: clamp(10px, calc(var(--bar) * 0.32), 16px);
		box-shadow:
			0 0 0 1.5px #ffd25a,
			0 0 12px rgb(255 120 24 / 0.75);
		animation: mh-mad-pulse 0.5s ease-in-out infinite;
	}
	.mh-mad.full span {
		color: #2a0a02;
		text-shadow: 0 0 4px rgb(255 240 200 / 0.9);
	}
	/* almost there: a slow glow so you see it coming */
	.mh-mad.near {
		box-shadow: 0 0 0 1px #e8508a;
		animation: mh-mad-pulse 1.4s ease-in-out infinite;
	}
	.mh-mad.full i {
		background: linear-gradient(90deg, #ff3a12, #ffd85a, #ff8a1a, #ff3a12);
		background-size: 200% 100%;
		animation: mh-mad-flow 1.2s linear infinite;
	}
	@keyframes mh-mad-pulse {
		50% {
			box-shadow:
				0 0 0 1.5px #ffe28a,
				0 0 16px rgb(255 90 20 / 0.9);
		}
	}
	@keyframes mh-mad-flow {
		to {
			background-position: -200% 0;
		}
	}
	.mh-boost {
		box-shadow:
			0 0 0 1px #ffb04a,
			0 0 8px rgb(255 110 20 / 0.5);
	}
	.mh-boost i {
		background: linear-gradient(90deg, #c41a0a, #ff6a14 55%, #e8b84a);
		transition: width 0.3s linear;
	}
	.mh-boost[data-buff='slowmo'] {
		box-shadow:
			0 0 0 1px #8ab4d0,
			0 0 8px rgb(120 170 210 / 0.5);
	}
	.mh-boost[data-buff='slowmo'] i {
		background: linear-gradient(90deg, #2a4a7a, #8ab4d0);
	}
	.mh-boost[data-buff='hack'] {
		box-shadow:
			0 0 0 1px #8fb08a,
			0 0 8px rgb(120 170 110 / 0.45);
	}
	.mh-boost[data-buff='hack'] i {
		background: linear-gradient(90deg, #2c4a2e, #8fb08a);
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-hp[data-tone='low'],
		.mh-mad.full,
		.mh-mad.near,
		.mh-mad.full i,
		.mh-stam.flash {
			animation: none;
		}
		.mh-hp i,
		.mh-holk i,
		.mh-stam i,
		.mh-mad i,
		.mh-boost i {
			transition: none;
		}
	}
	.mh-hud.driving {
		visibility: hidden;
	}
	/* Showdown / title card (QA #2): only the film bars, the place and the score stay */
	.mh-hud.cine .mh-meters,
	.mh-hud.cine .mh-ammo,
	.mh-hud.cine .mh-left,
	.mh-hud.cine .mh-inv,
	.mh-hud.cine .mh-combo {
		visibility: hidden;
	}

	/* bottom right: the gun and the rounds, "30 / 90" */
	.mh-ammo {
		position: absolute;
		right: 2.2cqw;
		bottom: 0;
		height: var(--bar);
		display: flex;
		align-items: center;
		gap: 0.9em;
		font-size: clamp(9px, 1.05cqw, 14px);
		white-space: nowrap;
	}
	.mh-ammo b {
		font-weight: 700;
		font-size: 0.86em;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: rgb(216 210 196 / 0.62);
	}
	.mh-ammo .num {
		font-size: 1.3em;
		font-weight: 700;
		letter-spacing: 0.06em;
		color: #d8d2c4;
	}
	.mh-ammo .out {
		color: #ff5a3a;
		text-shadow: 0 0 8px rgb(255 60 30 / 0.6);
	}
	/* the cave's pockets: under the top bar on the left */
	.mh-inv.cave {
		position: absolute;
		top: calc(var(--bar) + 8px);
		left: 2.2cqw;
		gap: 9px;
		padding: 4px 10px;
		border-radius: 3px;
		background: linear-gradient(180deg, rgb(5 6 6 / 0.72), rgb(5 6 6 / 0.55));
		box-shadow: 0 0 0 1px rgb(255 196 60 / 0.25);
		font-size: 12px;
		font-weight: 700;
	}

	/* narrow game (phone sideways, small window) or touch (class compact): the touch pads cover the bottom bar, so the
	   meters drop under the top bar on the left and the gun + rounds move up next to the score */
	.mh-hud.compact .mh-left,
	.mh-hud.tiny .mh-ammo b {
		display: none;
	}
	.mh-hud.compact .mh-place {
		left: 10px;
		font-size: clamp(9px, 2cqw, 12px);
	}
	/* the rounds sit just left of the score, both in the top bar (the score keeps the corner) */
	.mh-hud.compact .mh-tr {
		position: absolute;
		top: 0;
		right: 184px;
		height: var(--bar);
		display: flex;
		align-items: center;
		gap: 0.9em;
		font-size: clamp(9px, 2cqw, 12px);
	}
	.mh-hud.compact .mh-tr > * {
		position: static;
		height: auto;
		font-size: 1em;
	}
	.mh-hud.compact .mh-ammo {
		order: -1;
	}
	.mh-hud.compact .mh-ammo .num {
		font-size: 1.15em;
	}
	.mh-hud.compact .mh-meters {
		top: calc(var(--bar) + 6px);
		bottom: auto;
		left: 8px;
		height: auto;
		width: min(42cqw, 170px);
		gap: 4px;
	}
	.mh-hud.compact .mh-minis {
		flex-direction: column;
		align-items: stretch;
		gap: 4px;
	}
	.mh-hud.compact .mh-hp {
		height: 14px;
	}
	.mh-hud.compact .mh-hp span {
		font-size: 9.5px;
	}
	.mh-hud.compact .mh-holk,
	.mh-hud.compact .mh-stam,
	.mh-hud.compact .mh-mad,
	.mh-hud.compact .mh-boost {
		flex: none;
		height: 11px;
	}
	.mh-hud.compact .mh-mad.full {
		height: 15px;
	}
	.mh-hud.compact .mh-holk span,
	.mh-hud.compact .mh-stam span,
	.mh-hud.compact .mh-mad span,
	.mh-hud.compact .mh-boost span {
		font-size: 8px;
	}
	/* the pockets (knives, squad calls, cash) go under the meters */
	.mh-hud.compact .mh-inv.pockets {
		margin-top: 2px;
		font-size: 11px;
	}
	.mh-hud.compact .mh-inv.cave {
		top: calc(var(--bar) + 52px);
		left: auto;
		right: 8px;
		font-size: 11px;
	}
	/* the page's own buttons (pause, sound, full screen): small dark war-film slabs IN the top film bar (fix round, QA #11):
	   the slab is as tall as the bar, the tap area stays 44 × 44 (::before) */
	.mh-tools {
		position: absolute;
		top: 0;
		right: 6px;
		height: var(--bar);
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.mh-tool {
		position: relative;
		width: 40px;
		height: max(18px, calc(var(--bar) - 6px));
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, rgb(64 66 50 / 0.9), rgb(30 31 24 / 0.9));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.32),
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			inset 0 -2px 0 rgb(0 0 0 / 0.3),
			0 4px 10px -4px rgb(0 0 0 / 0.8);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-size: 14px;
		cursor: pointer;
		transition:
			box-shadow 0.15s,
			filter 0.15s;
	}
	.mh-tools .mh-tool {
		font-size: clamp(11px, calc(var(--bar) * 0.36), 14px);
	}
	/* the invisible 44 × 44 tap area around the slab */
	.mh-tool::before {
		content: '';
		position: absolute;
		left: -2px;
		right: -2px;
		top: calc(50% - 22px);
		bottom: calc(50% - 22px);
	}
	.mh-tool:hover {
		filter: brightness(1.15);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.85),
			0 0 12px rgb(255 120 24 / 0.45),
			inset 0 1px 0 rgb(255 255 255 / 0.14),
			0 4px 10px -4px rgb(0 0 0 / 0.8);
	}
	.mh-tool:active {
		transform: translateY(2px);
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.6),
			inset 0 2px 4px rgb(0 0 0 / 0.5);
	}
	.mh-cavebtns {
		position: absolute;
		left: 6px;
		top: 150px;
		display: flex;
		gap: 4px;
	}
	.mh-tool.wide {
		width: auto;
		height: 44px;
		padding: 0 12px;
		font-weight: 700;
		font-size: 12px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.mh-tool:disabled {
		opacity: 0.5;
	}
	.mh-inv.cave .ore.iron {
		color: #d88a58;
	}
	.mh-inv.cave .ore.gold {
		color: #e8b84a;
	}
	.mh-calls.on {
		color: #ffc43c;
		text-shadow: 0 0 6px rgb(255 120 24 / 0.7);
	}

	/* touch controls: dark see-through war-film keys with a faint warm edge (the picture stays visible behind them) */
	.mh-touch {
		position: absolute;
		inset: auto 0 0 0;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 8px;
		padding: 6px;
		pointer-events: none;
	}
	.mh-pad {
		display: flex;
		gap: 5px;
		pointer-events: auto;
	}
	.mh-pad:first-child {
		flex: none;
	}
	/* Showdown / title card: you can't move anyway, so the keys fade back and the Showdown's fuse shows through them
	   (they stay pressable: hiding a key under a held finger would leave it stuck down) */
	.mh-touch.cine {
		opacity: 0.28;
		transition: opacity 0.2s;
	}
	/* the action keys: right-aligned, and when they don't fit in one row the extra ones go to a row ABOVE (the stage edge
	   used to clip the last key, SQUAD, on a phone held sideways) */
	.mh-pad:last-child {
		min-width: 0;
		flex-wrap: wrap-reverse;
		justify-content: flex-end;
		row-gap: 5px;
	}
	.mh-tb {
		width: 44px;
		height: 44px;
		border-radius: 4px;
		border: 0;
		background: linear-gradient(180deg, rgb(58 60 46 / 0.6), rgb(16 17 13 / 0.6));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.3),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-size: 15px;
		text-shadow: 0 1px 2px rgb(0 0 0 / 0.8);
		touch-action: none;
	}
	.mh-tb.sm {
		width: auto;
		min-width: 44px;
		padding: 0 7px;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.1em;
	}
	.mh-tb.holk {
		box-shadow:
			0 0 0 1px rgb(166 204 72 / 0.75),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #c8e86a;
	}
	.mh-tb.gadget {
		box-shadow:
			0 0 0 1px rgb(232 80 138 / 0.7),
			inset 0 1px 0 rgb(255 255 255 / 0.12);
		color: #f0a8c4;
	}
	.mh-tb:active {
		transform: translateY(2px);
		background: linear-gradient(180deg, rgb(226 162 76 / 0.55), rgb(168 95 30 / 0.55));
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.9),
			0 0 12px rgb(255 120 24 / 0.5);
	}
	.mh-tb.sprint[aria-pressed='true'] {
		background: linear-gradient(180deg, rgb(226 162 76 / 0.5), rgb(168 95 30 / 0.5));
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.9),
			0 0 10px rgb(255 120 24 / 0.45);
		color: #ffe2a8;
	}

	/* covers: paused, game over, the menu's play screen */
	/* the "Are you sure?" card sits over the pause menu and the cave camp */
	.mh-cover.ask {
		z-index: 40;
	}
	.mh-cover {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 10px;
		padding: 16px;
		text-align: center;
		background:
			radial-gradient(60% 60% at 50% 45%, rgb(10 6 3 / 0.3), rgb(5 4 3 / 0.8)),
			linear-gradient(90deg, rgb(255 150 70 / 0.06), transparent 60%),
			rgb(5 6 6 / 0.45);
		backdrop-filter: blur(5px) saturate(0.75);
		-webkit-backdrop-filter: blur(5px) saturate(0.75);
		overflow-y: auto;
	}
	/* the card in the middle of pause / results */
	.mh-pop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		width: min(100%, 560px);
		margin: auto;
		padding: clamp(16px, 3vw, 28px) clamp(16px, 3vw, 30px);
		border-radius: var(--mx-r-lg);
		border: 0;
		background:
			radial-gradient(70% 140px at 0% 0%, rgb(255 190 120 / 0.1), transparent),
			var(--mx-panel);
		box-shadow:
			var(--mx-hi),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 24px -4px rgb(255 120 24 / 0.38),
			var(--mx-shadow-lg);
		animation: mh-pop-in 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
	}
	.mh-pop.pause {
		width: min(100%, 380px);
	}
	/* the pause card with its "how to play" + settings for whatever was on screen (pauseGuide.ts, 2026-12-01) */
	.mh-pop.pause.guided {
		width: min(100%, 900px);
		display: grid;
		grid-template-columns: minmax(0, 330px) minmax(0, 1fr);
		align-items: start;
		gap: clamp(14px, 2.4vw, 26px);
	}
	.mh-pause-main {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		align-self: center;
	}
	.mh-guide {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
		text-align: left;
		padding: 12px 14px 14px;
		border-radius: var(--mx-r-lg, 10px);
		background:
			linear-gradient(180deg, rgb(255 255 255 / 0.035), transparent 70%),
			var(--mx-well);
		box-shadow:
			inset 0 2px 6px rgb(0 0 0 / 0.45),
			0 1px 0 rgb(255 255 255 / 0.05);
		max-height: min(70vh, 560px);
		overflow-y: auto;
	}
	.mh-guide .mh-settabs {
		width: 100%;
		margin: 0;
	}
	.mh-guide-how,
	.mh-guide-set {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
	}
	.mh-guide .mh-h3 {
		margin: 2px 0 0;
		min-width: 0;
		white-space: normal;
	}
	.mh-guide-goal {
		font-size: 14px;
		line-height: 1.45;
		color: #ece4d0;
	}
	.mh-guide-steps {
		display: grid;
		gap: 3px;
		margin: 0;
		padding: 4px;
		list-style: none;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.18);
	}
	.mh-guide-steps li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
		min-height: 38px;
		padding: 5px 8px;
		border-radius: 6px;
		font-size: 13px;
		line-height: 1.35;
	}
	.mh-guide-steps li:nth-child(odd) {
		background: rgb(255 255 255 / 0.03);
	}
	.mh-guide-keys {
		display: inline-flex;
		flex: 0 1 auto;
		flex-wrap: wrap;
		gap: 4px;
		max-width: 100%;
	}
	.mh-guide-keys .mh-kcap {
		flex: none;
	}
	.mh-guide-do {
		flex: 1 1 180px;
		min-width: 0;
		color: rgb(236 228 208 / 0.88);
	}
	/* a keycap like the key boxes in Settings, smaller and not clickable */
	.mh-kcap {
		display: inline-flex;
		align-items: center;
		min-height: 26px;
		padding: 0 8px 2px;
		border-radius: 5px;
		border: 1px solid rgb(255 255 255 / 0.15);
		border-bottom-color: rgb(0 0 0 / 0.6);
		background: linear-gradient(180deg, #4a4c3a 0%, #34352a 60%, #26271f 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -2px 0 rgb(0 0 0 / 0.35),
			0 2px 0 #060706;
		color: #fff;
		font: 800 12px/1 'Bahnschrift', 'Segoe UI', sans-serif;
		letter-spacing: 0.03em;
		white-space: nowrap;
	}
	.mh-kcap.mouse {
		background: linear-gradient(180deg, #5a4630 0%, #3f3122 60%, #2c2218 100%);
		color: var(--mx-gold, #e8b84a);
	}
	.mh-kcap.empty {
		border-style: dashed;
		background: rgb(0 0 0 / 0.2);
		box-shadow: none;
		color: rgb(255 255 255 / 0.35);
	}
	.mh-guide-win {
		padding: 8px 10px;
		border-radius: 6px;
		font-size: 13px;
		line-height: 1.4;
		background: linear-gradient(90deg, rgb(232 184 74 / 0.14), rgb(232 184 74 / 0.03));
		box-shadow: inset 2px 0 0 var(--mx-gold, #e8b84a);
	}
	.mh-guide-win b {
		color: var(--mx-gold, #e8b84a);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-size: 11px;
		margin-right: 4px;
	}
	.mh-guide-sub {
		margin-top: 4px;
		font: 800 12px Bahnschrift, sans-serif;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--mx-dim);
	}
	.mh-guide .mh-binds {
		margin-top: 0;
	}
	/* the guide column is narrower than the full settings: smaller key boxes so the names get room */
	.mh-guide .mh-bind {
		grid-template-columns: minmax(0, 1fr) 84px 84px;
	}
	.mh-guide-all {
		justify-self: start;
		min-height: 44px;
	}
	/* a phone on its side: a narrower left column so the guide gets room */
	@media (max-width: 959px) and (min-width: 760px), (max-height: 520px) and (min-width: 600px) {
		.mh-pop.pause.guided {
			grid-template-columns: minmax(0, 250px) minmax(0, 1fr);
			width: 100%;
		}
		.mh-guide {
			max-height: calc(100vh - 60px);
		}
	}
	@media (max-width: 759px) and (min-height: 521px), (max-width: 599px) {
		.mh-pop.pause.guided {
			grid-template-columns: minmax(0, 1fr);
			width: min(100%, 520px);
		}
		.mh-guide {
			max-height: none;
		}
	}
	/* the small Esc menu (HQ / results): lighter dim than the pause, a narrow card */
	.mh-esc-cover {
		z-index: 30;
		background:
			radial-gradient(55% 60% at 50% 48%, rgb(10 6 3 / 0.15), rgb(5 4 3 / 0.7)),
			rgb(5 6 6 / 0.3);
		animation: mh-esc-dim 0.18s ease-out both;
	}
	@keyframes mh-esc-dim {
		from {
			opacity: 0;
		}
	}
	.mh-esc {
		width: min(100%, 320px);
		gap: 4px;
	}
	/* in the HQ: the menu's buttons on the left, the HQ's how-to card on the right (like the level's pause card) */
	.mh-pop.mh-esc.guided {
		width: min(100%, 860px);
		display: grid;
		grid-template-columns: minmax(0, 300px) minmax(0, 1fr);
		align-items: start;
		gap: clamp(14px, 2.4vw, 26px);
	}
	.mh-esc-main {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 4px;
		align-self: center;
	}
	@media (max-width: 759px) and (min-height: 521px), (max-width: 599px) {
		.mh-pop.mh-esc.guided {
			grid-template-columns: minmax(0, 1fr);
			width: min(100%, 520px);
		}
	}
	.mh-esc .mh-btn {
		min-height: 48px;
		justify-content: center;
	}
	.mh-esc-out {
		margin-top: 6px;
	}
	.mh-esc-hint {
		margin-top: 8px;
		opacity: 0.7;
	}
	@keyframes mh-pop-in {
		from {
			opacity: 0;
			transform: scale(0.94);
		}
	}
	.mh-col {
		display: grid;
		gap: 9px;
		width: 100%;
		margin-top: 6px;
	}
	.mh-moved {
		align-items: center;
		flex-wrap: wrap;
		margin-top: 10px;
	}
	.mh-moved .mh-note {
		margin: 0;
	}
	.mh-row.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.mh-pop .mh-row {
		width: 100%;
	}
	.mh-pop > .mh-row:last-child {
		margin-top: 6px;
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-pop {
			animation: none;
		}
	}
	
	
	/* no held props on the emblems in the game, only the weapon (the user, 2026-11-22): Phillestar's burger
	   and its steam, Drängen's beer, Ingman's raised arms with the dumbbell. Things in the mouth stay. */
	.mh :global(.pe-burger),
	.mh :global(.pe-steam),
	.mh :global(.la-beer),
	.mh :global(.ig-lift) {
		display: none;
	}
	.mh-intro {
		max-width: 560px;
		font-size: 13px;
		line-height: 1.45;
		color: rgba(236, 228, 208, 0.85);
	}
	.mh-cover-t {
		font-family: var(--mx-font);
		font-size: clamp(24px, 4vw, 42px);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow:
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 22px rgb(255 120 24 / 0.2);
	}
	.mh-cover-t.red {
		color: #ff4a2a;
		text-shadow:
			0 3px 0 rgb(0 0 0 / 0.55),
			0 0 20px rgba(255, 58, 20, 0.5);
	}
	.mh-cover-s {
		font-size: 13px;
		opacity: 0.8;
	}
	.mh-newbest {
		color: #e8b84a;
		font-weight: 800;
	}
	/* result numbers: small tiles */
	.mh-stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
		gap: 7px;
		width: 100%;
		margin: 6px 0 2px;
	}
	.mh-stats > div {
		padding: 8px 6px 7px;
		border-radius: var(--mx-r-sm);
		border: 1px solid var(--mx-line);
		background: var(--mx-well);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.35);
	}
	.mh-stats dt {
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--mx-faint);
	}
	.mh-stats dd {
		margin-top: 1px;
		font-size: 19px;
		font-weight: 900;
	}
	.mh-row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		justify-content: center;
	}

	/* setup boxes under the stage */
	.mh-setup {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		margin-top: 12px;
	}
	@media (min-width: 900px) {
		.mh-setup {
			grid-template-columns: 1.1fr 1.3fr 1fr;
		}
	}
	/* a section box inside a panel */
	.mh-box {
		min-width: 0;
		margin-top: 14px;
		padding: 14px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	/* a section heading: small caps in the room colour with a fading rule after it */
	.mh-h3 {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 12px;
		font-weight: 900;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--mx-acc);
		margin-bottom: 10px;
	}
	.mh-h3::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, color-mix(in srgb, var(--mx-acc) 45%, transparent), transparent);
	}
	/* a card you can pick (gun): raised, lifts on hover, glows in the room colour when picked */
	.mh-gunpick {
		position: relative;
		border-radius: 6px;
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 6px 14px -8px rgb(0 0 0 / 0.8);
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			border-color 0.14s,
			background 0.14s,
			box-shadow 0.14s;
	}
	.mh-gunpick:hover {
		transform: translateY(-2px);
		border-color: var(--mx-line-hi);
		background: var(--mx-card-hover);
	}
	.mh-gunpick[aria-checked='true'] {
		border-color: var(--mx-acc);
		background:
			radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--mx-acc) 24%, transparent), transparent 75%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--mx-acc) 40%, transparent),
			0 0 18px -2px color-mix(in srgb, var(--mx-acc) 45%, transparent),
			0 6px 14px -8px rgb(0 0 0 / 0.8);
	}
	.mh-guns {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(124px, 1fr));
		gap: 14px 8px;
		max-height: 320px;
		overflow-y: auto;
		padding: 12px 4px 6px;
		border-radius: var(--mx-r);
		background: var(--mx-well);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.45);
	}
	.mh-gunpick {
		display: grid;
		justify-items: center;
		gap: 3px;
		min-height: 44px;
		padding: 10px 6px 8px;
	}
	.mh-gunpick :global(.weapon-icon) {
		width: 76px;
		height: 29px;
		filter: drop-shadow(0 3px 3px rgb(0 0 0 / 0.6));
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-gunpick {
			transition: none;
		}
		.mh-gunpick:hover {
			transform: none;
		}
	}
	.mh-gn {
		font-size: 11.5px;
		font-weight: 700;
	}
	.mh-gc {
		font-size: 10px;
		opacity: 0.75;
	}
	.mh-gc[data-camo='gold'] {
		color: #f2cc66;
		opacity: 1;
	}
	.mh-gc[data-camo='platinum'] {
		color: #dfe5ea;
		opacity: 1;
	}
	.mh-gc[data-camo='harmonicBreak'] {
		color: #ff5a5a;
		opacity: 1;
	}
	.mh-gc[data-camo='divergence'],
	.mh-gc[data-camo='mercurialDrift'],
	.mh-gc[data-camo='polyatomicReforged'],
	.mh-gc[data-camo='orionReforged'] {
		color: #c9a0ff;
		opacity: 1;
	}
	.mh-cover-t.sim {
		color: #bfe6e6;
		text-shadow: 0 0 14px rgba(90, 190, 200, 0.7);
	}
	.mh-note {
		margin-top: 8px;
		font-size: 12px;
		line-height: 1.5;
		color: var(--mx-dim);
	}
	.mh-keys {
		display: grid;
		gap: 4px;
	}
	.mh-keys div {
		display: flex;
		gap: 8px;
		align-items: baseline;
		font-size: 12px;
	}
	.mh-keys dt {
		min-width: 108px;
	}
	/* a little keycap */
	kbd {
		display: inline-block;
		min-width: 1.9em;
		padding: 1px 7px 2px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.16);
		border-bottom-color: rgb(0 0 0 / 0.6);
		background: linear-gradient(180deg, #4a4c3a, #2c2d23);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 2px 0 #070807;
		color: #f0f6ea;
		text-align: center;
		font: 800 11px/1.5 'Bahnschrift', 'Segoe UI', sans-serif;
		letter-spacing: 0.02em;
	}

	@media (max-width: 639px) {
		.mh {
			padding: 8px;
		}
		.mh-radar {
			top: var(--mh-radar-top, 4px);
			left: 6px;
			width: 56px;
			height: 56px;
		}
		/* phones: a 2 × 2 cross on the left, a column on the right, so they fit a 330 px wide game */
		.mh-pad:first-child {
			display: grid;
			grid-template-columns: 44px 44px;
			gap: 4px;
		}
		.mh-pad:last-child {
			gap: 4px;
		}
		.mh-touch {
			align-items: flex-end;
			padding: 4px;
		}
		.mh-intro {
			display: none;
		}
		.mh-stats {
			gap: 2px 10px;
		}
		.mh-stats dd {
			font-size: 14px;
		}
		.mh-cover {
			gap: 4px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-hp i,
		.mh-holk i {
			transition: none;
		}
	}

	/* ---------- settings (2026-11-24) ---------- */
	.mh-setwrap {
		max-width: 1100px;
		margin: 10px auto 0;
	}
	/* the two halves of the settings: a sunken track, the picked one a raised pill */
	.mh-settabs {
		display: flex;
		gap: 4px;
		width: min(100%, 460px);
		margin: 0 auto 12px;
		padding: 4px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow:
			inset 0 2px 6px rgb(0 0 0 / 0.55),
			0 1px 0 rgb(255 255 255 / 0.05);
	}
	.mh-settabs button {
		flex: 1 1 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 46px;
		padding: 0 14px;
		border-radius: 6px;
		color: var(--mx-dim);
		font: 800 14px Bahnschrift, sans-serif;
		letter-spacing: 0.02em;
		background: transparent;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s,
			box-shadow 0.15s;
	}
	.mh-settabs svg {
		width: 18px;
		height: 18px;
		fill: currentColor;
	}
	.mh-settabs button.brawl svg {
		fill: none;
	}
	.mh-settabs button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.mh-settabs button:active {
		transform: translateY(1px);
	}
	.mh-settabs button.on {
		color: #1a0a02;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 16px -2px rgb(255 140 40 / 0.5);
	}
	.mh-settabs button.brawl.on {
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
		background: linear-gradient(180deg, #e0707e, #c84a5e 55%, #8a2232);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 16px -2px rgb(200 74 94 / 0.5);
	}
	.mh-settabs button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 1px;
	}
	.mh-set-brawl {
		width: min(100%, 620px);
		margin: 0 auto;
		padding: 14px 16px 16px;
		text-align: left;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.mh-set-game {
		width: 100%;
	}
	.mh-set-game[hidden],
	.mh-set-brawl[hidden] {
		display: none;
	}
	.mh-set-brawl > .mh-h3 {
		margin-top: 0;
	}
	.mh-set {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 12px;
		text-align: left;
	}
	@media (min-width: 820px) {
		.mh-set {
			grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
		}
	}
	.mh-set-keys,
	.mh-set-opts {
		min-width: 0;
		padding: 14px 16px 16px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		--mx-tog: var(--mx-orange);
	}
	.mh-set-opts > .mh-h3:not(:first-child) {
		margin-top: 16px;
	}
	.mh-set-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.mh-set-head .mh-h3 {
		margin: 0;
	}
	.mh-binds {
		display: grid;
		gap: 2px;
		margin-top: 10px;
		padding: 4px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.4);
	}
	.mh-bind {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 118px 118px;
		gap: 8px;
		align-items: center;
		padding: 3px 4px 3px 10px;
		border-radius: 6px;
		font-size: 13px;
	}
	.mh-bind:nth-child(odd) {
		background: rgb(255 255 255 / 0.025);
	}
	.mh-bind:hover {
		background: rgb(255 255 255 / 0.05);
	}
	.mh-bind.locked {
		grid-template-columns: minmax(0, 1fr) auto;
		min-height: 44px;
		padding-right: 14px;
		color: var(--mx-dim);
	}
	.mh-bind-name {
		min-width: 0;
		line-height: 1.3;
	}
	.mh-keycell {
		position: relative;
		display: flex;
	}
	/* the key boxes are keycaps: raised, a dark lip under them, pressed in while waiting for a key */
	.mh-keybtn {
		flex: 1;
		min-height: 44px;
		padding: 0 24px 3px 8px;
		border-radius: 6px;
		border: 1px solid rgb(255 255 255 / 0.15);
		border-bottom-color: rgb(0 0 0 / 0.6);
		background: linear-gradient(180deg, #4a4c3a 0%, #34352a 60%, #26271f 100%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.13),
			inset 0 -3px 0 rgb(0 0 0 / 0.35),
			0 2px 0 #060706;
		color: #fff;
		font: 800 13px/1 'Bahnschrift', 'Segoe UI', sans-serif;
		letter-spacing: 0.03em;
		cursor: pointer;
		transition:
			transform 0.1s,
			box-shadow 0.1s,
			border-color 0.15s;
	}
	.mh-keybtn.empty {
		padding-right: 8px;
		border-style: dashed;
		border-color: rgb(255 255 255 / 0.14);
		background: rgb(0 0 0 / 0.2);
		box-shadow: none;
		color: rgb(255 255 255 / 0.3);
	}
	.mh-keybtn:hover {
		border-color: color-mix(in srgb, var(--mx-orange) 70%, white);
	}
	.mh-keybtn:active {
		transform: translateY(2px);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08);
	}
	.mh-keybtn.wait {
		padding-right: 8px;
		border-color: var(--mx-gold);
		background: linear-gradient(180deg, rgb(232 184 74 / 0.28), rgb(232 184 74 / 0.12));
		box-shadow:
			inset 0 2px 4px rgb(0 0 0 / 0.4),
			0 0 14px rgb(232 184 74 / 0.35);
		transform: translateY(2px);
		color: var(--mx-gold);
		animation: mh-blink 1s ease-in-out infinite;
	}
	@keyframes mh-blink {
		50% {
			box-shadow:
				inset 0 2px 4px rgb(0 0 0 / 0.4),
				0 0 4px rgb(232 184 74 / 0.1);
		}
	}
	.mh-keyx {
		position: absolute;
		right: 2px;
		top: 50%;
		width: 22px;
		height: 22px;
		margin-top: -12px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: rgb(255 255 255 / 0.45);
		font-size: 15px;
		line-height: 1;
		cursor: pointer;
	}
	/* the × is small to look at, but the tap area reaches the whole height of the key box */
	.mh-keyx::before {
		content: '';
		position: absolute;
		inset: -11px -2px;
	}
	.mh-keyx:hover {
		color: #fff;
		background: rgb(255 74 61 / 0.75);
	}
	.mh-fixed {
		padding: 4px 10px;
		border-radius: 8px;
		background: rgb(0 0 0 / 0.3);
		font: 700 12px/1.4 'Bahnschrift', 'Segoe UI', sans-serif;
	}
	.mh-range {
		display: grid;
		gap: 2px;
		font-size: 13px;
		margin-bottom: 4px;
	}
	.mh-range > span {
		display: flex;
		justify-content: space-between;
	}
	.mh-range b {
		color: var(--mx-orange);
	}
	.mh-range input {
		width: 100%;
		min-height: 32px;
	}
	/* a toggle row: the words left, the switch right */
	.mh-check {
		display: flex;
		align-items: center;
		flex-direction: row-reverse;
		justify-content: space-between;
		gap: 14px;
		min-height: 48px;
		padding: 4px 0;
		border-top: 1px solid rgb(255 255 255 / 0.05);
		font-size: 13px;
		cursor: pointer;
	}
	.mh-check span {
		flex: 1;
		line-height: 1.3;
	}
	.mh-speed {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin: 4px 0 6px;
		padding-top: 6px;
		border-top: 1px solid rgb(255 255 255 / 0.05);
		font-size: 13px;
	}
	.mh-speed-l small {
		display: block;
		font-size: 11px;
		color: var(--mx-faint);
	}
	/* a segmented choice: a sunken track, the picked one a raised pill */
	.mh-speed-b {
		display: flex;
		gap: 3px;
		padding: 3px;
		border-radius: 6px;
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.5);
	}
	.mh-speed-b button {
		min-width: 64px;
		min-height: 40px;
		padding: 0 14px;
		border-radius: 6px;
		font-size: 13px;
		font-weight: 800;
		color: var(--mx-dim);
		background: transparent;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}
	.mh-speed-b button:hover {
		color: #fff;
		background: rgb(255 255 255 / 0.05);
	}
	.mh-speed-b button.on {
		color: #1a0a02;
		background: linear-gradient(180deg, #eab060, #e2a24c 45%, #a85f1e);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.5),
			0 0 14px -2px rgb(255 140 40 / 0.5);
	}
	.mh-check small {
		display: block;
		font-size: 11px;
		color: var(--mx-faint);
	}
	.mh-cover.settings {
		justify-content: flex-start;
		overflow-y: auto;
		background: rgba(5, 7, 5, 0.92);
	}
	.mh-pause-set {
		display: grid;
		gap: 10px;
		justify-items: center;
		width: min(100%, 900px);
		margin: auto;
	}
	/* phones: the menu stage (operator + level + Play) needs more height than a 16:9 strip */
	@media (max-width: 639px) {
		.mh:not(.immersive) .mh-stage {
			aspect-ratio: 9 / 10;
		}
	}
	@media (max-width: 519px) {
		.mh-bind {
			grid-template-columns: minmax(0, 1fr) 84px 84px;
			font-size: 12px;
		}
	}

	/* ---------- Abscars Madness (2026-11-23): full screen game, levels, skill tree ---------- */
	.mh {
		min-height: 100%;
		border-radius: 0;
		border: 0;
		position: relative;
	}
	/* the base / menu grows with the screen (user asked 2026-11-29: in full screen it was a small box in the middle):
	   as wide as fits a 16:9 picture under the header, never smaller than before */
	.mh-head {
		max-width: max(1100px, calc((100dvh - 110px) * 16 / 9));
		margin-inline: auto;
	}
	.mh-close {
		min-height: 44px;
		padding: 0 16px;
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
		margin-left: auto;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s;
	}
	.mh-save {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 44px;
		padding: 0 14px;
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
		margin-left: auto;
		margin-right: 8px;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s,
			transform 0.08s;
	}
	.mh-save:hover,
	.mh-save:focus-visible,
	.mh-close:hover {
		filter: brightness(1.14);
		box-shadow:
			0 0 0 1.5px rgb(255 196 60 / 0.95),
			0 0 18px rgb(255 120 24 / 0.55),
			inset 0 1px 0 rgb(255 255 255 / 0.15),
			0 6px 14px -4px rgb(0 0 0 / 0.65);
	}
	.mh-close:active {
		transform: translateY(2px);
	}
	.mh-save:active {
		transform: translateY(2px);
	}
	.mh-save + .mh-close {
		margin-left: 0;
	}
	.mh-save-last {
		margin: -2px 0 2px;
		text-align: center;
		font-size: 11px;
		color: rgb(236 228 208 / 0.55);
	}
	/* the little "saved" note: bottom right, over everything, also while playing */
	.mh-saved {
		position: fixed;
		right: 16px;
		bottom: 16px;
		z-index: 60;
		margin: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		max-width: calc(100vw - 32px);
		padding: 9px 16px 9px 12px;
		border-radius: 3px;
		border: 0;
		background: linear-gradient(180deg, rgb(48 47 38 / 0.96), rgb(20 20 16 / 0.96));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 0 14px -4px rgb(255 120 24 / 0.4),
			inset 0 1px 0 rgb(255 236 204 / 0.12),
			0 10px 24px -8px rgb(0 0 0 / 0.85);
		color: #ece4d0;
		font-family: var(--mx-font, Bahnschrift, sans-serif);
		font-weight: 700;
		font-size: 12px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		pointer-events: none;
		animation: mh-saved 2.2s ease-out both;
	}
	.mh-saved.long {
		animation-duration: 4.2s;
	}
	.mh-saved.fail {
		border-color: rgb(255 140 90 / 0.7);
		background: linear-gradient(180deg, rgb(60 24 12 / 0.96), rgb(26 10 6 / 0.96));
		color: #ffe2d4;
		animation-duration: 4.2s;
	}
	.mh-saved svg {
		color: #e8b84a;
		flex: none;
	}
	.mh-saved.fail svg {
		color: #ff9a6a;
	}
	@keyframes mh-saved {
		0% {
			opacity: 0;
			transform: translateY(8px);
		}
		10%,
		80% {
			opacity: 1;
			transform: none;
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-saved {
			animation: none;
		}
	}

	.mh-shell {
		max-width: max(1100px, calc((100dvh - 110px) * 16 / 9));
		margin-inline: auto;
	}
	/* while playing: only the game, as big as the screen allows */
	.mh.immersive {
		padding: 0;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #000;
	}
	.mh.immersive .mh-head {
		display: none;
	}
	.mh.immersive .mh-shell {
		max-width: none;
		width: min(100%, calc(100dvh * 16 / 9));
	}
	.mh.immersive .mh-stage {
		border-radius: 0;
	}
	dd.cash {
		color: #e8b84a;
		font-weight: 700;
	}
	.mh-hint {
		position: absolute;
		left: 50%;
		bottom: 14%;
		transform: translateX(-50%);
		max-width: min(90%, 520px);
		padding: 7px 14px;
		border-radius: 3px;
		background: linear-gradient(180deg, rgb(28 27 22 / 0.88), rgb(10 10 8 / 0.88));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.45),
			0 0 14px -4px rgb(255 120 24 / 0.35),
			inset 0 1px 0 rgb(255 236 204 / 0.08);
		color: #ece4d0;
		font-family: var(--mx-font);
		font-size: 13px;
		letter-spacing: 0.03em;
		text-align: center;
		pointer-events: none;
	}
	/* a gadget readout is showing (canvas, bottom middle, with the crate labels and pickups around the player's feet): the
	   hint moves up under the top film bar instead (QA #9). Touch screens put the hint near the top anyway (pointer: coarse) */
	@media not (pointer: coarse) {
		.mh-hint.lift {
			bottom: auto;
			top: calc(var(--bar) + 12px);
		}
	}
	/* ---------- Boot Camp (tutorial.ts, 2026-12-01): the step card under the top film bar ---------- */
	.mh-tut {
		position: absolute;
		left: 50%;
		top: calc(var(--bar) + 10px);
		z-index: 3;
		transform: translateX(-50%);
		width: min(92%, 460px);
		overflow: hidden;
		padding: 10px 14px 12px;
		border-radius: 10px;
		background:
			radial-gradient(90% 120% at 0% 0%, rgb(255 150 60 / 0.16), transparent 60%),
			linear-gradient(90deg, transparent 60%, rgb(29 58 66 / 0.28)),
			linear-gradient(180deg, rgb(36 31 24 / 0.94), rgb(12 11 9 / 0.94));
		box-shadow:
			0 0 0 1px rgb(255 196 60 / 0.55),
			0 0 18px -6px rgb(255 120 24 / 0.45),
			0 14px 26px -14px rgb(0 0 0 / 0.9),
			inset 0 1px 0 rgb(255 236 204 / 0.1);
		color: #ece4d0;
		pointer-events: none;
		transition:
			box-shadow 0.25s,
			transform 0.25s;
		animation: mh-tut-in 0.32s cubic-bezier(0.2, 0.9, 0.3, 1.2);
	}
	.mh-tut.done {
		box-shadow:
			0 0 0 1.5px rgb(190 230 120 / 0.85),
			0 0 26px -4px rgb(170 230 90 / 0.55),
			0 14px 26px -14px rgb(0 0 0 / 0.9),
			inset 0 1px 0 rgb(240 255 220 / 0.14);
		transform: translateX(-50%) scale(1.03);
	}
	@keyframes mh-tut-in {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(-8px) scale(0.96);
		}
	}
	.mh-tut-top {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.mh-tut-n {
		flex: none;
		padding: 2px 8px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 60%) #7fb0b4;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			0 1px 2px rgb(0 0 0 / 0.6);
		color: #0f1716;
		font-size: 10.5px;
		font-weight: 900;
		letter-spacing: 0.06em;
	}
	.mh-tut-t {
		flex: 1;
		min-width: 0;
		font-family: var(--mx-font);
		font-size: clamp(16px, 2.4cqw, 22px);
		font-weight: 700;
		letter-spacing: 0.07em;
		line-height: 1.1;
		text-transform: uppercase;
		background: linear-gradient(180deg, #fff3cf 15%, #ffc04a 60%, #ff7a26 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 2px 0 rgb(0 0 0 / 0.55));
	}
	.mh-tut-ok {
		flex: none;
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #e6ffb8, #8cc63a 60%, #4c7a1a);
		box-shadow:
			0 0 14px rgb(170 230 90 / 0.7),
			inset 0 -2px 3px rgb(0 0 0 / 0.35);
		color: #14220a;
		font-size: 14px;
		font-weight: 900;
		animation: mh-tut-pop 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.6);
	}
	@keyframes mh-tut-pop {
		from {
			transform: scale(0.2);
		}
	}
	.mh-tut-x {
		margin: 6px 0 8px;
		font-size: 13px;
		line-height: 1.4;
		opacity: 0.92;
	}
	.mh-tut-keys {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.mh-tut-keys kbd {
		font-size: 12px;
		padding: 2px 9px 3px;
	}
	.mh-tut-skip {
		margin-left: auto;
		min-height: 32px;
		padding: 4px 12px;
		border: 0;
		border-radius: 999px;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.1), rgb(255 255 255 / 0.03));
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.14),
			0 2px 4px rgb(0 0 0 / 0.45);
		color: #d8d0bc;
		font: 700 11px/1 var(--mx-font);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
		pointer-events: auto;
		transition:
			background 0.15s,
			transform 0.1s;
	}
	.mh-tut-skip:hover {
		background: linear-gradient(180deg, rgb(255 196 60 / 0.25), rgb(255 120 24 / 0.1));
		color: #fff2d8;
	}
	.mh-tut-skip:active {
		transform: translateY(1px);
	}
	.mh-tut.touch .mh-tut-skip {
		min-height: 44px;
		min-width: 64px;
	}
	.mh-tut-bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3px;
		background: rgb(255 255 255 / 0.06);
	}
	.mh-tut-bar i {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, #ff7a26, #ffc04a 70%, #fff3cf);
		box-shadow: 0 0 8px rgb(255 160 50 / 0.7);
		transition: width 0.4s ease;
	}
	@media (max-width: 639px) {
		.mh-tut {
			padding: 8px 11px 10px;
		}
		.mh-tut-x {
			margin: 4px 0 6px;
			font-size: 11.5px;
		}
		.mh-tut-keys kbd {
			font-size: 11px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-tut,
		.mh-tut-ok {
			animation: none;
		}
	}
	/* the War room: a nudge under the briefing for someone brand new */
	.mh-tut-nudge {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 10px 16px;
		margin: -6px 0 16px;
		padding: 12px 16px;
		border-radius: var(--mx-r);
		background:
			radial-gradient(80% 160% at 100% 0%, rgb(127 176 180 / 0.18), transparent 60%),
			linear-gradient(180deg, #1d2422, #101413);
		box-shadow:
			inset 0 1px 0 rgb(200 240 240 / 0.1),
			0 0 0 1px rgb(127 176 180 / 0.5),
			0 10px 20px -12px rgb(0 0 0 / 0.9);
	}
	.mh-tut-nudge p {
		margin: 0;
		flex: 1 1 240px;
		font-size: 13px;
		line-height: 1.45;
	}
	.mh-tut-nudge b {
		margin-right: 4px;
		color: #bfe3e6;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.mh-respawn {
		position: absolute;
		inset: 40% 0 auto;
		text-align: center;
		font-family: var(--mx-font);
		font-size: clamp(18px, 4vw, 34px);
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #ff5a2a;
		text-shadow: 0 0 18px rgba(255, 58, 20, 0.6), 0 2px 0 #000;
		pointer-events: none;
	}
	.mh-cover-k {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		color: #d8d2c4;
	}
	.mh-cover-t.lime {
		background: linear-gradient(180deg, #fff0a0 10%, #ffb43a 52%, #ff4418 95%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 0 12px rgb(255 90 26 / 0.45)) drop-shadow(0 3px 0 rgb(0 0 0 / 0.5));
	}
	.mh-stats dd.ok {
		color: var(--mh-lime);
	}
	.mh-stats small {
		color: #e8b84a;
	}
	
	
	
	
	
	
	.mh-pill {
		min-width: 20px;
		padding: 1px 6px;
		border-radius: 99px;
		background: #e8b84a;
		color: #2a1600;
		font-size: 11px;
	}
	/* ---------- mission select step 1: chapter cards in a strip you flip through (2026-12-02) ---------- */
	.mh-chsel {
		position: relative;
		max-width: 1100px;
		margin: 12px auto 0;
	}
	.mh-chs-track {
		display: flex;
		gap: 16px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		padding: 10px max(8px, calc(50% - 130px)) 18px;
		scrollbar-width: none;
	}
	.mh-chs-track::-webkit-scrollbar {
		display: none;
	}
	.mh-chcard {
		position: relative;
		flex: 0 0 auto;
		width: min(260px, 70vw);
		aspect-ratio: 2 / 3;
		scroll-snap-align: center;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 2px;
		padding: 16px 16px 18px;
		text-align: left;
		color: #f4ecd8;
		border-radius: 10px;
		border: 0;
		background: #1b2022;
		box-shadow: 0 18px 30px -14px rgb(0 0 0 / 0.9);
		cursor: pointer;
		transform: scale(0.92);
		opacity: 0.72;
		transition:
			transform 0.22s,
			opacity 0.22s,
			box-shadow 0.22s;
	}
	.mh-chcard.here,
	.mh-chcard:hover,
	.mh-chcard:focus-visible {
		transform: scale(1);
		opacity: 1;
		box-shadow:
			0 22px 36px -14px rgb(0 0 0 / 0.95),
			0 0 28px -8px rgb(255 160 70 / 0.55);
	}
	.mh-chcard.locked .mh-chc-pic {
		filter: grayscale(0.7) brightness(0.62);
	}
	.mh-chc-pic {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 0.4s;
	}
	.mh-chcard.here .mh-chc-pic {
		transform: scale(1.04);
	}
	/* the GPT-painted bronze frame over the card (ritningar/till-designer/31-ui-kit), lit up on the middle one */
	.mh-chcard::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 2;
		border-image: var(--ui-card) 70 / 24px / 0 stretch;
		pointer-events: none;
	}
	.mh-chcard.here::after,
	.mh-chcard:hover::after {
		border-image: var(--ui-card-on) 80 / 30px / 0 stretch;
	}
	.mh-chc-shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, transparent 38%, rgb(8 10 11 / 0.55) 62%, rgb(8 10 11 / 0.94));
	}
	.mh-chc-k,
	.mh-chc-t,
	.mh-chc-s,
	.mh-chc-bar {
		position: relative;
	}
	.mh-chc-k {
		margin: 0;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: #ffb06a;
	}
	.mh-chc-t {
		font-size: 24px;
		font-weight: 900;
		line-height: 1.02;
		text-transform: uppercase;
		text-shadow: 0 2px 10px rgb(0 0 0 / 0.8);
	}
	.mh-chc-s {
		font-size: 12px;
		opacity: 0.85;
	}
	.mh-chc-bar {
		height: 5px;
		margin-top: 8px;
		border-radius: 99px;
		background: rgb(255 255 255 / 0.14);
		overflow: hidden;
	}
	.mh-chc-bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #ff8a1a, #ffd85a);
	}
	.mh-chc-lock {
		position: absolute;
		top: 18px;
		right: 18px;
		z-index: 3;
		width: 34px;
		height: 34px;
		object-fit: contain;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.7));
	}
	.mh-chs-arrow {
		position: absolute;
		top: 50%;
		z-index: 2;
		width: 48px;
		height: 48px;
		margin-top: -32px;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		transition: transform 0.15s;
	}
	.mh-chs-arrow img {
		width: 44px;
		height: 44px;
		object-fit: contain;
		filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.75));
	}
	.mh-chs-arrow:hover {
		transform: scale(1.08);
	}
	.mh-chs-arrow.prev {
		left: 4px;
	}
	.mh-chs-arrow.next {
		right: 4px;
	}
	.mh-chs-dots {
		display: flex;
		justify-content: center;
		gap: 7px;
	}
	.mh-chs-dots i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.22);
		transition: background 0.2s, transform 0.2s;
	}
	.mh-chs-go {
		display: flex;
		justify-content: center;
		margin-top: 14px;
	}
	.mh-chs-go b {
		margin-left: 4px;
	}
	.mh-chs-dots i.on {
		background: #ffb06a;
		transform: scale(1.3);
	}
	/* ---------- step 2: the chapter's banner (its cover, cropped wide) ---------- */
	.mh-chhead {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 14px;
		max-width: 1100px;
		min-height: 150px;
		margin: 12px auto 0;
		padding: 14px 16px;
		border-radius: 14px;
		overflow: hidden;
		background:
			linear-gradient(90deg, rgb(8 10 11 / 0.92), rgb(8 10 11 / 0.55) 55%, rgb(8 10 11 / 0.2)),
			var(--cover, none) center 35% / cover,
			#1b2022;
		border: 1px solid rgb(255 220 160 / 0.16);
	}
	.mh-chh-back {
		position: absolute;
		top: 12px;
		left: 12px;
	}
	.mh-chh-txt {
		max-width: 640px;
		padding-top: 44px;
	}
	.mh-chh-txt h3 {
		margin: 0;
		font-size: 28px;
		font-weight: 900;
		text-transform: uppercase;
		color: #f4ecd8;
	}
	.mh-chh-txt p:last-child {
		margin: 4px 0 0;
		font-size: 13px;
		opacity: 0.8;
	}
	/* a level card with its small picture on top */
	.mh-levels.pics {
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 12px;
	}
	.mh-levels.pics .mh-level {
		padding-top: 0;
	}
	/* the painted bronze frame round each level card (lit when it's the picked one) */
	.mh-levels.pics .mh-level {
		border: 0;
		overflow: visible;
	}
	.mh-levels.pics .mh-level::after {
		content: '';
		position: absolute;
		inset: -4px;
		z-index: 2;
		border-image: var(--ui-card) 70 / 20px / 0 stretch;
		pointer-events: none;
	}
	.mh-levels.pics .mh-level[aria-pressed='true']::after {
		inset: -8px;
		border-image: var(--ui-card-on) 80 / 26px / 0 stretch;
	}
	.mh-levels.pics .mh-lv-pic {
		border-radius: 8px 8px 0 0;
	}
	.mh-lv-pic {
		grid-column: 1 / -1;
		display: block;
		aspect-ratio: 3 / 2;
		margin: 0 -12px 6px;
		background: color-mix(in srgb, var(--lv) 22%, #111);
		overflow: hidden;
	}
	.mh-lv-pic img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 0.3s;
	}
	.mh-level:not(:disabled):hover .mh-lv-pic img {
		transform: scale(1.06);
	}
	.mh-level:disabled .mh-lv-pic img {
		filter: grayscale(0.75) brightness(0.62);
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-chcard,
		.mh-chc-pic,
		.mh-lv-pic img {
			transition: none;
		}
	}
	.mh-levels {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 8px;
		max-width: 1100px;
		margin: 10px auto 0;
	}
	/* a mission card: the level's colour glows in from the top left, the number sits in a round badge */
	/* Dagens snedtändning: today's twisted speedrun, a card in the level-card skin with a hot strip */
	.mh-twist {
		position: relative;
		overflow: hidden;
		display: grid;
		gap: 2px;
		width: 100%;
		min-height: 44px;
		margin-bottom: 10px;
		padding: 12px 14px 11px;
		text-align: left;
		border-radius: var(--mx-r);
		border: 1px solid color-mix(in srgb, #ff9a3c 45%, var(--mx-line));
		background:
			radial-gradient(120% 90% at 0% 0%, rgb(255 140 50 / 0.22), transparent 62%),
			var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 8px 16px -10px rgb(0 0 0 / 0.85);
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			box-shadow 0.14s;
	}
	.mh-twist::before {
		content: '';
		position: absolute;
		inset: 0 0 auto;
		height: 3px;
		background: linear-gradient(90deg, #ffb347, #ff6a2a 45%, transparent);
	}
	.mh-twist:hover {
		transform: translateY(-2px);
		box-shadow: var(--mx-hi), 0 0 0 1px rgb(255 150 60 / 0.4), 0 12px 22px -10px rgb(0 0 0 / 0.9);
	}
	.mh-twist:active {
		transform: translateY(0);
	}
	.mh-twist-k {
		font-size: 0.72rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #ffb347;
	}
	.mh-twist-t b {
		color: #ffd9a8;
	}
	.mh-twist-s {
		font-size: 0.8rem;
		opacity: 0.75;
	}
	.mh-level {
		--lv: #8a9a84;
		position: relative;
		overflow: hidden;
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 3px 10px;
		min-height: 44px;
		padding: 12px 12px 11px;
		text-align: left;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background:
			radial-gradient(130% 80% at 0% 0%, color-mix(in srgb, var(--lv) 20%, transparent), transparent 60%),
			var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5), 0 8px 16px -10px rgb(0 0 0 / 0.85);
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.14s,
			border-color 0.14s,
			box-shadow 0.14s;
	}
	/* the colour strip along the top edge */
	.mh-level::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 3px;
		background: linear-gradient(90deg, var(--lv), color-mix(in srgb, var(--lv) 0%, transparent));
	}
	.mh-level:not(:disabled):hover {
		transform: translateY(-2px);
		border-color: color-mix(in srgb, var(--lv) 55%, transparent);
		box-shadow:
			var(--mx-hi),
			0 1px 0 rgb(0 0 0 / 0.5),
			0 14px 22px -12px rgb(0 0 0 / 0.9),
			0 0 18px -6px color-mix(in srgb, var(--lv) 60%, transparent);
	}
	.mh-level[data-theme-l='office'] {
		--lv: #7aa6c4;
	}
	.mh-level[data-theme-l='diner'] {
		--lv: #ff4a3a;
	}
	.mh-level[data-theme-l='warehouse'] {
		--lv: #e0a24a;
	}
	.mh-level[data-theme-l='tower'] {
		--lv: #4a9aff;
	}
	.mh-level[data-theme-l='depths'] {
		--lv: #5ae63a;
	}
	.mh-level[data-theme-l='factory'] {
		--lv: #ffa23a;
	}
	.mh-level[data-theme-l='docks'] {
		--lv: #3ad6e6;
	}
	.mh-level[data-theme-l='sim'] {
		--lv: #7fc4cc;
	}
	.mh-level[data-theme-l='cave'] {
		--lv: #b07aff;
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-level,
		.mh-level:not(:disabled):hover {
			transition: none;
			transform: none;
		}
	}
	.mh-level[aria-pressed='true'] {
		border-color: var(--mx-acc);
		background:
			radial-gradient(130% 90% at 0% 0%, color-mix(in srgb, var(--mx-acc) 26%, transparent), transparent 65%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px color-mix(in srgb, var(--mx-acc) 45%, transparent),
			0 0 22px -4px color-mix(in srgb, var(--mx-acc) 55%, transparent),
			0 8px 16px -10px rgb(0 0 0 / 0.85);
	}
	.mh-level:disabled {
		cursor: not-allowed;
		background: var(--mx-well);
		box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.35);
	}
	.mh-level:disabled > :not(.mh-lv-lock, .mh-lv-pic) {
		opacity: 0.45;
	}
	.mh-level:disabled::before {
		opacity: 0.35;
	}
	.mh-lv-no {
		grid-row: span 3;
		display: grid;
		place-items: center;
		min-width: 38px;
		height: 38px;
		padding: 0 6px;
		border-radius: 999px;
		border: 1px solid color-mix(in srgb, var(--lv) 50%, transparent);
		background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--lv) 35%, #1a1f18), #0c0f0b 75%);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.12),
			0 2px 6px rgb(0 0 0 / 0.6);
		font-size: 16px;
		font-weight: 900;
		color: #fff;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.7);
		text-align: center;
	}
	.mh-lv-name {
		font-weight: 800;
		font-size: 15px;
		line-height: 1.15;
		padding-right: 20px;
	}
	.mh-lv-hint {
		font-size: 11.5px;
		line-height: 1.35;
		color: var(--mx-dim);
	}
	.mh-lv-stars {
		display: flex;
		gap: 3px;
		align-items: center;
		font-size: 13px;
	}
	.mh-lv-stars i {
		display: inline-grid;
		font-style: normal;
	}
	.mh-lv-stars i img {
		width: 16px;
		height: 16px;
		object-fit: contain;
		filter: grayscale(1) brightness(0.45);
		opacity: 0.55;
	}
	.mh-lv-stars i.on img {
		filter: drop-shadow(0 0 4px rgb(255 200 60 / 0.55));
		opacity: 1;
	}
	.mh .mh-ico {
		width: 1.25em;
		height: 1.25em;
		object-fit: contain;
		vertical-align: -0.28em;
	}
	.mh-lv-stars em {
		font-style: normal;
		font-size: 11px;
		opacity: 0.7;
		margin-left: 6px;
	}
	.mh-lv-pay {
		grid-column: 1 / -1;
		white-space: nowrap;
		display: flex;
		gap: 8px;
		align-items: center;
		margin-top: 5px;
		padding-top: 8px;
		border-top: 1px solid rgb(255 255 255 / 0.06);
		font-size: 11px;
	}
	.mh-lv-pay b {
		padding: 2px 8px;
		border-radius: 999px;
		font-size: 9.5px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #14160e;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.22), transparent 60%) #a7b071;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.4),
			0 1px 2px rgb(0 0 0 / 0.5);
	}
	.mh-lv-pay[data-diff='2'] b {
		background-color: #7fb0b4;
	}
	.mh-lv-pay[data-diff='3'] b {
		background-color: #e2a24c;
	}
	.mh-lv-pay[data-diff='4'] b {
		background-color: #e0702a;
	}
	.mh-lv-pay[data-diff='5'] b {
		background-color: #c8321e;
		color: #fff4e4;
	}
	.mh-lv-pay span {
		opacity: 0.85;
	}
	.mh-burgers {
		margin: 2px 0;
		font-size: 17px;
		font-weight: 800;
		color: #e8b84a;
		text-shadow: 0 0 14px rgba(255, 210, 58, 0.55);
	}
	.mh-luck {
		margin: 2px 0 4px;
		font-size: 14px;
		font-weight: 800;
		color: #f0c45a;
		text-shadow: 0 0 10px rgb(255 140 40 / 0.5);
	}
	.mh-burgers-left {
		margin: 0 0 4px;
		font-size: 12px;
		opacity: 0.75;
	}
	.mh-btn.mh-gamble-btn {
		border-color: #e8b84a;
		color: #e8b84a;
		background: linear-gradient(180deg, #5a1c18, #2a0c0a);
		box-shadow: 0 0 16px rgba(255, 210, 58, 0.3);
	}
	.mh-gambled {
		margin: 0;
		font-size: 14px;
		font-weight: 800;
		color: var(--mh-lime);
	}
	.mh-gambled.lost {
		color: #ff3b2f;
	}
	.mh-lv-lock {
		position: absolute;
		top: 9px;
		right: 9px;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		object-fit: contain;
		filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.7));
	}
	.mh-levels + .mh-note,
	.mh-setup {
		max-width: 1100px;
		margin-inline: auto;
	}
	@media (pointer: coarse) {
		.mh-hint {
			bottom: auto;
			top: 24%;
		}
	}
	/* a phone held upright: the game is a thin strip, so ask to turn it */
	@media (orientation: portrait) and (pointer: coarse) {
		.mh.immersive::before {
			content: '↻ Turn your phone sideways for a bigger game';
			position: absolute;
			top: 16px;
			left: 50%;
			transform: translateX(-50%);
			white-space: nowrap;
			padding: 9px 16px;
			border-radius: 3px;
			background: linear-gradient(180deg, #53563f, #2a2c22);
			box-shadow:
				0 0 0 1.5px rgb(255 196 60 / 0.75),
				0 0 12px rgb(255 120 24 / 0.35),
				inset 0 1px 0 rgb(255 255 255 / 0.12);
			color: #ece4d0;
			font-family: var(--mx-font);
			font-size: 11px;
			font-weight: 700;
			letter-spacing: 0.06em;
			text-transform: uppercase;
		}
	}
	@media (max-width: 639px) {
		
		
		.mh-close span,
		.mh-save span {
			display: none;
		}
		.mh-hint {
			font-size: 11px;
		}
	}
/* ---------- the Armory (gunsmith.ts) ---------- */
	/* the gunsmith banner: the old man hammering a hot AK (GunsmithScene), the cash on top of it */
	.mh-forge {
		position: relative;
		overflow: hidden;
		height: clamp(150px, 22vw, 210px);
		margin-bottom: 14px;
		border-radius: var(--mx-r);
		border: 1px solid rgb(255 140 40 / 0.4);
		box-shadow:
			inset 0 1px 0 rgb(255 200 140 / 0.12),
			0 0 0 1px rgb(0 0 0 / 0.5),
			0 16px 30px -16px rgb(0 0 0 / 0.9),
			0 0 30px -10px rgb(255 110 20 / 0.35);
	}
	.mh-forge-art {
		position: absolute;
		inset: 0;
	}
	.mh-forge-txt {
		position: relative;
		display: grid;
		align-content: center;
		gap: 2px;
		height: 100%;
		max-width: min(62%, 360px);
		padding: 12px 16px;
		background: linear-gradient(90deg, rgba(10, 6, 4, 0.92) 55%, rgba(10, 6, 4, 0));
	}
	.mh-forge-k {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: rgba(255, 220, 170, 0.8);
	}
	.mh-armcash {
		font-size: clamp(26px, 4.4vw, 40px);
		font-weight: 900;
		line-height: 1.05;
		color: #e8b84a;
		text-shadow: 0 0 18px rgba(255, 160, 40, 0.55), 2px 2px 0 #2a1004;
	}
	.mh-forge-help {
		font-size: 12px;
		line-height: 1.35;
		color: rgba(255, 236, 210, 0.85);
	}
	/* phones: the cash above the picture, so the text never covers the gun */
	@media (max-width: 520px) {
		.mh-forge {
			display: flex;
			flex-direction: column;
			height: auto;
		}
		.mh-forge-art {
			position: relative;
			order: 2;
			height: 150px;
		}
		.mh-forge-txt {
			max-width: none;
			padding: 10px 12px;
			background: #0d0805;
		}
		.mh-forge-help {
			font-size: 11px;
		}
	}
	/* numbered steps: 1 pick your gun, 2 its attachments */
	.mh-step {
		display: flex;
		align-items: center;
		gap: 9px;
		margin: 16px 0 8px;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #fff;
	}
	.mh-step span {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		font-size: 14px;
		color: var(--mx-acc-ink);
		background: linear-gradient(180deg, color-mix(in srgb, var(--mx-acc) 60%, white), var(--mx-acc));
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.5),
			0 2px 0 color-mix(in srgb, var(--mx-acc) 40%, black),
			0 0 12px -2px color-mix(in srgb, var(--mx-acc) 60%, transparent);
	}
	.mh-step::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(90deg, rgb(255 255 255 / 0.12), transparent);
	}
	.mh-gunpick {
		position: relative;
	}
	.mh-gstart {
		position: absolute;
		top: -8px;
		left: 50%;
		transform: translateX(-50%);
		padding: 1px 7px;
		border-radius: 999px;
		font-size: 9px;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--mx-acc-ink);
		background: linear-gradient(180deg, color-mix(in srgb, var(--mx-acc) 60%, white), var(--mx-acc));
		box-shadow: 0 2px 4px rgb(0 0 0 / 0.5);
	}
	.mh-rankbar {
		height: 6px;
		margin: 4px 0 2px;
		max-width: 240px;
		border-radius: 3px;
		background: rgba(255, 255, 255, 0.12);
		overflow: hidden;
	}
	.mh-rankbar i {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, #ffb21f, #e8b84a);
	}
	.mh-armempty {
		margin-top: 12px;
		padding: 16px 18px;
		text-align: center;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--mx-dim);
		border-radius: 6px;
		border: 1px dashed rgb(232 184 74 / 0.3);
		background: var(--mx-well);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.35);
	}
	.mh-armbox {
		min-width: 0;
		padding: 16px;
		border-radius: var(--mx-r);
		border: 1px solid rgb(232 184 74 / 0.22);
		background:
			radial-gradient(100% 140px at 0% 0%, rgb(255 194 58 / 0.12), transparent),
			var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.mh-armpic {
		display: grid;
		place-items: center;
		padding: 8px 14px;
		border-radius: 6px;
		background: radial-gradient(circle at 50% 40%, rgb(232 184 74 / 0.12), rgb(0 0 0 / 0.35) 75%);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.5);
	}
	.mh-armpic :global(.weapon-icon) {
		filter: drop-shadow(0 4px 4px rgb(0 0 0 / 0.65));
	}
	.mh-armtop {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.mh-armtitle {
		flex: 1 1 180px;
		min-width: 0;
	}
	.mh-armpic :global(.weapon-icon) {
		width: 140px;
		height: 52px;
	}
	.mh-armname {
		font-size: 20px;
		font-weight: 900;
		line-height: 1.1;
	}
	.mh-armsub {
		font-size: 11.5px;
		opacity: 0.8;
	}
	.mh-armh {
		margin: 12px 0 5px;
		font-size: 11px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: rgba(236, 228, 208, 0.65);
	}
	.mh-armstats {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 4px 16px;
	}
	@media (min-width: 640px) {
		.mh-armstats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.mh-armstats > div {
		display: grid;
		grid-template-columns: 74px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		font-size: 12px;
	}
	.mh-armstats dd {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.mh-bar {
		position: relative;
		flex: 1;
		height: 7px;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.1);
		overflow: hidden;
	}
	.mh-bar i {
		position: absolute;
		inset: 0 auto 0 0;
		background: rgba(236, 228, 208, 0.75);
	}
	.mh-bar b {
		position: absolute;
		top: 0;
		bottom: 0;
	}
	.mh-bar b.up {
		background: var(--mh-lime);
	}
	.mh-bar b.down {
		background: var(--mh-red);
	}
	.mh-sv {
		min-width: 46px;
		text-align: right;
		font-weight: 700;
	}
	.mh-sv.up {
		color: var(--mh-lime);
	}
	.mh-sv.down {
		color: #ff7a6e;
	}
	.mh-slots {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		margin-top: 12px;
	}
	@media (min-width: 640px) {
		.mh-slots {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (min-width: 1100px) {
		.mh-slots {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.mh-slot {
		display: grid;
		gap: 5px;
		align-content: start;
	}
	.mh-part {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 2px 10px;
		min-height: 44px;
		padding: 8px 11px;
		text-align: left;
		border-radius: 6px;
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), 0 1px 0 rgb(0 0 0 / 0.5);
		color: inherit;
		cursor: pointer;
		transition:
			transform 0.12s,
			background 0.12s,
			border-color 0.12s;
	}
	.mh-part:not(:disabled):hover {
		transform: translateY(-1px);
	}
	.mh-part :global(.att-icon) {
		grid-row: span 2;
		width: 46px;
		height: 28px;
	}
	.mh-ptxt {
		display: grid;
		gap: 1px;
		min-width: 0;
	}
	.mh-part .mh-pst {
		grid-column: 2;
	}
	.mh-part:disabled :global(.att-icon) {
		filter: grayscale(1);
	}
	.mh-slot {
		padding: 10px;
		border-radius: 6px;
		background: var(--mx-well);
		border: 1px solid rgb(255 255 255 / 0.05);
		box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.35);
	}
	.mh-slothead {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 2px 2px 4px;
	}
	.mh-slothead :global(.att-icon) {
		width: 58px;
		height: 35px;
	}
	.mh-slothead .mh-armh {
		margin: 0;
		font-size: 12px;
		color: #fff;
	}
	.mh-slotnow {
		font-size: 11.5px;
		font-weight: 700;
		color: var(--mh-lime);
	}
	.mh-slotnow.empty {
		color: rgba(236, 228, 208, 0.5);
		font-weight: 400;
	}
	.mh-statbox {
		margin-top: 12px;
	}
	.mh-statbox summary {
		cursor: pointer;
		min-height: 32px;
		display: flex;
		align-items: center;
	}
	.mh-part[data-state='on'] {
		border-color: var(--mh-lime);
		background:
			radial-gradient(120% 100% at 0% 0%, rgb(185 207 98 / 0.2), transparent 70%),
			var(--mx-card);
		box-shadow:
			inset 0 0 0 1px rgb(185 207 98 / 0.35),
			0 0 14px -3px rgb(185 207 98 / 0.45);
	}
	.mh-part[data-state='ok'] {
		border-color: rgb(232 184 74 / 0.7);
	}
	.mh-part[data-state='ok']:hover,
	.mh-part[data-state='owned']:hover {
		background:
			radial-gradient(120% 100% at 0% 0%, rgb(232 184 74 / 0.14), transparent 70%),
			var(--mx-card-hover);
	}
	.mh-part:disabled {
		cursor: default;
		background: rgb(0 0 0 / 0.2);
		box-shadow: none;
	}
	.mh-part:disabled > * {
		opacity: 0.55;
	}
	.mh-pn {
		font-weight: 800;
		font-size: 13px;
	}
	.mh-pfx {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 8px;
		font-size: 10.5px;
	}
	.mh-pfx em {
		font-style: normal;
		color: #ff8d83;
	}
	.mh-pfx em.good {
		color: var(--mh-lime);
	}
	.mh-pst {
		font-size: 11px;
		font-weight: 800;
		color: #e8b84a;
	}
	.mh-part[data-state='on'] .mh-pst {
		color: var(--mh-lime);
	}
	.mh-armgain {
		margin: 2px 0;
		font-size: 14px;
		font-weight: 800;
		color: #e8b84a;
	}
	.mh-armgain.new {
		color: var(--mh-lime);
		font-size: 13px;
	}
	.mh-garm {
		font-size: 9.5px;
		font-weight: 800;
		color: #e8b84a;
	}
	/* a gun with a secret effect (mayhem/perks.ts) */
	.mh-secret {
		display: inline-block;
		padding: 1px 6px;
		border-radius: 999px;
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0.04em;
		vertical-align: middle;
		color: #2a1a00;
		background: linear-gradient(90deg, #ffd84a, #ff9fe0);
		box-shadow: 0 0 8px rgba(255, 200, 90, 0.45);
	}
	.mh-armname .mh-secret {
		margin-left: 6px;
		font-size: 10px;
	}

	/* the HQ's station panels (MadnessHQ.svelte opens them) */
	/* the backdrop: the HQ stays visible behind, dimmed and blurred, so the panel floats over the room you are in */
	.mh-rec {
		position: absolute;
		top: 10px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 8;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 8px 6px 14px;
		border-radius: 999px;
		color: #f1ead8;
		font-size: 13px;
		letter-spacing: 0.06em;
		background: linear-gradient(180deg, rgb(34 20 16 / 0.94), rgb(16 10 8 / 0.94));
		border: 1px solid rgb(255 110 90 / 0.5);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.08),
			0 10px 24px -10px #000;
	}
	.mh-rec:not(.on) {
		padding: 8px 16px;
		border-color: rgb(255 190 110 / 0.5);
	}
	.mh-rec i {
		width: 11px;
		height: 11px;
		border-radius: 50%;
		background: #ff4a3a;
		box-shadow: 0 0 10px #ff4a3a;
		animation: mh-rec-blink 1s steps(2, jump-none) infinite;
	}
	@keyframes mh-rec-blink {
		50% {
			opacity: 0.25;
		}
	}
	.mh-station {
		position: absolute;
		inset: 0;
		z-index: 5;
		overflow: auto;
		overscroll-behavior: contain;
		padding: clamp(8px, 2.2vw, 22px) clamp(6px, 2.4vw, 26px) 26px;
		background:
			radial-gradient(70% 60% at 20% 0%, rgb(255 170 90 / 0.1), transparent 70%),
			radial-gradient(120% 90% at 50% 50%, rgb(8 7 5 / 0.62), rgb(4 4 3 / 0.86));
		backdrop-filter: blur(7px) saturate(0.7);
		-webkit-backdrop-filter: blur(7px) saturate(0.7);
		animation: mh-st-in 0.22s ease-out both;
	}
	/* each room has its own colour */
	.mh-station[data-station='levels'],
	.mh-station[data-station='clicker'],
	.mh-station[data-station='deploy'] {
		--mx-acc: #e8893a;
		--mx-acc-ink: #1a0a02;
	}
	.mh-station[data-station='gun'],
	.mh-station[data-station='workshop'] {
		--mx-acc: #e2a24c;
		--mx-acc-ink: #241405;
	}
	.mh-station[data-station='skills'] {
		--mx-acc: #86c4c8;
		--mx-acc-ink: #021820;
	}
	.mh-station[data-station='settings'] {
		--mx-acc: #e0954a;
		--mx-acc-ink: #1a0a02;
	}
	.mh-station[data-station='sim'],
	.mh-station[data-station='cave'] {
		--mx-acc: #7fc4cc;
		--mx-acc-ink: #021820;
	}
	.mh-station[data-station='barber'] {
		--mx-acc: #d07a96;
		--mx-acc-ink: #22041a;
	}
	.mh-station[data-station='dealer'] {
		--mx-acc: #8fb4c8;
		--mx-acc-ink: #031422;
	}
	.mh-station[data-station='garage'] {
		--mx-acc: #e0954a;
		--mx-acc-ink: #241000;
	}
	.mh-station[data-station='brawl'] {
		--mx-acc: #d8643a;
		--mx-acc-ink: #240a04;
	}
	@keyframes mh-st-in {
		from {
			opacity: 0;
		}
	}
	.mh-st-panel {
		position: relative;
		max-width: 1160px;
		margin: 0 auto;
		border-radius: var(--mx-r-lg);
		border: 0;
		/* the GPT-painted riveted gunmetal frame (ritningar/till-designer/31-ui-kit), stretched round the panel:
		   the corners stay, the plain edges stretch, the dark plate fills the middle */
		border-image: var(--ui-panel) 172 fill / 46px / 10px stretch;
		background: none;
		animation: mh-panel-in 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
	}
	@keyframes mh-panel-in {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.985);
		}
	}
	/* the panel's header bar: the room as a small kicker, the panel name big, the way back on the right; it stays
	   on top while the panel scrolls */
	.mh-st-head {
		position: sticky;
		top: 0;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 14px clamp(14px, 2.4vw, 24px) 13px;
		/* inside the painted frame's top bar (the frame's edge stays visible round it) */
		margin: 26px 28px 0;
		border-radius: 6px;
		background: linear-gradient(180deg, rgb(40 39 31 / 0.96), rgb(24 24 19 / 0.96));
		border-bottom: 1px solid rgb(0 0 0 / 0.6);
		box-shadow:
			inset 0 1px 0 rgb(255 236 204 / 0.1),
			0 1px 0 rgb(255 255 255 / 0.04);
	}
	/* the accent line under the header */
	.mh-st-head::after {
		content: '';
		position: absolute;
		left: clamp(14px, 2.4vw, 24px);
		right: clamp(14px, 2.4vw, 24px);
		bottom: -1px;
		height: 2px;
		border-radius: 2px;
		background: linear-gradient(90deg, var(--mx-acc), color-mix(in srgb, var(--mx-acc) 0%, transparent) 70%);
		opacity: 0.85;
	}
	.mh-st-t {
		display: grid;
		gap: 1px;
		min-width: 0;
		margin: 0;
		line-height: 1.05;
	}
	.mh-st-t small {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.26em;
		text-transform: uppercase;
		color: var(--mx-acc);
	}
	.mh-st-t span {
		font-family: var(--mx-font);
		font-size: clamp(20px, 2.8vw, 30px);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.6),
			0 0 18px rgb(255 120 24 / 0.18);
		overflow-wrap: anywhere;
	}
	.mh-st-back {
		flex: none;
	}
	.mh-st-back span {
		display: inline-block;
		transition: transform 0.15s;
	}
	.mh-st-back:hover span {
		transform: translateX(-3px);
	}
	.mh-st-body {
		padding: clamp(12px, 2.2vw, 22px) clamp(12px, 2.4vw, 24px) clamp(16px, 2.6vw, 26px);
	}
	.mh-st-body > :first-child {
		margin-top: 0;
	}
	@media (max-width: 520px) {
		.mh-st-back {
			padding: 0 12px;
			font-size: 12px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.mh-station,
		.mh-st-panel {
			animation: none;
		}
	}
	/* the picked mission, big, with Play: a lit briefing card */
	.mh-deploy {
		position: relative;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px 20px;
		flex-wrap: wrap;
		margin-bottom: 16px;
		padding: 18px 20px;
		border-radius: var(--mx-r);
		border: 0;
		background:
			radial-gradient(70% 140% at 0% 0%, rgb(255 150 60 / 0.22), transparent 65%),
			linear-gradient(90deg, transparent 55%, rgb(29 58 66 / 0.25)),
			repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.016) 0 10px, transparent 10px 20px),
			linear-gradient(180deg, #2c2419, #15110c);
		box-shadow:
			inset 0 1px 0 rgb(255 210 160 / 0.14),
			0 0 0 1px rgb(255 196 60 / 0.6),
			0 16px 30px -16px rgb(0 0 0 / 0.9),
			0 0 26px -8px rgb(255 120 24 / 0.45);
	}
	.mh-deploy > div {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	.mh-deploy-name {
		margin: 0;
		font-family: var(--mx-font);
		font-size: clamp(22px, 3.6vw, 36px);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #ece4d0;
		text-shadow: 0 0 20px rgba(255, 106, 26, 0.4), 0 3px 0 rgb(0 0 0 / 0.6);
	}
	.mh-deploy-hint {
		margin: 0;
		font-size: 13px;
		opacity: 0.85;
	}
	/* secrets + bonus levels: gold */
	.mh-cover-t.gold {
		color: #e8b84a;
		text-shadow: 0 0 20px rgba(255, 170, 50, 0.5);
	}
	.mh-level.bonus:not(:disabled) {
		border-color: rgba(255, 207, 64, 0.6);
		box-shadow: inset 0 0 0 1px rgba(255, 207, 64, 0.25);
	}
	.mh-station .mh-setwrap + .mh-box {
		margin-top: 12px;
	}

	/* ---------- speedruns (speedrun.ts, 2026-11-30): the HUD clock in hundredths, the result board, the War room board ---------- */
	.mh-clock.run {
		min-width: 6.4ch;
		font-variant-numeric: tabular-nums;
		transition: color 0.2s;
	}
	.mh-clock.behind {
		color: #e89a7a;
	}
	.mh-pb {
		flex: none;
		font-size: 0.82em;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.08em;
		color: rgb(216 210 196 / 0.72);
	}
	.mh-pb b {
		font-weight: 800;
		color: #e8b84a;
	}
	.mh-pb i {
		font-style: normal;
	}
	.mh-hud.tiny .mh-pb i,
	.mh-hud.compact .mh-pb i {
		display: none;
	}
	.mh-pop .mh-speed {
		display: block;
		width: 100%;
		margin: 8px 0 4px;
		padding: 10px 10px 8px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), inset 0 -10px 18px -14px rgb(0 0 0 / 0.6);
		text-align: left;
	}
	.mh-speed-h {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--mx-acc);
	}
	.mh-speed-big {
		margin-top: 4px;
		font-size: 17px;
		font-weight: 900;
		color: #e8b84a;
		text-shadow: 0 0 14px rgb(255 170 40 / 0.45), 0 2px 0 rgb(0 0 0 / 0.5);
	}
	.mh-speed-msg {
		margin-top: 3px;
		font-size: 12.5px;
		color: var(--mx-dim);
	}
	.mh-speed-msg.good {
		color: var(--mh-lime);
		font-weight: 700;
	}
	.mh-speed-list {
		display: grid;
		gap: 3px;
		margin-top: 7px;
		padding: 0;
		list-style: none;
	}
	.mh-speed-list li,
	.mh-speed-kings li {
		display: grid;
		grid-template-columns: 2.1em minmax(0, 1fr) auto 4.6em;
		align-items: center;
		gap: 8px;
		min-height: 30px;
		padding: 0 9px;
		border-radius: var(--mx-r-sm);
		border: 1px solid transparent;
		background: var(--mx-well);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.35);
		font-size: 13px;
	}
	.mh-speed-list li.gold,
	.mh-speed-kings li.gold {
		border-color: rgb(232 184 74 / 0.35);
		background: linear-gradient(90deg, rgb(232 184 74 / 0.16), rgb(232 184 74 / 0.03) 70%), var(--mx-well);
	}
	.mh-speed-list li.me,
	.mh-speed-kings li.me {
		border-color: rgb(226 162 76 / 0.6);
		box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.35), 0 0 12px -4px rgb(255 140 40 / 0.45);
	}
	.mh-speed-list .pl,
	.mh-speed-kings .pl {
		text-align: center;
		font-weight: 800;
		color: var(--mx-faint);
	}
	.mh-speed-list .nm,
	.mh-speed-kings .nm {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 700;
		color: var(--mx-ink);
	}
	.mh-speed-list .tm,
	.mh-speed-kings .tm {
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		color: var(--mx-ink);
	}
	.mh-speed-list li.gold .tm {
		color: #e8b84a;
	}
	.mh-speed-list .gp {
		text-align: right;
		font-size: 11.5px;
		font-variant-numeric: tabular-nums;
		color: var(--mx-faint);
	}
	.mh-speed-kings {
		margin-bottom: 12px;
		padding: 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
	}
	.mh-speed-kings ol {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 4px;
		margin-top: 7px;
		padding: 0;
		list-style: none;
	}
	.mh-speed-kings li {
		grid-template-columns: 2.1em minmax(0, 1fr) auto;
	}
	.mh-speed-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 10px;
	}
	.mh-speed-card {
		display: flex;
		flex-direction: column;
		padding: 10px;
		border-radius: var(--mx-r);
		border: 1px solid var(--mx-line);
		background: var(--mx-card);
		box-shadow: var(--mx-hi), var(--mx-shadow);
		transition: background 0.15s, border-color 0.15s;
	}
	.mh-speed-card:hover {
		background: var(--mx-card-hover);
		border-color: var(--mx-line-hi);
	}
	.mh-speed-lv {
		display: flex;
		align-items: baseline;
		gap: 7px;
		min-width: 0;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.mh-speed-lv b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 15px;
		font-weight: 800;
		color: var(--mx-ink);
	}
	.mh-speed-card .mh-speed-list {
		flex: 1;
		align-content: start;
	}
	.mh-speed-none {
		flex: 1;
		margin-top: 7px;
		font-size: 12px;
		color: var(--mx-faint);
	}
	.mh-speed-go {
		align-self: flex-end;
		min-height: 44px;
		margin-top: 8px;
		padding: 0 16px;
	}
	.mh-lv-stars:has(.mh-lv-crown) {
		flex-wrap: wrap;
	}
	.mh-lv-stars em.mh-lv-crown {
		flex: 1 0 100%;
		margin: 2px 0 0;
		opacity: 1;
		color: #e8b84a;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		min-width: 0;
	}
	.mh-lv-stars em.mh-lv-crown.me {
		text-shadow: 0 0 8px rgb(255 190 60 / 0.5);
	}
	@media (max-width: 480px) {
		.mh-speed-grid {
			grid-template-columns: 1fr;
		}
		.mh-speed-list li,
		.mh-speed-kings li {
			gap: 6px;
			padding: 0 7px;
			font-size: 12.5px;
		}
	}
	/* the quick restart button's arrow (same size as the other tool glyphs) */
	.mh-tool-svg {
		width: 1.05em;
		height: 1.05em;
		display: block;
		margin: auto;
	}

	/* ---------- speedrun levels (2026-12-01): the medal discs, the War room section ---------- */
	.mh-medal {
		flex: none;
		display: inline-block;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		box-shadow:
			inset 0 2px 1px rgb(255 255 255 / 0.45),
			inset 0 -3px 4px rgb(0 0 0 / 0.35),
			0 2px 5px rgb(0 0 0 / 0.55);
	}
	.mh-medal.sm {
		width: 15px;
		height: 15px;
		margin-right: 2px;
	}
	.mh-medal-pic {
		flex: none;
		height: 40px;
		width: auto;
		filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.6));
	}
	.mh-medal-pic.sm {
		height: 20px;
		margin: -2px 2px 0 0;
	}
	.mh-medal.none {
		background: radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.03));
		box-shadow: inset 0 0 0 1.5px rgb(236 228 208 / 0.22);
	}
	.mh-medal-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		margin-top: 6px;
	}
	.mh-medal-row b {
		font-size: 15px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--mx-ink);
	}
	.mh-medal-row small {
		flex-basis: 100%;
		font-size: 11.5px;
		color: var(--mx-faint);
	}
</style>
