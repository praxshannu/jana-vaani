import crypto from "node:crypto";
import type { HistoryMessage, Language } from "./types.ts";

interface CallSession {
  language: Language;
  history: HistoryMessage[];
  expiresAt: number;
}

interface StoredAudio {
  buffer: Buffer;
  mimeType: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 15 * 60 * 1000;
const AUDIO_TTL_MS = 2 * 60 * 1000;
const MAX_SESSION_HISTORY = 6;

const callSessions = new Map<string, CallSession>();
const audioClips = new Map<string, StoredAudio>();

function pruneExpired(): void {
  const now = Date.now();
  for (const [id, session] of callSessions) {
    if (session.expiresAt <= now) callSessions.delete(id);
  }
  for (const [id, clip] of audioClips) {
    if (clip.expiresAt <= now) audioClips.delete(id);
  }
}

export function getOrCreateCallSession(
  callSid: string,
  defaultLanguage: Language = "te",
): CallSession {
  pruneExpired();
  const existing = callSessions.get(callSid);
  if (existing) {
    existing.expiresAt = Date.now() + SESSION_TTL_MS;
    return existing;
  }
  const fresh: CallSession = {
    language: defaultLanguage,
    history: [],
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  callSessions.set(callSid, fresh);
  return fresh;
}

export function setCallLanguage(callSid: string, language: Language): CallSession {
  const session = getOrCreateCallSession(callSid, language);
  session.language = language;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

export function appendCallTurn(
  callSid: string,
  userText: string,
  assistantText: string,
): void {
  const session = getOrCreateCallSession(callSid);
  session.history = [
    ...session.history,
    { role: "user" as const, text: userText },
    { role: "assistant" as const, text: assistantText },
  ].slice(-MAX_SESSION_HISTORY);
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

export function storePhoneAudio(
  base64Audio: string,
  mimeType = "audio/mpeg",
): string {
  pruneExpired();
  const id = crypto.randomBytes(12).toString("hex");
  audioClips.set(id, {
    buffer: Buffer.from(base64Audio, "base64"),
    mimeType,
    expiresAt: Date.now() + AUDIO_TTL_MS,
  });
  return id;
}

export function getPhoneAudio(id: string): { buffer: Buffer; mimeType: string } | null {
  pruneExpired();
  const clip = audioClips.get(id);
  if (!clip) return null;
  return { buffer: clip.buffer, mimeType: clip.mimeType };
}
