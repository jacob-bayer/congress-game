import { describe, expect, it } from 'vitest';
import { HONEYPOT, MAX_BODY, MAX_MESSAGE, MAX_PAGE, isAllowedOrigin, parseSubmission, readBody } from './validate';

const body = (fields: object) => JSON.stringify(fields);

describe('parseSubmission', () => {
  it('keeps a message and the page, trimmed', () => {
    expect(parseSubmission(body({ message: '  Hello  ', page: ' #s=d1 ' }))).toEqual({ kind: 'store', message: 'Hello', page: '#s=d1' });
  });

  it('treats page as optional', () => {
    expect(parseSubmission(body({ message: 'Hi' }))).toEqual({ kind: 'store', message: 'Hi', page: null });
    expect(parseSubmission(body({ message: 'Hi', page: '' }))).toEqual({ kind: 'store', message: 'Hi', page: null });
  });

  it('ignores any other field', () => {
    expect(parseSubmission(body({ message: 'Hi', email: 'a@b.c', name: 'X' }))).toEqual({ kind: 'store', message: 'Hi', page: null });
  });

  it.each([
    ['empty', { message: '' }],
    ['whitespace only', { message: ' \n\t ' }],
    ['missing', { page: '#x' }],
    ['not a string', { message: 42 }],
  ])('rejects a message that is %s', (_, fields) => {
    expect(parseSubmission(body(fields))).toMatchObject({ kind: 'reject', status: 400 });
  });

  it('accepts the maximum length and rejects one more', () => {
    expect(parseSubmission(body({ message: 'a'.repeat(MAX_MESSAGE) }))).toMatchObject({ kind: 'store' });
    expect(parseSubmission(body({ message: 'a'.repeat(MAX_MESSAGE + 1) }))).toMatchObject({ kind: 'reject', status: 413 });
  });

  it('caps the page length and rejects a non-string page', () => {
    const r = parseSubmission(body({ message: 'Hi', page: 'p'.repeat(MAX_PAGE + 50) }));
    expect(r.kind === 'store' && r.page?.length).toBe(MAX_PAGE);
    expect(parseSubmission(body({ message: 'Hi', page: { x: 1 } }))).toMatchObject({ kind: 'reject', status: 400 });
  });

  it('drops a submission with the honeypot filled, and stores one with it empty', () => {
    expect(parseSubmission(body({ message: 'Buy now', [HONEYPOT]: 'http://spam' }))).toEqual({ kind: 'drop' });
    expect(parseSubmission(body({ message: 'Hi', [HONEYPOT]: '' }))).toMatchObject({ kind: 'store' });
  });

  it.each(['not json', '[1,2]', 'null', '"text"'])('rejects a body that is not a JSON object: %s', (raw) => {
    expect(parseSubmission(raw)).toMatchObject({ kind: 'reject', status: 400 });
  });

  it('rejects an oversized body before parsing it', () => {
    expect(parseSubmission(' '.repeat(MAX_BODY + 1))).toMatchObject({ kind: 'reject', status: 413 });
  });
});

describe('isAllowedOrigin', () => {
  it.each([
    'https://jacobbayer.dev',
    'https://jacob-bayer.github.io',
    'http://localhost:5173',
    'http://localhost',
    'http://127.0.0.1:5190',
    'http://100.89.234.33:5173',
  ])('allows %s', (origin) => {
    expect(isAllowedOrigin(origin)).toBe(true);
  });

  it.each([
    null,
    undefined,
    '',
    'null',
    'http://jacob-bayer.github.io',
    'https://jacob-bayer.github.io.evil.example',
    'https://evil.github.io',
    'http://jacobbayer.dev',
    'https://jacobbayer.dev.evil.example',
    'https://localhost:5173',
    'http://localhost.evil.example',
    'http://100.89.234.34:5173',
  ])('refuses %s', (origin) => {
    expect(isAllowedOrigin(origin)).toBe(false);
  });
});

/** A body stream that yields `chunks`, one per read, then ends. Counts reads. */
function stream(chunks: Uint8Array[]) {
  const state = { pulls: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = chunks[state.pulls];
      state.pulls++;
      if (next) controller.enqueue(next);
      else controller.close();
    },
    cancel() {
      state.cancelled = true;
    },
  });
  return { body, state };
}

describe('readBody', () => {
  const bytes = (text: string) => new TextEncoder().encode(text);

  it('reads a body as text, joining characters split across chunks', async () => {
    const euro = bytes('€'); // 3 bytes
    const { body } = stream([bytes('{"message":"5 '), euro.slice(0, 1), euro.slice(1), bytes('"}')]);
    expect(await readBody(body)).toBe('{"message":"5 €"}');
  });

  it('reads no body as an empty string', async () => {
    expect(await readBody(null)).toBe('');
  });

  it('accepts a body of exactly the cap and refuses one byte more', async () => {
    expect(await readBody(stream([new Uint8Array(MAX_BODY).fill(32)]).body)).toHaveLength(MAX_BODY);
    expect(await readBody(stream([new Uint8Array(MAX_BODY + 1).fill(32)]).body)).toBeNull();
  });

  it('counts bytes, not characters', async () => {
    expect(await readBody(stream([bytes('€'.repeat(4))]).body, 11)).toBeNull();
    expect(await readBody(stream([bytes('€'.repeat(4))]).body, 12)).toBe('€€€€');
  });

  it('stops reading a long body at the cap and cancels it', async () => {
    // 100 kB in 1 kB chunks: reading stops after the 17th.
    const { body, state } = stream(Array.from({ length: 100 }, () => new Uint8Array(1000).fill(32)));
    expect(await readBody(body)).toBeNull();
    expect(state.pulls).toBeLessThanOrEqual(MAX_BODY / 1000 + 2);
    expect(state.cancelled).toBe(true);
  });
});
