import { describe, expect, it } from 'vitest';
import rawContent from './politics-content.fixture.json';
import rawPositions from './politics-positions.fixture.json';
import rawProcedure from './politics-procedure.fixture.json';
import rawSources from './politics-sources.fixture.json';
import rawPlaceholder from './placeholder.fixture.json';
import { indexDataset, parseDataset } from './dataset';
import { indexPlaceholder as ix, pick, seededRandom } from './fixtures';
import { select } from './engine';
import { RATINGS } from './politics-types';
import { compilePolitics, PoliticsError } from './politics-compile';
import {
  assessPlan,
  cellsFor,
  chamberSeats,
  describeBalance,
  describeLedgerRow,
  describeLedgerScope,
  describeLeftOut,
  describeReason,
  describeSeatThreshold,
  describeTradeBasis,
  optionNotes,
  overlapPlan,
  partyBalance,
  tradeBases,
  tradeLedger,
  uncodedOptions,
  wantedBy,
  whatItWouldTake,
  windowsFor,
} from './politics';
import { bannedWordsIn, contentStrings, validatePoliticsContent, validatePositions, validateProcedure } from './politics-validate';
import type { PoliticsContent, PoliticsFacts, Role } from './politics-types';
import { encodeShare, decodeShare, isPlanHash } from './hash';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const parts = () => ({
  facts: clone({ sources: rawSources.sources, context: rawSources.context, positions: rawPositions, procedure: rawProcedure }) as unknown as PoliticsFacts,
  content: clone(rawContent) as unknown as PoliticsContent,
});
const build = (f = parts()) => compilePolitics(f.facts, f.content, ix, { today: '2026-12-24' });

describe('validators', () => {
  it('accept the fixtures', () => {
    expect(validatePositions(rawPositions)).toEqual([]);
    expect(validateProcedure(rawProcedure)).toEqual([]);
    expect(validatePoliticsContent(rawContent)).toEqual([]);
  });
  it('enforce the evidence ladder', () => {
    const f = parts();
    f.facts.positions.positions[4]!.stance = 'rules-out'; // inferred
    delete f.facts.positions.positions[3]!.additionalSources; // reported, one outlet
    const problems = validatePositions(f.facts.positions).join('\n');
    expect(problems).toMatch(/inferred stance is capped/);
    expect(problems).toMatch(/second outlet/);
  });
  it('check seats against chamber size', () => {
    const f = parts();
    f.facts.procedure.house.vacancies = [];
    expect(validateProcedure(f.facts.procedure).join('\n')).toMatch(/must equal size/);
  });
  it('compile reports missing eligibility precisely', () => {
    const f = parts();
    f.facts.procedure.eligibility.pop();
    expect(() => build(f)).toThrow(PoliticsError);
    expect(() => build(f)).toThrow(/fact "p1" has no tag for sixty-vote-bill/);
  });
});

describe('thresholds are computed from seats', () => {
  const p = build();
  it('House majority, Senate cloture, override with the vacancy', () => {
    const v = p.vehiclesById.get('sixty-vote-bill')!;
    expect(v.house).toMatchObject({ serving: 434, threshold: 218, need: 0 });
    expect(v.senate).toMatchObject({ threshold: 60, majoritySeats: 56, need: 4 });
    expect(p.override.house).toMatchObject({ threshold: 290, need: 31 });
    expect(p.override.senate).toMatchObject({ threshold: 67, need: 11 });
    expect(p.vehiclesById.get('reconciliation')!.senate).toMatchObject({ threshold: 51, need: 0 });
  });
});

