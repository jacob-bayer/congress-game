/**
 * Anonymous feedback for the game. POST a JSON body `{ message, page? }`; it is stored in D1 with
 * a timestamp. Nothing else is kept: no IP address, user agent, cookies or other headers.
 */
import { isAllowedOrigin, MAX_BODY, parseSubmission, readBody, TOO_LARGE } from './validate';

/** The part of the D1 binding this Worker uses (keeps the game's typecheck free of Workers types). */
interface D1 {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
}

interface Env {
  DB: D1;
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(status: number, body: object, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    if (!isAllowedOrigin(origin)) return json(403, { error: 'Origin not allowed.' });
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json(405, { error: 'Use POST.' }, { ...cors, Allow: 'POST, OPTIONS' });

    // Refuse a declared oversize body unread; readBody stops at the cap when the size isn't declared.
    const declared = Number(request.headers.get('Content-Length') ?? 0);
    if (declared > MAX_BODY) return json(413, { error: TOO_LARGE }, cors);
    const raw = await readBody(request.body);
    if (raw === null) return json(413, { error: TOO_LARGE }, cors);

    const result = parseSubmission(raw);
    if (result.kind === 'reject') return json(result.status, { error: result.error }, cors);
    if (result.kind === 'store') {
      await env.DB.prepare('INSERT INTO feedback (created_at, message, page) VALUES (?, ?, ?)')
        .bind(new Date().toISOString(), result.message, result.page)
        .run();
    }
    return json(200, { ok: true }, cors);
  },
};
