/**
 * What the gate strip and the debrief show (debrief package), on the shipped data: the bill as the
 * first step when it limits the plan, reasons split around their option lists for bullets, and the
 * "What it would take" rows (what the figure is, which asks the plan already has).
 */
import { describe, expect, it } from 'vitest';
import { assessOption, assessPlan, decodeSelection, describeOverlapEmpty, eligibilityFor, indexDataset, overlapPlan, tradeBases, whatItWouldTake, type Vehicle } from '../engine';
import { assessmentDisplay, billActionsDisplay, concessionDisplay, optionDisplay, ratingText, reasonDisplay } from '../ui/politics/adapter';
import { shippedPolitics } from './politics';
import { shippedDataset } from './shipped';

const index = indexDataset(shippedDataset());
const p = shippedPolitics(index);
const plan = (ids: string) => decodeSelection(index, `#s=${ids}`).selection;
/** A spending-only plan that closes both years (the ux report's). */
const SPEND = 'o1.o4.o5.d1.h4.h5.h6.h7.h15.h9.h17.h14.s5.s10';

describe.skipIf(!p)('the bill as a step (ux P1-2)', () => {
  const politics = p!;
  // An option some bill can't carry, and a bill that can carry it.
  const pick = (() => {
    for (const o of index.options) {
      const bad = politics.vehicles.find((v) => eligibilityFor(politics, o.id, v.id).status === 'ineligible');
      const good = politics.vehicles.find((v) => eligibilityFor(politics, o.id, v.id).status === 'eligible');
      if (bad && good) return { id: o.id, bad: bad.id as Vehicle, good: good.id as Vehicle };
    }
    return null;
  })();

  it('comes first when the bill can\'t carry the plan, and the later steps are not reached', () => {
    const d = assessmentDisplay(politics, index, assessPlan(politics, index, plan(pick!.id), pick!.bad));
    expect(d.steps.map((s) => [s.kind, s.reached])).toEqual([
      ['bill', true],
      ['gate', false],
      ['gate', false],
      ['gate', false],
    ]);
    expect(d.steps[0]!.label).toBe(politics.content.copy.gateBill);
    expect(d.steps[0]!.rating.key).toBe(politics.content.rules.ineligible);
    expect(d.steps[0]!.reasons.length).toBeGreaterThan(0);
    expect(d.notReached).toBe(politics.content.copy.gateNotReached);
  });

  it('is left out when the bill carries the whole plan', () => {
    const d = assessmentDisplay(politics, index, assessPlan(politics, index, plan(pick!.id), pick!.good));
    expect(d.steps.map((s) => [s.kind, s.reached])).toEqual([
      ['gate', true],
      ['gate', true],
      ['gate', true],
    ]);
  });

  it('caps at "Needs a trade" for a contested option, and the later steps are still rated', () => {
    const contested = index.options
      .flatMap((o) => politics.vehicles.map((v) => ({ id: o.id, v: v.id as Vehicle })))
      .find(({ id, v }) => eligibilityFor(politics, id, v).status === 'contested');
    if (!contested) return; // none in this data
    const d = assessmentDisplay(politics, index, assessPlan(politics, index, plan(contested.id), contested.v));
    expect(d.steps[0]!.kind).toBe('bill');
    expect(d.steps[0]!.rating.key).toBe(politics.content.rules.contestedCap);
    expect(d.steps.slice(1).every((s) => s.reached)).toBe(true);
  });

  it('keeps every failing step\'s reasons, and none for a step with a path', () => {
    const d = assessmentDisplay(politics, index, assessPlan(politics, index, plan(SPEND)));
    for (const s of d.steps) expect(s.reasons.length > 0).toBe(s.rating.key !== 'path');
  });
});

