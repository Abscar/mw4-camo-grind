/**
 * Abscars Madness (2026-11-23; was Squad Mayhem): our own side-scrolling brawler-shooter. You fight your way
 * through long levels (levels.ts) to the EXIT: run, jump, aim with the mouse, punch or shoot, take the guns
 * the enemies drop and throw empty ones at them. Puzzles: doors that open when an area is cleared, key cards,
 * switches (E or a bullet) that open doors / switch lasers off, crates you push to climb, explosive barrels that
 * blow cracked walls apart, pits. Checkpoints: dying sends you back to the last one. Abilities from the skill
 * tree (skills.ts): triple jump, air dash, dash strike, earthquake slam, grenades, more damage / ammo / health,
 * Holk Time lasting longer, self repair, second wind.
 * Movement (2026-11-23, the user: "better gravity, smoother controls, more fun movement, double jump, dash"):
 * everyone has a double jump, a dash (C, also in the air), wall slide + wall jump and a ground slam (S in the air).
 * Jumps feel like a platformer's: a short grace after running off a ledge ("coyote time"), a jump pressed just
 * before landing still counts, holding jump goes higher, a little hang at the top, falling faster than rising.
 * Slower and sneakier (2026-11-24, the user: "more slow-paced, more zoomed in, fun stuff like throwing knives, not
 * just rushing through and shooting"): calmer movement (run ~15 % slower, jumps rise slower, same heights), camera zoomed in
 * 2×, enemy bullets fly slowly enough to dodge, enemies shoot in short bursts with long breaks. Enemies patrol and
 * have to SEE you (in front of them, a "?" meter fills, then "!"); gunshots are loud and wake everyone near.
 * Throwing knives (F): silent, a headshot or an unaware target dies at once, they stick in walls and you pick them
 * back up by walking over them. Punching / slashing an unaware enemy from behind is a silent TAKEDOWN. Takedowns
 * and knife headshots get a short slow-motion kill cam.
 * Pure game logic: no DOM, no drawing (render.ts + painter.ts draw it, MayhemPage.svelte runs it).
 * Coordinates: world px, y down; a fighter's `y` is where their feet are.
 * Chapter 2 (2026-11-23, the user: "fler banor där man använder movement … uppåt eller neråt … mer fantasi"):
 * tall levels (`top` above 0: the camera follows up and down), moving platforms that carry you, jump pads,
 * spikes, horizontal cracked floors, and rising sludge that chases you up (see levels.ts).
 * Secret gun effects (2026-11-29, perks.ts): ten guns do one funny thing in the player's hands (every 5th shot five
 * bullets, bouncing trick shots, chain lightning, fire rounds, a golden last bullet, spin-up, burgers, a body cannon,
 * fireworks, a dice roll). `#shoot` starts them, the bullet loop and `#perkHit` finish them.
 * Melee weapons (2026-11-29, melee.ts): a katana that blocks bullets back and ten more (Ban Hammer, Chainsaw, Home Run Bat,
 * Frying Pan, Bullwhip, Pitchfork, Grim Scythe, Power Gloves, Big Holk Club, Plunger). `strike` is their hit; the kit
 * gets the click, each enemy bullet (`block`) and each enemy's AI (`daze`).
 */
import type { RideDraw } from './garage.ts';
import { gunOf, OUT_WEAPONS, STARTER, weaponsOfKind, type GunKind, type GunStats } from './guns.ts';
import { GUN_ART } from './gunArt.ts';
import { BARRICADE_HP, CEIL, DOOR_H, FLOOR, LEVEL_BY_ID, LEVELS, isWallDoor, type Block, type KeyColour, type Level, type PortalStyle, type Spawn } from './levels.ts';
import { makeRag, pushRag, ragCenter, ragHit, stepRag, type Rag } from './ragdoll.ts';
import type { SkillId } from './skills.ts';
import { PERK_OF as PERK_IDS } from './perks.ts';
import { BOLT_DMG, BOLT_JUMPS, BOLT_R, BOUNCES, BURGER_DMG, BURGER_EVERY, BURGER_HEAL, BURGER_KEEP, BURGERS, BURN_DPS, BURN_SPREAD, BURN_T, CANNON_KICK, DICE_EVERY, DICE_FACES, FIREWORK_COLOURS, FIREWORK_FAN, FIREWORK_N, FIREWORK_T, FIVE_EVERY, FIVE_FAN, PERK_CALL, SPIN_DOWN, SPIN_UP, fanAngles, perkOf, spinRate, zigzag, type PerkId } from './perks.ts';
import { Gadgets, type GadgetId, type GadgetSound } from './gadgets.ts';
import { sceneAt, sceneMs, type Lib, type Scene, type SceneShot } from './scenes.ts';
import { INTRO_BLOW, INTRO_CUES, INTRO_DIST, INTRO_END, INTRO_LEN, INTRO_SPEED, INTRO_TOSS } from './intro.ts';
import { CaveRun } from './cave.ts';
import { Drift } from './drift.ts';
import { HOME_JUMP, HOME_LEVEL, HomeRun } from './homeRun.ts';
import { KebabRun } from './kebab.ts';
import { StealthRun } from './stealth.ts';
import { CAVE_LEVEL } from './caveMap.ts';
import { CarRun } from './carRun.ts';
import { KNIFE, MeleeKit, meleeOf, type MeleeSound } from './melee.ts';
import { BreachRoom, LootRush } from './breach.ts';
import { withRooms, type PlacedRoom } from './rooms.ts';
import { SmokeOff } from './smokeOff.ts';
import { FreeSpins, freeSpinCash, makeMini, type AnyMini, type MiniKind, type Prize } from './madMinis.ts';
import type { ClipName } from './soundMap.ts';
import { ARC_KINDS, makeArc, type ArcGame, type ArcKind } from './madArcade.ts';
import type { LabSettings } from './simLab.ts';
import { growSize } from './gym.ts';
import { SEDAN_HALF } from './sedanArt.ts';
import { Gear } from './gear.ts';
import { Climb } from './climb.ts';
import { FEEL, FEEL_BASE, type Feel } from './feel.ts';

export { FLOOR, CEIL };
/** the background tile width (render.ts repeats the arena picture every W) */
export const W = 960;
export const H = 540;
/** the camera in the levels shows this much of the world (it follows the player). 2026-12-01 the user: "lite mer utzoomat", then "mer utzoomat" (HQ keeps its own zoom, hq.ts VIEW_H) → 640 × 360 (was 480 × 270, 2×) */
export const VW = 640;
export const VH = 360;
// ~15 % slower than the first version (run), jumps rise slower, with the same jump heights (speed × 0.86, gravity × 0.74; run 255 vs 300; chapter 2 needs the reach)
const GRAV = 1700;
/** a scene in a level: an enemy this near an enemy actor's start plays him */
const CUT_ROLE_NEAR = 420;
const RUN = 255;
const JUMP = 714;
/** the player's own gravity: rising (held jump), falling, a released jump, the hang at the top */
// 2026-12-01 the user: "för månaktig" → gravity × 1.2, jump speed × √1.2 (same heights, less floaty)
const P_GRAV = 1776;
// 2026-12-09 the user: "man kan hoppa för högt" but no level may change → 785 (one jump 183 → ~171 px): lower breaks the
// secret vents (Triple Jump) in madness-secrets.test; Run Home keeps its own height via HOME_JUMP
const P_JUMP = 785;
/** pads and other launches scale with this so their heights stay what the levels were built for */
const P_LIFT = Math.sqrt(P_GRAV / 1480);
const COYOTE = 0.12;
const BUFFER = 0.14;
// quicker and snappier (the user, 2026-12-01: "lite snabbare"): same distance (~150 px) in less time
const DASH_V = 1150;
const DASH_T = 0.13;
/** a Dash Jump keeps the old dash's speed so the long jump stays the same */
const DASH_JUMP_V = 820 * 0.85;
/** one sharp afterimage per this many seconds (was a random smear of see-through copies) */
const DASH_GHOST_STEP = 0.032;
/** dash → slide (2026-12-08, the user: "mer smooth och nice att dash till slidecancel"): a slide pressed during a ground
 * dash, or just after one, keeps much of the dash's speed. Late in the dash (or right after) = a perfect one: a bit more
 * speed, a longer slide, a SMOOTH popup and a flow step. */
/** "Hitta sativan" (2026-12-08, the user's flow meter): varied moves fill it, the same move again (spam), standing
 * still and taking hits drain it. Full = he takes a drag on the holk the next time he's in the air and moves faster for a
 * while: no stamina cost, a quicker dash. Always on (the Flow State skill's speed chain is a separate thing). */
export const SATIVA = {
	max: 100,
	gain: { jump: 5, air: 7, wall: 9, dash: 6, gdash: 4, slam: 7, stomp: 10, dashslide: 12, landslide: 9, airkill: 10, catch: 22 } as Record<string, number>,
	/** the same move as one of the last two = spam: this much off */
	spam: 6,
	/** seconds without a new move before it starts to drain, and how fast */
	idleAfter: 1.6,
	idleDrain: 14,
	hurt: 14,
	/** the bonus: how long, run speed, dash cooldown share */
	t: 8,
	speed: 1.15,
	dashCool: 0.55,
	/** how long the drag pose lasts */
	toke: 0.65
} as const;
/** the radio call when you're close to dying (a recorded voice clip comes later, ElevenLabs) */
const BLEED_CALLS = ['PHILLESTAR: ABSCAR, DU BLÖDER!', 'DA JEEVEN: BROLLAN, DU BLÖDER!', 'INGMAN: HÅLL UT ABSCAR!', 'AW: TA EN MEDKIT FÖR FAN!'] as const;
/** enemy guns run dry (2026-12-08): shots per clip, then a reload, or (close enough, by chance) the empty gun thrown at you */
const ENEMY_CLIP = { min: 8, max: 14, reload: 2.2, throwRange: 460, throwChance: 0.55, dmg: 22, reach: 110 } as const;
const DASH_TAIL = 0.2;
const STREAK_T = 0.3;
/** camera: how far it leads a fast run, and the margins you never get closer to the frame's edge than */
const CAM_LEAD = 110;
const CAM_MX = 130;
const CAM_MTOP = 150;
const CAM_MBOT = 46;
const DASH_SLIDE_V = 560;
const DASH_SLIDE_PERFECT_V = 720;
const DASH_SLIDE_PERFECT_T = 0.68;
/**
 * Sprint / slide / crouch (2026-11-28, the user: "en sprint-knapp, slide-knapp … huka"):
 * sprint = hold the sprint key while running on the ground: faster, gun lowered, no shooting; letting go
 * (or pressing fire) brings the gun up after READY_T. Slide = its own key (any time on the ground, the user:
 * "slide on S is the same key as down, fix it"), or ▼ while running or sprinting: a low, fast glide you can
 * shoot from; jump out of it for a hop with a little extra speed. Crouch = hold ▼ on solid ground from
 * standing or walking slowly (a thin ledge still drops you through on a tap): slow, low, steadier aim,
 * harder to spot.
 */
/** ▼ pressed at this share of the run speed or faster (on solid ground) = a slide, not a crouch */
const SLIDE_FROM = 0.7;
/**
 * Landing in a slide (2026-12-08, the user: "det känns väldigt svårt att få till att jag landar i en slide … hopp till slide
 * skulle kunna ge lite mer fart"): ▼ (or the slide key) in the air while moving fast is remembered for SLIDE_BUF s and
 * you land straight into a slide, LAND_SLIDE_BOOST faster than a plain one. Still in the air when it runs out with ▼
 * held = the ground pound as before. A slide started up to LAND_SLIDE_WIN s after landing gets the boost too.
 */
const SLIDE_BUF = 0.3;
/** E reaches this far for what the mouse points at; taking a weapon out of a slot takes this long */
const PICK_REACH = 96;
const SWAP_T = 0.22;
const LAND_SLIDE_WIN = 0.14;
export const LAND_SLIDE_BOOST = 1.2;
export const SPRINT = 1.45;
/** seconds between the two taps of a double-tap sprint */
export const TAP_SPRINT = 0.28;
export const CROUCH = 0.45;
export const SLIDE_T = 0.55;
/** the secret pee (startPee): how long it lasts, in seconds */
export const PEE_T = 4.2;
const SLIDE_COOL = 0.4;
const READY_T = 0.18;
/** how tall a fighter is while low, as a share of standing (hitbox, head, where enemies aim) */
export const LOW = { stand: 1, crouch: 0.64, slide: 0.42, dive: 0.5, prone: 0.3 } as const;
export type Stance = keyof typeof LOW;
/** how far the body sinks (px at scale 1) for a height share: the painter and the gun's pivot use it */
export const dropOf = (low: number) => Math.round(BODY.shoulder * (1 - low));
/**
 * Stamina + dives (2026-11-28, the user: "en stamina bar och lite movement actions … dive, dyka baklänges, Max Payne
 * style … dyka mot en enemy och då kanske ger man en WWE takedown"): sprinting drains stamina, a slide and a dive cost a
 * chunk, it refills after a short rest; run it dry and you're winded (no sprint) until it's back to `winded`.
 * A dive (Z) flies low in the direction you run (or face) while the world goes into slow motion and you can shoot;
 * diving away from where you aim = a backwards dive on your back. You land flat for a moment, then get up (jump = sooner).
 * Diving into an enemy = a wrestling takedown.
 */
export const STAMINA_MAX = 100;
/**
 * The Madness bar (2026-11-29, the user: "en madness bar … varje gång du dödar någon så ska du få lite mer på den …
 * när den är full så kommer man få göra någon specialattack"). Every kill you make fills it; a headshot, a silent
 * kill (takedown, knife, tackle, bowling) and a juggernaut fill more, and a combo adds a little per kill in the
 * chain. Full = `madnessFull` + a 'madness' event (the special attacks come later). It doesn't drain by itself;
 * dying takes half of it.
 */
export const MADNESS_MAX = 100;
// halved 2026-11-29 (the user: "den ska fyllas upp kanske hälften så snabbt … den får lite för fort")
export const MADNESS_GAIN = { kill: 5, head: 2.5, silent: 4, jugg: 7.5, combo: 0.5, comboMax: 2.5 } as const;
/** after a special the bar rests this long before kills fill it again (2026-11-29, the user: "en cooldown period … 45 sekunder") */
export const MADNESS_COOLDOWN = 45;
/**
 * What a full Madness bar sets off (the user: "ofrivilliga random saker som händer när Madness-baren är full"): a
 * moment after it fills, one of these is picked at random and just happens. So far only the car run (carRun.ts): a
 * car drives in, you're in it, the game turns into a behind-the-car road dash; finish it without crashing = super
 * speed + fire bullets for BOOST_T seconds. Either way the bar empties.
 */
/**
 * Every Madness special (2026-11-29, from several sessions): the car run, the Showdown, the drift run, the breach, the
 * smoke-off, the squad airdrop and the minigames (madMinis.ts). One is picked at random when the bar fills (the Showdown
 * only with somebody on screen); `nextSpecial` set beforehand forces one (tests, check scripts).
 */
export type SpecialKind = 'car' | 'showdown' | 'drift' | 'breach' | 'smoke' | 'squad' | 'munchies' | MiniKind | ArcKind;
export const SPECIALS: readonly SpecialKind[] = ['car', 'showdown', 'drift', 'breach', 'smoke', 'squad', 'munchies', 'slot', 'roll', ...ARC_KINDS];
/**
 * The arcade specials (madArcade.ts, 2026-11-29, "kom på 5 andra idéer … Bygg alla 5"), each with its own
 * reward: heli = full health + grenades, duel = the nearest drop dead and the rest are stunned, trip = full Holk +
 * the world in slow motion, hack = enemies near you fight for you. (The burger rain and the Drive-Thru Rush were
 * REMOVED 2026-11-29, the user: "ta bort dem helt". Don't bring them back.)
 */
const ARCS: readonly SpecialKind[] = ARC_KINDS;
export const SLOWMO_T = 10;
export const SLOWMO = 0.4;
export const HACK_T = 15;
export const HACK_R = 700;
export const HELI_NADES = 3;
export const DUEL_KILLS = 3;
export const DUEL_SCARE_R = 600;
const MINIS: readonly SpecialKind[] = ['slot', 'roll'];
/**
 * Munchies (2026-11-29, from the user's list of ideas): the world keeps going, burgers rain from the top of the screen
 * for `t` seconds; eat as many as you can (they count even at full health). Every burger makes you a bit bigger and
 * your hits a bit harder (up to the caps); when it's over: FOOD COMA, back to size, $ per burger.
 */
/**
 * Holk Haze (2026-11-29, from the user's list): a holk that now and then falls from a killed enemy. Pick it up and for
 * `t` seconds the world goes green and wobbly, the enemies move in slow motion and get so confused they fight each
 * other (their shots then hit each other, not you; the kills are yours).
 */
/**
 * Squad call (2026-11-29, from the user's list): press the call key and a random squad mate (not the operator you
 * play) drops in next to you and fights on your side for `t` seconds with their own gun. `calls` per level, filled
 * up again at every checkpoint. They can't be hurt; their shots count as yours.
 */
export const SQUAD_CALL = { t: 10, calls: 1 } as const;
export const MATES: readonly { op: string; name: string; gun: GunKind }[] = [
	{ op: 'abscar', name: 'ABSCAR', gun: 'ar' },
	{ op: 'phillestar', name: 'PHILLESTAR', gun: 'smg' },
	{ op: 'lars', name: 'DRÄNGEN LARS ÅKE', gun: 'shotgun' },
	{ op: 'jeeven', name: 'DA JEEVEN', gun: 'lmg' },
	{ op: 'ingman', name: 'INGMAN', gun: 'marksman' },
	{ op: 'aw', name: 'AW', gun: 'launcher' },
	{ op: 'joker', name: 'THEJOKER_BPL', gun: 'ar' },
	{ op: 'meili', name: 'MEILI', gun: 'pistol' }
];
export const HAZE = { t: 10, slow: 0.5, drop: 0.07, range: 460 } as const;
export const MUNCH = { t: 15, every: 0.22, grow: 0.035, maxGrow: 0.75, dmg: 0.05, maxDmg: 1, cash: 5, heal: 12, holkCool: 0.3, holkDmg: 42, holkSpeed: 560 } as const;
// (2026-11-29, the user: "under munchies … förvandla vapnet till en stor jävla holk"): the gun turns into the Holk
// Cannon while it lasts: fat green smoke balls that go through two enemies and shove them; your own gun comes back after.
/**
 * The Showdown (2026-11-29, the user's easter-egg idea of a western quick-draw ult, made our own): time stops, the
 * screen goes sepia, every enemy you can see on screen gets a target that fills while you hold still; click and you
 * fan the hammer, one shot each, every shot as hard as its target has filled. Fires by itself after `aim` seconds.
 */
export const SHOWDOWN = { aim: 6, rate: 260, max: 2400, gap: 0.13, after: 0.8, targets: 8, line: 1.8 } as const;
/**
 * seconds between the bar filling and the special starting: a full-screen title card (2026-11-29, the user: "en liten
 * kul snabb title screen … Madness bar full … let's fucking go … bilen kommer över hela skärmen"). The world holds
 * still meanwhile (render.ts drawMadnessCard, `madnessCard` = seconds into it).
 */
/** the Simulation room skips the title card: a short faint to black, then the next special fades in (Idébank, 2026-12-09: "som om man svimmade") */
export const FAINT_DELAY = 0.7;
export const FAINT_IN = 0.6;
export const SPECIAL_DELAY = 1.5; // 2.1 until 2026-12-01 (the user: the card between the minigames "ska vara ganska snabb")
/** a minigame special's title card before it fills the screen */
export const MINI_ARRIVE = 1;
/** the squad airdrop (2026-11-29): three of the squad parachute in and fight with you this long */
export const SQUAD_T = 20;
export const SQUAD_DMG = 24;
const SQUAD_SLOTS = [-70, 60, 125];
/** the smoke-off (smokeOff.ts): smoke fills the screen for this long, then you're on the couch */
export const SMOKE_ARRIVE = 1.2;
/**
 * The breach (breach.ts, 2026-11-29): a reinforced door appears in front of you with a charge on it (BREACH_ARRIVE),
 * it blows and the game turns first person (BreachRoom); clear the room and it switches back to the level for
 * BREACH_BACK, then an arcade minigame (the loot rush or the car run, picked at random). Kills in there pay cash;
 * winning the minigame = the same super speed + fire bullets as the car run.
 */
export const BREACH_ARRIVE = 1.5;
export const BREACH_BACK = 1.3;
/** the car's drive in from the edge of the screen */
export const CAR_ARRIVE = 1.7;
/** the reward: super speed + fire bullets */
export const BOOST_T = 15;
export const BOOST_SPEED = 1.6;
export const BOOST_DMG = 1.5;
export interface Special {
	kind: SpecialKind;
	phase: 'arrive' | 'drive' | 'aim' | 'fire' | 'breach' | 'back' | 'loot' | 'smoke' | 'mini' | 'arc';
	/** the Showdown: who's targeted and how hard each shot will hit, shots fired, the next shot's timer, tracer lines, fire released once */
	targets?: { uid: number; lock: number }[];
	fired?: number;
	fireT?: number;
	shots?: { x0: number; y0: number; x1: number; y1: number; t: number }[];
	ready?: boolean;
	t: number;
	/** the arriving car's x (world); the breach door's x */
	carX: number;
	run: CarRun | null;
	/** the drift run (drift.ts): the car picks you up like for the car run, then a top-down drift track */
	drift?: Drift | null;
	room?: BreachRoom | null;
	loot?: LootRush | null;
	smoke?: SmokeOff | null;
	mini?: AnyMini | null;
	/** one of the five arcade specials (madArcade.ts) */
	arc?: ArcGame | null;
	/** which way the breach door is from you */
	face?: 1 | -1;
}
/** a portal door (levels.ts `portals`) in play */
export interface PortalState {
	id: string;
	x: number;
	y: number;
	to: string;
	style: PortalStyle;
	/** a vault door's cash has been handed out (at its far end, the first trip) */
	paid: boolean;
}
/** a room behind a gate (rooms.ts) in play */
export interface RoomState extends PlacedRoom {
	/** you've been in it / its enemies are all down / you came out of it */
	entered: boolean;
	cleared: boolean;
	done: boolean;
}
/** how close (x) you stand to a portal door to go through it with the pick key */
export const PORTAL_REACH = 26;
/** how far past a room's walls the camera may look */
export const ROOM_EDGE = 40;

export const STAM = { sprint: 20, slide: 20, dive: 30, dash: 12, regen: 32, wait: 0.7, winded: 30 } as const;
/** Holk Glide: the slowest you fall while holding jump */
export const GLIDE_V = 150;
/** Flow State: speed per chained move, and the most moves that count */
export const FLOW_STEP = 0.07;
export const FLOW_MAX = 4;
/** Flow State: how long the bonus lingers after landing (jump again in time to keep the chain) */
const FLOW_LINGER = 0.35;
const DIVE_VX = 560;
const DIVE_VY = 420;
const PRONE_T = 0.45;
/** how fast the world runs while you're in the air in a dive */
export const DIVE_SLOW = 0.4;
/**
 * The skill paths' moves (2026-11-30, skills.ts): how long Rebirth Demon's landing 360 takes, Shoulder Charge's hit,
 * Suplex Toss's reach and hit, Drop Shot's prone bonus, Sweat Focus's slow motion after a headshot and its deeper dive.
 */
export const SPIN_T = 0.3;
export const CHARGE = { dmg: 55, kx: 430, ky: -330, stun: 0.9, barricade: 260 } as const;
export const SUPLEX = { reach: 56, dmg: 120, kx: 560, ky: -540, fly: 1.4 } as const;
export const DROP = { dmg: 1.3, steady: 0.15 } as const;
export const FOCUS = { t: 0.45, dive: 0.6 } as const;
const DIVE_LEAN = 1.45;
const SLIDE_LEAN = -0.55;
/** sprinting leans the body forward (more right after the kick-off, a bit less in the air) */
const SPRINT_LEAN = 0.26;
/**
 * Sprint kick-off (2026-11-29, the user: "han hoppar igång framåt och lutar sig lite framåt … lite dust cloud under
 * hans fötter"): starting a sprint from the ground is a small forward hop with a burst of speed and a dust puff,
 * the body tips extra far for `KICK_T`; not again until the sprint has been off for `KICK_GAP` (a dash mid-sprint
 * doesn't kick twice).
 */
export const KICK_T = 0.3;
export const KICK_VY = 210;
export const KICK_GAP = 0.45;
const KICK_LEAN = 0.24;
/** lying flat: how far the body sinks so it rests on the floor */
const PRONE_DROP = 34;
/** what the popup shouts when a dive lands on someone (wrestling moves, plain words) */
export const TACKLES = ['SPEAR!', 'FLYING TACKLE!', 'BODY SLAM!', 'CLOTHESLINE!', 'FLYING ELBOW!'] as const;
/** throwing knives: what you start (and respawn) with, the most you carry */
export const KNIVES_START = 4;
export const KNIVES_MAX = 6;
/** how fast bullets fly compared with the gun's stats: yours, the enemies' (slow enough to dodge) */
const MY_BULLET = 0.72;
const THEIR_BULLET = 0.4;
/** how far a shot is heard (wakes enemies) */
const NOISE: Record<GunKind, number> = { pistol: 380, smg: 440, ar: 520, shotgun: 480, lmg: 560, marksman: 560, sniper: 700, launcher: 620, melee: 0 };

/** body proportions (from the feet up) */
/** the barrel tip of painter.ts gunPaint's plain gun (the painted pictures in gunArt.ts, drawn 1.25× from the fist), [ahead, down] in world units */
function plainTip(kind: Exclude<GunKind, 'melee'>): [number, number] {
	const [a, d] = GUN_ART[kind].tip;
	return [a * 1.25, d * 1.25];
}
export const BODY = { hip: 44, shoulder: 69, head: 82, headR: 8.5, half: 11, top: 91 } as const;

export interface Platform {
	x: number;
	y: number;
	w: number;
}
/** what render.ts needs to know about the stage */
export interface Arena {
	id: Level['theme'];
	platforms: Platform[];
}

export type EnemyKind = 'random' | 'sweat' | 'shotty' | 'camper' | 'jugg' | 'zombie';

export interface Held {
	id: string;
	ammo: number;
	/** your own Armory gun (its parts change its stats: statsOf) */
	own?: 1;
	/** secret effects (perks.ts): shots fired with it in your hands, Oden's dice face and shots left on it */
	n?: number;
	die?: PerkId;
	dn?: number;
}

export interface Fighter {
	uid: number;
	player: boolean;
	kind: EnemyKind | 'player';
	tag: string;
	x: number;
	y: number;
	vx: number;
	vy: number;
	facing: 1 | -1;
	aim: number;
	hp: number;
	maxHp: number;
	held: Held | null;
	cool: number;
	onGround: boolean;
	drop: number;
	stun: number;
	hurt: number;
	punch: number;
	recoil: number;
	walk: number;
	entering: boolean;
	scale: number;
	// AI
	think: number;
	react: number;
	burst: number;
	rest: number;
	charge: number;
	err: number;
	/** not aware of the player yet (patrolling); `spot` fills 0 → 1 while they can see you, 1 = they wake */
	asleep: boolean;
	spot: number;
	/** where they patrol around, and a pause before turning */
	home: number;
	pause: number;
	zone?: string;
	/** a per-fighter walking speed multiplier (the Simulation room's runner zombies) */
	spd?: number;
	// player moves
	jumps: number;
	dashT: number;
	/** seconds left after a dash ended in which a slide still picks up the dash's speed */
	dashTail?: number;
	/** a perfect dash → slide: seconds left of the speed streak behind you */
	streakT?: number;
	dashCool: number;
	dashDir: 1 | -1;
	/** dashes used since leaving the ground */
	airDash: number;
	/** enemies a Dash Strike already hit in this dash */
	dashHit: number[];
	coyote: number;
	buffer: number;
	/** after a wall jump: steering back into the wall is weak for a moment */
	wallLock: number;
	stepAt: number;
	/** touching a wall in the air: -1 left, 1 right, 0 none */
	wall: number;
	slam: boolean;
	/** the wall side last kicked off (Wall Jump can't use the same side twice before landing / the other wall) */
	lastWall: number;
	/** Flow State: the moves chained since leaving the ground, and how long the bonus lingers after landing */
	flowMoves: string[];
	flowT: number;
	/** Slide Kick: enemies this slide already swept */
	kicked: number[];
	safeT: number;
	laserCool: number;
	quiet: number;
	/** launched by a jump pad: the rise isn't cut short by letting go of jump */
	boost: number;
	/** after a Dash Jump: air steering doesn't bleed the dash's speed for a moment */
	longT: number;
	/** standing, crouching or sliding (the player only) */
	stance: Stance;
	sprint: boolean;
	/** a sprint's kick-off: seconds left of the extra lean (the player only) */
	kick?: number;
	/** Rebirth Demon: seconds left of the 360 after a landing (the painter turns the body round once) */
	spinT?: number;
	/** Shoulder Charge: who this sprint already bowled over (uids; cleared when the sprint stops) */
	chargeHit?: number[];
	/** Drop Shot: this prone came from a drop on the spot (it lasts while ▼ is held) */
	dropped?: boolean;
	slideT: number;
	slideCool: number;
	slideDir: 1 | -1;
	/** after a sprint: the gun comes up when this runs out */
	ready: number;
	/** a dive's direction in the world, how long you still lie flat after it, and whether it already hit someone */
	diveDir: 1 | -1;
	proneT: number;
	tackled: boolean;
	/** a squad mate fighting on your side (their operator id) and the seconds they stay */
	ally?: string;
	allyT?: number;
	/** Holk Haze: the other enemy this one is confused into fighting (uid) */
	foe?: number;
	/** hacked (the hack special's reward): seconds left fighting on your side */
	hacked?: number;
	/** shots left before an enemy's gun runs dry (then it reloads, or throws the empty gun at you) */
	clip?: number;
	/** set alight by the .50 GS: seconds left (they run around in a panic) */
	burn?: number;
	/** gadgets (gadgets.ts): dancing to a Disco Bomb, baked in a Holk Cloud, sucked into a Black Hole (seconds left) */
	dance?: number;
	baked?: number;
	pull?: number;
	/** melee.ts: dizzy from a Frying Pan, blinded by a Plunger (seconds left) */
	dizzy?: number;
	plunger?: number;
}

/** how a fighter's body sits: how far it sinks and how much it tips round the hip (+ = forward). The painter draws the same. */
export function bodyOf(f: Fighter): { drop: number; lean: number } {
	if (!f.player) return { drop: 0, lean: 0 };
	switch (f.stance) {
		case 'crouch':
			return { drop: dropOf(LOW.crouch), lean: 0 };
		case 'slide':
			return { drop: dropOf(LOW.slide), lean: SLIDE_LEAN };
		case 'dive':
			return { drop: 0, lean: f.diveDir * f.facing * DIVE_LEAN };
		case 'prone':
			return { drop: PRONE_DROP, lean: f.diveDir * f.facing * DIVE_LEAN };
		default:
			if (!f.sprint) return { drop: 0, lean: 0 };
			return { drop: 0, lean: (f.onGround ? SPRINT_LEAN : SPRINT_LEAN * 0.7) + KICK_LEAN * Math.max(0, f.kick ?? 0) / KICK_T };
	}
}

/** a point on the standing body (x forward, y from the feet, up = negative) → the world, once the body has sunk and tipped */
export function bodyPoint(f: Fighter, lx: number, ly: number) {
	const { drop, lean } = bodyOf(f);
	const y = ly + BODY.hip;
	const c = Math.cos(lean), s = Math.sin(lean);
	const x2 = lx * c - y * s;
	const y2 = lx * s + y * c - BODY.hip + drop;
	return { x: f.x + f.facing * x2 * f.scale, y: f.y + y2 * f.scale };
}

export interface Bullet {
	x: number;
	y: number;
	vx: number;
	vy: number;
	dmg: number;
	mine: boolean;
	life: number;
	pierce: number;
	hit: number[];
	kind: 'bullet' | 'rocket' | 'thrown' | 'frag' | 'knife';
	/** a thrown weapon: what lands afterwards */
	gun?: Held;
	spin?: number;
	from: number;
	/** an empty gun an enemy threw at you: E catches it in the air and sends it straight back */
	foe?: true;
	/** a secret effect riding on this bullet (perks.ts); bounces left, whether it already bounced, seconds flown, a firework colour */
	perk?: PerkId | 'mini';
	bounce?: number;
	bounced?: boolean;
	age?: number;
	colour?: string;
	/** melee.ts: a blinded enemy's wild shot (hits anyone), a thrown Pitchfork, a bullet sent back by a katana / bat */
	ff?: boolean;
	spear?: boolean;
	/** a long gun thrown hard enough (SWING.impale): flies point first and skewers the first one it hits */
	skewer?: boolean;
	deflected?: boolean;
	/** a Holk Cannon smoke ball (Munchies) */
	holk?: true;
	/** where it left the barrel: the tracer's tail never reaches behind it and starts there while the shot is young (render.ts) */
	ox?: number;
	oy?: number;
}

export interface Pickup {
	uid: number;
	x: number;
	y: number;
	vy: number;
	vx: number;
	gun: Held | null;
	/** a burger: heals */
	heal: number;
	life: number;
	spin: number;
	onGround: boolean;
	/** a throwing knife to pick back up (`ang` = how it sticks) */
	knife?: boolean;
	ang?: number;
	/** loot cash from a killed enemy (walk over it; it slides to you when close) */
	cash?: number;
	/** a gadget crate (gadgets.ts); `uses` = what a dropped one still holds */
	gadget?: GadgetId;
	uses?: number;
	/** a Munchies burger (eaten even at full health) */
	munch?: true;
	/** a holk: Holk Haze when you pick it up */
	haze?: true;
}

export interface Corpse {
	f: Fighter;
	/** the body's points (ragdoll.ts); x / y / vx / vy = its middle, for the camera */
	rag: Rag;
	x: number;
	y: number;
	vx: number;
	vy: number;
	t: number;
	still: boolean;
	/** thrown by the player: seconds it can still knock someone over, and who it already hit */
	fly?: number;
	hits?: number[];
	/** a thrown long gun stuck through the body: the gun, and its angle against the torso (shoulders → hips) */
	stuck?: { id: string; rel: number };
}

/** how far from your hand a body can be grabbed, how fast you walk carrying one, how hard you throw it */
export const GRAB_R = 46;
export const CARRY_SPEED = 0.78;
export const BODY_THROW = 860;
/**
 * "Ta sats" (2026-11-29, the user: "som i verkligheten ta sats lite bakom dig och liksom slänga"): holding THROW pulls the
 * gun / body back behind you, letting go throws it. Seconds to full power, the power of a quick tap and of a full wind-up
 * (× the old fixed throw), and how fast you walk while winding up.
 */
export const WIND_FULL = 0.55;
export const WIND_MIN = 0.4;
export const WIND_MAX = 1.2;
export const WIND_WALK = 0.72;
/** throw power after winding up for `t` seconds */
export const windPower = (t: number) => WIND_MIN + (WIND_MAX - WIND_MIN) * Math.min(1, Math.max(0, t) / WIND_FULL);

/**
 * Swing throw (2026-11-30, the user: "ta sats med musen … som i verkligheten"; later the same day: hold E, swing the arm,
 * let go to throw, no Q key and no timing). While E (or the mouse button, for an empty gun / a body) is held the
 * throwing hand follows the mouse round the shoulder, but with an arm's weight: it can only speed up so fast (`acc`)
 * and swing so fast (`wMax`), so a hard throw needs a long arc (pull it back behind / over your head, then whip it
 * forward). On letting go the thing flies straight at the mouse, at the hand's best speed of the last moment (fading
 * over `fade` s) × the lever (`lever`); no swing = it just drops, a quick tap (< `tap` s) drops a body and keeps a gun.
 * Your running speed is added. `chase` is how hard the hand pulls towards the mouse.
 */
export const SWING = {
	gun: { wMax: 19, acc: 100, lever: 66, chase: 16 },
	body: { wMax: 13.5, acc: 58, lever: 72, chase: 12 },
	/** Quick Throw: a faster arm */
	quickW: 1.15,
	quickAcc: 1.4,
	/** seconds the hand's best speed takes to fade to a third (what you get if you slow down just before letting go) */
	fade: 0.22,
	/** a press shorter than this (s) without a swing is a tap: drops a body, keeps a gun */
	tap: 0.15,
	/** slower than this (px/s) it isn't a throw, it's a drop */
	drop: 220,
	/** a long gun (AR / LMG / sniper / marksman / Pitchfork) flying at least this fast skewers whoever it hits: a kill */
	impale: 800,
	/** thrown gun damage: this much per 100 px/s */
	dmgPer100: 6.5
} as const;
/** long guns that skewer someone when thrown hard enough */
export const SPEAR_KINDS: readonly GunKind[] = ['ar', 'lmg', 'sniper', 'marksman'];
/** the hand's next angle and angular speed when it chases `target` (all radians); pure, tested */
export function swingStep(a: number, w: number, target: number, dt: number, arm: { wMax: number; acc: number; chase: number }) {
	let d = target - a;
	d = Math.atan2(Math.sin(d), Math.cos(d));
	const want = Math.max(-arm.wMax, Math.min(arm.wMax, d * arm.chase));
	const dw = Math.max(-arm.acc * dt, Math.min(arm.acc * dt, want - w));
	const nw = w + dw;
	return { a: a + nw * dt, w: nw };
}

export interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	max: number;
	kind: 'spark' | 'ketchup' | 'smoke' | 'shell' | 'flash' | 'boom' | 'debris' | 'ring' | 'ghost' | 'flame' | 'glitter' | 'pee';
	r: number;
	/** a colour of its own (fireworks glitter, gold sparks) */
	c?: string;
}

/** a lightning bolt on screen (KG-7 Vulcan): its jagged line as flat x, y pairs */
export interface Bolt {
	pts: number[];
	life: number;
	max: number;
}

/** what a secret gun effect sounds like (sound.ts) */
export type PerkFx = 'five' | 'bounce' | 'zap' | 'ignite' | 'gold' | 'burger' | 'cannon' | 'firework' | 'dice';

export interface Splat {
	x: number;
	y: number;
	r: number;
	a: number;
}

export interface Popup {
	x: number;
	y: number;
	text: string;
	t: number;
	tone: 'kill' | 'head' | 'combo' | 'heal' | 'cash' | 'wave' | 'gun' | 'info' | 'alert' | 'stealth' | 'madness';
	/** drawn on the screen (centre), not in the world */
	screen?: boolean;
}

