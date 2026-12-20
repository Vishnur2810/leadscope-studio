const LEGAL_SUFFIX_REGEX =
  /\b(incorporated|inc|llc|llp|ltd|limited|pvt|private|corp|corporation|co|company|gmbh|plc|sa|sarl|pty)\b\.?/gi;

/**
 * Normalizes a business name for duplicate matching:
 * lowercase, removes punctuation and common legal suffixes, collapses whitespace.
 */
export function normalizeBusinessName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[&]/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(LEGAL_SUFFIX_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts a normalized root domain from a URL:
 * removes protocol, leading www., port, path, query string, and hash.
 */
export function normalizeDomain(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    return host || null;
  } catch {
    return null;
  }
}