describe('rules', () => {
  const p = build();
  it('an empty plan has a path', () => expect(assessPlan(p, ix, pick([], ix)).overall).toBe('path'));
  it('the positions dates span oldest to newest record bearing on the plan', () => {
    const a = assessPlan(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill');
    expect([a.asOf, a.asOfNewest]).toEqual(['2026-05-30', '2026-12-01']);
    expect(assessPlan(p, ix, pick([], ix)).asOfNewest).toBeNull();
  });
  it('a net tax increase fires the scoped rules-out; the override caps at Long shot', () => {
    const a = assessPlan(p, ix, pick(['p9'], ix), 'sixty-vote-bill');
    const pres = a.gates[2]!;
    expect(pres.steps[0]!.standing.standing).toBe('ruled-out');
    expect(pres.override!.rating).toBe('long-shot');
    expect(a.overall).toBe('long-shot');
  });
  it('row cells count only the options the bill in use can carry, as the plan rating does', () => {
    // p9 (a tax increase) can't go on the funding bill, so the scoped rules-out doesn't fire there.
    const stance = (vehicle?: 'funding-bill' | 'sixty-vote-bill') => cellsFor(p, ix, 'p9', pick(['p9'], ix), vehicle).find((c) => c.role === 'president')!.stance;
    expect(stance()).toBe('rules-out');
    expect(stance('sixty-vote-bill')).toBe('rules-out');
    expect(stance('funding-bill')).not.toBe('rules-out');
    expect(assessPlan(p, ix, pick(['p9'], ix), 'funding-bill').gates[2]!.steps[0]!.standing.standing).not.toBe('ruled-out');
  });
  it("a vehicle's {deadline} is filled from its context claim", () => {
    const v = p.vehiclesById.get('funding-bill')!;
    expect(v.name).toBe('March 19 funding bill');
    expect(v.description).toMatch(/runs out on March 19, 2027\.$/);
    const f = parts();
    f.facts.context.claims.find((c) => c.id === 'fx-deadline')!.value = '2027-04-30';
    expect(build(f).vehiclesById.get('funding-bill')!.name).toBe('April 30 funding bill');
    f.content.vehicles[0]!.deadline = 'no-such-claim';
    expect(() => build(f)).toThrow(/claim "no-such-claim" is not in/);
    const g = parts();
    delete g.content.vehicles[0]!.deadline;
    expect(validatePoliticsContent(g.content).join('\n')).toMatch(/unknown placeholder \{deadline\}/);
  });
  it('the trade rule: one wanted item offsets one opposed area', () => {
    const offset = assessPlan(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill');
    expect(offset.gates[0]!.steps[0]!.standing.standing).toBe('offset');
    const opposed = assessPlan(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(opposed.gates[0]!.steps[0]!.standing.standing).toBe('opposed');
    expect(opposed.gates[0]!.rating).toBe('long-shot');
  });
  it('a trade in place has a path only with a known position on every item (rating-options B)', () => {
    const offset = assessPlan(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill');
    expect([offset.gates[0]!.steps[0]!.standing.standing, offset.gates[0]!.rating]).toEqual(['offset', 'path']);
    // p2 has no position on record for any side: the same trade, plus an unknown, is divided and still needs a trade.
    const unknown = assessPlan(p, ix, pick(['p1', 'p16', 'p2'], ix), 'sixty-vote-bill');
    expect([unknown.gates[0]!.steps[0]!.standing.standing, unknown.gates[0]!.rating, tradeBases(unknown, 'house')]).toEqual(['divided', 'trade', ['divided']]);
    // Its reasons say the trade in place first, then what keeps it below Has a path.
    const house = unknown.reasons.filter((r) => r.params.actor?.type === 'actor' && r.params.actor.role === 'house-majority').map((r) => r.template);
    expect(house).toEqual(['standing-offset', 'standing-no-position']);
  });
  it('ineligible gives No path; contested caps at Needs a trade; best available picks the best', () => {
    expect(assessPlan(p, ix, pick(['p9'], ix), 'funding-bill').overall).toBe('no-path');
    expect(assessPlan(p, ix, pick(['p14'], ix), 'reconciliation').contested).toEqual(['p14']);
    expect(assessPlan(p, ix, pick(['p2'], ix)).vehicle).toBe('funding-bill');
  });
  it('names which state a "Needs a trade" is, per step and for the plan, without changing a rating (ux P1-A)', () => {
    // A trade in place in the House (Has a path, rating-options A), no position found in the Senate and for the President.
    const offset = assessPlan(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill');
    expect([offset.overall, offset.gates.map((g) => g.rating)]).toEqual(['trade', ['path', 'trade', 'trade']]);
    expect(tradeBases(offset)).toEqual(['divided']);
    expect([tradeBases(offset, 'house'), tradeBases(offset, 'senate'), tradeBases(offset, 'president')]).toEqual([[], ['divided'], ['divided']]);
    expect(offset.byVehicle.find((b) => b.vehicle === 'sixty-vote-bill')!.bases).toEqual(['divided']);
    // An unsettled bill is the bill step's own state, and part of the plan's.
    const contested = assessPlan(p, ix, pick(['p14'], ix), 'reconciliation');
    expect([tradeBases(contested, 'bill'), tradeBases(contested)]).toEqual([['contested'], ['divided', 'contested']]);
    // Some votes from a side that opposes part of the plan (a minority at a part-share step).
    const minority = assessPlan(p, ix, pick(['p14'], ix), 'sixty-vote-bill');
    expect(tradeBases(minority, 'senate')).toEqual(['divided', 'opposed']);
    // Any other rating has none.
    const longShot = assessPlan(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect([longShot.overall, tradeBases(longShot), tradeBases(longShot, 'house'), tradeBases(longShot, 'bill')]).toEqual(['long-shot', [], [], []]);
    expect(describeTradeBasis(p, tradeBases(offset))).toBe('divided or no position found');
    expect(describeTradeBasis(p, tradeBases(contested))).toBe('divided or no position found; bill rules unsettled');
    expect(describeTradeBasis(p, [])).toBeNull();
  });
  it('reasons are filled from content with no leftover placeholders', () => {
    const a = assessPlan(p, ix, pick(['p1', 'p9'], ix), 'sixty-vote-bill');
    const texts = a.reasons.map((r) => describeReason(p, ix, r).text);
    expect(texts.length).toBeGreaterThan(2);
    for (const t of texts) expect(t).not.toMatch(/[{}]/);
  });
  it('actor labels mid-sentence use the inline form', () => {
    expect(p.actorsByRole.get('president')!.inlineLabel).toBe('the President');
    expect(p.actorsByRole.get('house-majority')!.inlineLabel).toBe(p.actorsByRole.get('house-majority')!.label);
    const text = describeReason(p, ix, { template: 'asks', params: { actor: { type: 'actor', role: 'president' }, options: { type: 'options', ids: ['p1'] } }, sources: [] }).text;
    expect(text).toMatch(/^Wanted by the President in this game: /);
  });
  it('the overlap plan leaves out options no role has coded: an unknown is not a path', () => {
    // a-ladder (p2, p3) and a-mixed (p4, p5, p8) have no record for any role in the fixture.
    expect(uncodedOptions(p, ix)).toEqual(['p2', 'p3', 'p4', 'p5', 'p8']);
    const o = overlapPlan(p, ix);
    expect(o.leftOut).toEqual(['p2', 'p3', 'p4', 'p5', 'p8']);
    expect(o.ids.filter((id) => o.leftOut.includes(id))).toEqual([]);
    expect(describeLeftOut(p, o)).toBe('5 options with no public positions on record are left out.');
    expect(describeLeftOut(p, { ...o, leftOut: ['p2'] })).toBe('1 option with no public positions on record is left out.');
    expect(describeLeftOut(p, { ...o, leftOut: [] })).toBeNull();
    // Coding one of them puts it back in play.
    const f = parts();
    f.facts.positions.positions.push({ ...f.facts.positions.positions[0]!, id: 'pres-ladder', appliesTo: { area: 'a-ladder' } });
    expect(uncodedOptions(build(f), ix)).toEqual(['p4', 'p5', 'p8']);
  });
  it('option notes come from content, keyed by fact id, and never change a rating', () => {
    const [note] = optionNotes(p, 'p14');
    expect(note).toMatchObject({ id: 'fx-note', text: 'Fixture note.' });
    expect(note!.sources.length).toBe(1);
    expect(optionNotes(p, 'p1')).toEqual([]);
    const f = parts();
    f.content.optionNotes![0]!.factIds = ['nope'];
    expect(validatePoliticsContent(f.content).join('\n')).toMatch(/claims\["nope"\] must list|"p14" is not in factIds/);
    f.content.optionNotes![0]!.claims = { nope: ['fx-deadline'] };
    expect(() => build(f)).toThrow(/optionNotes\[0\] \(fx-note\): fact "nope"/);
    f.content.optionNotes![0]!.claims = { nope: ['no-such-claim'] };
    expect(() => build(f)).toThrow(/claim "no-such-claim" is not in/);
  });
  it('adding an item a side opposes, or has no position on, never improves that side (rating-options B)', () => {
    // A missing position must never help a plan, and opposition must never be rewarded: a trade in place counts as
    // a path only when the side has a known position on every item. Random plans, every option added in turn.
    const rank = (r: string) => RATINGS.indexOf(r as (typeof RATINGS)[number]);
    const rnd = seededRandom(20261226);
    const ids = ix.options.map((o) => o.id);
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      const plan = pick(ids.filter(() => rnd() < 0.3).sort(() => rnd() - 0.5), ix);
      for (const v of ['funding-bill', 'reconciliation', 'sixty-vote-bill'] as const) {
        const before = assessPlan(p, ix, plan, v).gates.flatMap((g) => g.steps);
        for (const id of ids) {
          const next = select(ix, plan, id);
          if (plan.has(id) || ![...plan].every((x) => next.has(x))) continue; // only pure additions
          const after = assessPlan(p, ix, next, v).gates.flatMap((g) => g.steps);
          const cells = cellsFor(p, ix, id, plan, v);
          for (const step of before) {
            const stance = cells.find((c) => c.role === step.role)!.stance;
            if (stance !== 'opposes' && stance !== 'none') continue;
            checked++;
            const now = after.find((s) => s.role === step.role)!;
            expect(rank(now.rating), `${[...plan]} + ${id} on ${v}, ${step.role} (${stance})`).toBeGreaterThanOrEqual(rank(step.rating));
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
  it('debrief: overlap plan, paired concessions, windows', () => {
    const o = overlapPlan(p, ix);
    expect(['path', 'trade']).toContain(o.assessment.overall);
    const rows = whatItWouldTake(p, ix);
    expect(rows.map((r) => r.parties)).toEqual([['D'], ['R'], ['D', 'R']]);
    for (const r of rows) expect(r.added.long).toBeGreaterThanOrEqual(0);
    expect(windowsFor(p, ['a-income'])[0]!.window!.id).toBe('w-expiry');
  });
});

describe('trade help (Dec 24): ledger, balance, seats, tags', () => {
  const p = build();
  const row = (rows: ReturnType<typeof tradeLedger>, role: string) => rows.find((r) => r.role === role)!;
  it('lists every role in party order, marking the ones the vehicle needs', () => {
    const rows = tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(rows.map((r) => r.role)).toEqual(['house-majority', 'senate-majority', 'president', 'house-minority', 'senate-minority']);
    expect(rows.filter((r) => r.needed).map((r) => r.role)).toEqual(['house-majority', 'senate-majority', 'president', 'senate-minority']);
  });
  it('applies the trade rule: one wanted item offsets one opposed area', () => {
    const short = row(tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(short).toMatchObject({ standing: 'opposed', opposedAreas: ['a-spending'], wanted: [], shortfall: 1, ruledOut: [] });
    expect(short.suggestions.map((sug) => sug.id)).toEqual(['p16']);
    const even = row(tradeLedger(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(even).toMatchObject({ standing: 'offset', wanted: ['p16'], shortfall: 0, suggestions: [] });
    // The ledger agrees with assessPlan's standings.
    const a = assessPlan(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(a.gates[0]!.steps[0]!.standing.standing).toBe(short.standing);
  });
  it('each suggestion says what it would cost another needed role, in terms of needs (ux P1-1)', () => {
    // p16 has no position from the President, who supports a plan of p1 alone: he would slip to divided.
    const short = row(tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(short.suggestions).toEqual([{ id: 'p16', reopens: [], effects: [{ role: 'president', kind: 'standing', standing: 'divided', shortfall: 0 }] }]);
    expect(describeLedgerRow(p, ix, short, 'sixty-vote-bill').suggestions).toEqual([{ id: 'p16', effects: ['Then the President: Divided, or no position found'] }]);
    // An ask one side wants that another needed side opposes raises that side's shortfall.
    const f = parts();
    const wants = (id: string, actor: Role, factIds: string[]) => ({ ...clone(f.facts.positions.positions[3]!), id, actor, appliesTo: { factIds } });
    f.facts.positions.positions.push(wants('smin-p1', 'senate-minority', ['p1']), wants('hmaj-p10', 'house-majority', ['p10']));
    const q = build(f);
    const smin = row(tradeLedger(q, ix, pick(['p14'], ix), 'sixty-vote-bill'), 'senate-minority');
    expect(smin.suggestions[0]).toEqual({ id: 'p1', reopens: [], effects: [{ role: 'house-majority', kind: 'asks', standing: 'opposed', shortfall: 1 }] });
    expect(describeLedgerRow(q, ix, smin, 'sixty-vote-bill').suggestions[0]!.effects).toEqual(['Then House Democrats: 1 more ask needed']);
    // An ask that fires another needed role's rules-out (p10 is a tax: the President's pledge applies) says so.
    const hmaj = row(tradeLedger(q, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority');
    // (Senate Republicans, who want p1, have no position on p10: they would slip to divided.)
    expect(hmaj.suggestions.find((sug) => sug.id === 'p10')!.effects).toEqual([
      { role: 'president', kind: 'ruled-out', standing: 'ruled-out', shortfall: 0 },
      { role: 'senate-minority', kind: 'standing', standing: 'divided', shortfall: 0 },
    ]);
    expect(describeLedgerRow(q, ix, hmaj, 'sixty-vote-bill').suggestions.find((sug) => sug.id === 'p10')!.effects).toEqual([
      'Then the President: Has ruled it out',
      'Then Senate Republicans: Divided, or no position found',
    ]);
  });
  it('a suggestion that would reopen a closed gap is kept, but listed after the ones that reopen none (ux P1-1)', () => {
    // p5 made a cost in 2031 only: it saves more in 2046 than p16, so savings alone would list it first.
    const raw = clone(rawPlaceholder) as { categories: Array<{ items: Array<{ id?: string; savings?: Record<string, number> }> }> };
    raw.categories[0]!.items.find((o) => o.id === 'p5')!.savings = { '2031': -55, '2046': 50 };
    const ix2 = indexDataset(parseDataset(raw));
    const f = parts();
    f.facts.positions.positions.push({ ...clone(f.facts.positions.positions[3]!), id: 'hmaj-p5', appliesTo: { factIds: ['p5'] } });
    const q = compilePolitics(f.facts, f.content, ix2, { today: '2026-12-24' });
    // 2031: 750 of 700 (p16's 38 leaves it closed, p5's 55 reopens it); 2046: 3,300 of 3,200.
    const sel = pick(['p7', 'p8', 'p3', 'p11'], ix2);
    const hmaj = tradeLedger(q, ix2, sel, 'sixty-vote-bill').find((r) => r.role === 'house-majority')!;
    expect(hmaj.suggestions.map((sug) => [sug.id, sug.reopens])).toEqual([
      ['p16', []],
      ['p5', ['2031']],
    ]);
  });
  it('a side short of asks with no suggestion says why, with the same templates for every side (ux P2-1)', () => {
    // p16 can't ride the funding bill. Reconciliation could carry it but not p1; the bill named is the one that
    // carries the most of the plan, then of the asks.
    const funding = row(tradeLedger(p, ix, pick(['p1'], ix), 'funding-bill'), 'house-majority');
    expect(funding.held).toEqual({ offVehicle: ['p16'], carrier: 'sixty-vote-bill', replacing: [], replaced: [], undercut: [], anyWanted: true });
    expect(describeLedgerRow(p, ix, funding, 'funding-bill').held).toBe("Their asks: “Placeholder add-on that increases the deficit” can't ride the funding bill; a bipartisan bill can.");
    // A side that wants nothing in the game (Senate Republicans in the fixture) is told so.
    const smin = row(tradeLedger(p, ix, pick(['p14'], ix), 'sixty-vote-bill'), 'senate-minority');
    expect(smin.held).toMatchObject({ offVehicle: [], replacing: [], undercut: [], anyWanted: false });
    expect(describeLedgerRow(p, ix, smin, 'sixty-vote-bill').held).toBe("No option in this game is listed as wanted by Senate Republicans, so there's no trade to suggest.");
    // An ask that would deselect part of the plan names what it would replace; both reasons can show.
    const f = parts();
    const record = (id: string, stance: 'wants' | 'opposes', appliesTo: { factIds: string[] } | { area: string }) => ({ ...clone(f.facts.positions.positions[3]!), id, stance, appliesTo });
    f.facts.positions.positions.push(record('hmaj-p2', 'wants', { factIds: ['p2'] }), record('hmaj-newtax', 'opposes', { area: 'a-newtax' }));
    const q = build(f);
    const both = row(tradeLedger(q, ix, pick(['p1', 'p3'], ix), 'funding-bill'), 'house-majority');
    expect(both.held).toMatchObject({ offVehicle: ['p16'], replacing: ['p2'], replaced: ['p3'] });
    expect(describeLedgerRow(q, ix, both, 'funding-bill').held).toBe(
      "Their asks: “Placeholder add-on that increases the deficit” can't ride the funding bill; a bipartisan bill can. Their asks: “Placeholder ladder, milder step” would replace “Placeholder ladder, stronger step” in your plan.",
    );
    // Every option it wants already counts, yet it is still short (two opposed areas, one ask): said so.
    const g = parts();
    g.facts.positions.positions.push({ ...clone(g.facts.positions.positions[3]!), id: 'hmaj-newtax', stance: 'opposes', appliesTo: { area: 'a-newtax' } });
    const allIn = row(tradeLedger(build(g), ix, pick(['p1', 'p14', 'p16'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(allIn).toMatchObject({ shortfall: 1, suggestions: [], held: { offVehicle: [], replacing: [], undercut: [], anyWanted: true } });
    expect(describeLedgerRow(build(g), ix, allIn, 'sixty-vote-bill').held).toBe('Every option listed as wanted by House Democrats is already in your plan.');
    // An ask that would make the side's own scoped rules-out fire is held back and named. p5 made a tax cut, so a
    // plan of p5, p9 and p8 is no net tax increase until p14 (a tax the President is made to want) is added.
    const raw = clone(rawPlaceholder) as { categories: Array<{ items: Array<{ id?: string; kind?: string; savings?: Record<string, number> }> }> };
    Object.assign(raw.categories[0]!.items.find((o) => o.id === 'p5')!, { kind: 'tax', savings: { '2031': -100, '2046': -300 } });
    const ix2 = indexDataset(parseDataset(raw));
    const h = parts();
    h.facts.positions.positions.push(
      { ...clone(h.facts.positions.positions[3]!), id: 'pres-p14', actor: 'president', appliesTo: { factIds: ['p14'] } },
      { ...clone(h.facts.positions.positions[3]!), id: 'pres-mixed', actor: 'president', stance: 'opposes', appliesTo: { area: 'a-mixed' } },
    );
    const r = compilePolitics(h.facts, h.content, ix2, { today: '2026-12-24' });
    const pres = row(tradeLedger(r, ix2, pick(['p5', 'p9', 'p8'], ix2), 'reconciliation'), 'president');
    expect(pres).toMatchObject({ standing: 'opposed', shortfall: 1, suggestions: [], held: { offVehicle: ['p1', 'p6', 'p7'], carrier: 'sixty-vote-bill', undercut: ['p14'] } });
    expect(describeLedgerRow(r, ix2, pres, 'reconciliation').held).toMatch(/ a bipartisan bill can\. Their asks: adding “Placeholder new tax” would trigger something they have ruled out\.$/);
    // A row with a suggestion, or with no shortfall, holds nothing back.
    expect(row(tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority').held).toBeNull();
    expect(row(tradeLedger(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill'), 'house-majority').held).toBeNull();
  });
  it("each needed row carries its step's rating, the same one the gates use (ux P2-2)", () => {
    const plans = [['p1'], ['p2'], ['p9'], ['p1', 'p16'], ['p3', 'p9', 'p14'], ['p7', 'p10', 'p15', 'p16'], ['p2', 'p4', 'p5', 'p8', 'p12']];
    for (const ids of plans) {
      for (const v of ['funding-bill', 'reconciliation', 'sixty-vote-bill'] as const) {
        const a = assessPlan(p, ix, pick(ids, ix), v);
        const rows = tradeLedger(p, ix, pick(ids, ix), v);
        for (const st of a.gates.flatMap((g) => g.steps)) expect([ids, v, st.role, row(rows, st.role).rating, row(rows, st.role).share]).toEqual([ids, v, st.role, st.rating, st.share]);
      }
    }
  });
  it("the settled line agrees with a step that still rates below Has a path (ux P2-2)", () => {
    // A trade in place has a path (rating-options A), so the plain settled line stands.
    const offset = row(tradeLedger(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(offset).toMatchObject({ standing: 'offset', share: 'whole', rating: 'path' });
    expect(describeLedgerRow(p, ix, offset, 'sixty-vote-bill').shortfall).toBe('No more asks needed');
    // No position on part of the plan, at a whole-share step.
    const divided = row(tradeLedger(p, ix, pick(['p2'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(divided).toMatchObject({ standing: 'divided', divided: ['p2'], rating: 'trade' });
    expect(describeLedgerRow(p, ix, divided, 'sixty-vote-bill').shortfall).toBe('Divided or no position found on 1 of your choices: no more asks needed');
    // The same standing at a part-share step has a path, so the plain line stands.
    const minority = row(tradeLedger(p, ix, pick(['p2'], ix), 'sixty-vote-bill'), 'senate-minority');
    expect(minority).toMatchObject({ standing: 'divided', share: 'part', rating: 'path' });
    expect(describeLedgerRow(p, ix, minority, 'sixty-vote-bill').shortfall).toBe('No more asks needed');
  });
  it("a side the bill doesn't need is named as such, with one template for every side (ux P3 #11)", () => {
    const sixty = tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(sixty.filter((r) => !r.needed).map((r) => describeLedgerRow(p, ix, r, 'sixty-vote-bill').notNeeded)).toEqual([
      'House Republicans: not needed to pass the House on a bipartisan bill.',
    ]);
    const recon = tradeLedger(p, ix, pick(['p9'], ix), 'reconciliation');
    expect(recon.filter((r) => !r.needed).map((r) => describeLedgerRow(p, ix, r, 'reconciliation').notNeeded)).toEqual([
      'House Republicans: not needed to pass the House on a reconciliation bill.',
      'Senate Republicans: not needed to pass the Senate on a reconciliation bill.',
    ]);
    expect(describeLedgerRow(p, ix, row(sixty, 'senate-minority'), 'sixty-vote-bill').notNeeded).toBeNull();
  });
  it('an ask a bigger option in the plan already includes is marked as covered (ux P3 #15)', () => {
    // Senate Republicans are made to want p1; p7 (in the plan) includes p1 and p6.
    const f = parts();
    f.facts.positions.positions.push({ ...clone(f.facts.positions.positions[3]!), id: 'smin-p1', actor: 'senate-minority', appliesTo: { factIds: ['p1'] } });
    const q = build(f);
    const asksText = (ids: string[]) =>
      assessPlan(q, ix, pick(ids, ix), 'sixty-vote-bill')
        .reasons.filter((r) => r.template === 'asks')
        .map((r) => describeReason(q, ix, r).text)
        .filter((t) => t.includes('Senate Republicans'));
    expect(asksText(['p7', 'p14'])).toEqual(['Wanted by Senate Republicans in this game: “Placeholder spending cut A” (covered by your plan).']);
    // Not covered: no mark.
    expect(asksText(['p14'])).toEqual(['Wanted by Senate Republicans in this game: “Placeholder spending cut A”.']);
  });
  it("when the bill can't carry the whole plan, the ledger and seat chart say they rate only what it carries", () => {
    // p9 (a tax) can't ride the funding bill; the bipartisan bill carries everything.
    expect(describeLedgerScope(p, ix, pick(['p1', 'p9'], ix), 'funding-bill')).toBe('These rate only the choices in your plan that the funding bill can carry: 1 of 2.');
    expect(describeLedgerScope(p, ix, pick(['p9'], ix), 'funding-bill')).toBe('These rate only the choices in your plan that the funding bill can carry: 0 of 1.');
    expect(describeLedgerScope(p, ix, pick(['p1', 'p9'], ix), 'sixty-vote-bill')).toBeNull();
    // A contested option rides (with its own cap), so it counts as carried.
    expect(describeLedgerScope(p, ix, pick(['p14'], ix), 'reconciliation')).toBeNull();
  });
  it('a rules-out is not offsettable: no suggestions', () => {
    const pres = row(tradeLedger(p, ix, pick(['p9'], ix), 'sixty-vote-bill'), 'president');
    expect(pres).toMatchObject({ standing: 'ruled-out', ruledOut: ['p9'], suggestions: [] });
  });
  it('suggestions skip options the vehicle cannot carry', () => {
    // p16 is ineligible on the funding bill.
    expect(row(tradeLedger(p, ix, pick(['p1'], ix), 'funding-bill'), 'house-majority').suggestions).toEqual([]);
  });
  it('party balance: counts over needed roles, President with his party', () => {
    const b = partyBalance(p, tradeLedger(p, ix, pick(['p1', 'p9'], ix), 'sixty-vote-bill'));
    expect(b).toEqual([
      { party: 'D', roles: ['house-majority', 'senate-majority'], opposed: 1, wanted: 0, shortfall: 1, ruledOut: 0 },
      { party: 'R', roles: ['president', 'senate-minority'], opposed: 0, wanted: 1, shortfall: 0, ruledOut: 1 },
    ]);
    expect(b.map((x) => describeBalance(p, x))).toEqual([expect.stringMatching(/1 more ask needed$/), expect.stringMatching(/no more asks needed$/)]);
  });
  it('splits a party\'s count by where its asks are needed, when that is more than one place (ux-retest P3 #3)', () => {
    const ledger = tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    const [d] = partyBalance(p, ledger);
    const split = ledger.map((r) => (r.role === 'house-majority' ? { ...r, shortfall: 2 } : r.role === 'senate-majority' ? { ...r, shortfall: 3 } : r));
    expect(describeBalance(p, { ...d!, shortfall: 5 }, split)).toBe('Democrats: 5 more asks needed (House 2, Senate 3)');
    // One place, or no ledger: the total alone.
    const one = ledger.map((r) => (r.role === 'house-majority' ? { ...r, shortfall: 1 } : r.role === 'senate-majority' ? { ...r, shortfall: 0 } : r));
    expect(describeBalance(p, { ...d!, shortfall: 1 }, one)).toBe('Democrats: 1 more ask needed');
    expect(describeBalance(p, { ...d!, shortfall: 5 })).toBe('Democrats: 5 more asks needed');
  });
  it('describes ledger rows from content', () => {
    const d = describeLedgerRow(p, ix, row(tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority'), 'sixty-vote-bill');
    expect(d.shortfall).toBe('1 more ask needed');
    expect(d.wanted).toBeNull();
    expect(d.opposed).toBe('Opposes: fixture spending');
    const r = describeLedgerRow(p, ix, row(tradeLedger(p, ix, pick(['p9'], ix), 'sixty-vote-bill'), 'president'), 'sixty-vote-bill');
    expect(r.rulesOut).toMatch(/^the President has ruled out /);
  });
  it('seat charts: seats from procedure, the vehicle threshold, each caucus shaded by its standing', () => {
    const [house, senate] = chamberSeats(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(house).toMatchObject({ chamber: 'house', size: 435, vacancies: 1, threshold: 218, rule: 'majority' });
    expect(house!.parties.map((s) => [s.party, s.seats, s.role, s.standing])).toEqual([
      ['D', 259, 'house-majority', 'opposed'],
      ['R', 175, 'house-minority', 'divided'],
    ]);
    expect(senate!.threshold).toBe(60);
    expect(senate!.parties.find((s) => s.party === 'I')).toMatchObject({ caucus: 'D', role: 'senate-majority' });
    expect(describeSeatThreshold(p, senate!)).toBe('60 needed');
    expect(chamberSeats(p, ix, pick([], ix), 'reconciliation')[1]!.threshold).toBe(51);
  });
  it('wantedBy: roles that want or are open to an option', () => {
    expect(wantedBy(p, 'p16')).toEqual([{ role: 'house-majority', stance: 'wants' }]);
    expect(wantedBy(p, 'p1')).toEqual([{ role: 'president', stance: 'wants' }]);
    expect(wantedBy(p, 'p2')).toEqual([]);
  });
});

describe('symmetry (§4.6): swap the parties and every rating and reason mirrors', () => {
  const swap = (s: string) => (s === 'D' ? 'R' : s === 'R' ? 'D' : s);
  const mirrored = () => {
    const f = parts();
    const pr = f.facts.procedure;
    for (const c of [pr.house, pr.senate]) {
      c.majority = swap(c.majority);
      for (const s of c.seats) {
        s.party = swap(s.party);
        if (s.caucusesWith) s.caucusesWith = swap(s.caucusesWith);
      }
      for (const v of c.vacancies) v.lastHeldBy = swap(v.lastHeldBy);
    }
    pr.president.party = swap(pr.president.party);
    pr.vicePresident.party = swap(pr.vicePresident.party);
    return build(f);
  };
  const swapDeep = (x: unknown, key = ''): unknown => {
    if (typeof x === 'string') return ['party', 'majorityParty', 'minorityParty'].includes(key) ? swap(x) : x;
    if (Array.isArray(x)) return x.map((v) => swapDeep(v, key === 'parties' ? 'party' : ''));
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, swapDeep(v, k)]));
    return x;
  };
  const WORDS: Record<string, string> = { Democrats: 'Republicans', Republicans: 'Democrats', Democratic: 'Republican', Republican: 'Democratic' };
  const p = build();
  const m = mirrored();
  const plans = [[], ['p1'], ['p9'], ['p1', 'p16'], ['p3', 'p9', 'p14'], ['p7', 'p10', 'p15', 'p16'], ['p2', 'p4', 'p5', 'p8', 'p12']];
  it.each(plans)('plan %j', (...ids) => {
    for (const v of ['funding-bill', 'reconciliation', 'sixty-vote-bill', 'best'] as const) {
      const sel = pick(ids, ix);
      const a = assessPlan(p, ix, sel, v);
      const b = assessPlan(m, ix, sel, v);
      expect(swapDeep(b)).toEqual(a);
      const textA = a.reasons.map((r) => describeReason(p, ix, r).text);
      const textB = b.reasons.map((r) => describeReason(m, ix, r).text.replace(/Democrats|Republicans|Democratic|Republican/g, (w) => WORDS[w]!));
      expect(textB).toEqual(textA);
    }
  });
  it.each(plans)('trade ledger and party balance mirror, plan %j', (...ids) => {
    for (const v of ['funding-bill', 'reconciliation', 'sixty-vote-bill'] as const) {
      const sel = pick(ids, ix);
      const a = tradeLedger(p, ix, sel, v);
      const b = tradeLedger(m, ix, sel, v);
      expect(swapDeep(b)).toEqual(a);
      expect(swapDeep(partyBalance(m, b))).toEqual(partyBalance(p, a));
      const seats = (x: ReturnType<typeof chamberSeats>) => x.map((c) => c.parties.map((s) => [s.role, s.standing, s.seats]));
      expect(seats(chamberSeats(m, ix, sel, v))).toEqual(seats(chamberSeats(p, ix, sel, v)));
    }
  });
  it('concession rows mirror', () => {
    expect(swapDeep(whatItWouldTake(m, ix))).toEqual(whatItWouldTake(p, ix));
  });
});

describe('vocabulary lint', () => {
  it('finds banned words as whole words only', () => {
    expect(bannedWordsIn('They slammed the plan', ['slammed'])).toEqual(['slammed']);
    expect(bannedWordsIn('Unblocks the bill', ['blocks'])).toEqual([]);
  });
  it('the fixture content is clean', () => {
    const banned = (rawContent as unknown as PoliticsContent).bannedWords;
    expect(contentStrings(rawContent).filter((s) => bannedWordsIn(s.text, banned).length)).toEqual([]);
  });
});

describe('share codec', () => {
  it('round-trips view and vehicle; old links open in the budget view', () => {
    const sel = pick(['p1', 'p9'], ix);
    const hash = encodeShare(ix, sel, { view: 'law', vehicle: 'reconciliation' });
    expect(hash).toBe('s=p1.p9&v=law&veh=reconciliation');
    expect(decodeShare(ix, `#${hash}`)).toMatchObject({ view: 'law', vehicle: 'reconciliation' });
    expect(decodeShare(ix, '#s=p1')).toMatchObject({ view: 'budget', vehicle: 'best' });
    expect(decodeShare(ix, '#s=p1&veh=zz')).toMatchObject({ vehicle: 'best', unknownVehicle: 'zz' });
    expect(isPlanHash('#v=law')).toBe(true);
    expect(encodeShare(ix, sel)).toBe('s=p1.p9');
  });
});
