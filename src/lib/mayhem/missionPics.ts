/**
 * The mission select's painted pictures (2026-12-02, the user: "olika chapters i början när man klickar med lite bilder
 * som liknar kapitlerna … en liten minibild på mappen på alla missions så man ser vilken bana det är"). GPT-painted,
 * orders in ritningar/till-designer/27-kapitelval (private).
 *  - `assets/mayhem/missions/ch-<card>.webp` = a chapter card's cover (tall 2:3): ch-1, ch-2, ch-3, ch-speed, ch-home,
 *    ch-bonus, ch-boot.
 *  - `assets/mayhem/missions/<levelId>.webp` = a level's small picture (3:2, 480 × 320; cut from 2×2 GPT sheets with
 *    .claude/testing/hq-art/slice4.mjs).
 * A missing file just means the card shows its plain colour instead.
 */
import { STORY_ON } from './story.ts';

let FILES: Record<string, string> = {};
try {
	// (Vite fills this in; plain Node — the tests — has no import.meta.glob and gets no pictures)
	FILES = import.meta.glob('../assets/mayhem/missions/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
} catch {
	/* no pictures */
}
const URLS = new Map<string, string>(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/(.+)\.webp$/, '$1'), url]));

/** the chapter cards on the first screen, in order */
/** 'smyg' / 'climb' = the stealth and climbing test rooms, only while the story is put away */
export type ChapterCard = 1 | 2 | 3 | 'speed' | 'home' | 'bonus' | 'boot' | 'smyg' | 'climb';
// the story chapters + their secret levels are put away while STORY_ON is false (story.ts)
export const CHAPTER_CARDS: ChapterCard[] = STORY_ON ? ['boot', 1, 2, 3, 'speed', 'bonus', 'home'] : ['boot', 'speed', 'smyg', 'climb', 'home'];

export const coverPic = (c: ChapterCard): string | null => URLS.get(`ch-${c}`) ?? null;
export const levelPic = (id: string): string | null => URLS.get(id) ?? null;