describe.skipIf(!p)('reasons as bullets (ux P2-4)', () => {
  const politics = p!;
  const a = assessPlan(politics, index, plan(SPEND));
  const reasons = a.gates.flatMap((g) => g.reasons);

  it('splits a reason naming two or more options around them, in content\'s own words', () => {
    const many = reasons.filter((r) => Object.values(r.params).some((v) => v.type === 'options' && v.ids.length >= 2));
    expect(many.length).toBeGreaterThan(0);
    for (const r of many) {
      const d = reasonDisplay(politics, index, 'Step', r);
      const ids = Object.values(r.params).find((v) => v.type === 'options' && v.ids.length >= 2);
      expect(d.list, d.text).toBeDefined();
      expect(d.list!.items.map((i) => i.text)).toEqual((ids as { ids: string[] }).ids.map((id) => index.optionsById.get(id)!.title));
      // The sentence is the lead, the quoted titles and the tail: nothing added, nothing lost.
      expect(d.text.startsWith(d.list!.lead)).toBe(true);
      for (const item of d.list!.items) expect(d.text).toContain(item.text);
      if (d.list!.tail) expect(d.text.endsWith(d.list!.tail)).toBe(true);
    }
  });

  it('leaves a reason with one option (or none) as a sentence', () => {
    for (const r of reasons.filter((x) => !Object.values(x.params).some((v) => v.type === 'options' && v.ids.length >= 2))) {
      expect(reasonDisplay(politics, index, 'Step', r).list).toBeUndefined();
    }
  });
});

describe.skipIf(!p)('"What it would take" (ux P2-5)', () => {
  const politics = p!;
  const selection = plan(SPEND);
  const take = whatItWouldTake(politics, index, 'best');
  const lists = (a: string, b: string) => index.includes.get(a)?.has(b) ?? false;

  it('says the figure is what the most ambitious plan would save on top', () => {
    for (const c of take) {
      const d = concessionDisplay(politics, index, c, selection);
      expect(d.added).not.toMatch(/^\+/);
      expect(d.added).toContain(`more in ${index.nearYear}`);
      expect(d.added).toContain(`more in ${index.longYear}`);
    }
  });

  it('marks asks the plan already has, or that a bigger option in it includes, and nothing else', () => {
    let marked = 0;
    for (const c of take) {
      const d = concessionDisplay(politics, index, c, selection);
      c.asks.forEach((id, i) => {
        const item = d.asks!.items[i]!;
        const expected = selection.has(id)
          ? politics.content.copy.askInPlan
          : [...selection].some((s) => lists(s, id) && !lists(id, s))
            ? politics.content.copy.askCovered
            : undefined;
        expect(item.mark, item.text).toBe(expected);
        if (expected) marked++;
      });
    }
    expect(marked).toBeGreaterThan(0);
  });

  it('heads each list as what that side wants, not as asks made of it (ux-retest P2-B)', () => {
    for (const c of take) {
      const d = concessionDisplay(politics, index, c, selection);
      if (d.asks) expect(d.asks.lead).toMatch(/^Wanted by \S/);
    }
    const asks = assessPlan(politics, index, plan(SPEND)).reasons.filter((r) => r.template === 'asks');
    expect(asks.length).toBeGreaterThan(0);
    for (const r of asks) expect(reasonDisplay(politics, index, 'Step', r).text).toMatch(/^Wanted by \S.* in this game: /);
  });

  it('never calls an option that only overlaps with the plan "covered"', () => {
    // d1 (a Pentagon cut) and x5 (the President's defense level) list each other: one replaces the other.
    if (!index.optionsById.has('d1') || !index.optionsById.has('x5')) return;
    for (const c of take) {
      const items = concessionDisplay(politics, index, c, plan('d1')).asks?.items ?? [];
      const x5 = items.find((i) => i.text === index.optionsById.get('x5')!.title);
      if (x5) expect(x5.mark).toBeUndefined();
    }
  });
});

