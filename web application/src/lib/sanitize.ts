import { MAX_QUESTION_CHARS } from "./constants.ts";

/**
 * Matches 12-digit Aadhaar numbers with optional spaces or hyphens
 * (e.g. 123456789012, 1234 5678 9012, 1234-5678-9012), avoiding longer digit runs.
 */
const AADHAAR_REGEX = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;

/**
 * Matches 4-6 digit OTP/PIN/passcode values when tied to OTP-related keywords
 * (English, Telugu, Hindi) so years (e.g. 2025) and rupee amounts (e.g. 500000) remain intact.
 */
const OTP_KEYWORD_BEFORE_REGEX =
  /((?:\botp\b|one[\s-]?time[\s-]?password|\bpasscode\b|\bpin\b|verification\s+code|ఓటీపీ|ओटीपी)(?:[\s:=is\-]*))(?<!\d)\d{4,6}(?!\d)/giu;

const OTP_KEYWORD_AFTER_REGEX =
  /(?<!\d)\d{4,6}(?!\d)((?:[\s\-]*(?:is\s+my\s+|is\s+|)\b(?:otp|pin|passcode)\b|[\s\-]*(?:ఓటీపీ|ओटीपी)))/giu;

export function redactSensitiveData(input: string): string {
  return input
    .replace(AADHAAR_REGEX, "[removed]")
    .replace(OTP_KEYWORD_BEFORE_REGEX, "$1[removed]")
    .replace(OTP_KEYWORD_AFTER_REGEX, "[removed]$1");
}

export function sanitizeQuestion(raw: string): string {
  const trimmed = raw.trim().slice(0, MAX_QUESTION_CHARS);
  return redactSensitiveData(trimmed);
}
