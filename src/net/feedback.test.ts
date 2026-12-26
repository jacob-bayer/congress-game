/**
 * The feedback sender (src/net/feedback.ts) and its contract with the Worker (feedback-worker/src).
 * fetch is stubbed: these tests never reach the network or the live endpoint.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import shippedIds from '../../data/content/shipped-ids.json';
import { HONEYPOT, MAX_BODY, MAX_MESSAGE, parseSubmission } from '../../feedback-worker/src/validate';
import { fs, repoRoot } from '../test-support/node';
import type { FeedbackSubmission } from '../ui/feedback';
import { FEEDBACK_ENDPOINT, feedbackSender } from './feedback';

const ENDPOINT = 'https://feedback.test/';
const submission: FeedbackSubmission = { message: 'The tax section is hard to read.', page: '#s=d1.r3&v=law' };

/** Stubs fetch with one answer and returns the mock, so a test can read what was sent. */
function stubFetch(answer: () => Promise<Response>) {
  const fetchMock = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => answer());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('feedbackSender', () => {
  it('returns no sender for an empty endpoint, so the page shows no Feedback button', () => {
    expect(feedbackSender('')).toBeUndefined();
  });

  it('POSTs the submission as JSON, with no credentials and no referrer', async () => {
    const fetchMock = stubFetch(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await expect(feedbackSender(ENDPOINT)!(submission)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(ENDPOINT);
    expect(init).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  });

  it('sends exactly the fields it is given (the honeypot only when filled)', async () => {
    const fetchMock = stubFetch(async () => new Response(null, { status: 200 }));
    const send = feedbackSender(ENDPOINT)!;
    await send(submission);
    await send({ ...submission, [HONEYPOT]: 'http://spam.example' });
    const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)) as Record<string, unknown>);
    expect(Object.keys(bodies[0]!).sort()).toEqual(['message', 'page']);
    expect(bodies[1]![HONEYPOT]).toBe('http://spam.example');
  });

  it.each([400, 403, 413, 500])('rejects when the Worker answers %i', async (status) => {
    stubFetch(async () => new Response(JSON.stringify({ error: 'x' }), { status }));
    await expect(feedbackSender(ENDPOINT)!(submission)).rejects.toThrow(`HTTP ${status}`);
  });

  it('rejects when the request fails', async () => {
    stubFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(feedbackSender(ENDPOINT)!(submission)).rejects.toThrow('Failed to fetch');
  });

  it('uses the configured endpoint by default', async () => {
    const fetchMock = stubFetch(async () => new Response(null, { status: 200 }));
    await feedbackSender()!(submission);
    expect(fetchMock.mock.calls[0]![0]).toBe(FEEDBACK_ENDPOINT);
  });
});

describe('the default endpoint', () => {
  it.skipIf(import.meta.env.VITE_FEEDBACK_URL !== undefined)('is the deployed Worker, named as in cloudflare.config.ts', () => {
    const config = fs.readFileSync(new URL('feedback-worker/cloudflare.config.ts', repoRoot), 'utf8');
    const name = config.match(/\bname:\s*'([^']+)'/)?.[1];
    expect(name).toBeTruthy();
    expect(FEEDBACK_ENDPOINT).toMatch(new RegExp(`^https://${name}\\.[a-z0-9-]+\\.workers\\.dev$`));
  });
});

describe('the page and the Worker agree', () => {
  const uiSource = fs.readFileSync(new URL('src/ui/feedback.ts', repoRoot), 'utf8');

  it("the text box's limit is the Worker's message limit", () => {
    const limit = uiSource.match(/\bMAX_LENGTH\s*=\s*([\d_]+)/)?.[1];
    expect(limit, 'MAX_LENGTH in src/ui/feedback.ts').toBeDefined();
    expect(Number(limit!.replace(/_/g, ''))).toBe(MAX_MESSAGE);
  });

  it('the honeypot field is the one the Worker checks', () => {
    // Also checked by the compiler: HONEYPOT must be a key of the submission the UI builds.
    const field: keyof FeedbackSubmission = HONEYPOT;
    expect(uiSource).toContain(`name: '${field}'`);
  });

  it('the Worker stores what the sender sends', async () => {
    const fetchMock = stubFetch(async () => new Response(null, { status: 200 }));
    await feedbackSender(ENDPOINT)!(submission);
    expect(parseSubmission(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({ kind: 'store', message: submission.message, page: submission.page });
  });

  it("the longest message the page allows, in the costliest characters, fits the Worker's body cap", () => {
    // JSON writes a control character as \u00XX: 6 bytes for one character, the most any character costs.
    const page = `#s=${shippedIds.ids.join('.')}&v=law&veh=reconciliation`;
    const worst = { message: '\u0001'.repeat(MAX_MESSAGE), page, [HONEYPOT]: '' };
    const bytes = new TextEncoder().encode(JSON.stringify(worst)).byteLength;
    expect(bytes).toBeGreaterThan(6 * MAX_MESSAGE);
    expect(bytes).toBeLessThanOrEqual(MAX_BODY);
  });
});