export interface BlockState extends Block {
	open: boolean;
	/** 0 shut … 1 fully open (doors slide up) */
	openT: number;
	gone: boolean;
	/** barricades: damage left, and a short flash when hit */
	hp?: number;
	hitT?: number;
}
export interface Crate {
	x: number;
	y: number;
	w: number;
	h: number;
	vx: number;
	vy: number;
	onGround: boolean;
	gone: boolean;
}
export interface Barrel {
	x: number;
	y: number;
	alive: boolean;
	fuse: number;
}
export interface Laser {
	id: string;
	x: number;
	top: number;
	bottom: number;
	on: boolean;
	/** a switch cut it for good */
	cut?: boolean;
	/** blinking lasers: 0 → 1 in the last moment before they come on (render flickers a warning) */
	warn?: number;
	cycle?: { on: number; off: number; phase?: number };
}
/** a rotten plank (chapter 3): `t` = how long you've stood on it, `down` = seconds until it comes back */
export interface Crumble {
	x: number;
	y: number;
	w: number;
	t: number;
	down: number;
}
/** a hydraulic press (chapter 3): its head's bottom edge `y`, and what it's doing */
export interface Crusher {
	x: number;
	w: number;
	top: number;
	bottom: number;
	y: number;
	phase: 'up' | 'warn' | 'slam' | 'down' | 'rise';
}
/** a crusher's head is this tall; a crumbling plank gives way after CRUMBLE_T on it and is gone CRUMBLE_BACK s */
export const CRUSHER_HEAD = 46;
export const CRUMBLE_T = 0.5;
export const CRUMBLE_BACK = 3.2;
export interface Switch {
	id: string;
	x: number;
	y: number;
	on: boolean;
	opens: string[];
}
export interface KeyCard {
	colour: KeyColour;
	x: number;
	y: number;
	taken: boolean;
}

/** a moving platform's place this frame (and how far it moved since the last one) */
export interface MoverState extends Platform {
	dx: number;
	dy: number;
}
/** a checkpoint: an x line (chapter 1) or a spot to stand on (chapter 2) */
export interface CheckpointSpot {
	x: number;
	y: number;
	line: boolean;
}

export type GameEvent =
	| { t: 'shot'; kind: GunKind; mine: boolean }
	| { t: 'hit'; head: boolean; mine: boolean }
	| { t: 'kill'; head: boolean }
	| { t: 'hurt' }
	| { t: 'boom' }
	| { t: 'punch' }
	| { t: 'throw' }
	| { t: 'wind' }
	| { t: 'knife' }
	| { t: 'takedown' }
	| { t: 'spotted' }
	| { t: 'pickup'; id: string | null }
	| { t: 'cash'; n: number }
	| { t: 'perk'; fx: PerkFx }
	| { t: 'empty' }
	| { t: 'wave'; n: number }
	| { t: 'clear'; n: number }
	| { t: 'door' }
	| { t: 'key' }
	| { t: 'switch' }
	| { t: 'checkpoint' }
	| { t: 'dash' }
	| { t: 'slide' }
	| { t: 'smooth' }
	| { t: 'sativa'; e: 'full' | 'start' | 'end' }
	| { t: 'bleed'; i: number }
	| { t: 'dive' }
	| { t: 'tackle' }
	| { t: 'grab' }
	| { t: 'shield' }
	| { t: 'winded' }
	| { t: 'gadget'; k: GadgetSound }
	| { t: 'melee'; k: MeleeSound }
	| { t: 'madness' }
	| { t: 'special'; k: SpecialKind }
	| { t: 'car'; e: 'start' | 'crash' | 'win' | 'pass' }
	| { t: 'breach'; e: 'charge' | 'boom' | 'shot' | 'hit' | 'kill' | 'head' | 'hurt' | 'hostage' | 'clear' | 'fail' | 'back' }
	| { t: 'loot'; e: 'start' | 'cash' | 'gold' | 'alarm' | 'win' | 'bust' }
	| { t: 'portal'; soft?: boolean }
	| { t: 'smoke'; e: 'start' | 'inhale' | 'puff' | 'big' | 'cough' | 'win' | 'lose' }
	| { t: 'mini'; k: MiniKind; e: string }
	| { t: 'arc'; k: ArcKind; e: 'shot' | 'hit' | 'good' | 'bad' | 'flap' | 'draw' | 'win' | 'lose' }
	| { t: 'squad'; e: 'drop' | 'shot' | 'out' }
	| { t: 'brawl' }
	| { t: 'slam'; big: boolean }
	| { t: 'jump'; n: number }
	| { t: 'wall' }
	| { t: 'land'; hard: boolean }
	| { t: 'step' }
	| { t: 'complete' }
	| { t: 'simOver'; wave: number }
	| { t: 'respawn' }
	| { t: 'dead' }
	/** a recorded clip by name (soundMap.ts, 2026-12-01); `or` = the synth sound to play while the clip isn't loaded */
	| { t: 'sfx'; k: ClipName; or?: GameEvent };

export interface Input {
	left: boolean;
	right: boolean;
	jump: boolean;
	down: boolean;
	fire: boolean;
	pick: boolean;
	holk: boolean;
	dash: boolean;
	nade: boolean;
	knife: boolean;
	gadget: boolean;
	sprint: boolean;
	slide: boolean;
	dive: boolean;
	/** weapon slots (2026-12-08): 1 = primary, 2 = pistol, 3 = the knife with both guns on your back */
	slot1?: boolean;
	slot2?: boolean;
	slot3?: boolean;
	/** call the squad (one mate fights with you for a while) */
	call?: boolean;
	/** the drift run's raw pedals, whatever the bindings: W / ↑ (touch ▲) = gas, Space = handbrake */
	gas?: boolean;
	hb?: boolean;
	/** touch screens: no mouse to swing with, so holding PICK winds up by itself (the old timed wind-up) */
	autoSwing?: boolean;
	aimX: number;
	aimY: number;
}

export const NO_INPUT: Input = { left: false, right: false, jump: false, down: false, fire: false, pick: false, holk: false, dash: false, nade: false, knife: false, gadget: false, sprint: false, slide: false, dive: false, gas: false, hb: false, aimX: W, aimY: FLOOR - 60 };

/** A small seeded random (mulberry32), so tests can replay a run. */
export function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** loot cash per kill (low, high) before headshot ×1.5 / takedown + knife kill ×2 */
export const CASH: Record<EnemyKind, [number, number]> = { random: [10, 25], sweat: [20, 40], shotty: [25, 45], camper: [30, 55], jugg: [200, 300], zombie: [0, 0] };
/** seconds a cash bundle lies before it fades; how close it starts sliding to you */
const CASH_LIFE = 25;
const CASH_PULL = 110;

const ENEMY: Record<EnemyKind, { hp: number; speed: number; range: number; kinds: (GunKind | null)[]; dmg: number; scale: number; score: number }> = {
	random: { hp: 60, speed: 0.78, range: 240, kinds: [null, 'pistol', 'pistol', 'melee'], dmg: 0.2, scale: 1, score: 100 },
	sweat: { hp: 80, speed: 0.95, range: 300, kinds: ['smg', 'ar', 'ar', 'smg'], dmg: 0.2, scale: 1, score: 150 },
	shotty: { hp: 95, speed: 0.9, range: 130, kinds: ['shotgun'], dmg: 0.24, scale: 1, score: 175 },
	camper: { hp: 60, speed: 0.6, range: 520, kinds: ['sniper', 'marksman'], dmg: 0.28, scale: 1, score: 200 },
	jugg: { hp: 650, speed: 0.55, range: 300, kinds: ['lmg'], dmg: 0.18, scale: 1.3, score: 1500 },
	// the Simulation room's zombies (SIM_LEVEL): no gun, they shamble at you and bite (a punch)
	zombie: { hp: 55, speed: 0.42, range: 30, kinds: [null], dmg: 0, scale: 1, score: 80 }
};

const TAGS: Record<EnemyKind, string[]> = {
	random: ['Random#4521', 'xX_Random_Xx', 'noob_master', 'Random#0007', 'bot_frank', 'lagswitch', 'Random#1312', 'casual_carl'],
	sweat: ['TTV_sweatlord', 'tryhard_tim', 'meta_slave', 'sweaty_steve', 'YT_clipfarm', 'cracked_kev'],
	shotty: ['shotty_sam', 'corner_kid', 'doorway_dan', 'one_pump'],
	camper: ['camper_dad', 'bush_wookie', 'tent_tony', 'headglitch'],
	jugg: ['THE JUGGERNAUT', 'BIG RANDOM', 'MEGA SWEAT'],
	zombie: ['ZOMBIE', 'WALKER', 'SIM-Z', 'BRAINS', 'ROTTER', 'GROANER']
};

export interface Stats {
	kills: number;
	heads: number;
	shots: number;
	hits: number;
	bestCombo: number;
}

type Rect = { x: number; y: number; w: number; h: number; slick?: boolean };
const CRATE = 44;
/** jump pads are this wide; spikes this tall */
export const PAD_W = 44;
export const SPIKE_H = 14;

/** a confused enemy's shots are fired at another enemy: they count as yours (they hit enemies, not you) */
const e_foe = (f: Fighter) => !f.player && (f.foe !== undefined || f.ally !== undefined);

export class Mayhem {
	r: () => number;
	t = 0;
	uid = 1;
	level: Level;
	/** the level's width */
	w: number;
	arena: Arena;
	skills: Set<SkillId>;
	player: Fighter;
	/** the opening cutscene (intro.ts): seconds into it, null = not playing; the page asks for it with startIntro() */
	intro: { t: number; cue: number; tossed: boolean } | null = null;
	/** the holk he flicked onto the floor in the intro: flies, lands, lies there glowing until it burns out */
	butt: { x: number; y: number; vx: number; vy: number; a: number; spin: number; down: boolean; life: number } | null = null;
	enemies: Fighter[] = [];
	bullets: Bullet[] = [];
	pickups: Pickup[] = [];
	corpses: Corpse[] = [];
	/** the body the player is carrying (E grabs; hold E + swing + let go throws it, a tap drops it); enemy bullets stop in it */
	carry: Corpse | null = null;
	/** seconds the current body has been carried (the throw hint fades out) */
	carryT = 0;
	#carryPt = 0;
	/** seconds the throw key has been held to wind up (-1 = not winding up), what will fly, and the key that lets it go */
	windup = -1;
	windFor: 'gun' | 'body' | null = null;
	#windKey: 'pick' | 'fire' = 'pick';
	/** a melee weapon picked up off the floor (2026-12-08: one tap of E takes it, hold E + let go throws it); your gun
	 * waits on your back and comes back when it's gone (#meleeFrom = the slot you had out) */
	meleeOnE: Held | null = null;
	#meleeFrom: 1 | 2 | 3 = 1;
	/**
	 * Weapon slots (2026-12-08, the user: "kunna stowa vapnet … lägga det på ryggen. Plus tre platser att byta mellan:
	 * primary på 1, secondary på 2 och kniv på 3"). `backs` = the guns that are NOT in your hand: [primary, pistol].
	 * Your hand (player.held) is one of them, the knife (3), a melee weapon off the floor, or nothing. A gun's place is
	 * its kind: a pistol is a secondary, everything else a primary.
	 */
	backs: [Held | null, Held | null] = [null, null];
	/** where the mouse is (world), for E: it picks up what you point at */
	#aimAt = { x: 0, y: 0 };
	/** the hand's best speed of the last moment (px/s, fades fast): what the throw gets, so you needn't let go at the exact frame */
	#swingRecent = 0;
	/** the swing throw: the throwing hand's angle round the shoulder (world radians), its angular speed, the facing kept while swinging */
	swingA = 0;
	swingW = 0;
	#swingFace: 1 | -1 = 1;
	/** the hand's speed right now (px/s, what a throw would get) and the best of this swing: the HUD's timing meter */
	swingSpeed = 0;
	swingPeak = 0;
	/** this wind-up is the touch kind (Input.autoSwing) */
	autoSwing = false;
	parts: Particle[] = [];
	splats: Splat[] = [];
	popups: Popup[] = [];
	events: GameEvent[] = [];
	blocks: BlockState[];
	crates: Crate[];
	barrels: Barrel[];
	lasers: Laser[];
	switches: Switch[];
	keys: KeyCard[];
	have = new Set<KeyColour>();
	score = 0;
	combo = 0;
	comboT = 0;
	holk = 40;
	holkOn = false;
	/** "Hitta sativan": the meter (0–SATIVA.max), the bonus time left, the drag pose time left, full and waiting for a jump */
	sativa = 0;
	sativaT = 0;
	sativaToke = 0;
	sativaReady = false;
	#sativaRecent: string[] = [];
	#sativaIdle = 0;
	#catchBuf = 0;
	shake = 0;
	grenades = 0;
	knives = KNIVES_START;
	/** loot cash picked up this run (the page banks every pickup at once, from the `cash` events) */
	cash = 0;
	/** a short slow-motion kill cam (takedowns, knife headshots) */
	slowT = 0;
	/** the PPSh-41's spin-up, 0 … 1 (it fires faster the longer you hold the trigger; the barrel glows) */
	heat = 0;
	/** set by the page: where the player's gun picture's barrel tip is, [ahead, down] from the fist in world units (null = not drawn yet) */
	tipOf: ((gunId: string) => [number, number] | null) | null = null;
	/** lightning bolts on screen (KG-7 Vulcan) */
	bolts: Bolt[] = [];
	/** a funny name for the next kill's popup that pays nothing extra (unlike #label): GOLDEN BULLET, TOASTED … */
	#flair = '';
	/** sprint / slide / dive fuel (the bar under Holk Time); `winded` = ran dry, no sprint until it's back to STAM.winded */
	stamina: number = STAMINA_MAX;
	winded = false;
	/** > 0 = you tried something without the stamina for it (the bar flashes) */
	staminaFlash = 0;
	#stamRest = 0;
	/** the Madness bar, 0–MADNESS_MAX: kills fill it (see MADNESS_GAIN) */
	madness = 0;
	get madnessFull() {
		return this.madness >= MADNESS_MAX;
	}
	/** seconds left before the bar fills again after a special */
	madnessCool = 0;
	/** a Madness special going on (the world stands still meanwhile) */
	special: Special | null = null;
	/** the next special to set off instead of a random one (tests and check scripts) */
	nextSpecial: SpecialKind | null = null;
	/** the Simulation room's lab settings (simLab.ts): god mode, endless ammo, waves, the Madness specials on repeat */
	lab: LabSettings | null = null;
	#specialWait = 0;
	/** seconds into the MADNESS BAR FULL title card (-1 = none) */
	madnessCard = -1;
	/** the card is a faint instead (the Simulation room); `faintIn` = seconds left of the fade back in */
	madnessFaint = false;
	faintIn = 0;
	/** how many times the bar has filled this level: the title card rotates its lines with it (madnessCard.ts) */
	madnessFills = 0;
	/** the squad airdrop: your squad mates in the level (their look: `tag` = a seat 0–2), seconds left, still under a chute */
	mates: Fighter[] = [];
	mateT = 0;
	chutes = new Set<number>();
	/** Munchies: seconds left, burgers eaten, the next burger's timer */
	munchT = 0;
	/** Holk Haze: seconds left */
	hazeT = 0;
	/** a secret (the user, 2026-11-30): type "cousins favorite color" and you turn round and pee where you stand.
	 *  Seconds of peeing left, which way you face while at it, and the puddle it leaves (fades away) */
	pee = 0;
	peeFace: 1 | -1 = 1;
	puddle: { x: number; y: number; r: number; t: number } | null = null;
	/** squad mates fighting with you, squad calls left, and the operator you play (never called in) */
	allies: Fighter[] = [];
	calls: number = SQUAD_CALL.calls;
	me = 'abscar';
	munchAte = 0;
	#munchSpawn = 0;
	/** the gun you had before the Holk Cannon (undefined = none saved) */
	#munchGun: Held | null | undefined = undefined;
	/** seconds of super speed + fire bullets left (the car run's reward) */
	boostT = 0;
	/** the arcade specials' rewards: the world in slow motion (trip), enemies on your side (hack) */
	slowmoT = 0;
	hackT = 0;
	/** the reward timers running now, for the HUD */
	get buffs() {
		const out: { id: 'boost' | 'slowmo' | 'hack' | 'turbo' | 'springs' | 'freeze' | 'hook'; left: number; max: number }[] = [];
		if (this.boostT > 0) out.push({ id: 'boost', left: this.boostT, max: Math.max(BOOST_T, this.boostT) });
		if (this.slowmoT > 0) out.push({ id: 'slowmo', left: this.slowmoT, max: SLOWMO_T });
		if (this.hackT > 0) out.push({ id: 'hack', left: this.hackT, max: HACK_T });
		out.push(...this.gear.buffs());
		return out;
	}
	/** the player sits in the car (not drawn) */
	get inCar() {
		const s = this.special;
		return !!s && s.kind !== 'showdown' && (s.phase === 'drive' || ((s.kind === 'car' || s.kind === 'drift') && s.phase === 'arrive' && s.t >= CAR_ARRIVE * 0.92));
	}
	/** a special that fills the whole screen (car run, first-person breach, loot rush): no HUD, no level */
	get takeover() {
		const s = this.special;
		return !!s && !!(s.run || s.drift || s.room || s.loot || s.smoke || s.mini || s.arc);
	}
	/** the rooms behind the gates (rooms.ts); the level's own width / top (the rooms lie beyond it) */
	rooms: RoomState[] = [];
	mainW = 0;
	mainTop = 0;
	/** jump the camera straight to where it should be (after a portal / room door) */
	#snap = false;
	/** the room you're in (null = the level itself) */
	get room() {
		const p = this.player.hp > 0 ? this.player : (this.corpses.find((c) => c.f.player) ?? this.player);
		if (p.x <= this.mainW) return null;
		return this.rooms.find((r) => p.x >= r.x0 - 40 && p.x <= r.x1 + 40) ?? null;
	}
	/** portal doors (levels.ts), and a white flash after going through one */
	portals: PortalState[] = [];
	portalT = 0;
	/** the portal door you stand at (the page / art shows "E: ENTER") */
	get portalNear() {
		const p = this.player;
		if (p.hp <= 0) return null;
		return this.portals.find((o) => Math.abs(o.x - p.x) < PORTAL_REACH && Math.abs(o.y - p.y) < 14) ?? null;
	}
	/** the label for the next kill's popup (TAKEDOWN …), set right before the killing blow */
	#label = '';
	/** the camera's top-left corner in the world */
	cam = { x: 0, y: H - VH };
	/** the Simulation room (SIM_LEVEL): the wave you're on, zombies still to come in it, the pause before the next one */
	wave = 0;
	toSpawn = 0;
	waveT = 0;
	#spawnT = 0;
	totalEnemies: number;
	deaths = 0;
	time = 0;
	checkpoint = 0;
	respawnX: number;
	respawnY = FLOOR;
	respawnT = 0;
	/** the world's top edge (0 for chapter 1; tall levels go up into negative y) */
	top = 0;
	movers: MoverState[] = [];
	/** static platforms + raised belts + standing planks + the moving ones where they are now */
	plats: Platform[] = [];
	crumbles: Crumble[] = [];
	crushers: Crusher[] = [];
	#fixedPlats: Platform[] = [];
	cps: CheckpointSpot[] = [];
	/** rising sludge: its surface y (Infinity = none) and a pause after a respawn */
	flood = Infinity;
	floodWait = 0;
	#camLook = 0;
	/** the camera's lead the way you're moving (smoothed), so a fast run or a dash doesn't leave you at the edge */
	#camLead = 0;
	windUsed = false;
	complete = false;
	/** the bonus level whose secret entrance you stepped into (set with complete) */
	foundSecret: string | null = null;
	/** the run is over: true after the level is completed (the page shows the result) */
	over = false;
	overT = 0;
	stats: Stats = { kills: 0, heads: 0, shots: 0, hits: 0, bestCombo: 0 };
	#prev: Input = NO_INPUT;
	/** the jump key is held (higher jumps) / where the player steers (wall slide) */
	#held = false;
	/** air jumps the skills allow (1 = none, 2 = Double Jump, 3 = Triple Jump) */
	#maxJumps = 1;
	/** settings: let go of jump early for a short hop (off = every jump is a full jump) */
	shortHop = true;
	/** game speed (Settings): the whole step runs on dt × pace, so everything slows evenly and jumps reach as far */
	pace = 1;
	/** the player's gravity, × (Dagens snedtändning's moon rule: dailyTwist.ts) */
	gravK = 1;
	/** the feel sliders (feel.ts): the live knobs, except on speedrun levels (a fair board) */
	get feel(): Readonly<Feel> {
		return this.level.speedrun ? FEEL_BASE : FEEL;
	}
	#wasHeld = false;
	#want = 0;
	/** double-tap sprint (2026-11-29): the last tapped direction, how long a second tap still counts, and the run it started */
	#tapDir = 0;
	#tapT = 0;
	#tapRun = 0;
	/** a fresh double-tap still owes its kick-off hop (2026-11-30, the user: "alltid hoppa till åt det hållet … innan han
	 *  börjar springa"): it always kicks, however fast you switch sides, even if it has to wait until you land */
	#tapKick = false;
	/** seconds since the player last sprinted (a new kick-off needs KICK_GAP) */
	#sinceSprint = 99;
	/** the enemy you're in a Madness Brawl with (the page shows the fight; the level waits) */
	brawl: Fighter | null = null;
	#brawlCool = 0;
	/** the Brawl setting: off = walking into enemies starts nothing */
	brawlOn = true;
	#startGun: string;
	#kit: GunStats | null;
	/** the crazy toys (gadgets.ts): one slot, rocket boots fuel, their projectiles and fields */
	kit: Gadgets;
	/** speedrun gear: the grappling hook, spring shoes, crystals, Holk Energy, the Freeze Watch, ziplines (gear.ts) */
	gear!: Gear;
	/** climb surfaces and ledges (climb.ts) */
	climb!: Climb;
	/** the machines' clock (lasers, presses, moving platforms): stands still under a Freeze Watch */
	mechT = 0;
	/** the melee weapons' specials (melee.ts) */
	melee: MeleeKit;
	/** The Cave (cave.ts): items, ore, camps and the map, when this run is the cave */
	cave: CaveRun | null = null;
	/** Run Home (homeRun.ts): the bag, the dogs and traps, the clock */
	home: HomeRun | null = null;
	/** Kebabrundan (kebab.ts): the kebab's heat, on the level that has one */
	kebab: KebabRun | null = null;
	/** stealth levels (stealth.ts): the shared JAG SER DIG meter, the alarm, hiding spots, lights */
	stealth: StealthRun | null = null;

	constructor(levelId: string = LEVELS[0].id, start: string = STARTER, skills: Iterable<SkillId> = [], seed = Date.now(), kit: GunStats | null = null, custom: Level | null = null) {
		this.r = rng(seed);
		this.kit = new Gadgets(this, seed);
		this.melee = new MeleeKit(this, seed);
		const base = custom ?? LEVEL_BY_ID.get(levelId) ?? (levelId === CAVE_LEVEL.id ? CAVE_LEVEL : levelId === HOME_LEVEL.id ? HOME_LEVEL : LEVELS[0]);
		// the rooms behind the level's gates, picked at random for this run (rooms.ts)
		const built = withRooms(base, seed);
		this.level = built.level;
		this.rooms = built.rooms.map((r) => ({ ...r, entered: false, cleared: false, done: false }));
		this.mainW = base.w;
		this.mainTop = base.top ?? 0;
		const L = this.level;
		this.w = L.w;
		this.skills = new Set(skills);
		this.arena = { id: L.theme, platforms: L.platforms };
		this.blocks = L.blocks.map((b) => ({ ...b, open: false, openT: 0, gone: false, hp: b.kind === 'barricade' ? (b.hp ?? BARRICADE_HP) : undefined, hitT: 0 }));
		this.crates = L.crates.map((c) => ({ x: c.x, y: (c.y ?? FLOOR) - CRATE, w: CRATE, h: CRATE, vx: 0, vy: 0, onGround: true, gone: false }));
		this.barrels = L.barrels.map((b) => ({ x: b.x, y: b.y ?? FLOOR, alive: true, fuse: 0 }));
		this.lasers = L.lasers.map((l) => ({ id: l.id, x: l.x, top: l.top, bottom: l.bottom ?? FLOOR, on: true, cycle: l.cycle }));
		this.switches = L.switches.map((s) => ({ ...s, on: false }));
		this.keys = L.keys.map((k) => ({ ...k, taken: false }));
		this.portals = (L.portals ?? []).map((o) => ({ id: o.id, x: o.x, y: o.y ?? FLOOR, to: o.to, style: o.style, paid: false }));
		this.top = L.top ?? 0;
		this.movers = (L.movers ?? []).map((m) => ({ x: m.x, y: m.y, w: m.w, dx: 0, dy: 0 }));
		this.#fixedPlats = [...L.platforms, ...(L.belts ?? []).filter((b) => (b.y ?? FLOOR) < FLOOR - 1).map((b) => ({ x: b.x, y: b.y!, w: b.w }))];
		this.crumbles = (L.crumbles ?? []).map((c) => ({ ...c, t: 0, down: 0 }));
		this.crushers = (L.crushers ?? []).map((c) => {
			const top = c.top ?? (c.bottom ?? FLOOR) - 160; // low enough to stay in view, high enough to run under
			return { x: c.x, w: c.w, top, bottom: c.bottom ?? FLOOR, y: top, phase: 'up' as const };
		});
		this.gear = new Gear(this);
		this.climb = new Climb(this);
		this.#mechanics(0);
		this.#placeMovers();
		this.cps = L.checkpoints.map((c) => (typeof c === 'number' ? { x: c, y: FLOOR, line: true } : { x: c[0], y: c[1], line: false }));
		if (L.flood) {
			this.flood = FLOOR + 40;
			this.floodWait = L.flood.delay ?? 3;
		}
		this.#startGun = start;
		this.#kit = kit && kit.id === start ? kit : null;
		const sy = L.startY ?? FLOOR;
		this.player = this.#fighter(true, 'player', L.start, sy, this.#playerGun());
		// a primary to start with: the starter pistol rides on your back as the secondary (2)
		if (this.slotOf(this.player.held!) === 1) this.backs[1] = { id: STARTER, ammo: gunOf(STARTER).mag };
		this.player.hp = this.player.maxHp = this.skills.has('skin') ? 140 : 100;
		this.respawnX = L.start;
		this.respawnY = sy;
		this.grenades = this.skills.has('frag') ? 3 : 0;
		this.knives = this.knivesStart;
		this.stamina = this.staminaMax;
		if (this.skills.has('starter')) this.holk = 100;
		// the level's own enemies and guns first, the rooms' after (so a level plays out the same with or without rooms)
		const spawnAll = (list: Level['enemies']) => {
			for (const s of list) this.#spawn(s.kind, s.x, s.y ?? FLOOR, s.zone, s.gun);
		};
		spawnAll(L.enemies.slice(0, base.enemies.length));
		for (const g of L.guns.slice(0, base.guns.length)) this.#floorGun(g);
		// the rooms draw from a random series of their own, so the level's own randomness stays as it was
		const mainR = this.r;
		this.r = rng(seed ^ 0x51ed27);
		spawnAll(L.enemies.slice(base.enemies.length));
		for (const g of L.guns.slice(base.guns.length)) this.#floorGun(g);
		this.r = mainR;
		this.totalEnemies = this.enemies.length;
		for (const b of L.burgers) this.pickups.push({ uid: this.uid++, x: b.x, y: (b.y ?? FLOOR) - 6, vx: 0, vy: 0, gun: null, heal: 35, life: 1e9, spin: 0, onGround: true });
		this.cam.x = Math.max(0, Math.min(this.w - VW, L.start - VW / 3));
		this.cam.y = Math.max(this.top, Math.min(H - VH, sy - 60 - VH * 0.55));
		this.kit.place();
		this.melee.place();
		if (L.cave) this.cave = new CaveRun(this, L.cave);
		if (L.home) this.home = new HomeRun(this);
		if (L.kebab) this.kebab = new KebabRun();
		if (L.stealth) this.stealth = new StealthRun(this, L.stealth);
		this.popups.push({ x: 0, y: 0, text: L.name.toUpperCase(), t: 0, tone: 'wave', screen: true });
		if (L.sim) this.waveT = 2.5;
		this.melee.picked(this.player.held?.id);
	}

