/**
 * The DMZ helper chat on /dmz (2026-12-04): what is saved on this device and how answers come back.
 * Saved under DMZ_AI_KEY as { v: 1, code?, msgs: [{ role, content }] } (unknown fields kept). The squad code
 * comes from the squad link this device already joined (mw4-camo-grind:squad); `code` here is only used when
 * there is none. The questions go to the sync Worker (POST /v1/<code>/ask), which only answers squad codes.
 */
import { isSyncCode } from './sync-codec.ts';
import { squadCodeFromText } from './squad-codec.ts';

export const DMZ_AI_KEY = 'mw4-camo-grind:dmz-ai';
export const SQUAD_KEY = 'mw4-camo-grind:squad';
/** chat lines kept on the device */
export const MSG_MAX = 30;
const MSG_CHARS = 4000;

export type Role = 'user' | 'assistant';
export interface Msg {
	role: Role;
	content: string;
}
export interface AiState {
	v: 1;
	code?: string;
	msgs: Msg[];
	more?: Record<string, unknown>;
}

export const emptyAi = (): AiState => ({ v: 1, msgs: [] });

export function parseAi(raw: string | null): AiState {
	let j: unknown;
	try {
		j = JSON.parse(raw ?? 'null');
	} catch {
		return emptyAi();
	}
	if (typeof j !== 'object' || j === null || Array.isArray(j)) return emptyAi();
	const { v: _v, code, msgs, ...more } = j as Record<string, unknown>;
	const out: AiState = { v: 1, msgs: [] };
	if (typeof code === 'string' && isSyncCode(code)) out.code = code;
	if (Array.isArray(msgs))
		for (const m of msgs.slice(-MSG_MAX)) {
			const role = (m as Msg)?.role;
			const content = (m as Msg)?.content;
			if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) out.msgs.push({ role, content: content.slice(0, MSG_CHARS) });
		}
	if (Object.keys(more).length) out.more = more;
	return out;
}

export function serializeAi(s: AiState): string {
	return JSON.stringify({ ...s.more, v: 1, ...(s.code ? { code: s.code } : {}), msgs: s.msgs.slice(-MSG_MAX) });
}

export function addMsg(s: AiState, role: Role, content: string): AiState {
	return { ...s, msgs: [...s.msgs, { role, content: content.slice(0, MSG_CHARS) }].slice(-MSG_MAX) };
}

/** the squad code from the squad this device joined, if any */
export function squadCodeOf(raw: string | null): string | null {
	try {
		const code = (JSON.parse(raw ?? 'null') as { code?: unknown } | null)?.code;
		return typeof code === 'string' && isSyncCode(code) ? code : null;
	} catch {
		return null;
	}
}

/** a pasted squad link or bare code → the code */
export const codeFromText = (text: string): string | null => squadCodeFromText(text);

/** the Worker's error codes → what the chat says */
export function errorText(error: string | 'offline'): string {
	switch (error) {
		case 'offline':
			return 'No connection right now. Check the internet and ask again.';
		case 'no-squad':
			return 'That squad code is not known. Paste the squad link from the tracker’s Squad tab again.';
		case 'quota':
			return 'The squad has used today’s questions. New ones tomorrow.';
		case 'ai-quota':
			return 'The free AI allowance is used up for today. Try again tomorrow.';
		case 'slow-down':
			return 'One moment, then ask again.';
		case 'too-big':
			return 'That question is too long. Try a shorter one.';
		default:
			return 'The helper could not answer that time. Ask again in a moment.';
	}
}

/** answers come as plain text: drop markdown stars and hashes the model sometimes adds */
export function cleanAnswer(text: string): string {
	return text
		.replace(/\*\*(.+?)\*\*/g, '$1')
		.replace(/^#+\s*/gm, '')
		.replace(/^\s*[*•]\s+/gm, '• ')
		.trim();
}
