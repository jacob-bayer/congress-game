/**
 * Vocabulary lint over every player-facing string in data/content/ (docs/politics/00-synthesis.md
 * §4.6; the word list is hill-insider §3, kept as `bannedWords` in politics-2026.json).
 * politics.test.ts already lints the politics file; this covers every content file, so option
 * titles and descriptions, section intros, notes and any file added later get the same rule.
 * Ids are linted too: they show in share links and can never be renamed, so a bad one is caught
 * before it ships. `$comment` fields are notes for editors, not copy.
 */
import { describe, expect, it } from 'vitest';
import { bannedWordsIn, contentStrings } from '../engine';
import { content } from './politics';
import { fs, repoRoot } from '../test-support/node';

const banned = content.bannedWords;
const CONTENT_DIR = new URL('data/content/', repoRoot);

/** The words §4.6 names (the partisan bill nicknames are checked separately); `bannedWords` must keep them all. */
const NAMED_IN_SYNTHESIS = ['entitlements', 'loopholes', 'tax relief', 'giveaway', 'slash', 'hostage', 'blocks', 'refuses', 'attacked', 'slammed'];

/**
 * Hits that are accepted on purpose, by path, each with a reason. None today. Add one only for a
 * quotation or a proper name that must stay as written; the test fails once the hit is gone.
 */
const KNOWN: Record<string, { words: string[]; why: string }> = {};

const files = fs
  .readdirSync(CONTENT_DIR, { recursive: true })
  .filter((f) => f.endsWith('.json'))
  .sort();
const strings = files.flatMap((f) => contentStrings(JSON.parse(fs.readFileSync(new URL(f, CONTENT_DIR), 'utf8')) as unknown, f));
const hits = strings.map((s) => ({ path: s.path, words: bannedWordsIn(s.text, banned) })).filter((h) => h.words.length > 0);

describe('UI copy lint: data/content/', () => {
  it('reads every content file', () => {
    expect(files).toEqual(expect.arrayContaining(['game-2026.json', 'politics-2026.json']));
    for (const path of ['game-2026.json.intro', 'game-2026.json.options[0].title', 'game-2026.json.options[0].description', 'politics-2026.json.copy.debriefTitle'])
      expect(strings.map((s) => s.path)).toContain(path);
  });

  it('has no banned word in any string', () => {
    expect(hits.filter((h) => !KNOWN[h.path]).map((h) => `${h.path}: ${h.words.map((w) => `"${w}"`).join(', ')}`)).toEqual([]);
  });

  it('lists only known hits that still occur', () => {
    for (const [path, known] of Object.entries(KNOWN)) expect(hits.find((h) => h.path === path)?.words, path).toEqual(known.words);
  });

  it('bans every word §4.6 names', () => {
    const list = banned.map((w) => w.toLowerCase());
    expect(NAMED_IN_SYNTHESIS.filter((w) => !list.includes(w))).toEqual([]);
  });
});
