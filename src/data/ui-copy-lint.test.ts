/**
 * Vocabulary lint over every player-facing string in data/content/ (docs/politics/00-synthesis.md
 * §4.6; the word list is hill-insider §3, kept as `bannedWords` in politics-2026.json).
 * politics.test.ts already lints the politics file; this covers every content file, so option
 * titles and descriptions, section intros, notes and any file added later get the same rule.
 * Ids are linted too: they show in share links and can never be renamed, so a bad one is caught
 * before it ships. `$comment` fields are notes for editors, not copy.
 *
 * The same list runs over copy written in code: string and template literals in src/ui/**, src/main.ts
 * and the text of index.html.
 */
import { parseSync } from 'vite';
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

/** Names of a node's key or property: `class` in `{ class: … }`, `classList` in `el.classList`. */
const nameOf = (node: unknown): string | undefined => {
  const n = node as { type?: string; name?: unknown; value?: unknown } | null;
  if (n?.type === 'Identifier' && typeof n.name === 'string') return n.name;
  if (n?.type === 'Literal' && typeof n.value === 'string') return n.value;
  return undefined;
};
const SELECTOR_METHODS = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches']);

/**
 * The text of every string and template literal in a TypeScript file, except module paths, class
 * names (`class:`/`className` values, classList arguments) and selectors. A template's `${…}`
 * parts become "…", so code inside them is never read as copy.
 */
function stringLiterals(file: string, source: string): string[] {
  const { program, errors } = parseSync(file, source, { lang: 'ts' });
  if (errors.length) throw new Error(`${file}: ${errors[0]!.message}`);
  const texts: string[] = [];
  const notCopy = new Set<unknown>();
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    const n = node as Record<string, unknown>;
    const type = String(n.type);
    if (/^(Import|Export\w*)Declaration$|^ImportExpression$/.test(type)) notCopy.add(n.source);
    if (type === 'Property' && ['class', 'className'].includes(nameOf(n.key) ?? '')) notCopy.add(n.value);
    if (type === 'AssignmentExpression' && nameOf((n.left as Record<string, unknown>)?.property) === 'className') notCopy.add(n.right);
    if (type === 'CallExpression') {
      const callee = n.callee as Record<string, unknown>;
      const method = callee?.type === 'MemberExpression' ? nameOf(callee.property) : undefined;
      const onClassList = nameOf((callee?.object as Record<string, unknown>)?.property) === 'classList';
      if (onClassList || SELECTOR_METHODS.has(method ?? '')) for (const arg of n.arguments as unknown[]) notCopy.add(arg);
    }
    if (!notCopy.has(n)) {
      if (type === 'Literal' && typeof n.value === 'string') texts.push(n.value);
      if (type === 'TemplateLiteral') texts.push((n.quasis as Array<{ value: { cooked: string | null; raw: string } }>).map((q) => q.value.cooked ?? q.value.raw).join('…'));
    }
    for (const [key, value] of Object.entries(n)) if (key !== 'parent') walk(value);
  };
  walk(program);
  return texts;
}

/** The text a reader of index.html sees: text between tags and the title, description and label attributes. Scripts are skipped. */
function htmlText(html: string): string[] {
  const bare = html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  const text = [...bare.matchAll(/>([^<]+)</g)].map((m) => m[1]!.trim()).filter(Boolean);
  const attrs = [...bare.matchAll(/\b(?:content|title|alt|aria-label)="([^"]*)"/g)].map((m) => m[1]!);
  return [...text, ...attrs];
}

const codeFiles = [
  ...fs
    .readdirSync(new URL('src/ui/', repoRoot), { recursive: true })
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => `src/ui/${f}`),
  'src/main.ts',
].sort();
/** Copy is a literal with a space in it; that leaves out class names, ids, keys and paths. */
const codeCopy = codeFiles.flatMap((file) =>
  stringLiterals(file, fs.readFileSync(new URL(file, repoRoot), 'utf8'))
    .filter((text) => /\p{L}\s+\p{L}/u.test(text))
    .map((text) => ({ path: file, text })),
);
const htmlCopy = htmlText(fs.readFileSync(new URL('index.html', repoRoot), 'utf8')).map((text) => ({ path: 'index.html', text }));

describe('UI copy lint: copy written in code', () => {
  it('reads the copy in src/ui, src/main.ts and index.html', () => {
    expect(codeFiles.length).toBeGreaterThan(10);
    const texts = [...codeCopy, ...htmlCopy].map((c) => c.text);
    for (const sample of ['Send feedback', 'Sorry, the budget puzzle could not load.', 'Fix the Budget']) expect(texts).toContain(sample);
  });

  it('has no banned word in any of it', () => {
    const found = [...codeCopy, ...htmlCopy].flatMap((c) => bannedWordsIn(c.text, banned).map((w) => `${c.path}: "${w}" in ${JSON.stringify(c.text.slice(0, 80))}`));
    expect(found).toEqual([]);
  });

  describe('the literal reader', () => {
    const source = [
      `import { a } from './blocks';`,
      `export * from './hostage';`,
      `const b = await import('./slash');`,
      `const label = 'Has ruled it out';`,
      'const line = `${blocks.length} more asks of ${party}`;',
      `h('path', { class: 'seat seat-slash', 'aria-label': "They're divided" });`,
      'el.className = `stance blocks-${n}`;',
      `el.classList.toggle('is blocked', on);`,
      `root.querySelector('.ledger .blocks');`,
      `type View = 'budget' | 'law';`,
      `// a comment that refuses`,
    ].join('\n');
    const texts = stringLiterals('sample.ts', source);
    it('reads string and template literals, with template parts left out', () => {
      expect(texts).toEqual(expect.arrayContaining(['Has ruled it out', '… more asks of …', "They're divided", 'budget', 'law']));
    });
    it('skips module paths, class names, selectors and comments', () => {
      expect(texts.filter((t) => /block|hostage|slash|refuses/.test(t))).toEqual([]);
    });
  });
});
