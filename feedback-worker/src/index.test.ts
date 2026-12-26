/**
 * The Worker's request handling, end to end, with real Request objects and a stand-in for the D1
 * binding. Nothing is deployed or contacted: the handler runs in the test process.
 */
import { describe, expect, it } from 'vitest';
import worker from './index';
import { HONEYPOT, MAX_BODY } from './validate';

type Env = Parameters<typeof worker.fetch>[1];

/** A D1 stand-in that records each statement run. */
function fakeEnv() {
  const runs: Array<{ sql: string; values: unknown[] }> = [];
  const env: Env = {
    DB: {
      prepare: (sql) => ({
        bind: (...values) => ({
          run: async () => {
            runs.push({ sql, values });
            return {};
          },
        }),
      }),
    },
  };
  return { env, runs };
}

const ORIGIN = 'http://localhost:5173';
const URL_ = 'https://feedback.test/';

function post(body: BodyInit | null, headers: Record<string, string> = {}, init: RequestInit = {}) {
  return new Request(URL_, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers }, body, ...init });
}

async function send(request: Request) {
  const { env, runs } = fakeEnv();
  const response = await worker.fetch(request, env);
  return { response, runs, body: (await response.text()) || null };
}

describe('the feedback Worker', () => {
  it('stores the message and page with a timestamp, and nothing else', async () => {
    const { response, runs, body } = await send(post(JSON.stringify({ message: ' Hi ', page: '#s=d1', email: 'a@b.c' })));
    expect(response.status).toBe(200);
    expect(JSON.parse(body!)).toEqual({ ok: true });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.sql).toBe('INSERT INTO feedback (created_at, message, page) VALUES (?, ?, ?)');
    const [createdAt, message, page] = runs[0]!.values;
    expect(new Date(String(createdAt)).toISOString()).toBe(createdAt);
    expect([message, page]).toEqual(['Hi', '#s=d1']);
  });

  it('answers a filled honeypot as if stored, and stores nothing', async () => {
    const { response, runs } = await send(post(JSON.stringify({ message: 'Buy now', [HONEYPOT]: 'http://spam.example' })));
    expect(response.status).toBe(200);
    expect(runs).toEqual([]);
  });

  it('refuses another origin before anything else', async () => {
    const { response, runs } = await send(post(JSON.stringify({ message: 'Hi' }), { Origin: 'https://evil.example' }));
    expect(response.status).toBe(403);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(runs).toEqual([]);
  });

  it('answers the CORS preflight', async () => {
    const { response } = await send(new Request(URL_, { method: 'OPTIONS', headers: { Origin: ORIGIN } }));
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    expect(response.headers.get('Vary')).toBe('Origin');
  });

  it('allows only POST', async () => {
    const { response } = await send(new Request(URL_, { method: 'GET', headers: { Origin: ORIGIN } }));
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('POST, OPTIONS');
  });

  it('rejects a bad body with CORS headers, so the page can read the error', async () => {
    const { response, runs } = await send(post('not json'));
    expect(response.status).toBe(400);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(runs).toEqual([]);
  });

  it('refuses a declared oversize body', async () => {
    const { response, runs } = await send(post('{}', { 'Content-Length': String(MAX_BODY + 1) }));
    expect(response.status).toBe(413);
    expect(runs).toEqual([]);
  });

  it('refuses an oversize body sent without a Content-Length, without reading all of it', async () => {
    // 100 kB in 1 kB chunks, streamed (chunked), so no size is declared up front.
    let pulls = 0;
    const long = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulls++ < 100) controller.enqueue(new Uint8Array(1000).fill(32));
        else controller.close();
      },
    });
    const request = post(long, {}, { duplex: 'half' } as RequestInit);
    expect(request.headers.get('Content-Length')).toBeNull();
    const { response, runs } = await send(request);
    expect(response.status).toBe(413);
    expect(pulls).toBeLessThanOrEqual(MAX_BODY / 1000 + 2);
    expect(runs).toEqual([]);
  });
});