	/** a gun lying on the floor at the start (a random gun of its kind) */
	#floorGun(g: Level['guns'][number]) {
		const list = weaponsOfKind(g.kind);
		const w = list[Math.floor(this.r() * list.length)] ?? OUT_WEAPONS[0];
		const gs = gunOf(w.id);
		this.pickups.push({ uid: this.uid++, x: g.x, y: (g.y ?? FLOOR) - 6, vx: 0, vy: 0, gun: { id: w.id, ammo: this.#mag(gs) }, heal: 0, life: 1e9, spin: 0, onGround: true });
	}

	// --- for gadgets.ts ---
	/** the next kill's popup label (TAKEDOWN …) */
	set label(v: string) {
		this.#label = v;
	}
	/** damage from the player (a kill scores like any other) */
	hurtBy(f: Fighter, dmg: number, head: boolean, kx: number, ky: number) {
		this.#damage(f, dmg, head, this.player, kx, ky);
		this.#label = '';
	}
	/** an explosion of the player's */
	blast(x: number, y: number, size = 1) {
		this.#boom(x, y, true, size);
	}
	groundAt(x: number) {
		return this.#onGroundAt(x);
	}
	/** something to stand on just below (x, y): the ground, a platform or the top of a solid (climb.ts) */
	footing(x: number, y: number) {
		return this.#footing(x, y);
	}
	/**
	 * the opening cutscene (intro.ts, 2026-12-03): a strut's walk that ends at the level's start, from the left when
	 * there's room there, else from the start a stretch into the level (never over a gap, into a wall or up to an enemy);
	 * the level holds still until he has had his drag and flicked the holk away
	 */
	startIntro() {
		const p = this.player;
		const sol = this.solids();
		/** how far he can walk from the start in a direction before a gap, a wall or an enemy */
		const room = (dir: 1 | -1) => {
			let k = 0;
			for (; k < INTRO_DIST; k += 8) {
				const x = p.x + dir * (k + 8);
				if (x < 24 || x > this.mainW - 24) break;
				if (p.y >= FLOOR - 1 && !this.#onGroundAt(x)) break;
				if (sol.some((b) => x > b.x - 14 && x < b.x + b.w + 14 && p.y - 20 > b.y && p.y - 60 < b.y + b.h)) break;
				if (this.enemies.some((e) => Math.abs(e.x - x) < 160 && Math.abs(e.y - p.y) < 120)) break;
			}
			return k;
		};
		const back = room(-1);
		this.intro = { t: 0, cue: 0, tossed: false };
		if (back >= 140) {
			this.#introTo = p.x;
			p.x -= back;
		} else if (p.x - back <= 32 && !this.room) {
			// the level's left edge is close: he walks in from off the picture (a little past the start if it's that close)
			this.#introTo = p.x + Math.min(room(1), Math.max(0, 150 - (p.x + 40)));
			p.x = -40;
		} else {
			this.#introTo = p.x + room(1);
		}
		// the level's name card waits until he's done
		this.#introCards = this.popups.filter((u) => u.screen && u.tone === 'wave');
		this.popups = this.popups.filter((u) => !this.#introCards.includes(u));
		p.facing = 1;
		p.vx = 0;
		this.#snap = true;
		this.#camera(0, { ...this.#prev, aimX: p.x + 200, aimY: p.y - 60 });
	}
	/** where his walk-in ends */
	#introTo = 0;
	/** the name card held back during the cutscene */
	#introCards: Mayhem['popups'] = [];
	#introDone() {
		this.intro = null;
		for (const u of this.#introCards) this.popups.push({ ...u, t: 0 });
		this.#introCards = [];
	}
	/** skip the cutscene: he stands at the start with the gun out, the holk already on the floor */
	skipIntro() {
		if (!this.intro) return;
		const p = this.player;
		p.x = this.#introTo;
		p.vx = 0;
		if (!this.intro.tossed) this.#tossButt(true);
		this.#introDone();
		this.#snap = true;
	}
	#tossButt(onFloor: boolean) {
		const p = this.player;
		const x = p.x + p.facing * 26;
		const y = p.y - 50;
		this.butt = onFloor
			? { x: p.x + p.facing * 46, y: p.y - 2, vx: 0, vy: 0, a: 0.15, spin: 0, down: true, life: 25 }
			: { x, y, vx: p.facing * 150, vy: 60, a: 0.8, spin: p.facing * 14, down: false, life: 25 };
		if (this.intro) this.intro.tossed = true;
	}
	#introStep(dt: number, inp: Input, press: (k: keyof Input) => boolean) {
		const it = this.intro!;
		const p = this.player;
		// any key (or a click / tap) skips it
		if ((['jump', 'fire', 'use', 'dive', 'left', 'right', 'down', 'pick', 'holk', 'dash', 'nade', 'knife', 'gadget', 'call', 'slide'] as (keyof Input)[]).some((k) => press(k))) {
			this.skipIntro();
			return;
		}
		it.t += dt;
		const walking = it.t < INTRO_END.walk + 0.4 && p.x < this.#introTo - 0.5;
		p.vx = walking ? INTRO_SPEED : 0;
		if (walking && p.x + INTRO_SPEED * dt > this.#introTo) p.vx = (this.#introTo - p.x) / Math.max(dt, 1e-3);
		p.facing = 1;
		// off the left edge the physics would push him back in: walk him there by hand (he's on the floor)
		if (p.x < 24) {
			p.x += p.vx * dt;
			p.walk += Math.abs(p.vx) * dt * 0.05;
			p.onGround = true;
		} else this.#physics(p, dt);
		if (!walking) p.vx = 0;
		while (it.cue < INTRO_CUES.length && it.t >= INTRO_CUES[it.cue][0]) this.events.push({ t: 'smoke', e: INTRO_CUES[it.cue++][1] });
		// the lighter's flame catches: a few sparks at the tip
		if (it.t >= INTRO_CUES[0][0] && it.t < INTRO_CUES[0][0] + 0.12 && this.r() < 0.6)
			this.parts.push({ x: p.x + 24, y: p.y - 79, vx: (this.r() - 0.3) * 90, vy: -30 - this.r() * 60, life: 0.3, max: 0.3, kind: 'spark', r: 1.2 });
		// the drag: thin smoke curls off the ember
		if (it.t > INTRO_CUES[0][0] && it.t < INTRO_TOSS && this.r() < dt * 9)
			this.parts.push({ x: p.x + 26 + this.r() * 4, y: p.y - 80, vx: 6 + this.r() * 10, vy: -26 - this.r() * 20, life: 1.1, max: 1.1, kind: 'smoke', r: 2 + this.r() * 2, c: 'holk' });
		// blowing it out: a stream of puffs out of the mouth, forward and up
		if (it.t >= INTRO_BLOW.from && it.t < INTRO_BLOW.to && this.r() < dt * 16)
			this.parts.push({ x: p.x + 14, y: p.y - 80, vx: 60 + this.r() * 50, vy: -18 - this.r() * 24, life: 1.2, max: 1.2, kind: 'smoke', r: 2.5 + this.r() * 3, c: 'holk' });
		if (!it.tossed && it.t >= INTRO_TOSS) this.#tossButt(false);
		this.#buttStep(dt);
		this.#world(dt, dt);
		this.#camera(dt, { ...inp, aimX: p.x + 200, aimY: p.y - 60 });
		if (it.t >= INTRO_LEN) this.#introDone();
	}
	// ---------- A SCENE IN THE LEVEL (scenes.ts, the Director; 2026-12-09, the user: "i slutet av en bana kommer man in i
	// ett rum, en cutscene spelas som ser ut som spelet … sen kommer en boss och då tar jag över igen") ----------
	/** the Director's scenes that start at a place in this level, waiting for you to get there (the page hands them in) */
	cuts: Scene[] = [];
	/** nobody but you does anything by himself (the Director's recording stage) */
	noThink = false;
	/** the scene that is playing: its clock (ms), where it is anchored, between which x you may be walked, everyone right now */
	/** `roles`: the level's own enemies that play an actor (by the actor's place in the list); `hide`: their uids, not drawn meanwhile */
	cut: { s: Scene; t: number; ax: number; ay: number; lo: number; hi: number; shot: SceneShot; roles: Map<number, Fighter>; hide: Set<number> } | null = null;
	/** scenes that have played to the end (or were skipped) in this run: the page remembers the "only the first time" ones */
	cutEnded: string[] = [];
	#cutLib: Lib = { move: () => null, take: () => null };
	setScenes(list: Scene[], lib: Lib) {
		this.#cutLib = lib;
		this.cuts = list.filter((s) => s.when.k === 'level' && s.when.level === this.level.id && s.actors.length > 0);
	}
	/**
	 * play a scene right here: the level holds still (nobody thinks, shoots or gets hurt), the actors are drawn instead of
	 * you (render.ts cutActors), you follow the actor that is "you", and when it ends you stand where he ended
	 */
	startScene(s: Scene, ax = this.player.x) {
		if (this.cut || !s.actors.length) return false;
		const p = this.player;
		const rm = this.room;
		this.cuts = this.cuts.filter((x) => x.id !== s.id);
		this.cut = { s, t: 0, ax, ay: p.y, lo: rm ? rm.x0 + 24 : 24, hi: rm ? rm.x1 - 24 : this.mainW - 24, shot: sceneAt(s, 0, this.#cutLib), roles: new Map(), hide: new Set() };
		// THE LEVEL'S OWN ENEMIES TAKE THE PARTS (2026-12-09: a recorded fight played where its enemies still stand showed
		// them twice): an actor that is an enemy kind is played by the nearest living enemy of that kind near his start.
		// He is not drawn while the scene plays, and afterwards he is where the scene left him (#cutDone)
		s.actors.forEach((a, i) => {
			if (a.who === 'you') return;
			const sx = ax + a.x, sy = p.y + (a.y ?? 0);
			let best: Fighter | null = null, bd = CUT_ROLE_NEAR;
			for (const e of this.enemies) {
				if (e.hp <= 0 || e.kind !== a.who || this.cut!.hide.has(e.uid) || Math.abs(e.y - sy) > 160) continue;
				const d = Math.abs(e.x - sx);
				if (d < bd) (best = e), (bd = d);
			}
			if (best) {
				this.cut!.roles.set(i, best);
				this.cut!.hide.add(best.uid);
			}
		});
		// nothing already in the air may hit anyone when the level starts again
		this.bullets = [];
		this.holkOn = false;
		p.vx = 0;
		p.vy = 0;
		this.#cutPlace();
		return true;
	}
	/** the Director's "try it in the level": no opening cutscene, straight to the scene's own spot when there is floor there */
	tryScene(s: Scene, lib: Lib) {
		this.#cutLib = lib;
		this.skipIntro();
		const p = this.player;
		let ax = p.x;
		if (s.when.k === 'level' && s.when.level === this.level.id) {
			const x = Math.max(24, Math.min(this.mainW - 24, s.when.x));
			if (this.#onGroundAt(x) && !this.solids().some((b) => x > b.x - 14 && x < b.x + b.w + 14 && FLOOR - 4 > b.y && FLOOR - 70 < b.y + b.h)) {
				p.x = ax = x;
				p.y = FLOOR;
				p.onGround = true;
			}
		}
		this.#snap = true;
		return this.startScene(s, ax);
	}
	/** you follow the actor that is you (kept inside the level / the room), so the camera does too */
	#cutPlace(shot = this.cut!.shot) {
		const k = this.cut!;
		const p = this.player;
		const me = shot.actors.find((a) => a.who === 'you');
		if (me) {
			p.x = Math.max(k.lo, Math.min(k.hi, k.ax + me.x));
			p.facing = me.pose.facing;
		}
		p.vx = 0;
		p.vy = 0;
	}
	/** the scene lets go: you stand where your actor ended (back at the anchor when there is no floor there), gun out */
	#cutDone() {
		const k = this.cut;
		if (!k) return;
		const p = this.player;
		const end = sceneAt(k.s, sceneMs(k.s, this.#cutLib), this.#cutLib);
		this.#cutPlace(end);
		if (!this.#footing(p.x, p.y)) p.x = Math.max(k.lo, Math.min(k.hi, k.ax));
		// the enemies that played a part: lying where they fell in the scene (a body, no drops, no cash), or standing where it left them
		for (const [i, e] of k.roles) {
			const a = end.actors[i];
			if (!a || !this.enemies.includes(e)) continue;
			const x = k.ax + a.x, y = k.ay + a.y;
			if (a.rag) {
				const rag = makeRag(x, y, e.scale, a.rag.facing, 0, 0, 0, 0, false, () => 0.5);
				if (a.rag.pts.length === rag.p.length)
					rag.p.forEach((q, n) => {
						q.x = q.px = x + a.rag!.pts[n].x;
						q.y = q.py = y + a.rag!.pts[n].y;
					});
				e.hp = 0;
				e.held = null;
				this.enemies = this.enemies.filter((o) => o !== e);
				// (it counts as a kill, so a level that wants everyone down can still be finished)
				this.stats.kills++;
				this.corpses.push({ f: e, rag, ...ragCenter(rag), t: 0, still: false });
			} else {
				if (this.#footing(x, y)) (e.x = x), (e.y = y);
				e.facing = a.pose.facing;
				e.vx = e.vy = 0;
			}
		}
		this.cut = null;
		this.cutEnded.push(k.s.id);
	}
	skipScene() {
		this.#cutDone();
	}
	#cutStep(dt: number, inp: Input, press: (k: keyof Input) => boolean) {
		const k = this.cut!;
		const p = this.player;
		// jump / use / fire skips it (not in the first moment: you may have been shooting your way in)
		if (k.t > 400 && (['jump', 'use', 'fire', 'pick'] as (keyof Input)[]).some((b) => press(b))) {
			this.#cutDone();
			return;
		}
		k.t += dt * 1000;
		k.shot = sceneAt(k.s, k.t, this.#cutLib);
		this.#cutPlace();
		this.t += dt;
		this.#world(dt, dt);
		this.#camera(dt, { ...inp, aimX: p.x + p.facing * 200, aimY: p.y - 60 });
		if (k.shot.done) this.#cutDone();
	}
	/** have you reached a waiting scene's spot? (in the level itself, on your feet, nothing else going on) */
	#cutCheck() {
		const p = this.player;
		if (p.hp <= 0 || this.complete || this.inCar || !p.onGround || p.x > this.mainW) return;
		const s = this.cuts.find((c) => c.when.k === 'level' && p.x >= c.when.x - 2);
		if (s && s.when.k === 'level') this.startScene(s, Math.max(24, Math.min(this.mainW - 24, s.when.x)));
	}

	/** the flicked holk: falls, bounces once, lies glowing and burns out */
	#buttStep(dt: number) {
		const b = this.butt;
		if (!b) return;
		b.life -= dt;
		if (b.life <= 0) {
			this.butt = null;
			return;
		}
		if (b.down) return;
		const y0 = b.y;
		b.vy += GRAV * 0.6 * dt;
		b.x += b.vx * dt;
		b.y += b.vy * dt;
		b.a += b.spin * dt;
		let land = b.y >= FLOOR - 2 && this.#onGroundAt(b.x) ? FLOOR - 2 : 0;
		if (!land) for (const pl of this.plats) if (y0 <= pl.y - 2 && b.y >= pl.y - 2 && b.x > pl.x && b.x < pl.x + pl.w) land = pl.y - 2;
		if (land) {
			b.y = land;
			if (b.vy > 140) {
				// one little bounce, a puff of sparks
				b.vy = -b.vy * 0.3;
				b.vx *= 0.5;
				b.spin *= 0.4;
				for (let i = 0; i < 6; i++) this.parts.push({ x: b.x, y: b.y, vx: (this.r() - 0.5) * 120, vy: -40 - this.r() * 80, life: 0.35, max: 0.35, kind: 'spark', r: 1.2 });
			} else {
				b.down = true;
				b.vx = b.vy = 0;
				b.a = 0.12 * Math.sign(b.spin || 1);
			}
		}
		if (b.y > H + 200) this.butt = null;
	}
	noise(x: number, y: number, r: number) {
		this.#noise(x, y, r);
	}
	/** a throwing knife at an angle, not taken from your own knives (the Knife Bundle) */
	knifeAt(ang: number) {
		const f = this.player;
		const s = this.#shoulder(f);
		const sp = 820;
		this.bullets.push({ x: s.x + Math.cos(ang) * 14, y: s.y + Math.sin(ang) * 14, vx: Math.cos(ang) * sp + f.vx * 0.2, vy: Math.sin(ang) * sp - 40, dmg: 70, mine: true, life: 2, pierce: 0, hit: [], kind: 'knife', spin: 22 * f.facing, from: f.uid });
		this.events.push({ t: 'knife' });
	}

	// --- for melee.ts ---
	/** the next kill's popup name (pays nothing extra, unlike label) */
	set flair(v: string) {
		this.#flair = v;
	}
	/**
	 * A hit from one of the player's melee weapons: everyone within `reach` in front (all round with `round`) and
	 * `arc` up or down from the shoulder. An unaware enemy with their back to you is a silent takedown, like a punch.
	 * `fly` = a killed body flies and bowls others over; `flair` = the kill popup's name. Returns who got hit.
	 */
	strike(f: Fighter, reach: number, arc: number, dmg: number, kx: number, ky: number, o: { round?: boolean; stun?: number; fly?: number; flair?: string } = {}): Fighter[] {
		if (f.player) dmg *= 1 + this.gymPower;
		const s = this.#shoulder(f);
		const hits: Fighter[] = [];
		for (const e of [...this.enemies]) {
			if (e.hp <= 0) continue;
			const dx = e.x - f.x;
			const dy = e.y - BODY.shoulder * e.scale - s.y;
			if (Math.abs(dx) > reach + BODY.half * e.scale || Math.abs(dy) > arc) continue;
			const side = (Math.abs(dx) < 4 ? f.facing : Math.sign(dx)) as 1 | -1;
			if (!o.round && side !== f.facing && Math.abs(dx) > 10) continue;
			hits.push(e);
			if (e.asleep && (e.facing === side || e.stun > 0)) {
				this.#label = 'TAKEDOWN';
				this.slowT = 0.5;
				this.shake = Math.max(this.shake, 6);
				this.events.push({ t: 'takedown' });
				this.#damage(e, 9999, false, f, side * 260, -200);
				continue;
			}
			e.vx += side * kx;
			e.vy = Math.min(e.vy, ky);
			e.stun = Math.max(e.stun, o.stun ?? 0.35);
			e.asleep = false;
			if (o.flair) this.#flair = o.flair;
			this.#damage(e, dmg, false, f, side * kx, ky);
			if (e.hp <= 0 && o.fly) {
				const c = this.corpses.find((k) => k.f === e);
				if (c) {
					c.fly = o.fly;
					c.hits = [];
				}
			}
		}
		this.#flair = '';
		return hits;
	}
	/** a blinded enemy fires (the Plunger): a wild shot that can hit anyone, their friends too */
	shootWild(e: Fighter) {
		const g = e.held ? this.statsOf(e.held) : null;
		if (!g || g.kind === 'melee') return;
		const n = this.bullets.length;
		this.#shoot(e, g, 1);
		for (let i = n; i < this.bullets.length; i++) this.bullets[i].ff = true;
	}
	/** cracked walls within r of (x, y) break (the Ban Hammer's shockwave) */
	crack(x: number, y: number, r: number) {
		for (const b of this.blocks) {
			if (b.kind !== 'cracked' || b.gone) continue;
			const nx = Math.max(b.x, Math.min(x, b.x + b.w)), ny = Math.max(b.y, Math.min(y, b.y + b.h));
			if (Math.hypot(nx - x, ny - y) > r) continue;
			b.gone = true;
			this.events.push({ t: 'door' });
			this.popups.push({ x: b.x + b.w / 2, y: b.y + b.h - 170, text: 'WALL DOWN', t: 0, tone: 'info' });
			for (let i = 0; i < 28; i++) this.parts.push({ x: b.x + this.r() * b.w, y: b.y + this.r() * b.h, vx: (this.r() - 0.5) * 520, vy: -this.r() * 420, life: 1.2, max: 1.2, kind: 'debris', r: 2 + this.r() * 3.5 });
		}
	}

	#mag(g: GunStats) {
		return g.kind === 'melee' ? 0 : Math.round(g.mag * (this.skills.has('mags') ? 1.5 : 1));
	}

	#playerGun(): Held {
		if (this.#kit) return { id: this.#kit.id, ammo: this.#mag(this.#kit), own: 1 };
		const g = gunOf(this.#startGun);
		return { id: g.id, ammo: this.#mag(g) };
	}

	/** a held gun's stats: your own Armory gun with its parts, anything else as guns.ts has it */
	statsOf(h: Held): GunStats {
		return h.own && this.#kit && h.id === this.#kit.id ? this.#kit : gunOf(h.id);
	}

	#fighter(player: boolean, kind: EnemyKind | 'player', x: number, y: number, held: Held | null): Fighter {
		return {
			uid: this.uid++,
			player,
			kind,
			tag: '',
			x,
			y,
			vx: 0,
			vy: 0,
			facing: 1,
			aim: 0,
			hp: 100,
			maxHp: 100,
			held,
			cool: 0,
			onGround: false,
			drop: 0,
			stun: 0,
			hurt: 0,
			punch: 0,
			recoil: 0,
			walk: 0,
			entering: false,
			scale: 1,
			think: 0,
			react: 0.6,
			burst: 0,
			rest: 0,
			charge: 0,
			err: 0,
			asleep: !player,
			spot: 0,
			home: x,
			pause: 0,
			jumps: 0,
			dashT: 0,
			dashCool: 0,
			dashDir: 1,
			airDash: 0,
			dashHit: [],
			coyote: 0,
			buffer: 0,
			wallLock: 0,
			stepAt: 0,
			wall: 0,
			slam: false,
			lastWall: 0,
			flowMoves: [],
			flowT: 0,
			kicked: [],
			safeT: 0,
			laserCool: 0,
			quiet: 99,
			boost: 0,
			longT: 0,
			stance: 'stand',
			sprint: false,
			slideT: 0,
			slideCool: 0,
			slideDir: 1,
			ready: 0,
			diveDir: 1,
			proneT: 0,
			tackled: false
		};
	}

	#gunFor(kind: GunKind | null): Held | null {
		if (!kind) return null;
		const list = weaponsOfKind(kind);
		const w = list[Math.floor(this.r() * list.length)] ?? OUT_WEAPONS[0];
		// a random with a knife sometimes carries one of the melee weapons instead (their own dice: the level plays the same)
		if (kind === 'melee') {
			const blade = this.melee.enemyBlade();
			if (blade) return { id: blade, ammo: 0 };
		}
		return { id: w.id, ammo: gunOf(w.id).mag };
	}

	#spawn(kind: EnemyKind, x: number, y: number, zone?: string, gun?: GunKind | 'none') {
		const spec = ENEMY[kind];
		const held = gun === 'none' ? null : this.#gunFor(gun ?? spec.kinds[Math.floor(this.r() * spec.kinds.length)]);
		const f = this.#fighter(false, kind, x, y, held);
		f.hp = f.maxHp = spec.hp;
		f.scale = spec.scale;
		f.facing = this.r() < 0.5 ? -1 : 1;
		f.react = 0.45 + this.r() * 0.5;
		f.pause = this.r() * 2;
		f.err = 0.22;
		f.think = this.r() * 0.5;
		f.zone = zone;
		f.onGround = true;
		const tags = TAGS[kind];
		f.tag = tags[Math.floor(this.r() * tags.length)];
		this.enemies.push(f);
	}

	/** the call key: a mate drops in next to you */
	#callSquad() {
		const p = this.player;
		if (p.hp <= 0 || this.allies.length || this.home || this.complete) return;
		if (this.calls <= 0) {
			this.popups.push({ x: p.x, y: p.y - 110, text: 'NO SQUAD CALLS LEFT', t: 0, tone: 'info' });
			this.events.push({ t: 'empty' });
			return;
		}
		const list = MATES.filter((m) => m.op !== this.me);
		const mate = list[Math.floor(this.r() * list.length)];
		const a = this.#fighter(false, 'random', p.x - p.facing * 60, p.y - 160, this.#gunFor(mate.gun));
		Object.assign(a, { ally: mate.op, allyT: SQUAD_CALL.t, tag: mate.name, asleep: false, react: 0, facing: p.facing, hp: 9999, maxHp: 9999, vy: 200 });
		this.allies.push(a);
		this.calls--;
		for (let i = 0; i < 14; i++) this.parts.push({ x: a.x + (this.r() - 0.5) * 30, y: p.y - 10, vx: (this.r() - 0.5) * 260, vy: -this.r() * 120, life: 0.6, max: 0.6, kind: 'smoke', r: 4 + this.r() * 5 });
		this.events.push({ t: 'key' });
		this.popups.push({ x: 0, y: 0, text: `${mate.name} TO THE RESCUE!`, t: 0, tone: 'combo', screen: true });
	}

	/** a mate fights: goes for the nearest enemy they can see, keeps their range, shoots; with nobody around they stay by you */
	#allyAi(a: Fighter, dt: number) {
		const p = this.player;
		a.cool -= dt;
		a.allyT = (a.allyT ?? 0) - dt;
		const g = a.held ? this.statsOf(a.held) : null;
		const s = this.#shoulder(a);
		let tgt: Fighter | null = null;
		let bd = 680;
		for (const e of this.enemies) {
			if (e.hp <= 0 || Math.abs(e.y - a.y) > 220) continue;
			const d = Math.abs(e.x - a.x);
			if (d < bd && this.clearLine(s.x, s.y, e.x, e.y - 60 * e.scale)) (bd = d), (tgt = e);
		}
		let move = 0;
		if (tgt) {
			const dx = tgt.x - a.x;
			a.facing = dx < 0 ? -1 : 1;
			a.aim = Math.atan2(tgt.y - 62 * tgt.scale - s.y, tgt.x - s.x);
			const range = g?.kind === 'shotgun' ? 110 : g?.kind === 'pistol' ? 200 : 280;
			if (Math.abs(dx) > range + 40) move = Math.sign(dx);
			else if (Math.abs(dx) < range - 90 && range > 150) move = -Math.sign(dx);
			if (g && a.held && a.cool <= 0) {
				a.held.ammo = 999;
				this.#shoot(a, g, 1.3);
			}
		} else {
			const want = p.x - p.facing * 55;
			if (Math.abs(want - a.x) > 30) move = Math.sign(want - a.x);
			a.facing = p.facing;
			a.aim = p.facing > 0 ? 0 : Math.PI;
		}
		// hop walls and up to where you are
		if (a.onGround && ((move && a.wall === move) || p.y < a.y - 60)) {
			a.vy = -JUMP;
			a.onGround = false;
		}
		const sp = RUN * 1.15;
		const acc = a.onGround ? 1800 : 900;
		a.vx += Math.max(-acc * dt, Math.min(acc * dt, move * sp - a.vx));
		// lost far behind: catch up
		if (Math.abs(a.x - p.x) > 700) {
			a.x = p.x - p.facing * 60;
			a.y = p.y - 120;
			a.vy = 0;
		}
	}

	/** time's up: the mate waves and vanishes in a puff */
	#allyLeave(dt: number) {
		void dt;
		for (const a of this.allies) {
			if ((a.allyT ?? 0) > 0) continue;
			for (let i = 0; i < 16; i++) this.parts.push({ x: a.x + (this.r() - 0.5) * 30, y: a.y - 40 - this.r() * 50, vx: (this.r() - 0.5) * 200, vy: -this.r() * 160, life: 0.7, max: 0.7, kind: 'smoke', r: 4 + this.r() * 6 });
			this.popups.push({ x: a.x, y: a.y - 110, text: 'SEE YA!', t: 0, tone: 'info' });
		}
		this.allies = this.allies.filter((a) => (a.allyT ?? 0) > 0);
	}

	/** the cave brings its critters back when you rest (cave.ts) */
	respawnEnemy(s: Spawn): Fighter | null {
		const n = this.enemies.length;
		this.#spawn(s.kind, s.x, s.y ?? FLOOR, s.zone, s.gun);
		return this.enemies.length > n ? this.enemies[this.enemies.length - 1] : null;
	}

	get alive() {
		return this.enemies.length;
	}

