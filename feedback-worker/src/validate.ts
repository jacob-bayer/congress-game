/**
 * Request checks for the feedback Worker. Pure (no Workers APIs), so the game's Vitest suite tests
 * them directly (validate.test.ts).
 */

export const MAX_MESSAGE = 2000;
export const MAX_PAGE = 500;
/** Largest request body read, in characters. Generous next to the limits above. */
export const MAX_BODY = 16_000;
/** The hidden form field a person never fills in. A bot that fills every field gets a fake success. */
export const HONEYPOT = 'website';

/** The live site (jacobbayer.dev, where GitHub Pages redirects) and the GitHub Pages host, plus local dev servers on any port (localhost and the Tailscale dev box). */
const ALLOWED_ORIGINS = [/^https:\/\/jacobbayer\.dev$/, /^https:\/\/jacob-bayer\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1|100\.89\.234\.33)(:\d{1,5})?$/];

export function isAllowedOrigin(origin: string | null | undefined): origin is string {
  return !!origin && ALLOWED_ORIGINS.some((pattern) => pattern.test(origin));
}

export type Submission =
  | { kind: 'store'; message: string; page: string | null }
  /** The honeypot was filled: answer as if stored, store nothing. */
  | { kind: 'drop' }
  | { kind: 'reject'; status: 400 | 413; error: string };

/** Turns a raw request body into what to store, or why not. Only `message` and `page` are kept. */
export function parseSubmission(raw: string): Submission {
  if (raw.length > MAX_BODY) return { kind: 'reject', status: 413, error: 'Request too large.' };
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { kind: 'reject', status: 400, error: 'Expected JSON.' };
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { kind: 'reject', status: 400, error: 'Expected a JSON object.' };
  const fields = body as Record<string, unknown>;

  const trap = fields[HONEYPOT];
  if (trap !== undefined && trap !== null && trap !== '') return { kind: 'drop' };

  if (typeof fields.message !== 'string') return { kind: 'reject', status: 400, error: 'Missing message.' };
  const message = fields.message.trim();
  if (!message) return { kind: 'reject', status: 400, error: 'Message is empty.' };
  if (message.length > MAX_MESSAGE) return { kind: 'reject', status: 413, error: `Message is longer than ${MAX_MESSAGE} characters.` };

  let page: string | null = null;
  if (fields.page !== undefined && fields.page !== null) {
    if (typeof fields.page !== 'string') return { kind: 'reject', status: 400, error: 'page must be a string.' };
    page = fields.page.trim().slice(0, MAX_PAGE) || null;
  }
  return { kind: 'store', message, page };
}
