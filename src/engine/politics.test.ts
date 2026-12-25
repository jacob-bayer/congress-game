import { describe, expect, it } from 'vitest';
import rawContent from './politics-content.fixture.json';
import rawPositions from './politics-positions.fixture.json';
import rawProcedure from './politics-procedure.fixture.json';
import rawSources from './politics-sources.fixture.json';
import { indexPlaceholder as ix, pick } from './fixtures';
import { compilePolitics, PoliticsError } from './politics-compile';
import {
  assessPlan,
  cellsFor,
  chamberSeats,
  describeBalance,
  describeLedgerRow,
  describeLeftOut,
  describeReason,
  describeSeatThreshold,
  optionNotes,
  overlapPlan,
  partyBalance,
  tradeLedger,
  uncodedOptions,
  wantedBy,
  whatItWouldTake,
  windowsFor,
} from './politics';
import { bannedWordsIn, contentStrings, validatePoliticsContent, validatePositions, validateProcedure } from './politics-validate';
import type { PoliticsContent, PoliticsFacts } from './politics-types';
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
  it('ineligible gives No path; contested caps at Needs a trade; best available picks the best', () => {
    expect(assessPlan(p, ix, pick(['p9'], ix), 'funding-bill').overall).toBe('no-path');
    expect(assessPlan(p, ix, pick(['p14'], ix), 'reconciliation').contested).toEqual(['p14']);
    expect(assessPlan(p, ix, pick(['p2'], ix)).vehicle).toBe('funding-bill');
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
    expect(text).toMatch(/^Asks of the President in this game: /);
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
    expect(short.suggestions).toEqual(['p16']);
    const even = row(tradeLedger(p, ix, pick(['p1', 'p16'], ix), 'sixty-vote-bill'), 'house-majority');
    expect(even).toMatchObject({ standing: 'offset', wanted: ['p16'], shortfall: 0, suggestions: [] });
    // The ledger agrees with assessPlan's standings.
    const a = assessPlan(p, ix, pick(['p1'], ix), 'sixty-vote-bill');
    expect(a.gates[0]!.steps[0]!.standing.standing).toBe(short.standing);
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
  it('describes ledger rows from content', () => {
    const d = describeLedgerRow(p, ix, row(tradeLedger(p, ix, pick(['p1'], ix), 'sixty-vote-bill'), 'house-majority'));
    expect(d.shortfall).toBe('1 more ask needed');
    expect(d.wanted).toBeNull();
    expect(d.opposed).toBe('Opposes: fixture spending');
    const r = describeLedgerRow(p, ix, row(tradeLedger(p, ix, pick(['p9'], ix), 'sixty-vote-bill'), 'president'));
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