	/** where each moving platform is at world time t (a smooth back-and-forth) */
	#placeMovers() {
		const list = this.level.movers ?? [];
		for (let i = 0; i < list.length; i++) {
			const m = list[i];
			const k = (1 - Math.cos(((this.mechT / m.period + (m.phase ?? 0)) % 1) * Math.PI * 2)) / 2;
			const st = this.movers[i];
			const nx = m.x + m.dx * k,
				ny = m.y + m.dy * k;
			st.dx = nx - st.x;
			st.dy = ny - st.y;
			st.x = nx;
			st.y = ny;
		}
		this.#rebuildPlats();
	}

	#rebuildPlats() {
		const extra = this.crumbles.length || this.movers.length;
		this.plats = extra ? [...this.#fixedPlats, ...this.crumbles.filter((c) => c.down <= 0), ...this.movers] : this.#fixedPlats;
	}

	/** belt speed under a fighter's feet (0 = none) */
	#beltAt(f: Fighter) {
		if (!f.onGround) return 0;
		for (const b of this.level.belts ?? []) if (Math.abs(f.y - (b.y ?? FLOOR)) < 2 && f.x > b.x - 2 && f.x < b.x + b.w + 2) return b.speed;
		return 0;
	}

	/** chapter 3's machinery: blinking lasers, crumbling planks, presses (t = world time) */
	#mechanics(dt: number) {
		for (const l of this.lasers) {
			if (l.cut) l.on = false;
			// a Freeze Watch (gear.ts) puts the blinking lasers out while it runs
			else if (l.cycle && this.gear?.frozen()) (l.on = false), (l.warn = 0);
			else if (l.cycle) {
				const len = l.cycle.on + l.cycle.off;
				const u = (((this.mechT + (l.cycle.phase ?? 0)) % len) + len) % len;
				l.on = u < l.cycle.on;
				l.warn = !l.on && len - u < 0.45 ? 1 - (len - u) / 0.45 : 0;
			}
		}
		if (!this.player) return; // the constructor places the lasers before anyone exists
		if (this.crumbles.length) {
			const p = this.player;
			for (const c of this.crumbles) {
				if (c.down > 0) {
					c.down -= dt;
					continue;
				}
				const on = p.hp > 0 && p.onGround && Math.abs(p.y - c.y) < 2 && p.x > c.x - 4 && p.x < c.x + c.w + 4;
				if (on || c.t > 0) c.t += dt;
				if (c.t >= CRUMBLE_T) {
					c.t = 0;
					c.down = CRUMBLE_BACK;
					this.events.push({ t: 'land', hard: false });
					for (let i = 0; i < 10; i++) this.parts.push({ x: c.x + this.r() * c.w, y: c.y + 4, vx: (this.r() - 0.5) * 80, vy: this.r() * 120, life: 0.9, max: 0.9, kind: 'debris', r: 2 + this.r() * 2 });
				}
			}
			this.#rebuildPlats();
		}
		const list = this.level.crushers ?? [];
		for (let i = 0; i < this.crushers.length; i++) {
			const c = this.crushers[i], spec = list[i];
			const u = (((this.mechT / spec.period + (spec.phase ?? 0)) % 1) + 1) % 1;
			const span = c.bottom - c.top;
			const was = c.phase;
			if (u < 0.34) (c.phase = 'up'), (c.y = c.top);
			else if (u < 0.46) (c.phase = 'warn'), (c.y = c.top + Math.sin(this.t * 60) * 1.5);
			else if (u < 0.52) (c.phase = 'slam'), (c.y = c.top + span * ((u - 0.46) / 0.06) ** 2);
			else if (u < 0.72) (c.phase = 'down'), (c.y = c.bottom);
			else (c.phase = 'rise'), (c.y = c.bottom - span * ((u - 0.72) / 0.28));
			if (was === 'slam' && c.phase === 'down') {
				const near = Math.abs(this.player.x - (c.x + c.w / 2)) < 420 && Math.abs(this.player.y - c.bottom) < 300;
				if (near) {
					this.shake = Math.max(this.shake, 5);
					this.events.push({ t: 'land', hard: true });
				}
				for (let k = 0; k < 8; k++) this.parts.push({ x: c.x + this.r() * c.w, y: c.bottom - 2, vx: (this.r() - 0.5) * 260, vy: -this.r() * 120, life: 0.6, max: 0.6, kind: 'debris', r: 2 + this.r() * 2 });
			}
			if (c.phase !== 'slam' && !(c.phase === 'down' && was === 'slam')) continue;
			for (const f of [this.player, ...this.enemies]) {
				if (f.hp <= 0) continue;
				const b = this.#box(f);
				if (b.x < c.x + c.w - 4 && b.x + b.w > c.x + 4 && b.y < c.y && b.y + b.h > c.y - CRUSHER_HEAD) {
					if (!f.player) this.#label = 'CRUSHED!';
					this.#damage(f, 9999, false, null, 0, 400);
					this.shake = Math.max(this.shake, 9);
				}
			}
		}
	}

	/** move the platforms and carry whoever stands on them */
	#moveMovers() {
		if (!this.movers.length) return;
		const before = this.movers.map((m) => ({ x: m.x, y: m.y, w: m.w }));
		this.#placeMovers();
		for (const f of [this.player, ...this.enemies]) {
			if (f.hp <= 0 || !f.onGround) continue;
			for (let i = 0; i < before.length; i++) {
				const b = before[i];
				if (Math.abs(f.y - b.y) < 2 && f.x > b.x - 4 && f.x < b.x + b.w + 4) {
					f.x += this.movers[i].dx;
					f.y = this.movers[i].y;
					break;
				}
			}
		}
	}

	/** solid rectangles: walls, shut doors, standing cracked walls, crates */
	solids(except?: Crate): Rect[] {
		const out: Rect[] = [];
		for (const b of this.blocks) {
			if (b.gone) continue;
			if (b.kind === 'gate') {
				// a gate: solid until you've been through its room, then a doorway like an open door
				if (b.open) out.push({ x: b.x, y: b.y, w: b.w, h: b.h - DOOR_H, slick: true });
				else out.push(b);
				continue;
			}
			if (b.kind === 'door') {
				// a door in a wall (2026-11-29): only the doorway opens, the wall above it stays
				if (isWallDoor(b)) {
					const lintel = b.h - DOOR_H;
					out.push({ x: b.x, y: b.y, w: b.w, h: lintel, slick: true });
					if (b.openT < 0.95) out.push({ x: b.x, y: b.y + lintel, w: b.w, h: DOOR_H * (1 - b.openT) });
					continue;
				}
				if (b.openT >= 0.95) continue;
				const hh = b.h * (1 - b.openT);
				out.push({ x: b.x, y: b.y, w: b.w, h: hh });
			} else out.push(b);
		}
		for (const c of this.crates) if (!c.gone && c !== except) out.push(c);
		for (const c of this.crushers) if (c.phase === 'down') out.push({ x: c.x, y: c.y - CRUSHER_HEAD, w: c.w, h: CRUSHER_HEAD });
		return out;
	}

	#onGroundAt(x: number) {
		for (const [a, b] of this.level.ground) if (x >= a && x <= b) return true;
		return false;
	}

	/** Is there something to stand on just below (x, y)? (for the AI's edge check) */
	#footing(x: number, y: number) {
		if (y >= FLOOR - 2 && this.#onGroundAt(x)) return true;
		for (const p of this.plats) if (x > p.x && x < p.x + p.w && Math.abs(p.y - y) < 6) return true;
		for (const s of this.solids()) if (x > s.x && x < s.x + s.w && Math.abs(s.y - y) < 6) return true;
		return false;
	}

	/** Can a bullet travel from a to b without hitting a solid? */
	clearLine(x0: number, y0: number, x1: number, y1: number) {
		const sol = this.solids();
		const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14));
		for (let i = 1; i < n; i++) {
			const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
			for (const s of sol) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return false;
		}
		return true;
	}

	/** One step. `dt` in seconds (capped by the caller). */
	step(dt: number, inp: Input) {
		dt *= this.pace;
		const prev = this.#prev;
		this.#wasHeld = prev.jump;
		this.#prev = { ...inp }; // a copy: the page mutates one input object in place
		const press = (k: keyof Input) => !!inp[k] && !prev[k];
		this.events = [];
		if (this.faintIn > 0) this.faintIn = Math.max(0, this.faintIn - dt);
		// a Madness Brawl is on (fight.ts, drawn by MadnessFight): the level holds still until it's settled
		if (this.brawl) return;
		if (this.intro) {
			this.#introStep(dt, inp, press);
			if (this.intro) return;
		}
		if (this.cut) {
			this.#cutStep(dt, inp, press);
			return;
		}
		if (this.#brawlCool > 0) this.#brawlCool -= dt;
		if (this.over) {
			this.overT += dt;
			this.#world(dt, dt);
			this.#camera(dt, inp);
			return;
		}
		if (this.special) {
			this.#specialStep(dt, inp);
			return;
		}
		if (this.cuts.length && this.#specialWait <= 0) {
			this.#cutCheck();
			if (this.cut) return;
		}
		if (this.#specialWait > 0) {
			this.#specialWait -= dt;
			this.madnessCard = (this.madnessFaint ? FAINT_DELAY : SPECIAL_DELAY) - this.#specialWait;
			if (this.#specialWait <= 0) {
				this.madnessCard = -1;
				if (this.madnessFaint) this.faintIn = FAINT_IN;
				if (this.madnessFull && this.player.hp > 0 && !this.complete) this.#startSpecial();
				if (this.special) return;
			} else if (this.player.hp > 0 && !this.complete) {
				// the title card: everything holds still under it
				this.shake = Math.max(0, this.shake - dt * 30);
				return;
			} else this.madnessCard = -1;
		}
		if (this.boostT > 0) {
			this.boostT = Math.max(0, this.boostT - dt);
			const p = this.player;
			if (p.hp > 0 && Math.abs(p.vx) > 120 && this.r() < 0.7)
				this.parts.push({ x: p.x - Math.sign(p.vx) * 8, y: p.y - 6 - this.r() * 30, vx: -p.vx * 0.15, vy: -40 - this.r() * 50, life: 0.4, max: 0.4, kind: 'flame', r: 2.5 + this.r() * 3 });
			if (this.boostT === 0) this.popups.push({ x: p.x, y: p.y - 120, text: 'BOOST OVER', t: 0, tone: 'info' });
		}
		if (this.slowmoT > 0) this.slowmoT = Math.max(0, this.slowmoT - dt);
		if (this.hackT > 0) this.hackT = Math.max(0, this.hackT - dt);
		if (this.player.hp > 0 && !this.complete) this.time += dt;
		if (this.madnessCool > 0) this.madnessCool = Math.max(0, this.madnessCool - dt);
		if (this.lab) this.#labStep();
		this.#squadStep(dt);

		// Holk Time: the world slows, you a bit less
		if (press('holk')) {
			if (this.holkOn) this.holkOn = false;
			else if (this.holk >= 20) this.holkOn = true;
		}
		if (this.holkOn) {
			this.holk -= (this.skills.has('lungs') ? 12 : 24) * dt;
			if (this.holk <= 0) {
				this.holk = 0;
				this.holkOn = false;
			}
		}
		const slow = this.slowT > 0 ? 0.28 : 1;
		if (this.slowT > 0) this.slowT -= dt;
		// a dive in the air: Max Payne slow motion (the world much slower, you a bit)
		const dodge = this.player.stance === 'dive' && this.player.hp > 0 && !this.holkOn ? DIVE_SLOW * (this.skills.has('focus') ? FOCUS.dive : 1) : 1;
		const wdt = (this.holkOn ? dt * 0.35 : dt) * slow * dodge * (this.slowmoT > 0 ? SLOWMO : 1);
		const pdt = (this.holkOn ? dt * 0.75 : dt) * (slow < 1 ? 0.5 : 1) * (dodge < 1 ? 0.7 : 1);
		this.t += wdt;

		const mdt = this.gear.frozen() ? 0 : wdt;
		this.mechT += mdt;
		this.#mechanics(mdt);
		this.#moveMovers();
		this.#playerStep(pdt, inp, press);
		// Holk Haze: everyone but you in slow motion
		if (this.hazeT > 0) this.hazeT = Math.max(0, this.hazeT - dt);
		const hz = this.hazeT > 0 ? HAZE.slow : 1;
		// (the Director's recording stage, sceneRec.ts: the enemies stand where they were put and do nothing by themselves)
		if (!this.noThink) for (const e of this.enemies) this.#ai(e, wdt * hz);
		for (const f of [this.player, ...this.enemies]) this.#physics(f, f.player ? pdt : wdt * hz);
		// the squad
		if (inp.call && !prev.call) this.#callSquad();
		for (const a of this.allies) {
			this.#allyAi(a, wdt);
			this.#physics(a, wdt);
		}
		this.#allyLeave(dt);
		this.#crates(wdt);
		this.#puzzles(dt);
		this.cave?.step(dt);
		this.home?.step(dt, inp);
		if (this.kebab && !this.complete && !this.intro) this.kebab.step(dt);
		if (this.stealth && !this.complete && !this.intro) this.stealth.step(dt);
		this.#world(wdt, pdt);
		this.#buttStep(wdt);
		this.kit.world(wdt);
		this.melee.world(wdt);
		if (this.munchT > 0) this.#munchies(dt);
		if (this.level.sim) this.#sim(wdt);
		this.#checkBrawl();
		this.#camera(dt, inp);

		if (this.comboT > 0) {
			this.comboT -= dt;
			if (this.comboT <= 0) this.combo = 0;
		}

		// back to the last checkpoint after a death
		if (this.player.hp <= 0) {
			this.respawnT -= dt;
			if (this.respawnT <= 0) {
				// the Simulation room: one life, the run ends here
				if (this.level.sim) {
					this.over = true;
					this.events.push({ t: 'simOver', wave: this.wave });
				} else this.#respawn();
			}
		}
	}

	/**
	 * The Simulation room's waves: wave n sends 4 + 2n zombies (max 40), a few at a time from both sides, faster and
	 * tougher each wave, some of them runners; every 5th wave a big brute too. When a wave is cleared: a short break,
	 * +25 HP, the held gun topped up, and every 3rd wave a gun drops from the ceiling.
	 */
	#sim(dt: number) {
		const p = this.player;
		if (p.hp <= 0) return;
		const alive = this.enemies.length;
		if (this.toSpawn <= 0 && alive === 0) {
			if (this.wave > 0 && this.waveT <= 0) {
				// cleared
				this.waveT = 4;
				this.score += this.wave * 250;
				p.hp = Math.min(p.maxHp, p.hp + 25);
				if (p.held) {
					const g = this.statsOf(p.held);
					if (g.kind !== 'melee') p.held.ammo = Math.max(p.held.ammo, this.#mag(g));
				}
				if (this.wave % 3 === 0) {
					const kinds: GunKind[] = ['shotgun', 'ar', 'lmg', 'smg', 'launcher', 'marksman'];
					const kind = kinds[Math.floor(this.r() * kinds.length)];
					const list = weaponsOfKind(kind);
					const w = list[Math.floor(this.r() * list.length)] ?? OUT_WEAPONS[0];
					const x = Math.max(80, Math.min(this.w - 80, p.x + (this.r() < 0.5 ? -160 : 160)));
					this.pickups.push({ uid: this.uid++, x, y: 60, vx: 0, vy: 0, gun: { id: w.id, ammo: this.#mag(gunOf(w.id)) }, heal: 0, life: 1e9, spin: 6, onGround: false });
				}
				this.pickups.push({ uid: this.uid++, x: Math.max(80, Math.min(this.w - 80, p.x - 120 + this.r() * 240)), y: 60, vx: 0, vy: 0, gun: null, heal: 30, life: 30, spin: 0, onGround: false });
				this.events.push({ t: 'clear', n: this.wave });
				this.popups.push({ x: 0, y: 0, text: `WAVE ${this.wave} SURVIVED`, t: 0, tone: 'combo', screen: true });
				return;
			}
			this.waveT -= dt;
			if (this.waveT > 0) return;
			if (this.wave === 0 && this.lab) this.wave = this.lab.wave - 1;
			this.wave++;
			const horde = this.lab?.horde ?? 1;
			this.toSpawn = Math.max(1, Math.round(Math.min(40, 4 + this.wave * 2) * horde)) + (this.wave % 5 === 0 ? 1 : 0);
			this.totalEnemies += this.toSpawn;
			this.#spawnT = 0.4;
			this.events.push({ t: 'wave', n: this.wave });
			this.popups.push({ x: 0, y: 0, text: `WAVE ${this.wave}`, t: 0, tone: 'wave', screen: true });
			return;
		}
		if (this.toSpawn <= 0) return;
		this.#spawnT -= dt;
		if (this.#spawnT > 0 || alive >= Math.max(2, Math.round(Math.min(16, 5 + this.wave) * Math.min(2, this.lab?.horde ?? 1)))) return;
		this.#spawnT = Math.max(0.3, 1.3 - this.wave * 0.07) * (0.6 + this.r() * 0.8);
		// from a side, just off screen (inside the arena)
		const left = this.r() < 0.5;
		const x = left ? Math.max(20, this.cam.x - 30) : Math.min(this.w - 20, this.cam.x + VW + 30);
		this.#spawn('zombie', x, FLOOR, undefined, 'none');
		const z = this.enemies[this.enemies.length - 1];
		this.toSpawn--;
		z.asleep = false;
		z.react = 0.2 + this.r() * 0.4;
		z.facing = left ? 1 : -1;
		z.hp = z.maxHp = Math.round(55 + this.wave * 7);
		const brute = this.wave % 5 === 0 && this.toSpawn === 0;
		if (brute) {
			z.hp = z.maxHp = 400 + this.wave * 40;
			z.scale = 1.4;
			z.spd = 0.8;
			z.tag = 'BRUTE';
		} else z.spd = this.r() < Math.min(0.45, 0.05 + this.wave * 0.04) ? 1.9 : 0.8 + this.r() * 0.4 + this.wave * 0.02;
		z.spd *= this.lab?.zspeed ?? 1;
	}

	/** the lab's Madness knobs: a shorter rest, and an always-full bar (it fills the moment a special is over) */
	#labStep() {
		const L = this.lab!;
		if (this.madnessCool > L.cool) this.madnessCool = L.cool;
		if (L.fill !== 'instant' || this.madnessFull || this.madnessCool > 0 || this.special || this.#specialWait > 0 || this.munchT > 0) return;
		if (this.player.hp <= 0 || this.complete || this.brawl) return;
		this.madness = MADNESS_MAX;
		this.#madnessFilled();
	}

	/** empty-handed (you threw your gun) and walking into an enemy starts a Madness Brawl (2026-11-29, the user's ask) */
	#checkBrawl() {
		const p = this.player;
		if (!this.brawlOn || this.#brawlCool > 0 || this.complete || p.hp <= 0 || p.held || this.carry || !p.onGround) return;
		if (p.stance !== 'stand' && p.stance !== 'crouch') return;
		for (const e of this.enemies) {
			if (e.hp <= 0 || !e.onGround || e.entering || e.pull) continue;
			if (Math.abs(e.x - p.x) > BODY.half * (1 + e.scale) + 8 || Math.abs(e.y - p.y) > 24) continue;
			this.brawl = e;
			this.carry = null;
			p.vx = 0;
			e.vx = 0;
			e.asleep = false;
			this.holkOn = false;
			this.events.push({ t: 'brawl' });
			return;
		}
	}

	/** the brawl is over: you won = they're out cold (scores like a takedown), you lost = you go down */
	endBrawl(won: boolean, perfect = false, finisher = false) {
		const e = this.brawl;
		this.brawl = null;
		this.#brawlCool = 2.5;
		if (!e) return;
		const p = this.player;
		if (won) {
			p.safeT = Math.max(p.safeT, 1.2);
			this.#label = finisher ? (perfect ? 'PERFECT FINISHER' : 'FINISHER K.O.') : perfect ? 'PERFECT K.O.' : 'K.O.';
			if (perfect) this.score += 500;
			// the finisher after the knockout blow (fight.ts): a bonus for the show
			if (finisher) this.score += 300;
			this.slowT = 0.5;
			this.shake = Math.max(this.shake, 8);
			this.#damage(e, 9999, false, p, p.facing * 420, -320);
		} else {
			p.safeT = 0;
			this.#damage(p, 9999, false, e, e.facing * 420, -320);
		}
	}

	#respawn() {
		const p = this.player;
		let hand = p.held;
		if (!hand && (this.backs[0] || this.backs[1])) {
			const i = this.backs[0] ? 0 : 1;
			hand = this.backs[i];
			this.backs[i] = null;
		}
		const fresh = this.#fighter(true, 'player', this.respawnX, this.respawnY - 1, hand ?? this.#playerGun());
		if (this.flood < Infinity) {
			this.flood = Math.max(this.flood, this.respawnY + 260);
			this.floodWait = 2.5;
		}
		fresh.hp = fresh.maxHp = p.maxHp;
		fresh.safeT = 1.5;
		this.player = fresh;
		this.carry = null;
		this.#cancelWind();
		this.corpses = this.corpses.filter((c) => c.f !== p);
		this.windUsed = false;
		this.grenades = this.skills.has('frag') ? 3 : 0;
		this.knives = Math.max(this.knives, this.knivesStart);
		this.slowT = 0;
		this.heat = 0;
		this.holk = Math.max(this.holk, this.skills.has('starter') ? 100 : 40);
		this.madness = Math.floor(this.madness / 2);
		this.#specialWait = 0;
		this.madnessCard = -1;
		this.boostT = 0;
		this.#slideBuf = 0;
		this.#downBuf = false;
		this.#landWin = 0;
		this.sativa = 0;
		this.sativaT = 0;
		this.sativaToke = 0;
		this.sativaReady = false;
		this.stamina = this.staminaMax;
		this.winded = false;
		this.kit.reset();
		this.gear.reset();
		this.climb.reset();
		this.melee.reset();
		this.cave?.fit();
		this.home?.fit();
		this.events.push({ t: 'respawn' });
	}

	#camera(dt: number, inp: Input) {
		const p = this.player.hp > 0 ? this.player : (this.corpses.find((c) => c.f.player) ?? this.player);
		// better centring (2026-12-08, the user: "blir lätt rörigt och gubben blir ut ur fokus/utanför bild"):
		// lead the way you move, aim look-ahead only a little while moving fast, and a hard margin so you never leave the frame
		const camLead = CAM_LEAD * this.feel.cam;
		const lead = Math.max(-camLead, Math.min(camLead, p.vx * 0.26 * this.feel.cam));
		this.#camLead += (lead - this.#camLead) * Math.min(1, dt * (Math.abs(lead) > Math.abs(this.#camLead) ? 3 : 1.6));
		const fast = Math.min(1, Math.abs(p.vx) / 500);
		const ahead = Math.max(-70, Math.min(70, (inp.aimX - p.x) * 0.22)) * (1 - 0.6 * fast) + this.#camLead;
		// the camera stays inside the room you're in (or the level itself): you never see the next room over
		const rm = this.room;
		const x0 = rm ? rm.x0 - ROOM_EDGE : 0, x1 = rm ? rm.x1 + ROOM_EDGE : this.mainW;
		const top = rm ? rm.top : this.mainTop;
		const tx = Math.max(x0, Math.min(x1 - VW, p.x + ahead - VW / 2));
		// tall levels: look the way you're going (up while rising, down while falling)
		const look = p.vy > 380 ? 90 : p.vy < -380 ? -50 : 0;
		this.#camLook += (look - this.#camLook) * Math.min(1, dt * 3);
		const ty = Math.max(top, Math.min(H - VH, p.y - 50 - VH * 0.55 + (top < 0 ? this.#camLook : 0)));
		const k = this.#snap ? 1 : Math.min(1, dt * 4.5);
		// falling: the camera follows down quicker, so a drop never leaves your feet below the frame
		const ky = this.#snap ? 1 : Math.min(1, dt * (p.vy > 300 ? 7 : 4.5));
		this.#snap = false;
		this.cam.x += (tx - this.cam.x) * k;
		this.cam.y += (ty - this.cam.y) * ky;
		// the hard margin: you always stay this far inside the frame
		this.cam.x = Math.max(p.x - VW + CAM_MX, Math.min(p.x - CAM_MX, this.cam.x));
		this.cam.y = Math.max(p.y - VH + CAM_MBOT, Math.min(p.y - CAM_MTOP, this.cam.y));
		// never outside the room / level you're in, not even while gliding over from somewhere else
		this.cam.x = Math.max(x0, Math.min(x1 - VW, this.cam.x));
		this.cam.y = Math.max(top, this.cam.y);
	}

	#shoulder(f: Fighter) {
		// the painter puts the front shoulder 6 × the look's bulk out (painter.ts shF); the Juggernaut is drawn 1.35 bulky
		return bodyPoint(f, f.kind === 'jugg' ? 6 * 1.35 : 6, -(BODY.shoulder - 1));
	}

	/** Where a fighter's gun's muzzle is (the gun pivots near the shoulder). */
	muzzle(f: Fighter) {
		const s = this.#shoulder(f);
		const c = Math.cos(f.aim);
		const sn = Math.sin(f.aim);
		// the player's gun picture: the fist sits 13 out from the shoulder (painter.ts, less in recoil), the barrel's tip
		// `[ahead, down]` from the fist, so the shot leaves the drawn barrel (2026-12-01, "skotten kommer inte från pipan")
		const g = f.held ? this.statsOf(f.held) : null;
		// everyone else (and you until your picture is ready) holds painter.ts gunPaint's plain gun, 1.25× size
		const tip = (f.player && f.held ? this.tipOf?.(f.held.id) : null) ?? (g && g.kind !== 'melee' ? plainTip(g.kind) : null);
		if (tip) {
			const along = 13 - f.recoil * 3 + tip[0];
			const down = tip[1] * f.facing;
			return { x: s.x + (c * along - sn * down) * f.scale, y: s.y + (sn * along + c * down) * f.scale };
		}
		const len = g ? 36 : 18;
		return { x: s.x + c * len * f.scale, y: s.y + sn * len * f.scale };
	}

	#playerStep(dt: number, inp: Input, press: (k: keyof Input) => boolean) {
		const p = this.player;
		const prevJumpHeld = (_p: Fighter) => this.#wasHeld;
		if (p.hp <= 0 || this.complete) {
			p.vx *= 0.9;
			return;
		}
		// the secret pee: you stand still with your back to where you were looking, gun lowered, until it's done
		if (this.pee > 0) {
			this.pee = Math.max(0, this.pee - dt);
			p.facing = this.peeFace;
			p.aim = p.facing > 0 ? 1.25 : Math.PI - 1.25;
			p.vx *= 0.75;
			p.stance = 'stand';
			const at = this.peeSpot();
			const k = PEE_T - this.pee;
			if (k > 0.35 && this.pee > 0.3) {
				if (!this.puddle) this.puddle = { x: at.x, y: at.y, r: 2, t: 0 };
				this.puddle.r = Math.min(22, this.puddle.r + dt * 7);
				if (this.r() < 0.5) this.parts.push({ x: at.x, y: at.y - 1, vx: (this.r() - 0.5) * 70, vy: -30 - this.r() * 50, life: 0.3, max: 0.3, kind: 'pee', r: 1 + this.r() });
			}
			return;
		}
		const s = this.#shoulder(p);
		p.aim = Math.atan2(inp.aimY - s.y, inp.aimX - s.x);
		// mid-swing you keep facing the way you started: pulling the mouse behind you pulls the arm back
		// carrying a body on E you face the way you walk (pulling the mouse back behind you for a swing doesn't turn you round)
		if (this.windup >= 0 && this.carrySwing() && !!inp.left !== !!inp.right) this.#swingFace = inp.right ? 1 : -1;
		p.facing = this.windup >= 0 ? this.#swingFace : inp.aimX < p.x ? -1 : 1;
		const g = p.held ? this.statsOf(p.held) : null;
		const want = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
		this.#held = inp.jump;
		this.#want = want;
		// double-tap a direction and keep holding it = sprint (the user, 2026-11-29); jumps, dashes and slides
		// don't end it, letting go / turning / running out of stamina does (then it takes a new double-tap)
		this.#tapT -= dt;
		// a tap counts even while the other direction is still held (fast players roll from one key to the other)
		const tap = press('right') && !press('left') ? 1 : press('left') && !press('right') ? -1 : 0;
		if (tap) {
			if (tap === this.#tapDir && this.#tapT > 0) {
				this.#tapRun = tap;
				this.#tapKick = true;
				this.#tapT = 0;
			} else {
				this.#tapDir = tap;
				this.#tapT = TAP_SPRINT;
			}
		}
		// the run lasts while its key is held (the other key may still be down for a moment) and you have breath
		if (!(this.#tapRun === 1 ? inp.right : this.#tapRun === -1 ? inp.left : false) || this.winded) this.#tapRun = 0;
		if (!this.#tapRun) this.#tapKick = false;
		p.dashCool -= dt;
		if (p.dashTail) p.dashTail = Math.max(0, p.dashTail - dt);
		this.#sativaStep(p, dt);
		this.#bleedCall(p);
		p.safeT -= dt;
		p.quiet += dt;
		p.coyote -= dt;
		p.buffer -= dt;
		p.wallLock -= dt;
		p.longT -= dt;
		if (p.spinT) p.spinT = Math.max(0, p.spinT - dt);
		if (p.onGround) {
			// Rebirth Demon's trait (2026-11-30, the user: "ska göra en snabb 360 varje gång man landat från ett hopp")
			if ((p.jumps > 0 || p.airDash > 0 || p.lastWall) && this.skills.has('demon') && p.stance !== 'prone' && p.stance !== 'dive' && p.hp > 0) {
				p.spinT = SPIN_T;
				this.parts.push({ x: p.x, y: p.y - 2, vx: 0, vy: 0, life: 0.28, max: 0.28, kind: 'ring', r: 14 });
				for (let i = 0; i < 6; i++) this.parts.push({ x: p.x + (this.r() - 0.5) * 24, y: p.y - 2, vx: (this.r() - 0.5) * 220, vy: -this.r() * 50, life: 0.35, max: 0.35, kind: 'smoke', r: 2.5 });
			}
			p.coyote = COYOTE;
			p.jumps = 0;
			p.airDash = 0;
			p.slam = false;
			p.lastWall = 0;
			p.longT = 0;
			// Flow State: the chain lingers a moment after landing, then it's gone
			p.flowT -= dt;
			if (p.flowT <= 0) p.flowMoves = [];
		}
		const flow = this.flowMult * this.sativaMult;
		const speed = RUN * this.feel.run * (g?.weight ?? 1.05) * (this.carry ? CARRY_SPEED : 1) * (this.windup >= 0 && !this.carrySwing() ? WIND_WALK : 1) * (this.boostT > 0 ? BOOST_SPEED : 1) * flow * this.melee.speed() * this.gear.speed();
		if (press('jump')) p.buffer = BUFFER;
		// speedrun gear: things you run through, the grappling hook on E, ziplines (gear.ts)
		const geared = this.gear.step(dt, inp, press);
		// climb surfaces and ledges (climb.ts): never while the rope or a cable has you
		if (!this.gear.busy) this.climb.step(dt, inp, press);
		else this.climb.reset();
		// hanging from the rope or the zip handle: the arm reaches up to it
		if (this.gear.busy) p.aim = -Math.PI / 2 + p.facing * 0.12;
		// movement tech comes from the skill tree: one jump, then Double / Triple Jump
		const maxJumps = 1 + (this.skills.has('double') ? 1 : 0) + (this.skills.has('triple') ? 1 : 0);
		this.#maxJumps = maxJumps;
		const maxAir = this.skills.has('airdash') ? 2 : 1;
		// a jump pressed during a dash cuts it short (Dash Jump: and keeps the dash's speed, a long jump)
		if (p.dashT > 0 && p.buffer > 0 && (p.onGround || p.coyote > 0 || p.jumps < maxJumps || (p.wall && this.#canWallJump(p)))) {
			p.dashT = 0;
			if (this.skills.has('dashjump')) {
				p.vx = p.dashDir * DASH_JUMP_V * flow;
				p.longT = 0.55;
			} else p.vx = p.dashDir * speed * 1.1;
		}

		// --- sprint, slide, crouch, dive (+ stamina) ---
		p.slideCool -= dt;
		p.ready -= dt;
		this.staminaFlash -= dt;
		const ledge = p.onGround && this.#onLedge(p);
		if (p.slideT > 0) {
			p.slideT -= dt;
			if (p.slideT <= 0 || !p.onGround || p.stun > 0 || p.dashT > 0) this.#endSlide(p, inp, ledge);
		}
		const sliding = p.slideT > 0;
		// landing: how long we were in the air, and a short window right after touching down
		this.#landWin -= dt;
		if (p.onGround) {
			if (this.#airT > 0.12) this.#landWin = LAND_SLIDE_WIN;
			this.#airT = 0;
		} else this.#airT += dt;
		this.#slideBuf -= dt;
		if (!p.onGround && press('slide')) this.#slideBuf = SLIDE_BUF;
		const wasSprint = p.sprint;
		const wasDiving = p.stance === 'dive' || p.stance === 'prone';
		p.sprint =
			!wasDiving &&
			!this.winded &&
			this.stamina > 0 &&
			// the sativa high (2026-12-08, the user): you always run, also the moment you land
			(inp.sprint || this.#tapRun !== 0 || this.sativaT > 0) &&
			!inp.fire &&
			want !== 0 &&
			!sliding &&
			p.stun <= 0 &&
			p.dashT <= 0 &&
			(p.onGround ? true : wasSprint && Math.sign(p.vx) === want);
		// stamina: a sprint drains it, a rest refills it; empty = winded
		if (p.sprint) {
			if (this.sativaT <= 0) this.stamina -= STAM.sprint * dt;
			this.#stamRest = STAM.wait * (this.skills.has('breath') ? 0.5 : 1);
			if (this.stamina <= 0) {
				this.stamina = 0;
				this.winded = true;
				p.sprint = false;
				this.events.push({ t: 'winded' });
			}
		} else if (p.stance !== 'dive') {
			this.#stamRest -= dt;
			if (this.#stamRest <= 0) this.stamina = Math.min(this.staminaMax, this.stamina + STAM.regen * (this.skills.has('breath') ? 2 : 1) * dt);
		}
		if (this.winded && this.stamina >= STAM.winded) this.winded = false;
		if (wasSprint && !p.sprint) p.ready = READY_T;
		// the kick-off: a small forward hop, a burst of speed and a dust puff; then dust at the feet while it lasts
		p.kick = Math.max(0, (p.kick ?? 0) - dt);
		if (p.sprint) {
			if (p.onGround && !wasSprint && this.sativaT > 0 && this.#landWin > 0) {
				// landing on the sativa high: straight into the run, no kick-off hop
				p.vx = want * Math.max(Math.abs(p.vx), speed * SPRINT);
			} else if (p.onGround && ((!wasSprint && this.#sinceSprint >= KICK_GAP) || this.#tapKick)) {
				this.#tapKick = false;
				p.kick = KICK_T;
				p.vx = want * Math.max(Math.abs(p.vx), speed * SPRINT * 1.12);
				p.vy = -KICK_VY;
				p.onGround = false;
				for (let i = 0; i < 16; i++) this.parts.push({ x: p.x - want * this.r() * 16, y: p.y - 2, vx: -want * (40 + this.r() * 170) + (this.r() - 0.5) * 60, vy: -15 - this.r() * 90, life: 0.65, max: 0.65, kind: 'smoke', r: 5 + this.r() * 5 });
			} else if (p.onGround && this.r() < 0.6)
				this.parts.push({ x: p.x - want * (4 + this.r() * 8), y: p.y - 1, vx: -want * (30 + this.r() * 70), vy: -10 - this.r() * 45, life: 0.45, max: 0.45, kind: 'smoke', r: 3.5 + this.r() * 3 });
			this.#sinceSprint = 0;
		} else this.#sinceSprint += dt;
		if (!wasDiving && press('dive') && p.stun <= 0 && p.dashT <= 0 && p.onGround && inp.down && !sliding && this.skills.has('dropshot') && this.#spend(STAM.dive * 0.5)) {
			// Drop Shot (CDL Sweat): crouch + dive = flat on the spot, stays down while ▼ is held
			p.stance = 'prone';
			p.diveDir = p.facing;
			p.proneT = PRONE_T;
			p.dropped = true;
			p.vx *= 0.2;
			p.sprint = false;
			p.ready = 0;
			if (this.carry) this.#dropBody(false);
			this.events.push({ t: 'land', hard: true });
			for (let i = 0; i < 7; i++) this.parts.push({ x: p.x + (this.r() - 0.5) * 40, y: p.y - 2, vx: (this.r() - 0.5) * 200, vy: -this.r() * 60, life: 0.4, max: 0.4, kind: 'smoke', r: 2.5 + this.r() * 2 });
		} else if (!wasDiving && press('dive') && p.stun <= 0 && p.dashT <= 0 && (p.onGround || p.coyote > 0) && this.#spend(STAM.dive)) {
			const dir = (want || p.facing) as 1 | -1;
			p.dropped = false;
			p.stance = 'dive';
			p.diveDir = dir;
			p.vx = dir * Math.max(DIVE_VX, Math.abs(p.vx) * 1.05);
			p.vy = -DIVE_VY;
			p.onGround = false;
			p.coyote = 0;
			p.buffer = 0;
			p.boost = 0.5;
			p.slideT = 0;
			p.sprint = false;
			p.slam = false;
			p.ready = 0;
			p.tackled = false;
			if (this.carry) this.#dropBody(false);
			this.events.push({ t: 'dive' });
			for (let i = 0; i < 7; i++) this.parts.push({ x: p.x + (this.r() - 0.5) * 16, y: p.y, vx: -dir * (30 + this.r() * 120), vy: -this.r() * 60, life: 0.4, max: 0.4, kind: 'smoke', r: 2.5 + this.r() * 2 });
		} else if (wasDiving) {
			// the dive / lying flat runs further down
		} else if (
			p.onGround &&
			!sliding &&
			p.slideCool <= 0 &&
			p.stun <= 0 &&
			// a ground dash can be cut into a slide (dash → slide cancel)
			(p.dashT <= 0 || p.onGround) &&
			// the slide key any time on the ground; ▼ while sprinting, or while running on solid ground (on a thin ledge ▼ drops you)
			(press('slide') || this.#slideBuf > 0 || (press('down') && (p.sprint || p.dashT > 0 || (p.dashTail ?? 0) > 0 || (!ledge && this.#landWin > 0) || (!ledge && want !== 0 && p.vx * want >= speed * SLIDE_FROM)))) &&
			this.#spend(STAM.slide * (p.dashT > 0 || (p.dashTail ?? 0) > 0 ? 0.5 : 1))
		) {
			const fromDash = p.dashT > 0 || (p.dashTail ?? 0) > 0;
			const perfect = fromDash && (p.dashT > 0 ? p.dashT < DASH_T * 0.6 : (p.dashTail ?? 0) > DASH_TAIL - 0.08);
			const dir = (fromDash ? p.dashDir : want || p.facing) as 1 | -1;
			p.sprint = false;
			p.slideT = perfect ? DASH_SLIDE_PERFECT_T : SLIDE_T;
			p.slideDir = dir;
			p.vx = dir * Math.max(Math.abs(p.vx), speed * SPRINT) * 1.08 * this.feel.slide;
			// landed into it (▼ / slide pressed just before or right after touching down): a faster slide
			const landing = !fromDash && (this.#slideBuf > 0 || this.#landWin > 0);
			this.#slideBuf = 0;
			this.#landWin = 0;
			if (landing) {
				p.vx *= LAND_SLIDE_BOOST;
				this.#flowAdd(p, 'landslide');
				this.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.3, max: 0.3, kind: 'ring', r: 14 });
			}
			if (fromDash) {
				p.dashT = 0;
				p.dashTail = 0;
				p.vx = dir * Math.max(speed * SPRINT * 1.08, (perfect ? DASH_SLIDE_PERFECT_V : DASH_SLIDE_V) * flow) * this.feel.slide;
				if (perfect) {
					p.streakT = STREAK_T;
					for (let i = 1; i <= 3; i++) this.parts.push({ x: p.x - dir * 14 * i, y: p.y, vx: 0, vy: 0, life: 0.12 + i * 0.04, max: 0.12 + i * 0.04, kind: 'ghost', r: dir });
					this.#flowAdd(p, 'dashslide');
					this.popups.push({ x: p.x, y: p.y - 96, text: 'SMOOTH', t: 0, tone: 'combo' });
					this.events.push({ t: 'smooth' });
				}
			}
			p.stance = 'slide';
			p.ready = 0;
			this.events.push({ t: 'slide' });
			for (let i = 0; i < 8; i++) this.parts.push({ x: p.x - dir * this.r() * 14, y: p.y - 1, vx: -dir * (40 + this.r() * 120), vy: -this.r() * 70, life: 0.45, max: 0.45, kind: 'smoke', r: 2.5 + this.r() * 2 });
		} else if (!sliding) p.stance = !p.sprint && inp.down && p.onGround && !ledge ? 'crouch' : 'stand';
		if (p.sprint) {
			p.facing = want as 1 | -1;
			p.aim = want > 0 ? 0.95 : Math.PI - 0.95; // gun lowered
		}
		this.#charge(p);
		if (p.slideT > 0) {
			p.vx = p.slideDir * Math.max(speed * CROUCH, Math.abs(p.vx) - 560 * dt);
			// the perfect dash → slide's speed streak: a few sharp afterimages trailing behind
			if (p.streakT && p.streakT > 0) {
				const before = p.streakT;
				p.streakT -= dt;
				if (Math.floor(before / DASH_GHOST_STEP) !== Math.floor(Math.max(0, p.streakT) / DASH_GHOST_STEP))
					this.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.14, max: 0.14, kind: 'ghost', r: p.slideDir });
			}
			if (this.r() < 0.5) this.parts.push({ x: p.x - p.slideDir * 6, y: p.y - 1, vx: -p.slideDir * this.r() * 80, vy: -this.r() * 40, life: 0.35, max: 0.35, kind: 'smoke', r: 2 + this.r() * 1.5 });
		}
		const pace = p.sprint ? SPRINT : p.stance === 'crouch' ? CROUCH : 1;

		if (p.stance === 'dive') {
			// flying: no steering; land on someone = a takedown, land on the floor = lie flat for a moment
			this.#tackle(p);
			if (p.onGround) {
				p.stance = 'prone';
				p.proneT = PRONE_T;
				p.vx *= 0.45;
				this.shake = Math.max(this.shake, 3);
				this.events.push({ t: 'land', hard: true });
				for (let i = 0; i < 9; i++) this.parts.push({ x: p.x + (this.r() - 0.5) * 40, y: p.y - 2, vx: (this.r() - 0.5) * 260, vy: -this.r() * 80, life: 0.45, max: 0.45, kind: 'smoke', r: 2.5 + this.r() * 2.5 });
			}
		} else if (p.stance === 'prone') {
			// Drop Shot: lying flat lasts while ▼ is held (any prone, not only a drop)
			p.proneT = this.skills.has('dropshot') && inp.down ? Math.max(Math.min(p.proneT, 0.2), p.proneT - dt) : p.proneT - dt;
			p.vx += Math.max(-1600 * dt, Math.min(1600 * dt, -p.vx));
			// jump gets you up sooner (and doesn't jump)
			const up = p.buffer > 0 && p.proneT < PRONE_T - 0.15;
			if (up) p.buffer = 0;
			if (p.proneT <= 0 || up || !p.onGround) p.stance = inp.down && p.onGround && !ledge ? 'crouch' : 'stand';
		} else if (p.dashT > 0) {
			const before = p.dashT;
			p.dashT -= dt;
			p.vy = 0;
			p.vx = p.dashDir * DASH_V * this.feel.dash * flow;
			// a few crisp afterimages at even steps that fade fast (2026-12-01, the user: the old ones were "suddiga")
			if (Math.floor(before / DASH_GHOST_STEP) !== Math.floor(Math.max(0, p.dashT) / DASH_GHOST_STEP))
				this.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.1, max: 0.1, kind: 'ghost', r: p.dashDir });
			if (this.skills.has('dashhit'))
				for (const e of this.enemies) {
					if (e.hp <= 0 || p.dashHit.includes(e.uid) || Math.abs(e.x - p.x) > 26 * e.scale || Math.abs(e.y - p.y) > 70) continue;
					p.dashHit.push(e.uid);
					e.stun = 0.7;
					e.asleep = false;
					e.vx = p.dashDir * 380;
					e.vy = -300;
					this.#damage(e, 60, false, p, p.dashDir * 380, -300);
					this.shake = Math.max(this.shake, 5);
				}
			if (p.dashT <= 0) {
				p.vx = p.dashDir * speed * 1.2;
				p.dashTail = DASH_TAIL;
			}
		} else if (p.stun <= 0) {
			// Run Home jumps lower (2026-11-30, the user: "man hoppar överdrivet högt")
			const jk = this.home ? HOME_JUMP : 1;
			// in the air a bit faster across (P_LIFT): the shorter, heavier arc still reaches as far as before
			const target = want * speed * pace * (p.onGround ? 1 : P_LIFT);
			let acc: number;
			if (p.onGround) acc = want === 0 ? 3800 : p.vx && Math.sign(target) !== Math.sign(p.vx) ? 5400 : 2700;
			else acc = (want === 0 ? 520 : 2000) * P_LIFT * P_LIFT;
			if (p.wallLock > 0 && want === p.wall) acc *= 0.2;
			// a sprint jump (or a Dash Jump) keeps its speed in the air
			if (!p.onGround && (wasSprint || p.longT > 0) && Math.abs(p.vx) > Math.abs(target) && (Math.sign(p.vx) === want || (p.longT > 0 && want === 0))) acc = 0;
			if (!sliding && !this.gear.busy && !this.climb.busy) p.vx += Math.max(-acc * dt, Math.min(acc * dt, target - p.vx));
			if (p.buffer > 0) {
				if (p.onGround || p.coyote > 0) {
					// jumping out of a slide: a hop that keeps a bit of extra speed
					if (sliding) {
						p.vx = p.slideDir * Math.max(Math.abs(p.vx), speed) * 1.12;
						p.slideT = 0;
						p.stance = 'stand';
						p.slideCool = SLIDE_COOL;
					}
					p.vy = -P_JUMP * this.feel.jump * jk;
					p.vx *= P_LIFT; // the shorter arc keeps the old reach (a sprint jump too)
					p.onGround = false;
					p.coyote = 0;
					p.jumps = 1;
					p.buffer = 0;
					this.#flowAdd(p, 'jump');
					this.events.push({ t: 'jump', n: 1 });
					for (let i = 0; i < 5; i++) this.parts.push({ x: p.x + (this.r() - 0.5) * 16, y: p.y, vx: (this.r() - 0.5) * 140, vy: -this.r() * 40, life: 0.35, max: 0.35, kind: 'smoke', r: 2.5 });
				} else if (p.wall && this.#canWallJump(p)) {
					p.vy = -P_JUMP * this.feel.jump * 0.92 * jk;
					p.vx = -p.wall * 360 * P_LIFT * flow;
					p.jumps = 1;
					p.airDash = 0;
					p.buffer = 0;
					p.wallLock = 0.16;
					p.lastWall = p.wall;
					p.longT = 0;
					this.#flowAdd(p, 'wall');
					this.events.push({ t: 'wall' });
					for (let i = 0; i < 6; i++) this.parts.push({ x: p.x + p.wall * 10, y: p.y - 30 - this.r() * 40, vx: -p.wall * this.r() * 160, vy: (this.r() - 0.5) * 120, life: 0.3, max: 0.3, kind: 'debris', r: 1.6 });
				} else if (p.jumps < maxJumps) {
					p.jumps = Math.max(1, p.jumps) + 1;
					p.vy = -P_JUMP * this.feel.jump * 0.86 * jk;
					p.buffer = 0;
					if (want) p.vx = want * Math.max(Math.abs(p.vx), speed * P_LIFT);
					this.#flowAdd(p, 'air');
					this.events.push({ t: 'jump', n: p.jumps });
					this.parts.push({ x: p.x, y: p.y + 2, vx: 0, vy: 0, life: 0.32, max: 0.32, kind: 'ring', r: 10 });
					for (let i = 0; i < 6; i++) this.parts.push({ x: p.x, y: p.y, vx: (this.r() - 0.5) * 180, vy: 40 + this.r() * 80, life: 0.4, max: 0.4, kind: 'smoke', r: 3 });
				}
			}
			// a short tap of jump gives a short hop
			if (this.shortHop && !inp.jump && p.vy < -P_JUMP * this.feel.jump * 0.45 * jk && !p.onGround && prevJumpHeld(p) && p.boost <= 0) p.vy = -P_JUMP * this.feel.jump * 0.45 * jk;
			if (press('down') && !sliding && p.slideT <= 0 && !this.gear.ateDown && !this.climb.ateDown && !this.climb.busy) {
				if (ledge) p.drop = 0.25;
				else if (!p.onGround && !p.slam && want !== 0 && p.vx * want >= speed * SLIDE_FROM) {
					this.#slideBuf = SLIDE_BUF;
					this.#downBuf = true;
				} else if (!p.onGround && !p.slam) this.#slam(p);
			}
			// ▼ still held high up after the slide wish ran out = the ground pound after all
			if (this.#downBuf && this.#slideBuf <= 0) {
				this.#downBuf = false;
				if (!p.onGround && !p.slam && inp.down && p.slideT <= 0) this.#slam(p);
			}
			if (p.onGround) this.#downBuf = false;
			// Dash (a skill): stamina, a cooldown, one in the air (two with Air Dash)
			if (press('dash') && this.skills.has('dash') && !this.gear.busy && !this.climb.busy && p.dashCool <= 0 && (p.onGround || p.airDash < maxAir) && this.#spend(STAM.dash)) {
				p.dashT = DASH_T;
				// 0.3 s between dashes (the user, 2026-12-01; was 0.65), Air Dash still a little quicker
				p.dashCool = (this.skills.has('airdash') ? 0.22 : 0.3) * (this.sativaT > 0 ? SATIVA.dashCool : 1);
				p.dashDir = (want || p.facing) as 1 | -1;
				p.dashHit = [];
				p.slam = false;
				p.longT = 0;
				if (!p.onGround) {
					p.airDash++;
					this.#flowAdd(p, 'dash');
				} else this.#sativaAdd('gdash');
				p.safeT = Math.max(p.safeT, DASH_T + 0.06);
				this.events.push({ t: 'dash' });
			}
		}
		this.#stompAndKick(p);
		p.cool -= dt;
		// PPSh-41: holding the trigger spins it up, letting go cools it down
		const spinning = !!g && perkOf(p.held?.id) === 'spin' && inp.fire && (p.held?.ammo ?? 0) > 0 && !p.sprint && p.ready <= 0;
		this.heat = spinning ? Math.min(1, this.heat + dt / SPIN_UP) : Math.max(0, this.heat - dt / SPIN_DOWN);
		// self repair
		if (this.skills.has('regen') && p.quiet > 3 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 7 * dt);

		// sprinting: the gun is down (and it takes a moment to come up after)
		const armed = !p.sprint && p.ready <= 0;
		// Drop Shot: lying flat (or diving) the shots go dead straight and hit harder
		const flat = this.skills.has('dropshot') && (p.stance === 'prone' || p.stance === 'dive');
		const steady = flat ? DROP.steady : p.stance === 'crouch' ? 0.5 : 1;
		if (press('nade') && this.grenades > 0 && armed) {
			this.grenades--;
			const m = this.muzzle(p);
			this.bullets.push({ x: m.x, y: m.y, vx: Math.cos(p.aim) * 620 + p.vx * 0.3, vy: Math.sin(p.aim) * 620 - 260, dmg: 0, mine: true, life: 1.4, pierce: 0, hit: [], kind: 'frag', spin: 8, from: p.uid });
			this.events.push({ t: 'throw' });
		}

		if (press('knife') && this.knives > 0 && p.cool <= 0.1 && armed) this.#throwKnife(p);

		// weapon slots: 1 / 2 / 3 (the knife, both guns on your back); not with your hands full, nor in Run Home (no guns).
		// Speedruns too: the start gun already sets your pace there (melee weapons run faster), the knife is the same for all
		this.#aimAt = { x: inp.aimX, y: inp.aimY };
		const slotKey = press('slot1') ? 1 : press('slot2') ? 2 : press('slot3') ? 3 : 0;
		if (slotKey && this.slotsOpen() && slotKey !== this.handSlot()) this.#toSlot(p, slotKey);

		// gadgets: boots, crates, the gadget key (a crate swap uses up the pick key)
		const ate = this.kit.step(dt, inp, press, armed);
		// E pressed a moment early still catches (the gun flies fast)
		if (press('pick')) this.#catchBuf = 0.2;
		else this.#catchBuf = Math.max(0, this.#catchBuf - dt);
		const caught = !ate && !geared && this.#catchBuf > 0 && this.#catchGun(p);
		if (caught) this.#catchBuf = 0;
		// pick up / swap / use a switch
		if (ate || geared || caught) {
			// the pick key swapped a gadget, or caught a gun in the air
		} else if (press('pick') && !this.carry && this.cave?.use()) {
			// the cave's E: a camp, a mushroom, the pickaxe
		} else if (press('pick') && !this.carry && this.skills.has('suplex') && this.#suplex(p)) {
			// Suplex Toss (Burgi Bulldozer): a dazed enemy goes flying
		} else if (press('pick') && this.windup < 0) {
			// 2026-11-30, the user: "håller inne E … svingar armen och så släpper man när man ska kasta" (Q is gone).
			// Holding a body: E winds up (a tap just drops it). Otherwise E does what's here; with nothing to do and a gun in
			// hand it winds up the gun.
			if (this.carry) this.#startWind('body', 'pick');
			else if (this.meleeOnE && p.held === this.meleeOnE) this.#startWind('gun', 'pick');
			else if (!this.#usePortal() && !this.#useSwitch()) {
				const gt = this.#grabTarget();
				if (gt && gt.d < this.#nearGun(p, 54)) {
					this.#grab(gt.c, gt.i);
					this.#startWind('body', 'pick', true);
				} else if (!this.#pickUp(p, true) && p.held && p.held.id !== KNIFE.id && armed) this.#startWind('gun', 'pick');
			}
		} else if (!p.held) this.#pickUp(p, false);

		// 2026-12-01, the user: "allting som man plockar upp ska vara att man håller in E. När du släpper E så tappar du den".
		// A body is carried only while E is held: holding it is the swing (the hand follows the mouse), letting go throws it
		// after a swing or just drops it. A sprint / dive pauses the swing; it picks up again once that's over.
		if (this.meleeOnE && p.held !== this.meleeOnE && this.munchT <= 0) {
			// the melee weapon is gone (thrown, knocked away): what you had out comes back off your back
			this.meleeOnE = null;
			if (!p.held) this.#toSlot(p, this.#meleeFrom, true) || this.#toSlot(p, 1, true) || this.#toSlot(p, 2, true) || this.#toSlot(p, 3, true);
		}
		if (this.carry && !inp.pick && !(this.windup >= 0 && this.#windKey === 'pick')) {
			this.#cancelWind();
			this.#dropBody(false);
		} else if (this.carry && inp.pick && this.windup < 0 && p.hp > 0 && p.stance !== 'dive' && p.stance !== 'prone' && !p.sprint) {
			this.#startWind('body', 'pick', true);
		}

		// winding up: holding the key builds power, letting go throws; losing the thing, diving or sprinting stops it
		if (this.windup >= 0) {
			const lost = this.windFor === 'body' ? !this.carry : !p.held;
			if (lost || p.hp <= 0 || p.stance === 'dive' || p.stance === 'prone' || p.sprint) this.#cancelWind();
			else if (!inp[this.#windKey]) this.#releaseWind(p);
			else {
				this.autoSwing = !!inp.autoSwing;
				this.windup += dt * (this.autoSwing && this.skills.has('quickthrow') ? 1.6 : 1);
				// the hand chases the mouse round the shoulder, with an arm's weight (touch: it pulls back behind the head by itself)
				const sh = this.#shoulder(p);
				const arm = this.#arm();
				const target = this.autoSwing ? Math.atan2(-0.9, -0.45 * p.facing) : Math.atan2(inp.aimY - sh.y, inp.aimX - sh.x);
				const st = swingStep(this.swingA, this.swingW, target, dt, this.autoSwing ? { ...arm, wMax: 6 } : arm);
				this.swingA = st.a;
				this.swingW = st.w;
				this.swingSpeed = Math.abs(st.w) * arm.lever * p.scale;
				this.swingPeak = Math.max(this.swingPeak, this.swingSpeed);
				this.#swingRecent = Math.max(this.swingSpeed, this.#swingRecent * Math.exp(-dt / SWING.fade));
			}
		}

		// walk up behind someone who hasn't seen you and click: a takedown, gun in hand or not
		const td = this.windup < 0 && press('fire') && p.cool <= 0 ? this.canTakedown() : null;
		if (this.munchT > 0) {
			// Munchies: the Holk Cannon (hold fire)
			if (inp.fire && p.cool <= 0) this.#holkShot(p);
		} else if (td) this.#punch(p);
		else if (this.windup >= 0 && !this.carrySwing()) {
			// pulling back to throw: no shooting meanwhile
		} else if (g && p.held) {
			if (g.kind === 'melee') {
				if (!this.melee.step(dt, inp, press) && press('fire') && p.cool <= 0) this.#slash(p, g);
			} else if (p.held.ammo > 0) {
				// an auto gun fires once it's up if fire is held; a single-shot gun needs a fresh click once it's up
				if (armed && (g.auto ? inp.fire : press('fire')) && p.cool <= 0) this.#shoot(p, g, (this.skills.has('aim') ? 1.2 : 1) * (!p.onGround && this.skills.has('airace') ? 1.25 : 1) * (flat ? DROP.dmg : 1), steady * (this.carry ? 1.7 : 1));
			} else if (press('fire') && armed) {
				this.events.push({ t: 'empty' });
				// carrying a body the other hand is busy: an empty gun just clicks
				if (!this.carry) this.#startWind('gun', 'fire');
			}
		} else if (press('fire') && p.cool <= 0) {
			// empty hands and a body: the click (held) winds up to throw it (unless E's swing already has it)
			if (this.carry) {
				if (this.windup < 0) this.#startWind('body', 'fire');
			} else this.#punch(p);
		}
	}

	/** how far the wind-up has come, 0..1 (the arm and the power meter) */
	windK() {
		if (this.windup < 0) return 0;
		if (this.autoSwing) return Math.min(1, this.windup / WIND_FULL);
		return Math.min(1, this.#swingRecent / this.swingTop());
	}

	/** the fastest the hand can go in this swing (px/s): the meter's full mark */
	swingTop() {
		const arm = this.#arm();
		return arm.wMax * arm.lever * this.player.scale;
	}

	/** the throwing arm for what you're swinging (Quick Throw: faster) */
	#arm() {
		const a = this.windFor === 'body' ? SWING.body : SWING.gun;
		const q = this.skills.has('quickthrow');
		return { wMax: a.wMax * (q ? SWING.quickW : 1), acc: a.acc * (q ? SWING.quickAcc : 1), lever: a.lever, chase: a.chase };
	}

	/** the shoulder the swing turns round (world): the HUD's swoosh */
	swingPivot() {
		return this.#shoulder(this.player);
	}

	/** where the throwing hand is mid-swing (world) */
	swingHand(p: Fighter = this.player) {
		const sh = this.#shoulder(p);
		const r = (this.windFor === 'body' ? 24 : 20) * p.scale;
		return { x: sh.x + Math.cos(this.swingA) * r, y: sh.y + Math.sin(this.swingA) * r };
	}

	#startWind(what: 'gun' | 'body', key: 'pick' | 'fire', quiet = false) {
		const p = this.player;
		this.windup = 0;
		this.windFor = what;
		this.#windKey = key;
		this.#swingFace = p.facing;
		// the hand starts where it is: on the gun pointing at the mouse, or down by your side with a body
		this.swingA = what === 'gun' ? p.aim : Math.atan2(0.9, 0.45 * p.facing);
		this.swingW = 0;
		this.swingSpeed = 0;
		this.swingPeak = 0;
		this.#swingRecent = 0;
		if (!quiet) this.events.push({ t: 'wind' });
	}

	/** carrying a body on E: the swing runs all the time you hold it, so that isn't a "wind-up" that stops your gun or legs */
	carrySwing() {
		return this.windFor === 'body' && this.#windKey === 'pick' && !this.autoSwing;
	}

	#cancelWind() {
		this.windup = -1;
		this.windFor = null;
		this.swingW = 0;
		this.swingSpeed = 0;
		this.#swingRecent = 0;
	}

	#releaseWind(p: Fighter) {
		const what = this.windFor;
		// a quick tap of E: a body is put down, a gun stays in your hand (E on nothing never costs you your gun; a click on
		// an empty gun still tosses it, as before)
		const swung = this.autoSwing ? this.windup >= SWING.tap : this.#swingRecent >= SWING.drop;
		if (this.#windKey === 'pick' && !swung && (this.windup < SWING.tap + 0.1 || (what === 'body' && !this.autoSwing))) {
			this.#cancelWind();
			if (what === 'body') this.#dropBody(false);
			return;
		}
		if (this.autoSwing) {
			// touch: the old timed wind-up, thrown at where you aim
			const k = windPower(this.windup);
			this.#cancelWind();
			if (what === 'body') this.#dropBody(true, k);
			else this.#throw(p, k);
			if (k >= WIND_MAX - 0.01) this.shake = Math.max(this.shake, 4);
			return;
		}
		const arm = this.#arm();
		// no timing (2026-11-30, the user: "tajma med, det vill jag inte ha"): it flies at the mouse, as hard as the swing
		// went just now (the best of the last moment, so easing off a frame before letting go costs nothing), plus your speed
		const sp = this.#swingRecent;
		const tx = Math.cos(p.aim), ty = Math.sin(p.aim);
		const vx = tx * sp + p.vx * 0.8, vy = ty * sp + p.vy * 0.4;
		const hand = this.swingHand(p);
		const top = arm.wMax * arm.lever * p.scale;
		this.#cancelWind();
		if (what === 'body') this.#dropBody(true, 1, { vx, vy, x: hand.x, y: hand.y });
		else this.#throw(p, 1, { vx, vy, x: hand.x, y: hand.y });
		if (sp >= top * 0.9) this.shake = Math.max(this.shake, 4);
	}

	/** the Holk Cannon fires a fat smoke ball from the burning end */
	#holkShot(p: Fighter) {
		const s = this.#shoulder(p);
		const c = Math.cos(p.aim), sn = Math.sin(p.aim);
		const L = 46 * p.scale;
		p.cool = MUNCH.holkCool;
		p.recoil = 1;
		this.bullets.push({ x: s.x + c * L, y: s.y + sn * L, vx: c * MUNCH.holkSpeed + p.vx * 0.2, vy: sn * MUNCH.holkSpeed, dmg: MUNCH.holkDmg, mine: true, life: 0.95, pierce: 2, hit: [], kind: 'bullet', from: p.uid, holk: true });
		for (let i = 0; i < 4; i++) this.parts.push({ x: s.x + c * L, y: s.y + sn * L, vx: c * 80 + (this.r() - 0.5) * 60, vy: sn * 80 - 30 - this.r() * 40, life: 0.6, max: 0.6, kind: 'smoke', r: 4 + this.r() * 4 });
		this.events.push({ t: 'sfx', k: 'munchies-kanon', or: { t: 'shot', kind: 'launcher', mine: true } });
		this.stats.shots++;
		this.#noise(s.x, s.y, 300);
	}

	/** where the player's free hand holds a body */
	#hand(p: Fighter) {
		// winding up: the hand (and the body it holds) swings back behind you and up
		if (this.windup >= 0 && this.windFor === 'body') return this.swingHand(p);
		return { x: p.x + p.facing * 17 * p.scale, y: p.y - 58 * p.scale };
	}

	/** the body point nearest your hand, if one is within reach (and you're not already carrying) */
	#grabTarget(): { c: Corpse; i: number; d: number } | null {
		const p = this.player;
		if (p.hp <= 0 || this.carry || p.stance === 'dive' || p.stance === 'prone') return null;
		const hd = this.#hand(p);
		let best: { c: Corpse; i: number; d: number } | null = null;
		for (const c of this.corpses) {
			if (c.f === p || c.y > H + 50) continue;
			for (let i = 0; i < c.rag.p.length; i++) {
				const q = c.rag.p[i];
				const d = Math.min(Math.hypot(q.x - hd.x, q.y - hd.y), Math.hypot(q.x - p.x, q.y - (p.y - 20)));
				if (d < GRAB_R * p.scale && (!best || d < best.d)) best = { c, i, d };
			}
		}
		return best;
	}

	/** the body E would grab right now (for the "E: GRAB" hint) */
	canGrab(): Corpse | null {
		return this.#grabTarget()?.c ?? null;
	}

	#nearGun(f: Fighter, r: number) {
		let bd = Infinity;
		for (const k of this.pickups) {
			if (!k.gun || k.heal < 0) continue;
			const d = Math.hypot(k.x - f.x, k.y - (f.y - 10));
			if (d < r && d < bd) bd = d;
		}
		return bd;
	}

	#grab(c: Corpse, i: number) {
		this.carry = c;
		this.#carryPt = i;
		this.carryT = 0;
		c.fly = 0;
		c.still = false;
		c.t = 0;
		this.player.punch = 0.12;
		this.events.push({ t: 'grab' });
	}

	/** let go of the body: dropped (keeps your speed) or thrown at where you aim */
	#dropBody(thrown: boolean, power = 1, swing?: { vx: number; vy: number; x: number; y: number }) {
		const c = this.carry;
		if (!c) return;
		const p = this.player;
		this.carry = null;
		c.rag.pin = undefined;
		c.rag.asleep = false;
		c.rag.calm = 0;
		c.still = false;
		if (!thrown) {
			for (const q of c.rag.p) {
				q.vx = q.vx * 0.5 + p.vx * 0.5;
				q.vy = Math.min(q.vy, 0) * 0.5 + p.vy * 0.3;
			}
			return;
		}
		const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
		const held = c.rag.p[this.#carryPt];
		const hx = held.x, hy = held.y;
		if (swing) {
			// the swing throw: the held end goes at the hand's speed, the far end lags (so it turns over in the air)
			const sp = Math.hypot(swing.vx, swing.vy);
			for (const q of c.rag.p) {
				const near = 1 - Math.min(1, Math.hypot(q.x - hx, q.y - hy) / 90);
				const k = 0.78 + near * 0.3;
				q.vx = swing.vx * k;
				q.vy = swing.vy * k;
			}
			if (sp < SWING.drop) return;
			c.fly = 1.4;
			c.hits = [];
			p.cool = Math.max(p.cool, 0.3);
			p.punch = 0.2;
			this.shake = Math.max(this.shake, 3);
			this.events.push({ t: 'throw' });
			return;
		}
		for (const q of c.rag.p) {
			// the end you hold flies a bit faster: the body turns over in the air
			const near = 1 - Math.min(1, Math.hypot(q.x - hx, q.y - hy) / 90);
			const k = BODY_THROW * power * (0.82 + near * 0.35);
			q.vx = ax * k + p.vx * 0.5;
			q.vy = ay * k - 230 + Math.min(0, p.vy) * 0.3;
		}
		c.fly = 1.4;
		c.hits = [];
		p.cool = Math.max(p.cool, 0.3);
		p.punch = 0.2;
		this.shake = Math.max(this.shake, 3);
		this.events.push({ t: 'throw' });
	}

	/** standing on a thin one-way ledge (▼ drops through it) rather than on floor or a block */
	#onLedge(f: Fighter) {
		if (f.y >= FLOOR - 1 && this.#onGroundAt(f.x)) return false;
		const hw = BODY.half * f.scale;
		for (const s of this.solids()) if (Math.abs(f.y - s.y) < 1 && f.x + hw * 0.7 > s.x && f.x - hw * 0.7 < s.x + s.w) return false;
		return this.plats.some((pl) => Math.abs(f.y - pl.y) < 1 && f.x > pl.x - 4 && f.x < pl.x + pl.w + 4);
	}

	/** Flow State's speed bonus right now (1 = none) */
	get flowMult() {
		if (!this.skills.has('flow')) return 1;
		return 1 + FLOW_STEP * Math.min(FLOW_MAX, Math.max(0, this.player.flowMoves.length - 1));
	}
	/** the stamina bar's size (Marathon: half as much again) */
	get staminaMax() {
		return STAMINA_MAX * (this.skills.has('marathon') ? 1.5 : 1);
	}
	/** throwing knives you start with and the most you carry (Knife Belt: 2 more of each) */
	get knivesStart() {
		return KNIVES_START + (this.skills.has('knives') ? 2 : 0) + this.bonusKnives;
	}
	/** more knives from the HQ Workshop's Armory upgrade (set by the page right after the level starts) */
	bonusKnives = 0;
	/** the HQ gym (gym.ts): extra melee damage share, and how built you look (drawn only, hit boxes stay) */
	gymPower = 0;
	gymGrow = 0;
	/** how big the car run's sedan is drawn: your own drawn size (Munchies × the gym's growth), so it stays in scale */
	get carSize(): number {
		return this.player.scale * growSize(this.gymGrow);
	}
	/** your own car from the garage (garage.ts rideOf) for the car minigames; null = the game's own car (set by the page) */
	ride: RideDraw | null = null;
	get knivesMax() {
		return KNIVES_MAX + (this.skills.has('knives') ? 2 : 0) + this.bonusKnives;
	}

	/** Wall Jump is a skill, and the same wall side can't be kicked off twice in a row (bounce between two walls) */
	#canWallJump(p: Fighter) {
		return this.skills.has('wall') && p.wall !== 0 && p.wall !== p.lastWall;
	}

	/** Flow State: a move joins the chain when it differs from the one before (the same move twice doesn't count) */
	#flowAdd(p: Fighter, move: string) {
		this.#sativaAdd(move);
		this.kebab?.move(move);
		if (!this.skills.has('flow')) return;
		if (p.flowMoves[p.flowMoves.length - 1] === move) return;
		p.flowMoves.push(move);
		p.flowT = FLOW_LINGER;
		const n = Math.min(FLOW_MAX, p.flowMoves.length - 1);
		if (n >= 2 && p.flowMoves.length - 1 <= FLOW_MAX) this.popups.push({ x: p.x, y: p.y - 112, text: `FLOW ×${n}`, t: 0, tone: 'combo' });
	}

	/** "Hitta sativan": a move fills the meter, unless it's one of the last two again (spam drains it) */
	#sativaAdd(move: string) {
		if (this.player.hp <= 0 || this.sativaT > 0 || this.sativaReady) return;
		const r = this.#sativaRecent;
		if (r.slice(-2).includes(move)) this.sativa = Math.max(0, this.sativa - SATIVA.spam);
		else {
			this.sativa = Math.min(SATIVA.max, this.sativa + (SATIVA.gain[move] ?? 5));
			this.#sativaIdle = 0;
		}
		r.push(move);
		if (r.length > 4) r.shift();
		if (this.sativa >= SATIVA.max) {
			this.sativaReady = true;
			this.popups.push({ x: this.player.x, y: this.player.y - 118, text: 'HITTA SATIVAN!', t: 0, tone: 'combo' });
			this.events.push({ t: 'sativa', e: 'full' });
		}
	}

	/** the meter over time: drains when you stand around; full + in the air = the drag; the bonus runs down */
	#sativaStep(p: Fighter, dt: number) {
		this.sativaToke = Math.max(0, this.sativaToke - dt);
		if (p.hp <= 0) return;
		if (this.sativaT > 0) {
			this.sativaT -= dt;
			this.sativa = Math.max(0, (this.sativaT / SATIVA.t) * SATIVA.max);
			// a thin trail of holk smoke while it lasts
			if (this.r() < dt * 7) this.parts.push({ x: p.x - p.facing * 6, y: p.y - 78, vx: -p.vx * 0.1 + (this.r() - 0.5) * 20, vy: -20 - this.r() * 20, life: 1, max: 1, kind: 'smoke', r: 2 + this.r() * 2, c: 'holk' });
			if (this.sativaT <= 0) {
				this.sativaT = 0;
				this.sativa = 0;
				this.#sativaRecent = [];
				this.events.push({ t: 'sativa', e: 'end' });
			}
			return;
		}
		if (this.sativaReady) {
			if (!p.onGround && p.stun <= 0) {
				this.sativaReady = false;
				this.sativaT = SATIVA.t;
				this.sativaToke = SATIVA.toke;
				this.stamina = this.staminaMax;
				this.winded = false;
				this.events.push({ t: 'smoke', e: 'inhale' });
				this.events.push({ t: 'sativa', e: 'start' });
				for (let i = 0; i < 10; i++) this.parts.push({ x: p.x + p.facing * 14, y: p.y - 80, vx: p.facing * (40 + this.r() * 70) + p.vx * 0.3, vy: -20 - this.r() * 40, life: 1.3, max: 1.3, kind: 'smoke', r: 2.5 + this.r() * 3.5, c: 'holk' });
				this.parts.push({ x: p.x, y: p.y - 50, vx: 0, vy: 0, life: 0.4, max: 0.4, kind: 'ring', r: 22 });
			}
			return;
		}
		this.#sativaIdle += dt;
		if (this.#sativaIdle > SATIVA.idleAfter) this.sativa = Math.max(0, this.sativa - SATIVA.idleDrain * dt);
	}
	/** low HP (2026-12-08, the user): a squad mate calls over the radio once when you're close to dying; again only after
	 * you've healed back up */
	#bleedCall(p: Fighter) {
		const share = p.maxHp ? p.hp / p.maxHp : 1;
		if (share > 0.35) this.#bled = false;
		if (this.#bled || p.hp <= 0 || share > 0.2 || this.over || this.complete) return;
		this.#bled = true;
		const i = Math.floor(this.r() * BLEED_CALLS.length);
		this.popups.push({ x: p.x, y: p.y - 140, text: BLEED_CALLS[i], t: 0, tone: 'alert' });
		// the recorded radio line (soundMap BLEED_CLIPS) is the same line, same order
		this.events.push({ t: 'bleed', i });
	}
	#bled = false;
	/** landing in a slide: the remembered ▼ / slide press, whether it came from ▼, time in the air, the window after landing */
	#slideBuf = 0;
	#downBuf = false;
	#airT = 0;
	#landWin = 0;

	#slam(p: Fighter) {
		p.slam = true;
		p.vy = 1150;
		p.vx *= 0.25;
		p.longT = 0;
		this.#flowAdd(p, 'slam');
	}

	/** the bonus's run speed (1 = none) */
	get sativaMult() {
		return this.sativaT > 0 ? SATIVA.speed : 1;
	}

	/** Head Stomp (landing on someone's head) and Slide Kick (sliding into their legs) */
	#stompAndKick(p: Fighter) {
		if (p.slideT <= 0) p.kicked = [];
		const stomp = this.skills.has('stomp') && !p.onGround && p.vy > 200 && p.dashT <= 0;
		const kick = this.skills.has('slidekick') && p.slideT > 0;
		if (!stomp && !kick) return;
		for (const e of this.enemies) {
			if (e.hp <= 0) continue;
			const head = e.y - BODY.top * e.scale;
			if (stomp && Math.abs(e.x - p.x) < BODY.half * e.scale + 10 && p.y > head - 8 && p.y < head + 26) {
				p.vy = -P_JUMP * 0.8;
				p.jumps = Math.max(1, p.jumps - 1);
				p.slam = false;
				e.stun = Math.max(e.stun, 0.9);
				e.asleep = false;
				this.shake = Math.max(this.shake, 6);
				this.popups.push({ x: e.x, y: head - 24, text: 'STOMP!', t: 0, tone: 'combo' });
				this.events.push({ t: 'tackle' });
				for (let i = 0; i < 8; i++) this.parts.push({ x: e.x, y: head, vx: (this.r() - 0.5) * 260, vy: -this.r() * 200, life: 0.4, max: 0.4, kind: 'debris', r: 1.6 });
				this.#flowAdd(p, 'stomp');
				this.#damage(e, e.kind === 'jugg' ? 40 : 80, false, p, 0, 200);
				return;
			}
			if (kick && !p.kicked.includes(e.uid) && Math.abs(e.x - p.x) < BODY.half * e.scale + 20 && Math.abs(e.y - p.y) < 30) {
				p.kicked.push(e.uid);
				e.stun = Math.max(e.stun, e.kind === 'jugg' ? 0.5 : 1.1);
				e.asleep = false;
				e.vx = p.slideDir * 120;
				e.vy = -260;
				this.shake = Math.max(this.shake, 4);
				this.popups.push({ x: e.x, y: e.y - 100 * e.scale, text: 'SWEPT!', t: 0, tone: 'combo' });
				this.events.push({ t: 'tackle' });
				this.#damage(e, e.kind === 'jugg' ? 20 : 40, false, p, p.slideDir * 120, -260);
			}
		}
	}

	/** pay stamina for a move; not enough = the bar flashes and nothing happens */
	#spend(n: number) {
		if (this.sativaT > 0) return true;
		if (this.stamina < n) {
			this.staminaFlash = 0.5;
			return false;
		}
		this.stamina -= n;
		this.#stamRest = STAM.wait * (this.skills.has('breath') ? 0.5 : 1);
		return true;
	}

	/** Shoulder Charge (Burgi Bulldozer, 2026-11-30): a sprint bowls over whoever it runs into and smashes a barricade */
	#charge(p: Fighter) {
		if (!p.sprint || !this.skills.has('charge') || p.hp <= 0) {
			p.chargeHit = undefined;
			return;
		}
		if (!p.onGround) return;
		const hit = (p.chargeHit ??= []);
		for (const e of [...this.enemies]) {
			if (e.hp <= 0 || e.ally || e.hacked || hit.includes(e.uid)) continue;
			const dx = (e.x - p.x) * p.facing;
			if (dx < -6 || dx > BODY.half * (1 + e.scale) + 12 || Math.abs(e.y - p.y) > 70) continue;
			hit.push(e.uid);
			e.stun = Math.max(e.stun, CHARGE.stun);
			e.asleep = false;
			e.vx = p.facing * CHARGE.kx;
			e.vy = CHARGE.ky;
			this.#flair = 'SHOULDER CHARGE';
			this.#damage(e, CHARGE.dmg, false, p, p.facing * CHARGE.kx, CHARGE.ky);
			this.shake = Math.max(this.shake, 6);
			this.events.push({ t: 'tackle' });
		}
		this.blocks.forEach((b, i) => {
			if (b.kind !== 'barricade' || b.gone || hit.includes(-1 - i)) return;
			const near = p.facing > 0 ? b.x - p.x : p.x - (b.x + b.w);
			if (near > BODY.half + 10 || near < -b.w || p.y < b.y || p.y - 80 > b.y + b.h) return;
			hit.push(-1 - i);
			this.#hitBarricade(b, CHARGE.barricade, p.facing > 0 ? b.x : b.x + b.w, p.y - 60);
			this.shake = Math.max(this.shake, 7);
			this.events.push({ t: 'tackle' });
		});
	}

	/** Suplex Toss (Burgi Bulldozer, 2026-11-30): USE by a stunned enemy hurls them; a killed one bowls the others over */
	#suplex(p: Fighter): boolean {
		if (p.hp <= 0 || p.stance === 'dive' || p.stance === 'prone') return false;
		let best: Fighter | null = null, bd = Infinity;
		for (const e of this.enemies) {
			if (e.hp <= 0 || e.stun <= 0 || e.ally || e.hacked) continue;
			const d = Math.abs(e.x - p.x);
			if (d > SUPLEX.reach + BODY.half * e.scale || Math.abs(e.y - p.y) > 80 || d >= bd) continue;
			best = e;
			bd = d;
		}
		if (!best) return false;
		const e = best;
		const dir = (Math.abs(e.x - p.x) < 4 ? p.facing : Math.sign(e.x - p.x)) as 1 | -1;
		p.facing = dir;
		e.vx = dir * SUPLEX.kx;
		e.vy = SUPLEX.ky;
		e.stun = Math.max(e.stun, 1.2);
		e.asleep = false;
		this.#flair = 'SUPLEX';
		this.#damage(e, SUPLEX.dmg, false, p, dir * SUPLEX.kx, SUPLEX.ky);
		if (e.hp <= 0) {
			const c = this.corpses.find((k) => k.f === e);
			if (c) {
				c.fly = SUPLEX.fly;
				c.hits = [];
			}
		}
		this.slowT = Math.max(this.slowT, 0.25);
		this.shake = Math.max(this.shake, 8);
		this.events.push({ t: 'tackle' });
		return true;
	}

	/** a dive that hits an enemy: a wrestling takedown (a juggernaut only staggers) */
	#tackle(p: Fighter) {
		if (p.tackled) return;
		for (const e of this.enemies) {
			if (e.hp <= 0) continue;
			if (Math.abs(e.x - p.x) > BODY.half * e.scale + 26) continue;
			if (p.y < e.y - BODY.top * e.scale + 30 || p.y - 60 > e.y) continue;
			p.tackled = true;
			const dir = p.diveDir;
			const move = TACKLES[Math.floor(this.r() * TACKLES.length)];
			this.slowT = 0.6;
			this.shake = Math.max(this.shake, 10);
			this.events.push({ t: 'tackle' });
			for (let i = 0; i < 12; i++) this.parts.push({ x: e.x, y: e.y - 40 * e.scale, vx: dir * this.r() * 260, vy: -this.r() * 260, life: 0.5, max: 0.5, kind: 'debris', r: 1.8 });
			this.parts.push({ x: e.x, y: e.y - 45 * e.scale, vx: 0, vy: 0, life: 0.35, max: 0.35, kind: 'ring', r: 18 });
			if (e.kind === 'jugg') {
				e.asleep = false;
				e.stun = 1.4;
				e.vx = dir * 260;
				e.vy = -260;
				this.popups.push({ x: e.x, y: e.y - 120 * e.scale, text: move, t: 0, tone: 'stealth' });
				this.#damage(e, 120, false, p, dir * 300, -300);
			} else {
				this.#label = move;
				this.#damage(e, 9999, false, p, dir * 460, -420);
			}
			// bounce off them
			p.vx = -dir * 180;
			p.vy = Math.min(p.vy, -280);
			break;
		}
	}

	/** a thrown body knocks over whoever it flies into */
	#bowl(c: Corpse, dt: number) {
		c.fly = Math.max(0, (c.fly ?? 0) - dt);
		const sp = Math.hypot(c.vx, c.vy);
		if (sp < 240) return;
		for (const e of this.enemies) {
			if (e.hp <= 0 || c.hits?.includes(e.uid)) continue;
			const half = BODY.half * e.scale + 6, top = e.y - BODY.top * e.scale;
			const q = c.rag.p.find((q) => Math.abs(q.x - e.x) < half + q.r && q.y > top - q.r && q.y < e.y + q.r);
			if (!q) continue;
			(c.hits ??= []).push(e.uid);
			const dir = (Math.sign(c.vx) || 1) as 1 | -1;
			this.stats.hits++;
			this.shake = Math.max(this.shake, 7);
			this.events.push({ t: 'tackle' });
			for (let i = 0; i < 10; i++) this.parts.push({ x: q.x, y: q.y, vx: dir * this.r() * 260, vy: -this.r() * 260, life: 0.5, max: 0.5, kind: 'debris', r: 1.8 });
			this.parts.push({ x: q.x, y: q.y, vx: 0, vy: 0, life: 0.35, max: 0.35, kind: 'ring', r: 18 });
			// the body loses some speed, the one it hit flies
			for (const r of c.rag.p) {
				r.vx *= 0.55;
				r.vy *= 0.7;
			}
			e.asleep = false;
			e.vx = dir * 340;
			e.vy = -300;
			e.stun = e.kind === 'jugg' ? 1 : 1.6;
			if (e.kind === 'jugg' || sp < 420) {
				this.popups.push({ x: e.x, y: e.y - 120 * e.scale, text: 'KNOCKED DOWN', t: 0, tone: 'stealth' });
				this.#damage(e, e.kind === 'jugg' ? 80 : 45, false, this.player, dir * 300, -300);
			} else {
				this.#label = 'HUMAN BOWLING';
				this.#damage(e, 9999, false, this.player, dir * 460, -420);
			}
		}
	}

	#endSlide(p: Fighter, inp: Input, ledge: boolean) {
		p.slideT = 0;
		p.slideCool = SLIDE_COOL;
		p.stance = inp.down && p.onGround && !ledge ? 'crouch' : 'stand';
	}

	/** how tall a fighter is right now (1 = standing) */
	lowOf(f: Fighter) {
		return f.player ? LOW[f.stance] : 1;
	}

	/** an unaware enemy right in front of you with their back turned (a click = takedown) */
	canTakedown(): Fighter | null {
		const p = this.player;
		if (p.hp <= 0 || this.complete) return null;
		const s = this.#shoulder(p);
		for (const e of this.enemies) {
			if (e.hp <= 0 || !e.asleep) continue;
			const dx = e.x - p.x;
			const dy = e.y - BODY.shoulder * e.scale - s.y;
			if (Math.abs(dx) > 40 + BODY.half * e.scale || Math.abs(dy) > 46) continue;
			if (Math.sign(dx) !== p.facing && Math.abs(dx) > 10) continue;
			if (e.facing !== p.facing && e.stun <= 0) continue;
			return e;
		}
		return null;
	}

	/** walk into a gate's doorway = into its room; a cleared room's EXIT = out past the gate */
	#rooms(p: Fighter) {
		for (const r of this.rooms) {
			const zoneLeft = this.enemies.some((e) => e.zone === r.zone && e.hp > 0);
			if (r.entered && !r.cleared && !zoneLeft) {
				r.cleared = true;
				this.events.push({ t: 'door' });
				if (this.room === r) this.popups.push({ x: 0, y: 0, text: 'ROOM CLEAR · FIND THE EXIT', t: 0, tone: 'combo', screen: true });
			}
			const gate = this.blocks.find((b) => b.kind === 'gate' && b.id === r.gate);
			if (!gate) continue;
			if (!r.done && !gate.open && p.x + BODY.half >= gate.x - 4 && p.x < gate.x + gate.w / 2 && p.y > FLOOR - 40) {
				if (this.carry) this.#dropBody(false);
				this.#teleport(p, r.entry.x, r.entry.y);
				r.entered = true;
				this.respawnX = r.entry.x;
				this.respawnY = r.entry.y;
				this.events.push({ t: 'sfx', k: 'port-rum', or: { t: 'portal' } });
				this.popups.push({ x: 0, y: 0, text: r.name.toUpperCase(), t: 0, tone: 'wave', screen: true });
				return;
			}
			if (r.entered && !r.done && r.cleared && Math.abs(p.x - r.exit.x) < 20 && Math.abs(p.y - r.exit.y) < 24) {
				this.#teleport(p, r.out.x, r.out.y);
				r.done = true;
				gate.open = true;
				gate.openT = 1;
				this.respawnX = r.out.x;
				this.respawnY = r.out.y;
				this.events.push({ t: 'sfx', k: 'port-rum', or: { t: 'portal' } });
				return;
			}
		}
	}

	#teleport(p: Fighter, x: number, y: number) {
		p.x = x;
		p.y = y;
		p.vx = 0;
		p.vy = 0;
		p.safeT = Math.max(p.safeT, 1);
		this.portalT = 0.45;
		this.#snap = true;
		this.#lastPx = NaN;
		for (const b of this.bullets) if (!b.mine) b.life = 0;
	}

	/** the pick key at a portal door: out at its other end (a vault pays out the first time you get there) */
	#usePortal() {
		const at = this.portalNear;
		if (!at) return false;
		const to = this.portals.find((o) => o.id === at.to);
		if (!to) return false;
		const p = this.player;
		p.x = to.x;
		p.y = to.y;
		p.vx = 0;
		p.vy = 0;
		p.safeT = Math.max(p.safeT, 0.6);
		this.portalT = 0.45;
		this.#snap = true;
		this.events.push({ t: 'portal' });
		for (let i = 0; i < 14; i++) {
			const a = this.r() * Math.PI * 2;
			this.parts.push({ x: to.x, y: to.y - 50, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.5, max: 0.5, kind: 'spark', r: 2 });
		}
		if (at.style === 'vault' && !at.paid) {
			at.paid = true;
			for (let i = 0; i < 4; i++)
				this.pickups.push({ uid: this.uid++, x: to.x + (i - 1.5) * 18, y: to.y - 60, vx: (i - 1.5) * 60, vy: -200 - this.r() * 80, gun: null, heal: 0, life: CASH_LIFE, spin: (this.r() - 0.5) * 10, onGround: false, cash: 25 });
			this.popups.push({ x: to.x, y: to.y - 130, text: 'VAULT!', t: 0, tone: 'cash' });
		}
		return true;
	}

	#useSwitch() {
		const p = this.player;
		for (const s of this.switches) {
			if (s.on) continue;
			if (Math.abs(s.x - p.x) < 50 && s.y > p.y - 130 && s.y < p.y + 20) {
				this.#flip(s);
				return true;
			}
		}
		return false;
	}

	#flip(s: Switch) {
		if (s.on) return;
		s.on = true;
		for (const id of s.opens) {
			const l = this.lasers.find((x) => x.id === id);
			if (l) (l.on = false), (l.cut = true);
			const d = this.blocks.find((b) => b.id === id);
			if (d) d.open = true;
		}
		this.events.push({ t: 'switch' });
		this.popups.push({ x: s.x, y: s.y - 20, text: 'SWITCH ON', t: 0, tone: 'info' });
	}

	#pickUp(f: Fighter, swap: boolean) {
		let best: Pickup | null = null;
		// E (the player) reaches a little further and takes the one the mouse points at, not just the nearest (2026-12-08)
		const aimed = f.player && swap;
		const reach = aimed ? PICK_REACH : swap ? 54 : 34;
		let bd = Infinity;
		for (const k of this.pickups) {
			if (!k.gun || k.heal < 0) continue;
			// the player takes a melee weapon only with E, never by walking over it
			if (f.player && !swap && this.statsOf(k.gun).kind === 'melee') continue;
			const d = Math.hypot(k.x - f.x, k.y - (f.y - 10));
			if (d >= reach) continue;
			const score = aimed ? Math.hypot(k.x - this.#aimAt.x, k.y - this.#aimAt.y) : d;
			if (score < bd) {
				bd = score;
				best = k;
			}
		}
		if (!best?.gun) return false;
		if (f.player && this.statsOf(best.gun).kind === 'melee') {
			// one tap of E: you hold it; what you had out goes on your back meanwhile
			this.#meleeFrom = this.handSlot() || (this.backs[0] ? 1 : this.backs[1] ? 2 : 3);
			this.#stash(f);
			this.meleeOnE = best.gun;
		} else if (f.player) {
			// a gun goes to its place: the one already there (in your hand or on your back) drops
			const i = this.slotOf(best.gun) - 1;
			if (!swap && !f.held && this.backs[i]) return false; // walking over one: you already carry that kind
			if (f.held && this.handSlot() === i + 1) this.#dropGun(f, f.held, 0);
			else this.#stash(f);
			const old = this.backs[i];
			if (old) this.#dropGun(f, old, 0);
			this.backs[i] = null;
			f.held = null;
		} else if (f.held) this.#dropGun(f, f.held, 0);
		f.held = best.gun;
		f.cool = 0.15;
		this.pickups = this.pickups.filter((k) => k !== best);
		if (f.player) {
			this.events.push({ t: 'pickup', id: best.gun.id });
			this.popups.push({ x: f.x, y: f.y - 110, text: (perkOf(best.gun.id) ? '✦ ' : '') + gunOf(best.gun.id).name, t: 0, tone: 'gun' });
			this.melee.picked(best.gun.id);
		}
		return true;
	}

	/** which slot a gun belongs in: a pistol is 2, the knife 3, everything else 1 */
	slotOf(h: Held): 1 | 2 | 3 {
		if (h.id === KNIFE.id) return 3;
		return this.statsOf(h).kind === 'pistol' ? 2 : 1;
	}

	/** the slot in your hand right now; 0 = empty hands or a melee weapon off the floor */
	handSlot(): 0 | 1 | 2 | 3 {
		const h = this.player.held;
		return !h || h === this.meleeOnE ? 0 : this.slotOf(h);
	}

	/** can 1 / 2 / 3 change weapons now */
	slotsOpen() {
		const p = this.player;
		return p.hp > 0 && !this.carry && this.windup < 0 && this.munchT <= 0 && !this.home && !this.brawl && p.stance !== 'dive' && p.stance !== 'prone';
	}

	/** put away what's in your hand: a gun to its place on your back, the knife just goes, a melee weapon drops */
	#stash(p: Fighter) {
		const h = p.held;
		if (!h) return;
		if (h === this.meleeOnE) {
			this.#dropGun(p, h, 0);
			this.meleeOnE = null;
		} else if (h.id !== KNIFE.id) {
			const i = this.slotOf(h) - 1;
			const there = this.backs[i];
			if (there) this.#dropGun(p, there, 0);
			this.backs[i] = h;
		}
		p.held = null;
	}

	/** take slot `n` out (1 primary, 2 pistol, 3 knife); false = nothing in that slot */
	#toSlot(p: Fighter, n: 1 | 2 | 3, quiet = false): boolean {
		if (n !== 3 && !this.backs[n - 1]) {
			if (!quiet) this.popups.push({ x: p.x, y: p.y - 110, text: n === 1 ? 'NO PRIMARY' : 'NO PISTOL', t: 0, tone: 'info' });
			return false;
		}
		this.#stash(p);
		if (n === 3) p.held = { id: KNIFE.id, ammo: 0 };
		else {
			p.held = this.backs[n - 1];
			this.backs[n - 1] = null;
		}
		p.cool = Math.max(p.cool, SWAP_T);
		if (!quiet && p.held) {
			this.events.push({ t: 'pickup', id: p.held.id });
			this.popups.push({ x: p.x, y: p.y - 110, text: gunOf(p.held.id).name, t: 0, tone: 'gun' });
		}
		return true;
	}

	/** the weapon that counts as yours (the Armory at the end of a level): the one in your hand, else the one on your back */
	mainGun(): Held | null {
		const h = this.player.held;
		// a melee weapon off the floor in your hand counts (it goes to the Armory like before)
		if (h && h.id !== KNIFE.id) return h;
		return this.backs[0] ?? this.backs[1];
	}

	#dropGun(f: Fighter, gun: Held, vx: number) {
		this.pickups.push({ uid: this.uid++, x: f.x, y: f.y - 50, vx: vx + f.facing * 60, vy: -260, gun, heal: 0, life: 30, spin: (this.r() - 0.5) * 8, onGround: false });
	}

	#throw(f: Fighter, power = 1, swing?: { vx: number; vy: number; x: number; y: number }) {
		if (!f.held) return;
		const m = this.muzzle(f);
		const quick = f.player && this.skills.has('quickthrow');
		// a thrown Pitchfork flies like a spear (melee.ts)
		const spear = this.melee.spear(f);
		if (swing) {
			// the swing throw: it goes where the arc sent it, as hard as the hand went; a long gun fast enough skewers
			const sp = Math.hypot(swing.vx, swing.vy);
			const kind = this.statsOf(f.held).kind;
			const skewer = !spear && SPEAR_KINDS.includes(kind) && sp >= SWING.impale;
			const dmg = sp < SWING.drop ? 0 : Math.round((sp / 100) * SWING.dmgPer100 * (spear ? 2 : 1) * (quick ? 1.2 : 1));
			this.bullets.push({ x: swing.x, y: swing.y, vx: swing.vx, vy: swing.vy, dmg, mine: f.player, life: 1.8, pierce: spear ? 3 : 0, hit: [], kind: 'thrown', gun: f.held, spin: spear || skewer ? 0 : Math.sign(swing.vx || f.facing) * Math.min(24, 4 + sp / 60), from: f.uid, spear: spear || undefined, skewer: skewer || undefined });
			f.held = null;
			f.cool = 0.25;
			f.punch = 0.16;
			this.events.push({ t: 'throw' });
			return;
		}
		const sp = (spear ? 1350 : quick ? 1350 : 980) * power;
		this.bullets.push({ x: m.x, y: m.y, vx: Math.cos(f.aim) * sp + f.vx * 0.3, vy: Math.sin(f.aim) * sp - (spear ? 40 : quick ? 80 : 120), dmg: Math.round((spear ? 150 : quick ? 70 : 45) * Math.max(0.6, power)), mine: f.player, life: 1.6, pierce: spear ? 3 : 0, hit: [], kind: 'thrown', gun: f.held, spin: spear ? 0 : 18 * f.facing, from: f.uid, spear: spear || undefined });
		f.held = null;
		f.cool = 0.25;
		f.punch = 0.16;
		this.events.push({ t: 'throw' });
	}

	#throwKnife(f: Fighter) {
		this.knives--;
		const s = this.#shoulder(f);
		const sp = 820;
		this.bullets.push({ x: s.x + Math.cos(f.aim) * 14, y: s.y + Math.sin(f.aim) * 14, vx: Math.cos(f.aim) * sp + f.vx * 0.2, vy: Math.sin(f.aim) * sp - 40, dmg: 70, mine: true, life: 2, pierce: 0, hit: [], kind: 'knife', spin: 22 * f.facing, from: f.uid });
		f.punch = 0.16;
		f.cool = Math.max(f.cool, 0.28);
		this.events.push({ t: 'knife' });
	}

	/** a knife lands (stuck in a wall / the floor, or dropped off someone) and can be picked up again */
	#dropKnife(x: number, y: number, stuck: boolean, ang: number) {
		this.pickups.push({ uid: this.uid++, x: Math.max(10, Math.min(this.w - 10, x)), y, vx: stuck ? 0 : (this.r() - 0.5) * 120, vy: stuck ? 0 : -220, gun: null, heal: 0, life: 1e9 - 1, spin: stuck ? 0 : 14, onGround: stuck, knife: true, ang });
	}

	/** wake everyone who hears it */
	#noise(x: number, y: number, r: number) {
		for (const e of this.enemies) {
			if (!e.asleep || e.hp <= 0) continue;
			const d = Math.hypot(e.x - x, e.y - y);
			if (d < r * 0.45 || (d < r && this.clearLine(e.x, e.y - 70, x, y))) this.#alert(e, d < r * 0.45 ? 0.5 : 0.9);
		}
	}

	/** an enemy notices the player: "!", a moment to react, and they shout to the ones near them */
	#alert(e: Fighter, react = 0.7, shout = true) {
		if (!e.asleep) return;
		e.asleep = false;
		e.spot = 1;
		e.react = react + this.r() * 0.4;
		e.facing = this.player.x < e.x ? -1 : 1;
		this.popups.push({ x: e.x, y: e.y - 108 * e.scale, text: '!', t: 0, tone: 'alert' });
		this.events.push({ t: 'spotted' });
		if (shout)
			for (const o of this.enemies)
				if (o !== e && o.asleep && Math.abs(o.x - e.x) < 260 && Math.abs(o.y - e.y) < 120 && this.clearLine(o.x, o.y - 70, e.x, e.y - 70)) this.#alert(o, react + 0.5, false);
	}

	/** the secret effect of the gun in the player's hands (Oden rolls its dice: a new face every DICE_EVERY shots) */
	#perkFor(h: Held): PerkId | null {
		const perk = perkOf(h.id);
		if (perk !== 'dice') return perk;
		if (!h.die || (h.dn ?? 0) <= 0) {
			h.die = DICE_FACES[Math.floor(this.r() * DICE_FACES.length)];
			h.dn = DICE_EVERY;
			h.n = 0;
			this.popups.push({ x: this.player.x, y: this.player.y - 124, text: `DICE: ${PERK_CALL[h.die]}`, t: 0, tone: 'combo' });
			this.events.push({ t: 'perk', fx: 'dice' });
		}
		h.dn = (h.dn ?? 1) - 1;
		return h.die;
	}

	#shoot(f: Fighter, g: GunStats, dmgMult: number, steady = 1) {
		if (!f.held) return;
		const perk = f.player ? this.#perkFor(f.held) : null;
		// the PPSh keeps what's left over of the last frame, so a spun-up fire rate isn't rounded down to whole frames
		f.cool = f.player ? (perk === 'spin' ? spinRate(g.rate, this.heat) + Math.max(-0.03, Math.min(0, f.cool)) : g.rate) : g.rate * 2.4;
		if (f.player) {
			if (!this.lab?.ammo) f.held.ammo--;
			this.stats.shots++;
		}
		f.recoil = 1;
		let m = this.muzzle(f);
		// a muzzle poking through a barricade or a door fires from the shoulder, so hugging one doesn't shoot past it
		const sh = this.#shoulder(f);
		if (!this.clearLine(sh.x, sh.y, m.x, m.y)) m = { x: sh.x, y: sh.y };
		const err = f.player ? 0 : (this.r() - 0.5) * f.err;
		const base = g.speed * (f.player ? MY_BULLET : THEIR_BULLET);
		const n = f.player ? (f.held.n = (f.held.n ?? 0) + 1) : 0;
		const kind = g.kind === 'launcher' ? 'rocket' : 'bullet';
		const fire = (a: number) => {
			const sp = base * (g.pellets > 1 ? 0.85 + this.r() * 0.3 : 1);
			const b: Bullet = { x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: g.dmg * dmgMult, mine: f.player || e_foe(f) || (f.hacked ?? 0) > 0, life: g.reach / base, pierce: g.pierce, hit: [], kind, from: f.uid, ox: m.x, oy: m.y };
			if (perk === 'bounce') b.bounce = BOUNCES;
			// the car run's reward: fire bullets (they set enemies alight, like the .50 GS)
			if (f.player && this.boostT > 0 && kind === 'bullet' && !perk) {
				b.perk = 'fire';
				b.dmg *= BOOST_DMG;
			}
			if (perk === 'bolt' || perk === 'fire' || perk === 'cannon' || perk === 'bounce') b.perk = perk;
			if (perk === 'fireworks' && kind === 'rocket') {
				b.perk = 'fireworks';
				b.age = 0;
			}
			this.bullets.push(b);
		};
		const spread = () => (this.r() - 0.5) * 2 * g.spread * steady;
		if (perk === 'gold' && f.held.ammo === 0) {
			// Mosin-Nagant: the last round in the magazine is gold (one shot, through everyone, faster)
			const a = f.aim;
			const sp = base * 1.5;
			this.bullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: 9999, mine: true, life: (g.reach * 1.6) / sp, pierce: 99, hit: [], kind: 'bullet', from: f.uid, perk: 'gold', ox: m.x, oy: m.y });
			for (let i = 0; i < 14; i++) this.parts.push({ x: m.x, y: m.y, vx: Math.cos(a) * 160 + (this.r() - 0.5) * 260, vy: Math.sin(a) * 160 - this.r() * 200, life: 0.6, max: 0.6, kind: 'glitter', r: 1.6, c: '#ffd84a' });
			this.events.push({ t: 'perk', fx: 'gold' });
		} else if (perk === 'burger' && n % BURGER_EVERY === 0) {
			// Rezi 12: burgers instead of buckshot, lobbed in an arc
			for (const a of fanAngles(f.aim - 0.08, BURGERS, 0.5)) {
				const sp = base * (0.36 + this.r() * 0.1);
				this.bullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, dmg: BURGER_DMG, mine: true, life: 2.4, pierce: 0, hit: [], kind: 'bullet', from: f.uid, perk: 'burger', spin: (this.r() - 0.5) * 16 });
			}
			this.popups.push({ x: m.x, y: m.y - 16, text: 'BURGER BLAST!', t: 0, tone: 'combo' });
			this.events.push({ t: 'perk', fx: 'burger' });
		} else if (perk === 'five' && n % FIVE_EVERY === 0) {
			// Hyeon Burst: every 5th shot is five bullets in a fan
			for (const a of fanAngles(f.aim + spread() * 0.5, 5, FIVE_FAN)) fire(a);
			this.popups.push({ x: m.x, y: m.y - 16, text: '×5', t: 0, tone: 'combo' });
			this.events.push({ t: 'perk', fx: 'five' });
		} else for (let i = 0; i < g.pellets; i++) fire(f.aim + err + spread());
		if (perk === 'gold' && f.held.ammo === 1) this.popups.push({ x: f.x, y: f.y - 118, text: 'GOLDEN ROUND LOADED', t: 0, tone: 'cash' });
		this.parts.push({ x: m.x, y: m.y, vx: 0, vy: 0, life: 0.06, max: 0.06, kind: 'flash', r: g.kind === 'shotgun' || g.kind === 'sniper' ? 16 : 11 });
		if (g.kind !== 'launcher') this.parts.push({ x: m.x - Math.cos(f.aim) * 18, y: m.y, vx: -f.facing * (60 + this.r() * 80), vy: -180 - this.r() * 120, life: 1.2, max: 1.2, kind: 'shell', r: 2 });
		if (f.player) {
			this.#noise(m.x, m.y, NOISE[g.kind] * (g.noise ?? 1));
			f.vx -= Math.cos(f.aim) * (g.kind === 'shotgun' ? 120 : g.kind === 'sniper' ? 160 : 14);
			this.shake = Math.max(this.shake, g.kind === 'sniper' || g.kind === 'shotgun' || g.kind === 'launcher' ? 7 : 2);
		}
		this.events.push({ t: 'shot', kind: g.kind, mine: f.player });
	}

	#melee(f: Fighter, range: number, dmg: number, knock: number, arc: number) {
		if (f.player) dmg *= 1 + this.gymPower;
		f.punch = 0.2;
		const s = this.#shoulder(f);
		const targets = f.player ? this.enemies : [this.player];
		let any = false;
		for (const e of targets) {
			if (e.hp <= 0) continue;
			const dx = e.x - f.x;
			const dy = e.y - BODY.shoulder * e.scale - s.y;
			if (Math.abs(dx) > range + BODY.half * e.scale || Math.abs(dy) > arc) continue;
			if (Math.sign(dx) !== f.facing && Math.abs(dx) > 10) continue;
			any = true;
			// an enemy who hasn't seen you, hit from behind: a silent takedown
			if (f.player && e.asleep && (e.facing === f.facing || e.stun > 0)) {
				this.#label = 'TAKEDOWN';
				this.slowT = 0.5;
				this.shake = Math.max(this.shake, 6);
				this.events.push({ t: 'takedown' });
				this.#damage(e, 9999, false, f, f.facing * 260, -200);
				continue;
			}
			e.vx += f.facing * knock;
			e.vy = Math.min(e.vy, -220);
			e.stun = 0.35;
			e.asleep = false;
			this.#damage(e, dmg, false, f, f.facing * knock, -260);
		}
		// the player's fists and blades chip at a barricade in front
		if (f.player)
			for (const b of this.blocks) {
				if (b.kind !== 'barricade' || b.gone) continue;
				const near = f.facing > 0 ? b.x - f.x : f.x - (b.x + b.w);
				if (near > range + BODY.half || near < -b.w - BODY.half) continue;
				this.#hitBarricade(b, dmg, f.facing > 0 ? b.x : b.x + b.w, s.y);
				any = true;
			}
		return any;
	}

	/** damage a barricade; at 0 it comes down (2026-11-29) */
	#hitBarricade(b: BlockState, dmg: number, x: number, y: number) {
		if (b.gone || b.hp === undefined) return;
		b.hp -= dmg;
		b.hitT = 0.12;
		for (let i = 0; i < 3; i++) this.parts.push({ x, y, vx: (this.r() - 0.5) * 260, vy: -this.r() * 240, life: 0.5, max: 0.5, kind: 'debris', r: 1.5 + this.r() * 2 });
		if (b.hp > 0) return;
		b.gone = true;
		this.shake = Math.max(this.shake, 7);
		this.#noise(b.x + b.w / 2, FLOOR - 60, 520);
		this.events.push({ t: 'door' });
		this.popups.push({ x: b.x + b.w / 2, y: FLOOR - 170, text: 'BARRICADE DOWN', t: 0, tone: 'info' });
		for (let i = 0; i < 34; i++) this.parts.push({ x: b.x + this.r() * b.w, y: b.y + this.r() * b.h, vx: (this.r() - 0.5) * 520, vy: -this.r() * 420, life: 1.2, max: 1.2, kind: 'debris', r: 2 + this.r() * 3.5 });
	}

	#punch(f: Fighter) {
		f.cool = 0.32;
		const dmg = f.player ? 34 : f.kind === 'zombie' ? Math.round(9 * f.scale * f.scale) : 10;
		if (this.#melee(f, 40, dmg, 320, 46)) this.events.push({ t: 'punch' });
	}

	#slash(f: Fighter, g: GunStats) {
		f.cool = g.rate;
		const mi = meleeOf(g.id);
		if (this.#melee(f, mi ? Math.min(90, mi.reach * 0.85) : 58, f.player ? g.dmg : (mi?.enemy ?? 22), 260, 60)) this.events.push({ t: 'punch' });
	}

	#ai(e: Fighter, dt: number) {
		const p = this.player;
		const spec = ENEMY[e.kind as EnemyKind];
		if (e.hp <= 0) return;
		if (e.burn && this.#burning(e, dt)) return;
		e.cool -= dt;
		e.think -= dt;
		e.laserCool -= dt;
		if (this.kit.daze(e, dt)) return;
		if (this.melee.daze(e, dt)) return;
		const pAlive = p.hp > 0 && !this.complete;
		// unaware: patrol, and only notice the player in front of them (or right behind, running)
		if (e.asleep) {
			this.#patrol(e, dt);
			if (pAlive) {
				const dx = p.x - e.x, dy = p.y - e.y, d = Math.abs(dx);
				const front = Math.sign(dx) === e.facing || d < 14;
				// crouching: seen from half as far, and slower
				const low = p.stance !== 'stand';
				const range = (e.kind === 'camper' ? 520 : 340) * (low ? 0.5 : 1);
				let rate = 0;
				if (front && d < range && Math.abs(dy) < 170 && this.clearLine(e.x + e.facing * 6, e.y - 72, p.x, p.y - 70 * this.lowOf(p))) rate = (d < 150 ? 2.4 : d < 260 ? 1.3 : 0.8) * (low ? 0.6 : 1);
				else if (p.sprint && p.onGround && d < 150 && Math.abs(dy) < 60) rate = d < 70 ? 1.8 : 0.9; // loud running steps
				else if (d < 40 && Math.abs(dy) < 50 && Math.abs(p.vx) > 170) rate = 1.1;
				// stealth levels: one shared meter and an alarm instead of each guard waking on their own (stealth.ts)
				if (this.stealth) this.stealth.watch(e, rate, dt);
				else {
					e.spot = rate ? Math.min(1, e.spot + rate * dt) : Math.max(0, e.spot - 0.35 * dt);
					if (e.spot >= 1) this.#alert(e, 0.55);
				}
			}
			if (e.asleep) return;
		}
		e.react -= dt;
		// a rubber chicken close by: they go for it instead
		const lure = this.kit.lure(e);
		// Holk Haze: confused, they go for the nearest other enemy instead of you
		let foe: Fighter | null = null;
		const hacked = (e.hacked ?? 0) > 0;
		if (e.hacked) e.hacked = Math.max(0, e.hacked - dt);
		if ((this.hazeT > 0 || hacked) && !lure) {
			let bd: number = hacked ? HACK_R * 1.5 : HAZE.range;
			for (const o of this.enemies) {
				if (o === e || o.hp <= 0 || (hacked && (o.hacked ?? 0) > 0)) continue;
				const d = Math.hypot(o.x - e.x, o.y - e.y);
				if (d < bd) (bd = d), (foe = o);
			}
		}
		e.foe = foe?.uid;
		if (hacked && !foe) {
			e.vx += Math.max(-1700 * dt, Math.min(1700 * dt, -e.vx));
			return;
		}
		const tx = lure ? lure.x : foe ? foe.x : p.x;
		// they aim at a crouching player's lowered chest, at a body lying flat; a slide or a dive is too quick, they still aim where you stood
		const ty = lure ? lure.y : foe ? foe.y - 50 * foe.scale : p.stance === 'prone' ? bodyPoint(p, 0, -40).y : p.y - BODY.shoulder * (p.stance === 'crouch' ? LOW.crouch : 1) + 6;
		const dx = tx - e.x;
		const dist = Math.abs(dx);
		e.facing = dx < 0 ? -1 : 1;
		const g = e.held ? this.statsOf(e.held) : null;
		const range = g ? (g.kind === 'melee' ? 30 : Math.min(spec.range, g.kind === 'shotgun' ? 140 : 9999)) : 30;

		const s = this.#shoulder(e);
		const want = Math.atan2(ty - s.y, tx - s.x);
		let da = want - e.aim;
		while (da > Math.PI) da -= Math.PI * 2;
		while (da < -Math.PI) da += Math.PI * 2;
		e.aim += da * Math.min(1, dt * (g?.kind === 'sniper' ? 3 : 6));
		e.err = Math.max(0.06, e.err - dt * 0.05);
		const sees = pAlive && this.clearLine(s.x, s.y, tx, ty);

		// walking (campers hold their spot)
		let move = 0;
		if (e.stun <= 0 && pAlive && e.kind !== 'camper') {
			if (e.kind === 'zombie') move = dist > 22 ? Math.sign(dx) : 0;
			else if (!e.held) {
				const gun = this.pickups.find((k) => k.gun && k.heal >= 0 && Math.abs(k.x - e.x) < 220 && Math.abs(k.y - e.y) < 60 && k.onGround);
				if (gun && dist > 90) move = Math.sign(gun.x - e.x);
				else move = dist > 26 ? Math.sign(dx) : 0;
				if (gun && Math.abs(gun.x - e.x) < 24) this.#pickUp(e, false);
			} else if (dist > range + 50 || !sees) move = Math.sign(dx);
			else if (dist < range - 90 && range > 100) move = -Math.sign(dx);
			// don't walk off ledges into pits; hop small walls
			if (move && e.onGround) {
				const ahead = e.x + move * 18;
				if (!this.#footing(ahead, e.y) && !(p.y > e.y + 30 && e.y > FLOOR - 200 && this.#onGroundAt(ahead))) move = 0;
				if (move && e.wall === move && e.think <= 0) {
					e.vy = -JUMP;
					e.onGround = false;
				}
			}
			if (e.think <= 0) {
				e.think = 0.4 + this.r() * 0.6;
				if (e.onGround && p.y < e.y - 50 && this.r() < 0.5) {
					e.vy = -JUMP;
					e.onGround = false;
				} else if (e.onGround && p.y > e.y + 50 && e.y < FLOOR - 1) e.drop = 0.25;
			}
		}
		const sp = RUN * spec.speed * (g?.weight ?? 1) * (e.spd ?? 1);
		const acc = e.onGround ? 1700 : 900;
		if (e.stun <= 0) e.vx += Math.max(-acc * dt, Math.min(acc * dt, move * sp - e.vx));

		if (!pAlive || e.react > 0 || e.stun > 0 || !sees) {
			e.charge = 0;
			return;
		}
		if (!g) {
			if (dist < 44 && Math.abs(p.y - e.y) < 50 && e.cool <= 0) {
				e.cool = 0.9;
				this.#punch(e);
			}
			return;
		}
		if (g.kind === 'melee') {
			if (dist < 60 && Math.abs(p.y - e.y) < 50 && e.cool <= 0) {
				e.cool = 0.8;
				this.#slash(e, g);
			}
			return;
		}
		if (dist > 640) return;
		if (g.kind === 'shotgun' && dist > 380) return;
		if (g.kind === 'sniper') {
			if (e.cool > 0) return;
			e.charge += dt;
			if (e.charge >= 1.5) {
				e.charge = 0;
				this.#shoot(e, g, spec.dmg * 0.9);
				e.cool = 2.4;
			}
			return;
		}
		if (e.rest > 0) {
			e.rest -= dt;
			return;
		}
		if (e.cool <= 0) {
			this.#shoot(e, g, spec.dmg);
			// out of ammo (2026-12-08, the user): reload, or throw the empty gun at you (catch it with E)
			e.clip = (e.clip ?? ENEMY_CLIP.min + Math.floor(this.r() * (ENEMY_CLIP.max - ENEMY_CLIP.min + 1))) - 1;
			if (e.clip <= 0) {
				e.clip = undefined;
				e.burst = 0;
				if (dist < ENEMY_CLIP.throwRange && this.r() < ENEMY_CLIP.throwChance && e.held) this.#enemyThrow(e, p);
				else {
					e.rest = ENEMY_CLIP.reload;
					this.popups.push({ x: e.x, y: e.y - 110 * e.scale, text: 'RELOADING', t: 0, tone: 'info' });
				}
				return;
			}
			e.burst++;
			const max = g.auto ? 3 + Math.floor(this.r() * 3) : 1 + Math.floor(this.r() * 2);
			if (e.burst >= max) {
				e.burst = 0;
				e.rest = 1.2 + this.r() * 1.3;
			}
		}
	}

	/** an enemy out of ammo lobs the empty gun at you in an arc */
	#enemyThrow(e: Fighter, p: Fighter) {
		const hx = e.x + e.facing * 14 * e.scale;
		const hy = e.y - 62 * e.scale;
		const tx = p.x + p.vx * 0.25, ty = p.y - 60;
		const t = Math.max(0.55, Math.min(0.95, Math.abs(tx - hx) / 520));
		const vx = (tx - hx) / t;
		const vy = (ty - hy) / t - 0.5 * GRAV * 0.55 * t;
		this.bullets.push({ x: hx, y: hy, vx, vy, dmg: ENEMY_CLIP.dmg, mine: false, life: 1.8, pierce: 0, hit: [], kind: 'thrown', gun: { ...e.held!, ammo: 0 }, spin: Math.sign(vx || e.facing) * 16, from: e.uid, foe: true });
		e.held = null;
		e.cool = 0.7;
		e.punch = 0.16;
		this.popups.push({ x: e.x, y: e.y - 110 * e.scale, text: 'OUT OF AMMO', t: 0, tone: 'info' });
		this.events.push({ t: 'throw' });
	}

	/** an enemy's empty gun close enough to grab (the HUD shows the E hint while there is one) */
	catchable(): boolean {
		const p = this.player;
		return p.hp > 0 && this.bullets.some((b) => b.foe && b.life > 0 && Math.hypot(b.x - p.x, b.y - (p.y - 50 * p.scale)) < ENEMY_CLIP.reach);
	}

	/** E with an enemy's gun flying at you: caught in the air and thrown straight back at the nearest enemy */
	#catchGun(p: Fighter): boolean {
		if (p.hp <= 0) return false;
		const cy = p.y - 50 * p.scale;
		const b = this.bullets.find((x) => x.foe && x.life > 0 && Math.hypot(x.x - p.x, x.y - cy) < ENEMY_CLIP.reach);
		if (!b) return false;
		b.life = 0;
		const gun = b.gun;
		b.gun = undefined;
		let best: Fighter | null = null, bd = Infinity;
		for (const e of this.enemies) {
			if (e.hp <= 0) continue;
			const d = Math.hypot(e.x - p.x, e.y - p.y);
			if (d < bd && d < 700) (best = e), (bd = d);
		}
		const tx = best ? best.x : p.x + p.facing * 300;
		const ty = best ? best.y - 55 * best.scale : cy;
		const dx = tx - p.x, dy = ty - cy;
		const len = Math.hypot(dx, dy) || 1;
		const sp = 1250;
		if (best) p.facing = (Math.sign(dx) || p.facing) as 1 | -1;
		this.bullets.push({ x: p.x + p.facing * 12, y: cy, vx: (dx / len) * sp, vy: (dy / len) * sp - 60, dmg: 80, mine: true, life: 1.4, pierce: 1, hit: [], kind: 'thrown', gun, spin: 22 * p.facing, from: p.uid });
		p.punch = 0.16;
		p.cool = Math.max(p.cool, 0.2);
		this.slowT = Math.max(this.slowT, 0.35);
		this.shake = Math.max(this.shake, 4);
		this.popups.push({ x: p.x, y: p.y - 112, text: 'CATCH & RETURN!', t: 0, tone: 'combo' });
		this.events.push({ t: 'sfx', k: 'fanga-vapen', or: { t: 'throw' } });
		this.#sativaAdd('catch');
		return true;
	}

	/** .50 GS: set someone alight (or keep them burning) */
	#ignite(e: Fighter, k = 1) {
		if (!e.burn) this.events.push({ t: 'perk', fx: 'ignite' });
		e.burn = Math.max(e.burn ?? 0, BURN_T * k * (e.kind === 'jugg' ? 0.6 : 1));
		e.asleep = false;
		e.charge = 0;
	}

	/** a burning enemy runs around in a panic (no shooting), takes damage, and sets whoever it bumps into alight. false = the fire is out */
	#burning(e: Fighter, dt: number) {
		e.burn = (e.burn ?? 0) - dt;
		if (e.burn <= 0) {
			e.burn = 0;
			return false;
		}
		e.charge = 0;
		e.rest = 0;
		if (this.r() < dt * 34)
			this.parts.push({ x: e.x + (this.r() - 0.5) * 18 * e.scale, y: e.y - this.r() * 84 * e.scale, vx: (this.r() - 0.5) * 30, vy: -50 - this.r() * 70, life: 0.55, max: 0.55, kind: 'flame', r: 3 + this.r() * 4 });
		for (const o of this.enemies) if (o !== e && o.hp > 0 && !o.burn && Math.abs(o.x - e.x) < BURN_SPREAD && Math.abs(o.y - e.y) < 60) this.#ignite(o, 0.7);
		e.think -= dt;
		if (e.think <= 0) {
			e.think = 0.3 + this.r() * 0.5;
			if (this.r() < 0.4) e.facing = -e.facing as 1 | -1;
			if (e.onGround && this.r() < 0.2) {
				e.vy = -JUMP * 0.55;
				e.onGround = false;
			}
		}
		if (e.onGround && (!this.#footing(e.x + e.facing * 18, e.y) || e.wall === e.facing)) e.facing = -e.facing as 1 | -1;
		e.aim = e.facing > 0 ? -1.1 : Math.PI + 1.1;
		const sp = RUN * (e.kind === 'jugg' ? 0.55 : 0.95);
		const acc = e.onGround ? 1500 : 700;
		if (e.stun <= 0) e.vx += Math.max(-acc * dt, Math.min(acc * dt, e.facing * sp - e.vx));
		e.hp -= BURN_DPS * dt;
		if (e.hp <= 0) {
			e.hp = 0.5;
			this.#flair = 'TOASTED';
			this.#damage(e, 1, false, this.player, e.facing * 140, -220);
		}
		return true;
	}

	/** KG-7 Vulcan: lightning strikes the one you headshot, then jumps to the nearest enemies */
	#lightning(f: Fighter) {
		const hx = f.x, hy = f.y - BODY.head * f.scale;
		this.bolts.push({ pts: zigzag(hx + (this.r() - 0.5) * 50, Math.min(this.cam.y - 10, hy - 220), hx, hy, this.r, 16), life: 0.4, max: 0.4 });
		this.parts.push({ x: hx, y: hy, vx: 0, vy: 0, life: 0.12, max: 0.12, kind: 'flash', r: 26 });
		this.events.push({ t: 'perk', fx: 'zap' });
		this.shake = Math.max(this.shake, 8);
		let from = { x: hx, y: f.y - 50 * f.scale };
		const done = new Set([f.uid]);
		for (let j = 0; j < BOLT_JUMPS; j++) {
			let best: Fighter | null = null;
			let bd = BOLT_R;
			for (const e of this.enemies) {
				if (e.hp <= 0 || done.has(e.uid)) continue;
				const d = Math.hypot(e.x - from.x, e.y - 50 * e.scale - from.y);
				if (d < bd) {
					bd = d;
					best = e;
				}
			}
			if (!best) break;
			done.add(best.uid);
			const to = { x: best.x, y: best.y - 50 * best.scale };
			this.bolts.push({ pts: zigzag(from.x, from.y, to.x, to.y, this.r, 9), life: 0.34, max: 0.34 });
			for (let i = 0; i < 10; i++) this.parts.push({ x: to.x, y: to.y, vx: (this.r() - 0.5) * 380, vy: (this.r() - 0.5) * 380, life: 0.4, max: 0.4, kind: 'glitter', r: 1.6, c: '#a8ecff' });
			best.stun = Math.max(best.stun, 0.8);
			this.#flair = 'CHAIN LIGHTNING';
			this.#damage(best, BOLT_DMG, false, this.player, (Math.sign(to.x - from.x) || 1) * 220, -260);
			from = to;
		}
		this.#flair = '';
	}

	/** a burger from the Rezi 12 left lying around: eat it for a little health */
	#burgerDrop(x: number, y: number) {
		this.pickups.push({ uid: this.uid++, x: Math.max(10, Math.min(this.w - 10, x)), y: Math.min(y, FLOOR - 6), vx: (this.r() - 0.5) * 80, vy: -160, gun: null, heal: BURGER_HEAL, life: 12, spin: 0, onGround: false });
	}

	/** JOKR: the rocket bursts into small coloured rockets that rain down */
	#fireworks(b: Bullet) {
		const a0 = Math.atan2(b.vy, b.vx);
		const mid = a0 + (b.vx >= 0 ? 0.35 : -0.35);
		fanAngles(mid, FIREWORK_N, FIREWORK_FAN).forEach((a, i) => {
			const sp = 440 + this.r() * 140;
			this.bullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: b.dmg * 0.5, mine: b.mine, life: 1.05 + this.r() * 0.35, pierce: 0, hit: [], kind: 'rocket', from: b.from, perk: 'mini', colour: FIREWORK_COLOURS[i % FIREWORK_COLOURS.length] });
		});
		for (let i = 0; i < 30; i++) {
			const a = this.r() * Math.PI * 2, v = 80 + this.r() * 280;
			this.parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7 + this.r() * 0.5, max: 1.2, kind: 'glitter', r: 1.4 + this.r(), c: FIREWORK_COLOURS[i % FIREWORK_COLOURS.length] });
		}
		this.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.1, max: 0.1, kind: 'flash', r: 22 });
		this.events.push({ t: 'perk', fx: 'firework' });
	}

	/** a rocket goes off (a firework's small one: a small bang in its colour) */
	#rocketBoom(b: Bullet, x = b.x, y = b.y) {
		const mini = b.perk === 'mini';
		this.#boom(x, y, b.mine, mini ? 0.55 : 1);
		if (mini)
			for (let i = 0; i < 18; i++) {
				const a = this.r() * Math.PI * 2, v = 60 + this.r() * 220;
				this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + this.r() * 0.5, max: 1.1, kind: 'glitter', r: 1.5, c: b.colour ?? '#ffe14a' });
			}
	}

	/** a secret-effect bullet hits someone: before the damage (returns the knock-back) … */
	#perkHit(b: Bullet, f: Fighter, kx: number, ky: number): [number, number] {
		const dir = Math.sign(b.vx) || 1;
		switch (b.perk) {
			case 'bounce':
				if (b.bounced) this.#label = 'TRICK SHOT';
				break;
			case 'gold':
				this.#flair = 'GOLDEN BULLET';
				this.slowT = Math.max(this.slowT, 0.6);
				for (let i = 0; i < 12; i++) this.parts.push({ x: b.x, y: b.y, vx: (this.r() - 0.5) * 320, vy: -this.r() * 280, life: 0.7, max: 0.7, kind: 'glitter', r: 1.7, c: '#ffd84a' });
				return [dir * 520, -320];
			case 'cannon':
				this.#flair = 'HUMAN CANNONBALL';
				f.vx += dir * (f.kind === 'jugg' ? 420 : 900);
				f.vy = -560;
				f.onGround = false;
				f.stun = Math.max(f.stun, 1.2);
				this.shake = Math.max(this.shake, 9);
				this.events.push({ t: 'perk', fx: 'cannon' });
				return [dir * CANNON_KICK, -720];
			case 'burger':
				this.#flair = 'BURGERED';
				f.vx += dir * (f.kind === 'jugg' ? 120 : 380);
				f.vy = Math.min(f.vy, -380);
				f.onGround = false;
				f.stun = Math.max(f.stun, 1);
				return [dir * 560, -420];
			case 'fire':
				this.#flair = 'TOASTED';
				break;
		}
		return [kx, ky];
	}

	/** … and after it */
	#perkAfter(b: Bullet, f: Fighter, head: boolean) {
		switch (b.perk) {
			case 'fire':
				if (f.hp > 0) this.#ignite(f);
				break;
			case 'bolt':
				if (head) this.#lightning(f);
				break;
			case 'cannon': {
				// a killed one flies through the level and bowls the others over
				const c = f.hp <= 0 ? this.corpses.find((c) => c.f === f) : null;
				if (c) {
					c.fly = 1.6;
					c.hits = [];
				}
				break;
			}
			case 'burger':
				if (this.r() < BURGER_KEEP.hit) this.#burgerDrop(f.x, f.y - 50);
				break;
		}
	}

	#patrol(e: Fighter, dt: number) {
		const still = e.kind === 'camper' || e.kind === 'jugg';
		if (e.stun > 0) return;
		if (e.pause > 0 || still) {
			e.pause -= dt;
			e.vx *= 0.8;
			if (e.pause <= 0) {
				// campers and juggernauts just look the other way now and then
				if (still) {
					e.facing = -e.facing as 1 | -1;
					e.pause = 2.5 + this.r() * 2.5;
				} else e.pause = 0;
			}
			return;
		}
		const sp = RUN * 0.3;
		const ahead = e.x + e.facing * 18;
		const far = Math.abs(e.x - e.home) > 90 && Math.sign(e.x - e.home) === e.facing;
		if (far || (e.onGround && (!this.#footing(ahead, e.y) || e.wall === e.facing))) {
			e.facing = -e.facing as 1 | -1;
			e.pause = 1 + this.r() * 1.6;
			return;
		}
		e.aim = e.facing > 0 ? 0.25 : Math.PI - 0.25;
		const acc = 900;
		e.vx += Math.max(-acc * dt, Math.min(acc * dt, e.facing * sp - e.vx));
	}

	#box(f: Fighter): Rect {
		const hw = BODY.half * f.scale, top = BODY.top * f.scale;
		return { x: f.x - hw, y: f.y - top, w: hw * 2, h: top };
	}

	#physics(f: Fighter, dt: number) {
		if (f.hp <= 0) return;
		f.stun -= dt;
		f.hurt -= dt;
		f.punch -= dt;
		f.drop -= dt;
		f.recoil = Math.max(0, f.recoil - dt * 8);
		const hw = BODY.half * f.scale, top = BODY.top * f.scale;
		const wasAir = !f.onGround;
		const fallV = f.vy;
		if (!f.player) f.vy += GRAV * dt;
		else if (f.dashT <= 0) {
			f.boost -= dt;
			const held = this.#held || !this.shortHop || (f.boost > 0 && f.vy < 0);
			let k = f.vy < 0 ? (held ? 1 : 1.9) : 1.6;
			if (held && Math.abs(f.vy) < 130 * P_LIFT && !f.slam) k = 0.5; // a little hang at the top
			if (f.slam) k = 2.4;
			f.vy = Math.min(f.slam ? 1600 : 1100, f.vy + P_GRAV * k * this.gravK * this.feel.grav * dt);
			// Holk Glide: out of air jumps, holding jump while falling drifts you down slowly
			if (this.skills.has('glide') && this.#held && !f.slam && !f.onGround && f.vy > GLIDE_V && f.jumps >= this.#maxJumps && f.stance !== 'dive') {
				f.vy = GLIDE_V;
				if (this.r() < 0.35) this.parts.push({ x: f.x + (this.r() - 0.5) * 30, y: f.y - 4, vx: (this.r() - 0.5) * 40, vy: 30, life: 0.6, max: 0.6, kind: 'smoke', r: 3 + this.r() * 3 });
			}
			// sliding down a wall you push into
			if (f.wall && !f.onGround && f.vy > 170 && this.#want === f.wall) {
				f.vy = 170;
				if (this.r() < 0.3) this.parts.push({ x: f.x + f.wall * 11, y: f.y - 70, vx: -f.wall * 30, vy: -30, life: 0.3, max: 0.3, kind: 'spark', r: 1.2 });
			}
		}
		// --- across: walls, doors, crates (the player pushes crates) ---
		const dxMove = (f.vx + this.#beltAt(f)) * dt;
		f.x += dxMove;
		f.wall = 0;
		if (f.player && f.onGround && dxMove)
			for (const c of this.crates) {
				if (c.gone) continue;
				const overlapY = f.y > c.y + 2 && f.y - top < c.y + c.h;
				const hit = f.x + hw > c.x && f.x - hw < c.x + c.w;
				if (overlapY && hit) this.#pushCrate(c, dxMove > 0 ? f.x + hw - c.x : f.x - hw - (c.x + c.w));
			}
		for (const s of this.solids()) {
			if (!(f.y > s.y + 2 && f.y - top < s.y + s.h)) continue;
			if (f.x + hw > s.x && f.x - hw < s.x + s.w) {
				// which side: where they stood before this step (a fast dash must not tunnel through a door)
				if (f.x - dxMove < s.x + s.w / 2) {
					f.x = s.x - hw;
					if (!f.onGround) f.wall = 1;
					else if (!f.player) f.wall = 1;
				} else {
					f.x = s.x + s.w + hw;
					if (!f.onGround) f.wall = -1;
					else if (!f.player) f.wall = -1;
				}
				// pushing a crate: keep a slow walk instead of stopping dead
				f.vx = f.player && f.onGround && this.crates.includes(s as Crate) ? Math.sign(f.vx) * Math.min(Math.abs(f.vx), 170) : 0;
			}
		}
		// touching a wall in the air (for wall slides and wall jumps)
		if (f.player && !f.onGround) {
			f.wall = 0;
			for (const s of this.solids())
				// the wall over an open doorway is too smooth to kick off (a door must not hand out wall jumps)
				if (!s.slick && f.y > s.y + 2 && f.y - top < s.y + s.h) {
					if (Math.abs(f.x + hw - s.x) < 3) f.wall = 1;
					else if (Math.abs(f.x - hw - (s.x + s.w)) < 3) f.wall = -1;
				}
		}
		// --- down / up ---
		const py = f.y;
		f.y += f.vy * dt;
		f.onGround = false;
		if (f.vy >= 0) {
			let land = Infinity;
			if (this.#onGroundAt(f.x) && py <= FLOOR + 0.5 && f.y >= FLOOR) land = FLOOR;
			if (f.drop <= 0) for (const p of this.plats) if (py <= p.y + 0.5 && f.y >= p.y && f.x > p.x - 4 && f.x < p.x + p.w + 4) land = Math.min(land, p.y);
			for (const s of this.solids()) if (py <= s.y + 0.5 && f.y >= s.y && f.x + hw * 0.7 > s.x && f.x - hw * 0.7 < s.x + s.w) land = Math.min(land, s.y);
			if (land < Infinity) {
				f.y = land;
				f.vy = 0;
				f.onGround = true;
			}
		} else {
			for (const s of this.solids())
				if (f.x + hw * 0.7 > s.x && f.x - hw * 0.7 < s.x + s.w && py - top >= s.y + s.h - 0.5 && f.y - top < s.y + s.h) {
					f.y = s.y + s.h + top;
					f.vy = 0;
				}
			const ceil = this.top < 0 ? this.top + 20 : CEIL - 30;
			if (f.y - top < ceil) {
				f.y = ceil + top;
				f.vy = 0;
			}
		}
		// a jump pad under the feet throws you up
		if (f.onGround)
			for (const pd of this.level.pads ?? []) {
				if (Math.abs(f.y - (pd.y ?? FLOOR)) > 2 || f.x < pd.x - 4 || f.x > pd.x + PAD_W + 4) continue;
				f.vy = -(pd.power ?? 1450) * (f.player ? P_LIFT : 1);
				f.onGround = false;
				f.boost = 0.7;
				f.slam = false;
				if (f.player) {
					f.jumps = 1;
					f.airDash = 0;
					f.coyote = 0;
					this.events.push({ t: 'jump', n: 2 });
					this.parts.push({ x: pd.x + PAD_W / 2, y: pd.y ?? FLOOR, vx: 0, vy: 0, life: 0.4, max: 0.4, kind: 'ring', r: 16 });
				}
				break;
			}
		if (f.player) this.gear.physics(f, dt, fallV, wasAir);
		if (f.player) this.climb.physics(f, dt);
		// the ground slam lands; a hard landing puffs dust
		if (f.player && f.onGround && wasAir) {
			if (f.slam) {
				f.slam = false;
				this.#slamWave(f, fallV);
			} else if (fallV > 420) {
				this.events.push({ t: 'land', hard: fallV > 900 });
				for (let i = 0; i < (fallV > 900 ? 10 : 5); i++) this.parts.push({ x: f.x + (this.r() - 0.5) * 20, y: f.y - 2, vx: (this.r() < 0.5 ? -1 : 1) * (60 + this.r() * 160), vy: -this.r() * 60, life: 0.4, max: 0.4, kind: 'smoke', r: 2.5 + this.r() * 2 });
			}
		}
		if (f.player && f.onGround && Math.abs(f.vx) > 80 && f.walk - f.stepAt > 1.45) {
			f.stepAt = f.walk;
			this.events.push({ t: 'step' });
		}
		if (f.x < hw) (f.x = hw), (f.vx = Math.max(0, f.vx));
		if (f.x > this.w - hw) (f.x = this.w - hw), (f.vx = Math.min(0, f.vx));
		if (f.onGround) f.walk += Math.abs(f.vx) * dt * 0.05;
		// fell into a pit
		if (f.y > H + 80) {
			if (f.player) this.#kill(f, 0, 0, false, true);
			else if (f.ally) f.allyT = 0;
			else {
				f.hp = 0;
				this.enemies = this.enemies.filter((x) => x !== f);
				this.stats.kills++;
				this.score += 100;
			}
		}
	}

	#pushCrate(c: Crate, by: number) {
		const old = c.x;
		c.x += by * 0.9;
		const sol = this.solids(c);
		for (const s of sol) if (c.x + c.w > s.x && c.x < s.x + s.w && c.y + c.h > s.y + 2 && c.y < s.y + s.h) c.x = old;
		if (c.x < 0 || c.x + c.w > this.w) c.x = old;
	}

	#crates(dt: number) {
		for (const c of this.crates) {
			if (c.gone) continue;
			const py = c.y;
			c.vy += GRAV * dt;
			c.y += c.vy * dt;
			c.onGround = false;
			const cx = c.x + c.w / 2;
			let land = Infinity;
			if ((this.#onGroundAt(c.x + 8) || this.#onGroundAt(c.x + c.w - 8)) && py + c.h <= FLOOR + 0.5 && c.y + c.h >= FLOOR) land = FLOOR;
			for (const p of this.plats) if (py + c.h <= p.y + 0.5 && c.y + c.h >= p.y && cx > p.x && cx < p.x + p.w) land = Math.min(land, p.y);
			for (const s of this.solids(c)) if (py + c.h <= s.y + 0.5 && c.y + c.h >= s.y && c.x + c.w > s.x + 4 && c.x < s.x + s.w - 4) land = Math.min(land, s.y);
			if (land < Infinity) {
				c.y = land - c.h;
				c.vy = 0;
				c.onGround = true;
			}
			if (c.y > H + 100) c.gone = true;
		}
	}

	#slamWave(f: Fighter, fall: number) {
		const big = this.skills.has('quake');
		this.shake = big ? 18 : 10;
		this.events.push({ t: 'slam', big });
		if (big) this.parts.push({ x: f.x, y: f.y, vx: 0, vy: 0, life: 0.45, max: 0.45, kind: 'ring', r: 40 });
		for (let i = 0; i < (big ? 30 : 18); i++) this.parts.push({ x: f.x + (this.r() - 0.5) * 30, y: f.y, vx: (this.r() - 0.5) * 520, vy: -this.r() * 260, life: 0.6, max: 0.6, kind: i % 2 ? 'smoke' : 'debris', r: 3 + this.r() * 3 });
		const power = Math.min(1, Math.max(0.5, fall / 1400));
		for (const e of this.enemies) {
			if (e.hp <= 0) continue;
			const d = Math.hypot(e.x - f.x, e.y - f.y);
			if (d > (big ? 170 : 100)) continue;
			const dir = e.x < f.x ? -1 : 1;
			e.asleep = false;
			e.stun = big ? 1.5 : 0.7;
			e.vx = dir * (big ? 520 : 380);
			e.vy = big ? -480 : -340;
			this.#damage(e, (big ? 95 : 45) * power, false, f, dir * 420, -380);
		}
	}

	#lastPx = NaN;
	#puzzles(dt: number) {
		const p = this.player;
		const alive = p.hp > 0;
		this.portalT = Math.max(0, this.portalT - dt);
		// walking through an open door in a wall: a soft portal whoosh (the doorway shimmers, render.ts)
		if (alive && !Number.isNaN(this.#lastPx))
			for (const b of this.blocks)
				if (b.kind === 'door' && b.openT >= 0.95 && isWallDoor(b) && (this.#lastPx - (b.x + b.w / 2)) * (p.x - (b.x + b.w / 2)) < 0 && Math.abs(p.x - this.#lastPx) < 60) {
					this.portalT = Math.max(this.portalT, 0.1);
					this.events.push({ t: 'portal', soft: true });
				}
		this.#lastPx = p.x;
		if (alive) this.#rooms(p);
		// doors: clear the area, bring the key, or flip the switch
		for (const b of this.blocks) {
			if (b.kind !== 'door') continue;
			if (!b.open && b.lock) {
				if ('kill' in b.lock) {
					const z = b.lock.kill;
					if (!this.enemies.some((e) => e.zone === z && e.hp > 0)) b.open = true;
				} else if ('key' in b.lock) {
					if (alive && this.have.has(b.lock.key) && Math.abs(p.x - (b.x + b.w / 2)) < 60) {
						b.open = true;
						this.have.delete(b.lock.key);
					}
				}
				if (b.open) {
					this.events.push({ t: 'door' });
					this.popups.push({ x: b.x + b.w / 2, y: b.y + b.h - 170, text: 'DOOR OPEN', t: 0, tone: 'info' });
				}
			}
			if (b.open && b.openT < 1) b.openT = Math.min(1, b.openT + dt * 1.6);
		}
		for (const b of this.blocks) if (b.hitT) b.hitT = Math.max(0, b.hitT - dt);
		if (!alive) return;
		// key cards
		for (const k of this.keys) {
			if (k.taken) continue;
			if (Math.abs(k.x - p.x) < 26 && k.y > p.y - BODY.top - 10 && k.y < p.y + 10) {
				k.taken = true;
				this.have.add(k.colour);
				this.events.push({ t: 'key' });
				this.popups.push({ x: p.x, y: p.y - 110, text: `${k.colour.toUpperCase()} KEY`, t: 0, tone: 'info' });
			}
		}
		// lasers
		for (const f of [p, ...this.enemies]) {
			if (f.hp <= 0 || f.laserCool > 0 || (f.player && f.safeT > 0)) continue;
			for (const l of this.lasers) {
				if (!l.on) continue;
				const b = this.#box(f);
				if (b.x < l.x + 2 && b.x + b.w > l.x - 2 && b.y < l.bottom && b.y + b.h > l.top) {
					f.laserCool = 0.4;
					const dir = f.x < l.x ? -1 : 1;
					f.vx = dir * 380;
					f.vy = Math.min(f.vy, -200);
					f.stun = 0.3;
					this.#damage(f, f.player ? 30 : 60, false, null, dir * 300, -200);
					for (let i = 0; i < 8; i++) this.parts.push({ x: l.x, y: f.y - 50, vx: (this.r() - 0.5) * 240, vy: -this.r() * 200, life: 0.3, max: 0.3, kind: 'spark', r: 1.6 });
				}
			}
		}
		p.laserCool -= dt;
		// barrels with a lit fuse (set off by another blast)
		for (const b of this.barrels) {
			if (!b.alive || b.fuse <= 0) continue;
			b.fuse -= dt;
			if (b.fuse <= 0) this.#blowBarrel(b);
		}
		// checkpoints
		for (let i = this.cps.length - 1; i >= this.checkpoint; i--) {
			const c = this.cps[i];
			const hit = c.line ? p.x >= c.x && p.x <= this.mainW : p.onGround && Math.abs(p.x - c.x) < 60 && Math.abs(p.y - c.y) < 30;
			if (!hit) continue;
			this.respawnX = c.x;
			this.respawnY = c.y;
			this.checkpoint = i + 1;
			this.windUsed = false;
			this.grenades = this.skills.has('frag') ? 3 : 0;
			this.calls = Math.max(this.calls, SQUAD_CALL.calls);
			this.events.push({ t: 'checkpoint' });
			this.popups.push({ x: 0, y: 0, text: 'CHECKPOINT', t: 0, tone: 'combo', screen: true });
			break;
		}
		// spikes
		for (const f of [p, ...this.enemies]) {
			if (f.hp <= 0 || f.laserCool > 0 || (f.player && f.safeT > 0)) continue;
			const b = this.#box(f);
			for (const sp of this.level.spikes ?? []) {
				const sy = sp.y ?? FLOOR;
				if (b.x < sp.x + sp.w && b.x + b.w > sp.x && b.y < sy && b.y + b.h > sy - SPIKE_H) {
					f.laserCool = 0.5;
					f.vy = -620;
					f.onGround = false;
					f.stun = 0.2;
					this.#damage(f, f.player ? 34 : 70, false, null, 0, -300);
					for (let i = 0; i < 6; i++) this.parts.push({ x: f.x, y: sy - 8, vx: (this.r() - 0.5) * 200, vy: -this.r() * 200, life: 0.3, max: 0.3, kind: 'spark', r: 1.6 });
					break;
				}
			}
		}
		// rising sludge
		if (this.flood < Infinity && !this.complete) {
			if (this.floodWait > 0) this.floodWait -= dt;
			else this.flood = Math.max((this.level.exitY ?? this.top + 100) + 60, this.flood - (this.level.flood?.speed ?? 40) * dt);
			if (p.y - 12 > this.flood) this.#kill(p, 0, 0, false, true);
			for (const e of [...this.enemies])
				if (e.hp > 0 && e.y - 20 > this.flood) {
					e.hp = 0;
					this.enemies = this.enemies.filter((x) => x !== e);
					this.stats.kills++;
				}
		}
		// the exit
		const ey = this.level.exitY;
		const atExit = p.x > this.mainW ? false : ey === undefined ? p.x >= this.level.exit : p.x >= this.level.exit - 6 && p.x <= this.level.exit + 54 && Math.abs(p.y - ey) < 4;
		if (!this.complete && atExit && p.onGround && !this.level.sim && (!this.home || this.home.ready())) {
			this.complete = true;
			this.over = true;
			p.vx = 0;
			this.events.push({ t: 'complete' });
			this.popups.push({ x: 0, y: 0, text: 'LEVEL COMPLETE', t: 0, tone: 'wave', screen: true });
		}
		// a secret entrance: standing in its vent takes you to a bonus level (the level isn't cleared that way)
		const sec = this.level.secret;
		if (sec && !this.complete && p.hp > 0 && p.onGround && Math.abs(p.x - sec.x) < 24 && Math.abs(p.y - sec.y) < 4) {
			this.complete = true;
			this.over = true;
			this.foundSecret = sec.to;
			p.vx = 0;
			this.events.push({ t: 'complete' });
			this.popups.push({ x: 0, y: 0, text: 'SECRET FOUND', t: 0, tone: 'wave', screen: true });
		}
	}

	#blowBarrel(b: Barrel) {
		if (!b.alive) return;
		b.alive = false;
		this.#boom(b.x, b.y - 20, true, 1.2);
	}

	/** Where a line from a to b first touches a fighter: head, body or nothing. */
	#touch(f: Fighter, x0: number, y0: number, x1: number, y1: number): 'head' | 'body' | null {
		const s = f.scale;
		// flying in a dive or lying flat: the body is tipped over, so test a capsule along it
		if (f.player && (f.stance === 'dive' || f.stance === 'prone')) {
			const head = bodyPoint(f, 0, -BODY.head);
			const a = bodyPoint(f, 0, -6);
			const b = bodyPoint(f, 0, -(BODY.shoulder + 2));
			const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
			for (let i = 0; i <= n; i++) {
				const x = x0 + ((x1 - x0) * i) / n;
				const y = y0 + ((y1 - y0) * i) / n;
				if (Math.hypot(x - head.x, y - head.y) < BODY.headR * s + 1) return 'head';
				const dx = b.x - a.x, dy = b.y - a.y;
				const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
				if (Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)) < BODY.half * s) return 'body';
			}
			return null;
		}
		const low = this.lowOf(f);
		const slide = f.player && f.stance === 'slide';
		const hx = f.x;
		const hy = f.y - BODY.head * s * low;
		const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
		for (let i = 0; i <= n; i++) {
			const x = x0 + ((x1 - x0) * i) / n;
			const y = y0 + ((y1 - y0) * i) / n;
			// sliding: flat on your back, nothing to headshot
			if (!slide && Math.hypot(x - hx, y - hy) < BODY.headR * s + 1) return 'head';
			if (Math.abs(x - f.x) < BODY.half * s * (slide ? 1.8 : 1) && y > f.y - (BODY.shoulder + 4) * s * low && y < f.y) return 'body';
		}
		return null;
	}

	#damage(f: Fighter, dmg: number, head: boolean, by: Fighter | null, kx: number, ky: number) {
		if (f.hp <= 0) return;
		if (f.player && (f.safeT > 0 || this.complete)) return;
		// Thick Skull: headshots on you are body hits; Ketchup Armor: 15 % less
		if (f.player && head && this.skills.has('skull')) head = false;
		const mult = head ? (by?.player && this.skills.has('head') ? 2.5 : 2) : 1;
		let real = dmg * mult * (f.player && this.skills.has('armor') ? 0.85 : 1);
		// Munchies: every burger eaten hits a bit harder
		if (by?.player && this.munchT > 0) real *= 1 + Math.min(MUNCH.maxDmg, this.munchAte * MUNCH.dmg);
		f.hurt = 0.12;
		const hx = f.x;
		const hy = f.y - (head ? BODY.head : 44) * f.scale;
		for (let i = 0; i < (head ? 10 : 5); i++) this.parts.push({ x: hx, y: hy, vx: kx * 0.5 + (this.r() - 0.5) * 260, vy: ky * 0.3 - this.r() * 260, life: 1.4, max: 1.4, kind: 'ketchup', r: 2 + this.r() * 2.5 });
		if (f.player) {
			f.quiet = 0;
			if (f.hp - real <= 0 && this.skills.has('wind') && !this.windUsed) {
				this.windUsed = true;
				real = f.hp - 1;
				f.safeT = 1;
				this.popups.push({ x: f.x, y: f.y - 115, text: 'SECOND WIND', t: 0, tone: 'combo' });
			}
			if (this.lab?.god) real = 0;
			f.hp -= real;
			if (real > 0 && this.sativaT <= 0 && !this.sativaReady) this.sativa = Math.max(0, this.sativa - SATIVA.hurt);
			this.events.push({ t: 'hurt' });
			this.shake = Math.max(this.shake, 6);
			if (f.hp <= 0) this.#kill(f, kx, ky, head);
			return;
		}
		f.hp -= real;
		f.asleep = false;
		if (by?.player) {
			this.stats.hits++;
			this.events.push({ t: 'hit', head, mine: true });
			if (head && this.skills.has('head') && this.player.held && this.statsOf(this.player.held).kind !== 'melee') this.player.held.ammo++;
			// Sweat Focus (CDL Sweat): a headshot slows the world for a moment
			if (head && this.skills.has('focus')) this.slowT = Math.max(this.slowT, FOCUS.t);
		}
		if (f.hp <= 0) {
			this.#kill(f, kx, ky, head);
			if (by?.player || by === null) this.#scoreKill(f, head);
		}
		this.#label = '';
		this.#flair = '';
	}

	#scoreKill(f: Fighter, head: boolean) {
		const spec = ENEMY[f.kind as EnemyKind];
		if (!this.player.onGround) this.#sativaAdd('airkill');
		// Rebirth (Rebirth Demon): a kill in mid-air gives back an air jump and an air dash
		const me = this.player;
		if (this.skills.has('rebirth') && me.hp > 0 && !me.onGround && (me.jumps > 1 || me.airDash > 0)) {
			me.jumps = Math.max(1, me.jumps - 1);
			me.airDash = Math.max(0, me.airDash - 1);
			me.dashCool = Math.min(me.dashCool, 0.1);
			this.popups.push({ x: me.x, y: me.y - 120, text: 'REBIRTH', t: 0, tone: 'combo' });
			this.parts.push({ x: me.x, y: me.y - 40, vx: 0, vy: 0, life: 0.32, max: 0.32, kind: 'ring', r: 18 });
		}
		this.combo++;
		this.comboT = 2.6;
		this.stats.kills++;
		if (head) this.stats.heads++;
		this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
		const mult = Math.min(this.combo, 6);
		const label = this.#label;
		const flair = this.#flair;
		const pts = (spec.score + (head ? 75 : 0) + (label ? 150 : 0)) * mult;
		this.score += pts;
		this.holk = Math.min(100, this.holk + (head ? 14 : 9) + (label ? 10 : 0));
		this.popups.push({ x: f.x, y: f.y - 100 * f.scale, text: label ? `${label} +${pts}` : flair ? `${flair} +${pts}` : head ? `HEADSHOT +${pts}` : `+${pts}`, t: 0, tone: label ? 'stealth' : flair ? 'combo' : head ? 'head' : 'kill' });
		if (this.combo >= 2) this.popups.push({ x: f.x, y: f.y - 124 * f.scale, text: `×${mult} COMBO`, t: 0, tone: 'combo' });
		this.events.push({ t: 'kill', head });
		this.#fillMadness(f, head, !!label);
		if (!this.level.sim) this.#dropCash(f, head, !!label);
		// Executioner: takedowns, knife kills and tackles heal
		if (label && this.skills.has('exec') && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
			this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
			this.popups.push({ x: this.player.x, y: this.player.y - 110, text: '+25 HP', t: 0, tone: 'heal' });
		}
		this.kit.onKill(f);
		if (this.r() < (f.kind === 'jugg' ? 1 : 0.12)) this.pickups.push({ uid: this.uid++, x: f.x, y: f.y - 40, vx: 0, vy: -300, gun: null, heal: f.kind === 'jugg' ? 60 : 30, life: 20, spin: 0, onGround: false });
	}

	/** a kill of yours fills the Madness bar; reaching full says so once */
	#fillMadness(f: Fighter, head: boolean, silent: boolean) {
		// speedrun levels: no specials, so every run is the same run (levels.ts SPEEDRUN)
		if (this.madnessFull || this.madnessCool > 0 || this.level.speedrun) return;
		const G = MADNESS_GAIN;
		const gain = G.kill + (head ? G.head : 0) + (silent ? G.silent : 0) + (f.kind === 'jugg' ? G.jugg : 0) + Math.min(G.comboMax, (this.combo - 1) * G.combo);
		this.madness = Math.min(MADNESS_MAX, this.madness + gain * (this.lab?.fill === 'fast' ? 3 : 1));
		if (this.madnessFull) this.#madnessFilled();
	}

	/** the bar just filled: the title card, then a special */
	#madnessFilled() {
		this.madnessFaint = !!this.level.sim;
		if (!this.madnessFaint) {
			this.events.push({ t: 'madness' });
			this.shake = Math.max(this.shake, 6);
		}
		this.#specialWait = this.madnessFaint ? FAINT_DELAY : SPECIAL_DELAY;
		this.madnessCard = 0;
		this.madnessFills++;
		// picked now so the title card can show it (a forced one stays)
		if (!this.nextSpecial) this.nextSpecial = this.#pickSpecial();
	}

	/** the secret: turn round and pee on the spot; false when you can't right now (in the air, a special, dead…) */
	startPee(): boolean {
		const p = this.player;
		if (this.pee > 0 || this.over || this.complete || this.special || this.brawl || this.inCar || p.hp <= 0 || !p.onGround || p.stance === 'dive' || p.stance === 'prone') return false;
		this.pee = PEE_T;
		this.peeFace = -p.facing as 1 | -1;
		p.sprint = false;
		p.slideT = 0;
		p.stance = 'stand';
		this.puddle = null;
		this.popups.push({ x: p.x, y: p.y - 108, text: 'AHHH…', t: 0, tone: 'info' });
		return true;
	}
	/** where the stream lands while peeing (the puddle grows there) */
	peeSpot() {
		const p = this.player;
		return { x: p.x + this.peeFace * 30 * p.scale, y: p.y };
	}

	// ---------- test hooks (used by local test tools): start a special, clear the enemies, finish the level ----------
	/** fill the bar and set a special off now (`kind` null = a random one); false when one can't start right now */
	adminSpecial(kind: SpecialKind | null): boolean {
		if (this.special || this.over || this.complete || this.player.hp <= 0 || this.brawl) return false;
		if (kind) this.nextSpecial = kind;
		// one is already on its title card: it becomes the picked one
		if (this.#specialWait > 0) return true;
		this.madness = MADNESS_MAX;
		this.madnessCool = 0;
		this.#madnessFilled();
		return true;
	}
	/** every enemy in the level drops (counted as your kills, like real ones) */
	adminNuke(): number {
		let n = 0;
		for (const e of [...this.enemies])
			if (e.hp > 0) {
				this.#damage(e, 1e6, false, this.player, (this.r() - 0.5) * 400, -300);
				n++;
			}
		return n;
	}
	/** finish the level where you stand (not the Simulation room, the cave or Run Home: they end their own way) */
	adminWin(): boolean {
		if (this.complete || this.over || this.special || this.level.sim || this.cave || this.home || this.player.hp <= 0) return false;
		this.complete = true;
		this.over = true;
		this.player.vx = 0;
		this.events.push({ t: 'complete' });
		this.popups.push({ x: 0, y: 0, text: 'LEVEL COMPLETE', t: 0, tone: 'wave', screen: true });
		return true;
	}

	/** Munchies: burgers fall from the top of the screen; you grow with every one; then the food coma */
	#munchies(dt: number) {
		const p = this.player;
		this.munchT = Math.max(0, this.munchT - dt);
		this.#munchSpawn -= dt;
		if (this.munchT > 0.6 && this.#munchSpawn <= 0) {
			this.#munchSpawn = MUNCH.every;
			const x = this.cam.x + 24 + this.r() * (VW - 48);
			this.pickups.push({ uid: this.uid++, x: Math.max(10, Math.min(this.w - 10, x)), y: this.cam.y - 10, vx: (this.r() - 0.5) * 60, vy: 40, gun: null, heal: MUNCH.heal, life: 6, spin: 0, onGround: false, munch: true });
		}
		p.scale = 1 + Math.min(MUNCH.maxGrow, this.munchAte * MUNCH.grow);
		// the Holk Cannon is all you hold (a respawn hands you a gun: put it away)
		if (this.munchT > 0 && p.held) p.held = null;
		if (this.munchT <= 0) {
			p.scale = 1;
			if (this.#munchGun !== undefined) p.held = this.#munchGun ?? p.held;
			this.#munchGun = undefined;
			this.madness = 0;
			this.madnessCool = MADNESS_COOLDOWN;
			const n = this.munchAte;
			this.popups.push({ x: 0, y: 0, text: `FOOD COMA · ${n} BURGERS`, t: 0, tone: 'combo', screen: true });
			if (n > 0) {
				this.cash += n * MUNCH.cash;
				this.events.push({ t: 'cash', n: n * MUNCH.cash });
			}
			for (let i = 0; i < 12; i++) this.parts.push({ x: p.x, y: p.y - 50, vx: (this.r() - 0.5) * 300, vy: -this.r() * 260, life: 0.6, max: 0.6, kind: 'smoke', r: 4 + this.r() * 4 });
			this.pickups = this.pickups.filter((k) => !k.munch);
		}
	}

	/** a random special: any of them, the Showdown only with somebody on screen to draw on */
	#pickSpecial(): SpecialKind {
		if (this.lab && this.lab.special !== 'random') return this.lab.special;
		const can = SPECIALS.filter((k) => k !== 'showdown' || this.#showdownTargets().length > 0);
		return can[Math.floor(this.r() * can.length)];
	}

	/** the full bar sets off a random special */
	#startSpecial() {
		const kind = this.nextSpecial ?? this.#pickSpecial();
		this.nextSpecial = null;
		const p = this.player;
		if (this.carry) this.#dropBody(false);
		this.holkOn = false;
		Object.assign(p, { vx: 0, sprint: false, kick: 0, slideT: 0, dashT: 0, stance: 'stand' as const });
		this.events.push({ t: 'special', k: kind });
		if (kind === 'breach') {
			// the door goes up in front of you, on the side with more room
			const face: 1 | -1 = p.x + 70 > this.w - 40 ? -1 : p.facing < 0 && p.x - 70 > 40 ? -1 : 1;
			this.special = { kind, phase: 'arrive', t: 0, carX: p.x + face * 46, run: null, room: null, loot: null, face };
			p.facing = face;
			this.popups.push({ x: 0, y: 0, text: 'BREACH!', t: 0, tone: 'madness', screen: true });
			this.events.push({ t: 'breach', e: 'charge' });
			return;
		}
		if (kind === 'squad') {
			this.#dropSquad();
			this.madness = 0;
			this.madnessCool = MADNESS_COOLDOWN;
			return;
		}
		if (ARCS.includes(kind)) {
			// the game shows its own title card
			this.special = { kind, phase: 'arc', t: 0, carX: p.x, run: null, arc: makeArc(kind as ArcKind, Math.floor(this.r() * 2 ** 31)) };
			return;
		}
		if (MINIS.includes(kind)) {
			this.special = { kind, phase: 'arrive', t: 0, carX: p.x, run: null, mini: null };
			const title = kind === 'slot' ? 'MADNESS SLOT: 10 FREE SPINS!' : 'WHO MEKKAR FASTEST?';
			this.popups.push({ x: 0, y: 0, text: title, t: 0, tone: 'madness', screen: true });
			return;
		}
		if (kind === 'smoke') {
			this.special = { kind, phase: 'arrive', t: 0, carX: p.x, run: null, smoke: null };
			this.popups.push({ x: 0, y: 0, text: 'SMOKE-OFF!', t: 0, tone: 'madness', screen: true });
			return;
		}
		if (kind === 'munchies') {
			this.munchT = MUNCH.t;
			this.munchAte = 0;
			this.#munchSpawn = 0;
			this.#munchGun = p.held;
			p.held = null;
			this.popups.push({ x: 0, y: 0, text: 'MUNCHIES!', t: 0, tone: 'madness', screen: true });
			return;
		}
		if (kind === 'showdown') {
			this.special = { kind, phase: 'aim', t: 0, carX: 0, run: null, targets: [], fired: 0, fireT: 0, shots: [], ready: false };
			this.popups.push({ x: 0, y: 0, text: 'SHOWDOWN', t: 0, tone: 'madness', screen: true });
			return;
		}
		this.special = { kind, phase: 'arrive', t: 0, carX: Math.min(p.x - 60, this.cam.x - 90), run: null };
		this.popups.push({ x: 0, y: 0, text: 'GET IN!', t: 0, tone: 'madness', screen: true });
	}

	/** enemies on screen the player can see, nearest first (the Showdown's targets) */
	#showdownTargets(): Fighter[] {
		const p = this.player;
		const sh = this.#shoulder(p);
		const c = this.cam;
		return this.enemies
			.filter((e) => e.hp > 0 && e.x > c.x + 6 && e.x < c.x + VW - 6 && e.y - 20 > c.y && e.y - 70 * e.scale < c.y + VH && this.clearLine(sh.x, sh.y, e.x, e.y - 70 * e.scale))
			.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))
			.slice(0, SHOWDOWN.targets);
	}

	#showdown(s: Special, dt: number, inp: Input) {
		const p = this.player;
		s.t += dt;
		p.vx = 0;
		p.safeT = Math.max(p.safeT, 0.6);
		this.#physics(p, dt);
		for (const sh of s.shots!) sh.t += dt;
		s.shots = s.shots!.filter((sh) => sh.t < 0.18);
		for (const u of this.popups) u.t += dt;
		this.popups = this.popups.filter((u) => u.t < 2.2);
		this.shake = Math.max(0, this.shake - dt * 30);
		if (s.phase === 'aim') {
			const vis = this.#showdownTargets();
			const old = new Map(s.targets!.map((t) => [t.uid, t.lock]));
			s.targets = vis.map((e) => ({ uid: e.uid, lock: Math.min(SHOWDOWN.max, (old.get(e.uid) ?? 0) + SHOWDOWN.rate * dt) }));
			if (vis[0]) {
				const sh = this.#shoulder(p);
				p.aim = Math.atan2(vis[0].y - 70 * vis[0].scale - sh.y, vis[0].x - sh.x);
				p.facing = vis[0].x < p.x ? -1 : 1;
			}
			if (!inp.fire) s.ready = true;
			if ((s.ready && inp.fire && s.targets.length) || s.t >= SHOWDOWN.aim) {
				s.phase = 'fire';
				s.t = 0;
				s.fired = 0;
				s.fireT = 0;
			}
			return;
		}
		// fire: one shot per target, quick as you can fan a hammer; the world wakes up so the bodies fly
		this.#world(dt, dt);
		s.fireT! -= dt;
		const list = s.targets!;
		if (s.fired! < list.length && s.fireT! <= 0) {
			const tg = list[s.fired!];
			s.fired!++;
			s.fireT = SHOWDOWN.gap;
			const e = this.enemies.find((x) => x.uid === tg.uid);
			if (e && e.hp > 0) {
				const sh = this.#shoulder(p);
				const ty = e.y - 80 * e.scale;
				p.aim = Math.atan2(ty - sh.y, e.x - sh.x);
				p.facing = e.x < p.x ? -1 : 1;
				p.recoil = 1;
				// first person: the shot comes from the gun at the bottom of the screen (showdownArt.ts FP_GUN)
				const m = { x: this.cam.x + VW * 0.6, y: this.cam.y + VH * 0.78 };
				s.shots!.push({ x0: m.x, y0: m.y, x1: e.x, y1: ty, t: 0 });
				this.events.push({ t: 'sfx', k: 'showdown-skott', or: { t: 'shot', kind: 'pistol', mine: true } }, { t: 'sfx', k: 'showdown-traff' });
				this.shake = Math.max(this.shake, 5);
				this.stats.shots++;
				this.stats.hits++;
				this.#label = 'SHOWDOWN';
				this.#damage(e, tg.lock, true, p, Math.cos(p.aim) * 420, -220);
				this.#label = '';
			}
		}
		if (s.fired! >= list.length && s.fireT! <= -SHOWDOWN.after) {
			this.special = null;
			this.madness = 0;
			this.madnessCool = MADNESS_COOLDOWN;
			p.safeT = Math.max(p.safeT, 1.2);
			if (!list.length) this.popups.push({ x: 0, y: 0, text: 'NOBODY TO DRAW ON', t: 0, tone: 'info', screen: true });
		}
	}

	/** the level holds still around you: only you, particles and popups move (the specials' in-between moments) */
	#stillWorld(dt: number) {
		const p = this.player;
		p.vx = 0;
		p.safeT = Math.max(p.safeT, 0.5);
		this.#physics(p, dt);
		for (let i = this.parts.length - 1; i >= 0; i--) {
			const q = this.parts[i];
			q.x += q.vx * dt;
			q.y += q.vy * dt;
			q.life -= dt;
			if (q.life <= 0) this.parts.splice(i, 1);
		}
		for (const u of this.popups) u.t += dt;
		this.popups = this.popups.filter((u) => u.t < 2.2);
		this.shake = Math.max(0, this.shake - dt * 40);
	}

	/** the breach special: door → first-person room → back in the level → an arcade minigame */
	#breachStep(dt: number, inp: Input) {
		const s = this.special!;
		const p = this.player;
		if (s.phase === 'arrive') {
			this.#stillWorld(dt);
			if (s.t >= BREACH_ARRIVE) {
				s.phase = 'breach';
				s.t = 0;
				s.room = new BreachRoom(Math.floor(this.r() * 2 ** 31));
				this.shake = 0;
			}
			return;
		}
		if (s.phase === 'breach') {
			const room = s.room!;
			// the crosshair: the aim point as a share of the (frozen) camera view
			room.step(dt, (inp.aimX - this.cam.x) / VW, (inp.aimY - this.cam.y) / VH, inp.fire);
			for (const e of room.events) {
				if (e.t === 'kill') {
					this.cash += e.n;
					this.score += e.head ? 150 : 100;
					this.events.push({ t: 'cash', n: e.n }, { t: 'breach', e: e.head ? 'head' : 'kill' });
				} else if (e.t !== 'hit') this.events.push({ t: 'breach', e: e.t });
			}
			if (!room.ended) return;
			s.room = null;
			s.t = 0;
			if (!room.won) {
				this.#endSpecial(false, room.hostageHit ? 'HOSTAGE DOWN!' : 'BREACH FAILED');
				return;
			}
			// back to the side view for a moment, then the arcade
			s.phase = 'back';
			this.events.push({ t: 'breach', e: 'back' });
			this.popups.push({ x: 0, y: 0, text: `ROOM CLEAR · ${room.kills} DOWN`, t: 0, tone: 'madness', screen: true });
			return;
		}
		if (s.phase === 'back') {
			this.#stillWorld(dt);
			if (s.t >= BREACH_BACK) {
				s.t = 0;
				if (this.r() < 0.5) {
					s.phase = 'loot';
					s.loot = new LootRush(Math.floor(this.r() * 2 ** 31));
					this.events.push({ t: 'loot', e: 'start' });
				} else {
					s.phase = 'drive';
					s.run = new CarRun(Math.floor(this.r() * 2 ** 31));
					this.events.push({ t: 'car', e: 'start' });
				}
			}
			return;
		}
		if (s.phase === 'loot') {
			const loot = s.loot!;
			loot.step(dt, inp.left, inp.right);
			for (const e of loot.events) {
				if (e.t === 'cash') {
					this.cash += e.n;
					this.events.push({ t: 'cash', n: e.n }, { t: 'loot', e: e.gold ? 'gold' : 'cash' });
				} else this.events.push({ t: 'loot', e: e.t });
			}
			if (!loot.ended) return;
			s.loot = null;
			this.#endSpecial(loot.won, 'BUSTED!');
			return;
		}
		void p;
	}

	/** a minigame special (madMinis.ts): a title card, then the game fills the screen; its reward when it ends */
	#miniStep(dt: number, inp: Input) {
		const s = this.special!;
		if (s.phase === 'arrive') {
			this.#stillWorld(dt);
			if (s.t >= MINI_ARRIVE) {
				s.phase = 'mini';
				s.t = 0;
				s.mini = makeMini(s.kind as MiniKind, Math.floor(this.r() * 2 ** 31));
				this.events.push({ t: 'mini', k: s.mini.kind, e: 'start' });
			}
			return;
		}
		const m = s.mini!;
		m.step(dt, { left: inp.left, right: inp.right, up: inp.jump, down: inp.down, fire: inp.fire, ax: (inp.aimX - this.cam.x) / VW, ay: (inp.aimY - this.cam.y) / VH });
		for (const e of m.events) {
			if (e.t === 'cash') {
				this.cash += e.n;
				this.events.push({ t: 'cash', n: e.n });
			} else this.events.push({ t: 'mini', k: m.kind, e: e.e });
		}
		if (!m.ended) return;
		s.mini = null;
		if (m instanceof FreeSpins) {
			// the 10 free spins on a BurgiCasino machine (MadnessFreeSpins.svelte): what they won, as cash
			this.#endSpecial(false, '');
			this.popups = this.popups.filter((u) => u.text !== '');
			const n = freeSpinCash(m.burgers);
			this.cash += n;
			this.events.push({ t: 'cash', n });
			this.popups.push({ x: 0, y: 0, text: `FREE SPINS: +${n.toLocaleString('en-US')}`, t: 0, tone: 'madness', screen: true });
			return;
		}
		if (m.kind === 'slot') {
			this.#endSpecial(false, '');
			this.popups = this.popups.filter((u) => u.text !== '');
			this.slotPrize(m.prize ?? { sym: null, big: false });
			return;
		}
		if (m.kind === 'roll' && m.won) this.holk = 100;
		this.#endSpecial(m.won, 'OUT-ROLLED!');
	}

	/** what the Madness Slot pays (three of a kind = big): also used by the tests */
	slotPrize(pr: Prize) {
		const p = this.player;
		const say = (text: string) => this.popups.push({ x: 0, y: 0, text, t: 0, tone: 'madness', screen: true });
		const cash = (n: number) => {
			this.cash += n;
			this.events.push({ t: 'cash', n });
		};
		switch (pr.sym) {
			case 'cash':
				cash(pr.big ? 300 : 80);
				say(pr.big ? 'JACKPOT! +$300' : '+$80');
				break;
			case 'burger':
				p.hp = pr.big ? p.maxHp : Math.min(p.maxHp, p.hp + 60);
				if (pr.big) for (let i = 0; i < 2; i++) this.pickups.push({ uid: this.uid++, x: p.x + (i ? 40 : -40), y: p.y - 80, vx: 0, vy: -100, gun: null, heal: 35, life: 30, spin: 0, onGround: false });
				say(pr.big ? 'BURGER FEAST! FULL HP' : '+60 HP');
				break;
			case 'skull':
				this.boostT = pr.big ? 25 : 10;
				say(pr.big ? 'MADNESS MODE: 25 S BOOST' : '10 S BOOST');
				break;
			case 'gun': {
				const ids = Object.keys(PERK_IDS);
				const id = pr.big ? ids[Math.floor(this.r() * ids.length)] : (weaponsOfKind((['ar', 'smg', 'shotgun', 'lmg'] as GunKind[])[Math.floor(this.r() * 4)])[0] ?? OUT_WEAPONS[0]).id;
				this.pickups.push({ uid: this.uid++, x: p.x + 30 * p.facing, y: p.y - 60, vx: 0, vy: -150, gun: { id, ammo: this.#mag(gunOf(id)) }, heal: 0, life: 1e9, spin: 6, onGround: false });
				if (!pr.big && p.held && this.statsOf(p.held).kind !== 'melee') p.held.ammo = Math.max(p.held.ammo, this.#mag(this.statsOf(p.held)));
				say(pr.big ? 'SECRET GUN!' : 'NEW GUN + AMMO');
				break;
			}
			case 'leaf':
				this.holk = pr.big ? 100 : Math.min(100, this.holk + 50);
				if (pr.big) this.boostT = Math.max(this.boostT, 8);
				say(pr.big ? 'HOLK HEAVEN!' : '+50 HOLK TIME');
				break;
			case 'bomb':
				this.grenades += pr.big ? 5 : 2;
				if (pr.big) this.knives = this.knivesMax;
				say(pr.big ? '+5 GRENADES + KNIVES' : '+2 GRENADES');
				break;
			default:
				cash(25);
				say('NO MATCH · +$25');
		}
	}

	/** the squad airdrop: three squad mates parachute down around you */
	#dropSquad() {
		const p = this.player;
		this.mates = [];
		this.chutes.clear();
		const gun = weaponsOfKind('ar')[0] ?? OUT_WEAPONS[0];
		for (let i = 0; i < 3; i++) {
			const m = this.#fighter(false, 'random', p.x + SQUAD_SLOTS[i], p.y - 190 - i * 35, { id: gun.id, ammo: 999 });
			m.tag = String(i);
			m.hp = m.maxHp = 9999;
			m.facing = p.facing;
			this.mates.push(m);
			this.chutes.add(m.uid);
		}
		this.mateT = SQUAD_T;
		this.events.push({ t: 'squad', e: 'drop' });
		this.popups.push({ x: 0, y: 0, text: 'SQUAD DROP!', t: 0, tone: 'madness', screen: true });
	}

	#squadStep(dt: number) {
		if (!this.mates.length) return;
		const p = this.player;
		this.mateT -= dt;
		if (this.mateT <= 0) {
			for (const m of this.mates)
				for (let i = 0; i < 8; i++) this.parts.push({ x: m.x + (this.r() - 0.5) * 20, y: m.y - this.r() * 80, vx: (this.r() - 0.5) * 60, vy: -40 - this.r() * 60, life: 1, max: 1, kind: 'smoke', r: 6 + this.r() * 6 });
			this.mates = [];
			this.events.push({ t: 'squad', e: 'out' });
			this.popups.push({ x: 0, y: 0, text: 'SQUAD OUT · GG', t: 0, tone: 'info', screen: true });
			return;
		}
		for (const m of this.mates) {
			const slot = SQUAD_SLOTS[+m.tag] * (p.facing || 1);
			// far behind (a room door, a portal, a respawn): drop back in next to you
			if (Math.abs(m.x - p.x) > 520 || Math.abs(m.y - p.y) > 420) {
				Object.assign(m, { x: p.x + slot, y: p.y - 260, vx: 0, vy: 0 });
				this.chutes.add(m.uid);
			}
			const dx = p.x + slot - m.x;
			m.vx = Math.abs(dx) > 26 ? Math.sign(dx) * 240 : m.vx * 0.6;
			if (m.onGround && Math.abs(dx) > 50 && m.wall !== 0) m.vy = -640;
			if (this.chutes.has(m.uid)) {
				m.vy = Math.min(m.vy, 120);
				if (m.onGround) this.chutes.delete(m.uid);
			}
			this.#physics(m, dt);
			m.cool -= dt;
			m.recoil = Math.max(0, m.recoil - dt * 6);
			// shoot the nearest enemy they can see
			const sh = this.#shoulder(m);
			let best: Fighter | null = null, bd = 560;
			for (const e of this.enemies) {
				if (e.hp <= 0) continue;
				const d = Math.hypot(e.x - m.x, e.y - m.y);
				if (d < bd && this.clearLine(sh.x, sh.y, e.x, e.y - 60 * e.scale)) [best, bd] = [e, d];
			}
			if (!best) {
				m.aim = m.facing > 0 ? 0 : Math.PI;
				continue;
			}
			m.facing = best.x < m.x ? -1 : 1;
			m.aim = Math.atan2(best.y - 60 * best.scale - sh.y, best.x - sh.x);
			if (m.cool <= 0 && !this.chutes.has(m.uid)) {
				m.cool = 0.28 + this.r() * 0.14;
				m.recoil = 1;
				const mz = this.muzzle(m);
				const a = m.aim + (this.r() - 0.5) * 0.06;
				const sp = 1500;
				this.bullets.push({ x: mz.x, y: mz.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: SQUAD_DMG, mine: true, life: 0.6, pierce: 0, hit: [], kind: 'bullet', from: m.uid });
				this.events.push({ t: 'squad', e: 'shot' });
			}
		}
	}

	/** the smoke-off: smoke rolls in, then the couch (hold fire / jump to breathe in) */
	#smokeStep(dt: number, inp: Input) {
		const s = this.special!;
		if (s.phase === 'arrive') {
			this.#stillWorld(dt);
			if (s.t >= SMOKE_ARRIVE) {
				s.phase = 'smoke';
				s.t = 0;
				s.smoke = new SmokeOff(Math.floor(this.r() * 2 ** 31));
				this.events.push({ t: 'smoke', e: 'start' });
			}
			return;
		}
		const so = s.smoke!;
		so.step(dt, inp.fire || inp.jump);
		for (const e of so.events) {
			if (e.t === 'puff') this.events.push({ t: 'smoke', e: e.n >= 90 ? 'big' : 'puff' });
			else this.events.push({ t: 'smoke', e: e.t });
		}
		if (!so.ended) return;
		const won = so.won;
		s.smoke = null;
		if (won) this.holk = 100;
		this.#endSpecial(won, 'OUT-SMOKED!');
	}

	/** back in the level where you were: the bar empties; a win = super speed + fire bullets */
	#endSpecial(won: boolean, lost: string) {
		const p = this.player;
		this.special = null;
		this.madness = 0;
		this.madnessCool = MADNESS_COOLDOWN;
		p.safeT = Math.max(p.safeT, 1.5);
		if (won) {
			this.boostT = BOOST_T;
			this.popups.push({ x: 0, y: 0, text: 'SUPER SPEED + FIRE BULLETS!', t: 0, tone: 'madness', screen: true });
		} else this.popups.push({ x: 0, y: 0, text: lost, t: 0, tone: 'alert', screen: true });
	}

	/** an arcade special is over: the bar empties and rests, a win pays that game's own reward */
	#arcEnd(kind: ArcKind, won: boolean) {
		const p = this.player;
		this.special = null;
		this.madness = 0;
		this.madnessCool = MADNESS_COOLDOWN;
		p.safeT = Math.max(p.safeT, 1.5);
		const say = (text: string, tone: 'madness' | 'alert' = 'madness') => this.popups.push({ x: 0, y: 0, text, t: 0, tone, screen: true });
		if (!won) return say('FAILED!', 'alert');
		const near = () => this.enemies.filter((e) => e.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
		switch (kind) {
			case 'heli':
				p.hp = p.maxHp;
				this.grenades += HELI_NADES;
				return say(`FULL HEALTH + ${HELI_NADES} GRENADES!`);
			case 'duel': {
				// the nearest drop dead, the rest of the room runs
				const alive = near();
				for (const e of alive.slice(0, DUEL_KILLS)) {
					this.#label = 'QUICK DRAW';
					this.#damage(e, 9999, true, p, Math.sign(e.x - p.x) * 300, -260);
				}
				for (const e of alive.slice(DUEL_KILLS))
					if (Math.abs(e.x - p.x) < DUEL_SCARE_R) {
						e.asleep = false;
						e.stun = Math.max(e.stun, 2.5);
						e.vx = Math.sign(e.x - p.x || 1) * 320;
					}
				return say('QUICK DRAW!');
			}
			case 'trip':
				this.holk = 100;
				this.slowmoT = SLOWMO_T;
				return say('SLOW-MO + FULL HOLK!');
			case 'hack': {
				// everyone near you; nobody near = the three nearest, wherever they are
				const alive = near();
				const close = alive.filter((e) => Math.abs(e.x - p.x) < HACK_R && Math.abs(e.y - p.y) < 400);
				const pick = close.length ? close : alive.slice(0, 3);
				for (const e of pick) {
					e.hacked = HACK_T;
					e.asleep = false;
				}
				this.hackT = pick.length ? HACK_T : 0;
				return say(pick.length ? `${pick.length} ENEMIES HACKED!` : 'HACKED (NOBODY LEFT)');
			}
		}
	}

	#specialStep(dt: number, inp: Input) {
		const s = this.special!;
		const p = this.player;
		if (s.kind === 'showdown') return this.#showdown(s, dt, inp);
		s.t += dt;
		if (s.kind === 'breach' && s.phase !== 'drive') {
			this.#breachStep(dt, inp);
			return;
		}
		if (s.kind === 'smoke') {
			this.#smokeStep(dt, inp);
			return;
		}
		if (MINIS.includes(s.kind)) {
			this.#miniStep(dt, inp);
			return;
		}
		if (s.arc) {
			const m = s.arc;
			m.step(dt, { left: inp.left, right: inp.right, up: inp.jump, down: inp.down, fire: inp.fire, mx: (inp.aimX - this.cam.x) / VW, my: (inp.aimY - this.cam.y) / VH });
			for (const e of m.events) this.events.push({ t: 'arc', k: m.kind, e: e.t });
			if (m.ended) this.#arcEnd(m.kind, m.won);
			return;
		}
		if (s.phase === 'arrive') {
			// the car drives in to you (only you and the car move); then you're in and the road takes over
			p.vx = 0;
			p.safeT = Math.max(p.safeT, 0.5);
			this.#physics(p, dt);
			const k = Math.min(1, s.t / CAR_ARRIVE);
			// both cars (the V70, the drift coupé) are drawn to your size (carSize) and start just off screen
			const half = SEDAN_HALF * this.carSize;
			const from = Math.min(p.x - 60, this.cam.x - half - 30);
			s.carX = from + (p.x - from) * (1 - (1 - k) ** 3);
			if (this.r() < 0.6) this.parts.push({ x: s.carX - half * 0.8, y: p.y - 6, vx: -60 - this.r() * 60, vy: -20 - this.r() * 30, life: 0.5, max: 0.5, kind: 'smoke', r: 3 + this.r() * 3 });
			for (let i = this.parts.length - 1; i >= 0; i--) {
				const q = this.parts[i];
				q.x += q.vx * dt;
				q.y += q.vy * dt;
				q.life -= dt;
				if (q.life <= 0) this.parts.splice(i, 1);
			}
			for (const u of this.popups) u.t += dt;
			this.popups = this.popups.filter((u) => u.t < 2.2);
			this.shake = Math.max(0, this.shake - dt * 40);
			if (s.t >= CAR_ARRIVE) {
				s.phase = 'drive';
				s.t = 0;
				if (s.kind === 'drift') s.drift = new Drift(Math.floor(this.r() * 2 ** 31), this.ride?.model.id ?? null);
				else s.run = new CarRun(Math.floor(this.r() * 2 ** 31));
				this.events.push({ t: 'car', e: 'start' });
			}
			return;
		}
		if (s.drift) {
			const d = s.drift;
			// gas = W / ↑ (or touch ▲), handbrake = Space (or USE, or a jump key that isn't a gas key)
			d.step(dt, { left: inp.left, right: inp.right, gas: !!inp.gas, hand: !!inp.hb || inp.pick || (inp.jump && !inp.gas), brake: inp.down, nitro: inp.fire || inp.sprint });
			for (const e of d.events) {
				// the drift's own recorded sounds (2026-12-01); the car run's synth ones until they have loaded
				if (e.t === 'bank') this.events.push({ t: 'sfx', k: 'drift-poang', or: { t: 'car', e: 'pass' } });
				else if (e.t === 'mult') this.events.push({ t: 'sfx', k: 'drift-multi', or: { t: 'car', e: 'pass' } });
				else if (e.t === 'wall') this.events.push({ t: 'sfx', k: 'drift-vagg', or: { t: 'car', e: 'crash' } });
				else if (e.t === 'clip' || e.t === 'tap' || e.t === 'tandem') this.events.push({ t: 'sfx', k: 'drift-multi', or: { t: 'car', e: 'pass' } });
				else if (e.t === 'check') this.events.push({ t: 'sfx', k: 'drift-poang', or: { t: 'car', e: 'pass' } });
				else if (e.t === 'end') this.events.push(d.won ? { t: 'sfx', k: 'drift-slut', or: { t: 'car', e: 'win' } } : { t: 'sfx', k: 'drift-slut' });
			}
			if (!d.ended) return;
			this.special = null;
			this.madness = 0;
			this.madnessCool = MADNESS_COOLDOWN;
			p.safeT = Math.max(p.safeT, 1.5);
			if (d.cash > 0) {
				this.cash += d.cash;
				this.events.push({ t: 'cash', n: d.cash });
			}
			if (d.won) {
				this.boostT = BOOST_T;
				this.popups.push({ x: 0, y: 0, text: 'SUPER SPEED + FIRE BULLETS!', t: 0, tone: 'madness', screen: true });
			} else this.popups.push({ x: 0, y: 0, text: `DRIFT ${d.score.toLocaleString('en-US')}`, t: 0, tone: 'combo', screen: true });
			return;
		}
		const run = s.run!;
		// the jump key is the handbrake (2026-12-01)
		run.step(dt, inp.left, inp.right, inp.jump);
		for (const e of run.events) {
			if (e.t === 'cash') {
				this.cash += e.n;
				this.events.push({ t: 'cash', n: e.n });
			} else if (e.t === 'crash') this.events.push({ t: 'car', e: 'crash' });
			else if (e.t === 'finish') this.events.push({ t: 'car', e: 'win' });
			// the drift run's recorded sounds for the drift, a rival passed close and a bump
			else if (e.t === 'drift') this.events.push({ t: 'sfx', k: 'drift-poang', or: { t: 'car', e: 'pass' } });
			else if (e.t === 'rival') this.events.push({ t: 'sfx', k: 'drift-multi', or: { t: 'car', e: 'pass' } });
			else if (e.t === 'bump') this.events.push({ t: 'sfx', k: 'drift-vagg', or: { t: 'car', e: 'pass' } });
			else this.events.push({ t: 'car', e: 'pass' });
		}
		if (!run.ended) return;
		this.#endSpecial(run.won, 'CRASHED!');
	}

	/** a killed enemy spills cash: 1–3 bundles (5 from a juggernaut), more for headshots and takedowns / knife kills */
	#dropCash(f: Fighter, head: boolean, silent: boolean) {
		const [lo, hi] = CASH[f.kind as EnemyKind] ?? CASH.random;
		const total = Math.round((lo + this.r() * (hi - lo)) * (head ? 1.5 : 1) * (silent ? 2 : 1) * (this.skills.has('scav') ? 1.3 : 1));
		const n = Math.min(f.kind === 'jugg' ? 5 : 3, Math.max(1, Math.round(total / 15)));
		let left = total;
		for (let i = 0; i < n; i++) {
			const v = i === n - 1 ? left : Math.round(total / n);
			left -= v;
			this.pickups.push({ uid: this.uid++, x: f.x, y: f.y - 50 * f.scale, vx: (this.r() - 0.5) * 220, vy: -240 - this.r() * 140, gun: null, heal: 0, life: CASH_LIFE, spin: (this.r() - 0.5) * 10, onGround: false, cash: v });
		}
	}

	#kill(f: Fighter, kx: number, ky: number, head: boolean, pit = false) {
		f.hp = 0;
		if (f.held && !f.player) {
			const g = this.statsOf(f.held);
			const ammo = g.kind === 'melee' ? 0 : Math.max(1, Math.round(g.mag * (0.4 + this.r() * 0.6) * (this.skills.has('mags') ? 1.5 : 1) * (this.skills.has('scav') ? 1.4 : 1)));
			this.#dropGun(f, f.held.own ? { id: f.held.id, ammo, own: 1 } : { id: f.held.id, ammo }, kx * 0.2);
			f.held = null;
		}
		if (!pit) {
			const rag = makeRag(f.x, f.y, f.scale, f.facing, f.vx * 0.8, Math.min(f.vy, 0) - 90, kx * 0.9, ky * 0.8 - 60, head, this.r);
			this.corpses.push({ f, rag, ...ragCenter(rag), t: 0, still: false });
			for (let i = 0; i < 16; i++) this.parts.push({ x: f.x, y: f.y - 50 * f.scale, vx: kx * 0.4 + (this.r() - 0.5) * 420, vy: -this.r() * 420, life: 1.6, max: 1.6, kind: 'ketchup', r: 2 + this.r() * 3.5 });
		}
		if (f.player) {
			if (this.carry) this.#dropBody(false);
			this.cave?.onDeath();
			this.deaths++;
			this.respawnT = 1.6;
			this.holkOn = false;
			this.events.push({ t: 'dead' });
		} else {
			this.enemies = this.enemies.filter((e) => e !== f);
			// now and then a holk falls out of their pocket (Holk Haze); not in the side worlds
			if (!this.level.sim && !this.cave && !this.home && this.hazeT <= 0 && this.r() < HAZE.drop)
				this.pickups.push({ uid: this.uid++, x: f.x, y: f.y - 50, vx: (this.r() - 0.5) * 120, vy: -280, gun: null, heal: 0, life: 15, spin: 6, onGround: false, haze: true });
		}
		if (this.corpses.length > 22) {
			const old = this.corpses.findIndex((c) => c !== this.carry);
			this.corpses.splice(old, 1);
		}
	}

	#boom(x: number, y: number, mine: boolean, size = 1) {
		this.events.push({ t: 'boom' });
		this.#noise(x, y, 600);
		this.shake = 14 * size;
		for (let i = 0; i < 30; i++) {
			const a = this.r() * Math.PI * 2;
			const v = 80 + this.r() * 460;
			this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.5 + this.r() * 0.6, max: 1.1, kind: i < 9 ? 'boom' : i < 20 ? 'spark' : 'smoke', r: i < 9 ? (26 + this.r() * 20) * size : 3 + this.r() * 6 });
		}
		const R = 110 * size;
		for (const f of [this.player, ...this.enemies]) {
			if (f.hp <= 0) continue;
			const d = Math.hypot(f.x - x, f.y - 46 - y);
			if (d > R) continue;
			const k = 1 - d / R;
			const dir = f.x < x ? -1 : 1;
			const dmg = (f.player ? (mine ? 28 : 45) : 170) * k + 10;
			f.vx += dir * 520 * k;
			f.vy = -560 * k - 120;
			f.stun = 0.5;
			f.asleep = false;
			this.#damage(f, dmg, false, mine ? this.player : null, dir * 520 * k, -560 * k);
		}
		// bodies get thrown around
		const RB = R * 1.2;
		for (const c of this.corpses) {
			let any = false;
			for (const q of c.rag.p) {
				const d = Math.hypot(q.x - x, q.y - y);
				if (d > RB) continue;
				const k = 1 - d / RB;
				q.vx += ((q.x - x) / (d || 1)) * 700 * k;
				q.vy += ((q.y - y) / (d || 1)) * 500 * k - 380 * k;
				any = true;
			}
			if (any) {
				c.rag.asleep = false;
				c.rag.calm = 0;
				c.still = false;
			}
		}
		// barricades take a beating
		for (const b of this.blocks) {
			if (b.kind !== 'barricade' || b.gone) continue;
			const nx = Math.max(b.x, Math.min(x, b.x + b.w)), ny = Math.max(b.y, Math.min(y, b.y + b.h));
			const d = Math.hypot(nx - x, ny - y);
			if (d < R + 10) this.#hitBarricade(b, 320 * size * (1 - (d / (R + 10)) * 0.5), nx, ny);
		}
		// cracked walls break, other barrels go off
		for (const b of this.blocks) {
			if (b.kind !== 'cracked' || b.gone) continue;
			const nx = Math.max(b.x, Math.min(x, b.x + b.w)), ny = Math.max(b.y, Math.min(y, b.y + b.h));
			if (Math.hypot(nx - x, ny - y) < R + 10) {
				b.gone = true;
				this.events.push({ t: 'door' });
				this.popups.push({ x: b.x + b.w / 2, y: b.y + b.h - 170, text: 'WALL DOWN', t: 0, tone: 'info' });
				for (let i = 0; i < 28; i++) this.parts.push({ x: b.x + this.r() * b.w, y: b.y + this.r() * b.h, vx: (this.r() - 0.5) * 520, vy: -this.r() * 420, life: 1.2, max: 1.2, kind: 'debris', r: 2 + this.r() * 3.5 });
			}
		}
		for (const b of this.barrels) if (b.alive && b.fuse <= 0 && Math.hypot(b.x - x, b.y - 20 - y) < R) b.fuse = 0.15;
	}

	#world(dt: number, pdt: number) {
		// the secret pee's puddle dries up after a while
		if (this.puddle && this.pee <= 0 && (this.puddle.t += dt) > 30) this.puddle = null;
		const fighters = [this.player, ...this.enemies];
		const sol = this.solids();
		const inSolid = (x: number, y: number) => {
			for (const s of sol) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
			return false;
		};
		for (const b of this.bullets) {
			const x0 = b.x;
			const y0 = b.y;
			if (b.kind === 'thrown' || b.kind === 'frag') b.vy += GRAV * (b.spear ? 0.14 : 0.55) * dt;
			if (b.kind === 'knife') b.vy += GRAV * 0.32 * dt;
			if (b.perk === 'burger') b.vy += GRAV * 0.45 * dt;
			if (b.perk === 'mini') b.vy += GRAV * 0.3 * dt;
			if (b.age !== undefined) b.age += dt;
			if (b.perk === 'mini') this.parts.push({ x: b.x, y: b.y, vx: -b.vx * 0.05 + (this.r() - 0.5) * 40, vy: -20, life: 0.4, max: 0.4, kind: 'glitter', r: 1.3, c: b.colour });
			else if (b.kind === 'rocket') this.parts.push({ x: b.x, y: b.y, vx: -b.vx * 0.05, vy: -30, life: 0.5, max: 0.5, kind: 'smoke', r: 5 });
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			b.life -= dt;
			// JOKR: the rocket bursts into fireworks
			if (b.perk === 'fireworks' && (b.age ?? 0) >= FIREWORK_T) {
				this.#fireworks(b);
				b.life = 0;
				continue;
			}
			if (b.kind === 'frag') {
				// bounces, then goes off
				if (inSolid(b.x, b.y) || (b.y >= FLOOR - 3 && this.#onGroundAt(b.x))) {
					if (b.y >= FLOOR - 3) b.y = FLOOR - 3;
					else b.x = x0;
					b.vy = -Math.abs(b.vy) * 0.35;
					b.vx *= 0.55;
				}
				if (b.life <= 0) {
					this.#boom(b.x, b.y, true, 1);
					// Cluster Frags: three small blasts around it
					if (b.mine && this.skills.has('cluster')) for (let i = 0; i < 3; i++) this.#boom(b.x + (i - 1) * 70, b.y - 10 - this.r() * 30, true, 0.5);
				}
				continue;
			}
			// switches and barrels take bullets
			{
				for (const s of this.switches) if (!s.on && Math.abs(b.x - s.x) < 12 && Math.abs(b.y - s.y) < 16) {
					this.#flip(s);
					b.life = 0;
				}
				for (const br of this.barrels) if (br.alive && b.mine && Math.abs(b.x - br.x) < 13 && b.y > br.y - 38 && b.y < br.y) {
					this.#blowBarrel(br);
					b.life = 0;
				}
			}
			if (b.life <= 0) {
				// a knife that ran out of air (or hit a switch / barrel) drops to the floor
				if (b.kind === 'knife') this.#dropKnife(b.x, b.y, false, 0);
				// a firework's small rocket goes off in the air
				if (b.perk === 'mini') this.#rocketBoom(b);
				continue;
			}
			// the katana / pan / bat in your hands (melee.ts)
			if ((!b.mine || b.ff) && this.melee.block(b, x0, y0)) continue;
			// a body in your hand is a shield: enemy bullets stop in it
			if (!b.mine && this.carry && b.kind !== 'rocket') {
				const c = this.carry;
				const i = ragHit(c.rag, x0, y0, b.x, b.y);
				if (i >= 0) {
					const q = c.rag.p[i];
					const sp = Math.hypot(b.vx, b.vy) || 1;
					pushRag(c.rag, q.x, q.y, 16 * c.f.scale, (b.vx / sp) * 160, (b.vy / sp) * 160);
					for (let j = 0; j < 4; j++) this.parts.push({ x: q.x, y: q.y, vx: (b.vx / sp) * 120 + (this.r() - 0.5) * 160, vy: -this.r() * 160, life: 0.6, max: 0.6, kind: 'ketchup', r: 1.5 + this.r() * 2 });
					if (b.kind === 'knife') this.#dropKnife(b.x, b.y, false, 0);
					b.life = 0;
					this.events.push({ t: 'shield' });
					continue;
				}
			}
			for (const f of fighters) {
				if (f.hp <= 0 || f.uid === b.from || b.hit.includes(f.uid)) continue;
				if (b.mine === f.player && !b.ff) continue;
				if (b.mine && !f.player && (f.hacked ?? 0) > 0) continue;
				const where = this.#touch(f, x0, y0, b.x, b.y);
				if (!where) continue;
				b.hit.push(f.uid);
				if (b.kind === 'rocket') {
					this.#rocketBoom(b);
					b.life = 0;
					break;
				}
				if (b.kind === 'knife') {
					const head = where === 'head';
					const unaware = f.asleep;
					const dir = Math.sign(b.vx) || 1;
					if (head || unaware) {
						this.#label = head ? 'KNIFE HEADSHOT' : 'SILENT KILL';
						this.slowT = 0.55;
					} else {
						f.stun = 0.5;
						f.vx += dir * 160;
					}
					this.#damage(f, head || unaware ? 9999 : b.dmg, head, this.player, dir * 240, -160);
					this.#dropKnife(b.x, b.y, false, 0);
					b.life = 0;
					break;
				}
				if (b.skewer && b.mine && !f.player) {
					// a long gun thrown that hard goes right through them: a kill (a juggernaut just takes a big hit)
					const sp = Math.hypot(b.vx, b.vy) || 1;
					const dx = b.vx / sp, dy = b.vy / sp;
					const jugg = f.kind === 'jugg';
					this.#damage(f, jugg ? 260 : 9999, false, this.player, dx * 520, dy * 260 - 200);
					if (f.hp <= 0) {
						this.#label = 'SKEWERED!';
						this.slowT = Math.max(this.slowT, 0.5);
						this.shake = Math.max(this.shake, 6);
						const c = this.corpses.find((k) => k.f === f);
						if (c && b.gun) {
							const r = c.rag.p;
							const torso = Math.atan2((r[0].y + r[1].y) / 2 - (r[2].y + r[3].y) / 2, (r[0].x + r[1].x) / 2 - (r[2].x + r[3].x) / 2);
							c.stuck = { id: b.gun.id, rel: Math.atan2(dy, dx) - torso };
							b.gun = undefined;
						}
						for (let i = 0; i < 22; i++) this.parts.push({ x: b.x, y: b.y, vx: dx * 300 + (this.r() - 0.5) * 360, vy: dy * 200 - this.r() * 300, life: 1.2, max: 1.2, kind: 'ketchup', r: 2 + this.r() * 3 });
						this.events.push({ t: 'tackle' });
					} else f.stun = 1.4;
					b.life = 0;
					break;
				}
				const head = where === 'head' && b.kind !== 'thrown';
				const sp = Math.hypot(b.vx, b.vy) || 1;
				// a swing-thrown gun knocks harder the faster it flies
				const hard = b.kind === 'thrown' ? Math.min(1.4, Math.max(0.35, sp / 900)) : 1;
				let kx = (b.vx / sp) * (b.kind === 'thrown' ? 360 * hard : Math.min(260, b.dmg * 3));
				let ky = -200;
				if (b.kind === 'thrown') {
					f.stun = (b.mine && this.skills.has('quickthrow') ? 1.4 : 0.9) * Math.min(1.2, hard);
					f.vx += kx;
					f.vy = -300 * hard;
				}
				if (b.perk && b.mine) [kx, ky] = this.#perkHit(b, f, kx, ky);
				const tag = this.melee.flairOf(b);
				if (tag && !f.player) this.#flair = tag;
				const byYou = b.mine || (b.ff && !f.player);
				this.#damage(f, b.ff && f.player ? b.dmg * 0.25 : b.dmg, head, byYou ? this.player : (this.enemies.find((e) => e.uid === b.from) ?? null), kx, ky);
				if (b.perk && b.mine) this.#perkAfter(b, f, head);
				for (let i = 0; i < 4; i++) this.parts.push({ x: b.x, y: b.y, vx: (this.r() - 0.5) * 300, vy: (this.r() - 0.5) * 300, life: 0.2, max: 0.2, kind: 'spark', r: 1.5 });
				if (b.pierce-- <= 0) {
					b.life = 0;
					break;
				}
			}
			// bodies on the floor jerk when shot (the bullet goes on)
			if (b.life > 0 && b.kind === 'bullet') {
				for (const c of this.corpses) {
					if (c === this.carry || b.hit.includes(-1 - c.f.uid)) continue;
					const i = ragHit(c.rag, x0, y0, b.x, b.y);
					if (i < 0) continue;
					b.hit.push(-1 - c.f.uid);
					const sp = Math.hypot(b.vx, b.vy) || 1;
					const k = Math.min(420, 120 + b.dmg * 5);
					const q = c.rag.p[i];
					pushRag(c.rag, q.x, q.y, 16 * c.f.scale, (b.vx / sp) * k, (b.vy / sp) * k - 60);
					c.still = false;
					for (let j = 0; j < 3; j++) this.parts.push({ x: q.x, y: q.y, vx: (b.vx / sp) * 120 + (this.r() - 0.5) * 160, vy: -this.r() * 160, life: 0.6, max: 0.6, kind: 'ketchup', r: 1.5 + this.r() * 2 });
				}
			}
			// Mojave .357: a bullet with a bounce left comes off walls, the floor and the ceiling
			if (b.life > 0 && b.bounce && b.kind === 'bullet') {
				const floor = b.y >= FLOOR && this.#onGroundAt(b.x);
				const roof = this.top >= 0 && b.y < CEIL;
				if (floor || roof || inSolid(b.x, b.y)) {
					b.bounce--;
					b.bounced = true;
					if (floor) {
						b.y = FLOOR - 1;
						b.vy = -Math.abs(b.vy);
					} else if (roof) {
						b.y = CEIL + 1;
						b.vy = Math.abs(b.vy);
					} else if (!inSolid(x0, b.y)) {
						b.x = x0;
						b.vx = -b.vx;
					} else {
						b.y = y0;
						b.vy = -b.vy;
					}
					b.life += 0.4;
					for (let i = 0; i < 6; i++) this.parts.push({ x: b.x, y: b.y, vx: (this.r() - 0.5) * 260, vy: (this.r() - 0.5) * 260, life: 0.3, max: 0.3, kind: 'spark', r: 1.6 });
					this.events.push({ t: 'perk', fx: 'bounce' });
					continue;
				}
			}
			// walls, the floor
			if (b.life > 0 && (inSolid(b.x, b.y) || (b.y >= FLOOR && this.#onGroundAt(b.x)))) {
				// your bullets, knives and thrown guns chew through a barricade (rockets blow up as usual)
				if (b.mine && b.kind !== 'rocket')
					for (const bl of this.blocks)
						if (bl.kind === 'barricade' && !bl.gone && b.x > bl.x && b.x < bl.x + bl.w && b.y > bl.y && b.y < bl.y + bl.h) {
							this.#hitBarricade(bl, b.kind === 'thrown' ? 30 : b.dmg, b.x, b.y);
							break;
						}
				if (b.kind === 'rocket') this.#rocketBoom(b, b.x - Math.sign(b.vx) * 6, Math.min(b.y, FLOOR - 4));
				else if (b.perk === 'burger') {
					if (this.r() < BURGER_KEEP.floor) this.#burgerDrop(b.x - Math.sign(b.vx) * 4, b.y - 4);
				} else if (b.kind === 'bullet') for (let i = 0; i < 3; i++) this.parts.push({ x: b.x, y: b.y, vx: (this.r() - 0.5) * 200, vy: -this.r() * 200, life: 0.25, max: 0.25, kind: 'spark', r: 1.5 });
				if (b.kind === 'thrown') {
					b.x = x0;
					b.y = Math.min(y0, FLOOR - 8);
				}
				// a knife sticks where it hit
				if (b.kind === 'knife') this.#dropKnife(b.x - (b.vx / (Math.hypot(b.vx, b.vy) || 1)) * 4, Math.min(b.y, FLOOR - 2), true, Math.atan2(b.vy, b.vx));
				b.life = 0;
			}
			if (b.life <= 0 && b.kind === 'thrown' && b.gun) {
				const usable = b.gun.ammo > 0 || gunOf(b.gun.id).kind === 'melee';
				this.pickups.push({ uid: this.uid++, x: Math.max(20, Math.min(this.w - 20, b.x)), y: Math.min(b.y, FLOOR - 8), vx: -b.vx * 0.15, vy: -200, gun: b.gun, heal: usable ? 0 : -1, life: usable ? 30 : 1.2, spin: b.spin ?? 10, onGround: false });
			}
			if (b.x < -200 || b.x > this.w + 200 || b.y < this.top - 300 || b.y > H + 200) b.life = 0;
		}
		this.bullets = this.bullets.filter((b) => b.life > 0);

		// pickups fall onto the ground, platforms and blocks
		const p = this.player;
		for (const k of this.pickups) {
			k.life -= dt;
			if (!k.onGround) {
				const py = k.y;
				k.vy += GRAV * dt;
				k.x += k.vx * dt;
				k.y += k.vy * dt;
				k.spin *= 0.99;
				let land = Infinity;
				if (this.#onGroundAt(k.x) && py <= FLOOR - 6 && k.y >= FLOOR - 6) land = FLOOR - 6;
				for (const pl of this.plats) if (py <= pl.y - 6 && k.y >= pl.y - 6 && k.x > pl.x && k.x < pl.x + pl.w) land = Math.min(land, pl.y - 6);
				for (const s of sol) if (py <= s.y - 6 && k.y >= s.y - 6 && k.x > s.x && k.x < s.x + s.w) land = Math.min(land, s.y - 6);
				if (land < Infinity) {
					k.y = land;
					k.onGround = true;
				}
				if (inSolid(k.x, k.y)) {
					k.x -= k.vx * dt * 1.5;
					k.vx = -k.vx * 0.4;
				}
				if (k.y > H + 100) k.life = 0;
			}
			if (k.knife && p.hp > 0 && this.knives < this.knivesMax && Math.abs(k.x - p.x) < 26 && k.y > p.y - BODY.top - 14 && k.y < p.y + 12) {
				this.knives++;
				k.life = 0;
				this.events.push({ t: 'pickup', id: null });
				this.popups.push({ x: p.x, y: p.y - 110, text: `KNIFE ${this.knives}/${this.knivesMax}`, t: 0, tone: 'gun' });
				continue;
			}
			if (k.cash && p.hp > 0) {
				const dx = p.x - k.x;
				const dy = p.y - 30 - k.y;
				const d = Math.hypot(dx, dy);
				if (d < 34) {
					this.cash += k.cash;
					k.life = 0;
					this.events.push({ t: 'cash', n: k.cash });
					this.popups.push({ x: p.x, y: p.y - 110, text: `+$${k.cash}`, t: 0, tone: 'cash' });
					continue;
				}
				// a magnet: bills close by slide over to you
				if (d < CASH_PULL && k.onGround && Math.abs(dy) < 60) k.x += (dx / d) * 280 * dt;
			}
			// a holk: Holk Haze
			if (k.haze && p.hp > 0 && Math.hypot(k.x - p.x, k.y - (p.y - 20)) < 40) {
				this.hazeT = HAZE.t;
				this.popups.push({ x: 0, y: 0, text: 'HOLK HAZE!', t: 0, tone: 'madness', screen: true });
				this.events.push({ t: 'pickup', id: null });
				k.life = 0;
				continue;
			}
			// Munchies burgers: eaten even at full health, the reach grows with you
			if (k.munch && p.hp > 0 && Math.hypot(k.x - p.x, k.y - (p.y - 30 * p.scale)) < 42 * p.scale) {
				this.munchAte++;
				p.hp = Math.min(p.maxHp, p.hp + k.heal);
				this.popups.push({ x: p.x, y: p.y - 110 * p.scale, text: this.munchAte % 5 === 0 ? `NOM ×${this.munchAte}!` : 'NOM!', t: 0, tone: 'heal' });
				this.events.push({ t: 'sfx', k: 'munchies-tugga', or: { t: 'pickup', id: null } });
				k.life = 0;
				continue;
			}
			if (k.heal > 0 && p.hp > 0 && Math.hypot(k.x - p.x, k.y - (p.y - 20)) < 40 && p.hp < p.maxHp) {
				const heal = k.heal * (this.skills.has('burger') ? 2 : 1);
				p.hp = Math.min(p.maxHp, p.hp + heal);
				this.popups.push({ x: p.x, y: p.y - 110, text: `+${heal} HP`, t: 0, tone: 'heal' });
				this.events.push({ t: 'pickup', id: null });
				k.life = 0;
			}
		}
		this.pickups = this.pickups.filter((k) => k.life > 0);
		if (this.pickups.length > 30) {
			const loose = this.pickups.filter((k) => k.life < 1e8);
			if (loose.length > 16) this.pickups = this.pickups.filter((k) => k.life > 1e8 || loose.indexOf(k) >= loose.length - 16);
		}

		// ragdolls
		const ragWorld = { floor: FLOOR, onGround: (x: number) => this.#onGroundAt(x), plats: this.plats, solids: sol, gravity: GRAV };
		if (this.carry && (this.player.hp <= 0 || !this.corpses.includes(this.carry))) this.carry = null;
		for (const c of this.corpses) {
			c.t += dt;
			if (c === this.carry) {
				const hd = this.#hand(this.player);
				c.rag.pin = { i: this.#carryPt, x: hd.x, y: hd.y };
				this.carryT += dt;
				c.still = false;
				c.t = 0;
			}
			if (c.still) continue;
			const moving = stepRag(c.rag, dt, ragWorld);
			Object.assign(c, ragCenter(c.rag));
			if (c.fly) this.#bowl(c, dt);
			if (c !== this.carry && (!moving || c.y > H + 200)) c.still = true;
		}

		// particles
		for (const q of this.parts) {
			q.life -= q.kind === 'flash' ? pdt : dt;
			if (q.kind === 'smoke' || q.kind === 'boom') {
				q.vx *= 0.92;
				q.vy = q.vy * 0.92 - 40 * dt;
				q.r += dt * 14;
			} else if (q.kind === 'flame') {
				q.vx *= 0.95;
				q.vy -= 90 * dt;
				q.r = Math.max(0.6, q.r - dt * 6);
			} else if (q.kind !== 'flash') q.vy += GRAV * (q.kind === 'spark' ? 0.4 : q.kind === 'glitter' ? 0.22 : 0.8) * dt;
			const py = q.y;
			q.x += q.vx * dt;
			q.y += q.vy * dt;
			if ((q.kind === 'ketchup' || q.kind === 'debris') && q.vy > 0) {
				let land = q.y >= FLOOR && this.#onGroundAt(q.x) ? FLOOR : 0;
				if (!land) for (const pl of this.plats) if (py <= pl.y && q.y >= pl.y && q.x > pl.x && q.x < pl.x + pl.w) land = pl.y;
				if (land) {
					if (q.kind === 'ketchup') {
						this.splats.push({ x: q.x, y: land, r: q.r * (1.6 + this.r()), a: 0.85 });
						q.life = 0;
					} else {
						q.y = land;
						q.vy = -q.vy * 0.25;
						q.vx *= 0.5;
					}
				}
			}
			if (q.kind === 'shell' && q.y >= FLOOR - 2 && this.#onGroundAt(q.x)) {
				q.y = FLOOR - 2;
				q.vy = -q.vy * 0.3;
				q.vx *= 0.6;
			}
		}
		this.parts = this.parts.filter((q) => q.life > 0);
		if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
		if (this.splats.length > 160) this.splats.splice(0, this.splats.length - 160);
		for (const u of this.popups) u.t += pdt;
		for (const bo of this.bolts) bo.life -= pdt;
		if (this.bolts.length) this.bolts = this.bolts.filter((bo) => bo.life > 0);
		this.popups = this.popups.filter((u) => u.t < (u.tone === 'wave' || u.tone === 'madness' ? 2.2 : 1.3));
		this.shake = Math.max(0, this.shake - pdt * 40);
	}
}
