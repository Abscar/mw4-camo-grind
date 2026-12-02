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

export const ICON = { left, right, back, close, lock, star, skull, heart, crown, watch, cash, burger } as const;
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