describe.skipIf(!p)('every "Needs a trade" says which state it is (ux P1-A)', () => {
  const politics = p!;
  const { copy, ratings, rules, tradeBases: words } = politics.content;
  const trade = ratings.trade.label;

  it('on each step, in the verdict and on an option alone, with the same words for every actor', () => {
    let seen = 0;
    for (const o of index.options) {
      for (const v of politics.vehicles) {
        const a = assessOption(politics, index, o.id, v.id);
        const d = assessmentDisplay(politics, index, a);
        for (const step of [...d.steps, { rating: d.overall }]) {
          // A "Needs a trade" always carries its state, in content's words; nothing else carries one.
          expect(!!step.rating.basis, `${o.id} on ${v.id}`).toBe(step.rating.key === 'trade');
          if (step.rating.basis) for (const part of step.rating.basis.split('; ')) expect(Object.values(words)).toContain(part);
        }
        if (a.overall === 'trade') {
          seen++;
          expect(d.verdict).toContain(`${trade} (`);
          expect(ratingText(d.overall)).toBe(`${trade} (${tradeBases(a).map((b) => words[b]).join('; ')})`);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('names the overlap plan, its caption and "What it would take" by the rating its options are held to', () => {
    const floor = ratings[rules.overlapFloor].label;
    for (const text of [copy.debriefOverlap, copy.overlapCaption, copy.concessionAdded]) expect(text).toContain(floor);
    expect(copy.debriefOverlap).not.toMatch(/with a path/);
  });

  it('says why a bill has no overlap plan instead of "Saves $0"', () => {
    for (const v of politics.vehicles) {
      const plan = overlapPlan(politics, index, v.id);
      if (plan.ids.length) continue;
      const text = describeOverlapEmpty(politics, plan);
      expect(text).toContain(v.short);
      expect(text).not.toMatch(/[{}$]/);
    }
  });
});

describe.skipIf(!p)('the bill gate offers a way out (ux-retest P2-C)', () => {
  const politics = p!;
  const copy = politics.content.copy;
  // The retest's plan: a reconciliation bill can't carry three of its choices.
  const selection = plan('o1.d2.h15.h7.h6.h9.s5.s3.r5.r7.r9.r10.r13.t1');
  const onRecon = assessPlan(politics, index, selection, 'reconciliation');

  it('"Remove these N" names exactly what the bill can\'t carry, and another bill that carries it all', () => {
    const d = billActionsDisplay(politics, selection, onRecon);
    expect(onRecon.ineligible.length).toBeGreaterThan(1);
    expect(d.remove!.ids).toEqual(onRecon.ineligible);
    expect(d.remove!.label).toBe(copy.removeIneligible.replace('{count}', String(onRecon.ineligible.length)));
    expect(d.remove!.notice).toContain(String(onRecon.ineligible.length));
    for (const id of selection) expect(eligibilityFor(politics, id, d.switchTo!.vehicle as Vehicle).status).not.toBe('ineligible');
    expect(d.switchTo!.label).toContain(politics.vehiclesById.get(d.switchTo!.vehicle as Vehicle)!.short);
  });

  it('offers nothing when the bill carries the whole plan', () => {
    expect(billActionsDisplay(politics, selection, assessPlan(politics, index, selection, 'sixty-vote-bill'))).toEqual({});
  });

  it('tags each option the bill in use can\'t carry, and says a selected one stays in the plan', () => {
    const show = (id: string, choice: Vehicle | 'best', inUse?: Vehicle) => optionDisplay(politics, index, id, selection, choice, assessOption(politics, index, id, choice), inUse);
    const [out] = onRecon.ineligible;
    const picked = show(out!, 'reconciliation', 'reconciliation');
    expect([!!picked.rideTag, !!picked.ineligible, picked.dimmed]).toEqual([true, true, true]);
    // Under "Best available", only the plan's own options are tagged, and nothing is dimmed.
    const unselected = index.options.find((o) => !selection.has(o.id) && eligibilityFor(politics, o.id, 'reconciliation').status === 'ineligible')!;
    expect(show(unselected.id, 'best', 'reconciliation').rideTag).toBeUndefined();
    expect([!!show(out!, 'best', 'reconciliation').rideTag, show(out!, 'best', 'reconciliation').dimmed]).toEqual([true, undefined]);
    // Picked by the player, an option outside the plan gets the tag but not the "stays in your plan" line.
    const other = show(unselected.id, 'reconciliation', 'reconciliation');
    expect([!!other.rideTag, other.ineligible]).toEqual([true, undefined]);
  });
});
