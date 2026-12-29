/**
 * Normalize localized digits (Telugu ౦-౯, Devanagari ०-९) to ASCII digits 0-9.
 */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[\u0C66-\u0C6F]/g, (ch) =>
      String(ch.charCodeAt(0) - 0x0c66),
    )
    .replace(/[\u0966-\u096F]/g, (ch) =>
      String(ch.charCodeAt(0) - 0x0966),
    );
}

/**
 * Extract all numeric tokens from text, stripping commas inside grouped numbers.
 * e.g. "5,00,000 rupees spent 3,20,000; 2025-26; Rs 5.5" -> ["500000", "320000", "2025", "26", "5.5"]
 */
export function extractNumbers(text: string): string[] {
  const normalized = normalizeDigits(text);
  const matches = normalized.match(/\d[\d,]*(?:\.\d+)?/g);
  if (!matches) return [];

  return matches
    .map((raw) => raw.replace(/,/g, ""))
    .filter((n) => n.length > 0)
    .map((n) => {
      // Strip trailing stray dots if any and normalize leading zeros on integers
      const cleaned = n.replace(/\.$/, "");
      if (cleaned.includes(".")) {
        const [i, d] = cleaned.split(".");
        const normInt = i.replace(/^0+(?=\d)/, "");
        return `${normInt}.${d}`;
      }
      return cleaned.replace(/^0+(?=\d)/, "");
    });
}

export interface NumericVerificationResult {
  valid: boolean;
  unsupported: string[];
  found: string[];
}

/**
 * Verify that every number appearing in `candidateText` exists in `evidenceText`.
 */
export function verifyNumbersAgainstEvidence(
  candidateText: string,
  evidenceText: string,
): NumericVerificationResult {
  const allowed = new Set(extractNumbers(evidenceText));
  const found = extractNumbers(candidateText);
  const unsupported = [...new Set(found.filter((num) => !allowed.has(num)))];

  return {
    valid: unsupported.length === 0,
    unsupported,
    found,
  };
}
