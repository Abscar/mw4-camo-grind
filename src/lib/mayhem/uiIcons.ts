/**
 * The Madness menus' GPT-painted UI pieces (2026-12-02, ritningar/till-designer/31-ui-kit; the user: all design via GPT,
 * "knappar, dittan, dattan, alla små grejerna också"): small riveted metal icons used instead of emoji / text glyphs,
 * and the frames the CSS stretches round panels and cards (madness-ui.css / MayhemPage's styles use the frames).
 */
import left from '../assets/mayhem/ui/ico-left.webp';
import right from '../assets/mayhem/ui/ico-right.webp';
import back from '../assets/mayhem/ui/ico-back.webp';
import close from '../assets/mayhem/ui/ico-close.webp';
import lock from '../assets/mayhem/ui/ico-lock.webp';
import star from '../assets/mayhem/ui/ico-star.webp';
import skull from '../assets/mayhem/ui/ico-skull.webp';
import heart from '../assets/mayhem/ui/ico-heart.webp';
import crown from '../assets/mayhem/ui/ico-crown.webp';
import watch from '../assets/mayhem/ui/ico-watch.webp';
import cash from '../assets/mayhem/ui/ico-cash.webp';
import burger from '../assets/mayhem/ui/ico-burger.webp';
import panel from '../assets/mayhem/ui/ui-panel.webp';
import card from '../assets/mayhem/ui/ui-card.webp';
import cardOn from '../assets/mayhem/ui/ui-card-on.webp';

// the rest of the menu emoji as painted icons (2026-12-03, ritningar/till-designer/41-prylar-vapen/ikoner*.png)
import knife from '../assets/mayhem/ui/ico-knife.webp';
import megaphone from '../assets/mayhem/ui/ico-megaphone.webp';
import bomb from '../assets/mayhem/ui/ico-bomb.webp';
import mushroom from '../assets/mayhem/ui/ico-mushroom.webp';
import skewer from '../assets/mayhem/ui/ico-skewer.webp';
import flashlight from '../assets/mayhem/ui/ico-flashlight.webp';
import sound from '../assets/mayhem/ui/ico-sound.webp';
import mute from '../assets/mayhem/ui/ico-mute.webp';
import fullscreen from '../assets/mayhem/ui/ico-fullscreen.webp';
import gear from '../assets/mayhem/ui/ico-gear.webp';
import flag from '../assets/mayhem/ui/ico-flag.webp';
import map from '../assets/mayhem/ui/ico-map.webp';
import barber from '../assets/mayhem/ui/ico-barber.webp';
import swords from '../assets/mayhem/ui/ico-swords.webp';
import car from '../assets/mayhem/ui/ico-car.webp';
import wrench from '../assets/mayhem/ui/ico-wrench.webp';
import check from '../assets/mayhem/ui/ico-check.webp';
import zombie from '../assets/mayhem/ui/ico-zombie.webp';
import bolt from '../assets/mayhem/ui/ico-bolt.webp';
import run from '../assets/mayhem/ui/ico-run.webp';
import glove from '../assets/mayhem/ui/ico-glove.webp';
import slot from '../assets/mayhem/ui/ico-slot.webp';
import save from '../assets/mayhem/ui/ico-save.webp';
import trophy from '../assets/mayhem/ui/ico-trophy.webp';
import boom from '../assets/mayhem/ui/ico-boom.webp';
import moon from '../assets/mayhem/ui/ico-moon.webp';
import fire from '../assets/mayhem/ui/ico-fire.webp';
import printer from '../assets/mayhem/ui/ico-printer.webp';
import play from '../assets/mayhem/ui/ico-play.webp';
import pause from '../assets/mayhem/ui/ico-pause.webp';
import target from '../assets/mayhem/ui/ico-target.webp';
import grad from '../assets/mayhem/ui/ico-grad.webp';
import pickaxe from '../assets/mayhem/ui/ico-pickaxe.webp';

export const ICON = {
	left, right, back, close, lock, star, skull, heart, crown, watch, cash, burger,
	knife, megaphone, bomb, mushroom, skewer, flashlight, sound, mute, fullscreen, gear, flag, map,
	barber, swords, car, wrench, check, zombie, bolt, run, glove, slot, save, trophy,
	boom, moon, fire, printer, play, pause, target, grad, pickaxe
} as const;
export type IconId = keyof typeof ICON;
export const FRAME = { panel, card, cardOn } as const;

/**
 * Omgång 2 (2026-12-02, ritningar/till-designer/36-omgang2): pieces that may not be painted yet (station icons
 * `ico-<room>`, tabs `ui-tab` / `ui-tab-on`, item cards `ui-item` / `ui-item-on`, `ui-tag`, the armory's rack wall
 * `armory-rack`, the barbershop's stage `barber-stage`). `uiPic(name)` is the picture's url once it's in the folder,
 * else undefined, and the menus keep their current look (emoji / CSS) until it arrives.
 */
let UI_FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob)
	UI_FILES = import.meta.glob('../assets/mayhem/ui/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* none */
}
const UI_URLS = new Map<string, string>(Object.entries(UI_FILES).map(([p, u]) => [p.replace(/^.*\/(.+)\.webp$/, '$1'), u]));
export function uiPic(name: string): string | undefined {
	return UI_URLS.get(name);
}
