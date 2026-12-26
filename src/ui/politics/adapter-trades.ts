import {
  chamberSeats,
  describeBalance,
  describeLedgerRow,
  describeLedgerScope,
  describeSeatThreshold,
  formatBillions,
  formatBillionsShort,
  partyBalance,
  STANDINGS,
  tradeLedger,
  type DatasetIndex,
  type Politics,
  type Selection,
  type Vehicle,
} from '../../engine';
import { actorDisplay, optionTitle } from './adapter';
import type { ChamberSeatsDisplay, LedgerDisplay, LedgerRowDisplay, SuggestionDisplay } from './display';

/**
 * Engine results → the trades components (ledger.ts, seat-chart.ts): the ledger, the balance of asks
 * and the seat chart. Words come from content and the engine's describe* helpers, as in adapter.ts.
 */

const capitalize = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

/** "What each side needs": the roles the vehicle needs, in party order, with the balance between the parties. */
export function ledgerDisplay(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): LedgerDisplay {
  const copy = p.content.copy;
  const ledger = tradeLedger(p, index, selection, vehicle);
  const years = [index.nearYear, index.longYear];
  const rows: LedgerRowDisplay[] = ledger
    .filter((r) => r.needed)
    .map((r) => {
      const d = describeLedgerRow(p, index, r, vehicle);
      // Each chip carries its budget effect (the option's own savings, as on its row) and what it would cost other needed sides.
      const chips = r.suggestions.map((sug, i): { chip: SuggestionDisplay; reopens: boolean } => {
        const savings = index.optionsById.get(sug.id)?.savings;
        const amounts = years.map((year) => {
          const v = savings?.[year] ?? 0;
          return { text: `${year}: ${formatBillionsShort(v)}`, long: `${year}: ${formatBillions(v)}`, cost: v < 0, reopens: sug.reopens.includes(year) };
        });
        return { chip: { id: sug.id, title: optionTitle(index, sug.id), amounts, effects: d.suggestions[i]!.effects }, reopens: sug.reopens.length > 0 };
      });
      return {
        actor: actorDisplay(p.actorsByRole.get(r.role)!),
        standing: r.standing,
        standingLabel: p.content.standings[r.standing],
        // An opposed side always shows "Opposes: …", a ruled-out one its rules-out line, and a settled row whose
        // step still rates below Has a path a line naming its standing ("A trade in place …", "Divided or …").
        standingInText: r.standing === 'opposed' || r.standing === 'ruled-out' || (r.shortfall === 0 && d.shortfall !== copy.ledgerSettled),
        parts: [d.opposed, d.wanted].filter((x): x is string => !!x),
        shortfall: d.shortfall,
        settled: r.shortfall === 0 && r.ruledOut.length === 0,
        ...(d.rulesOut ? { rulesOut: capitalize(d.rulesOut) } : {}),
        ...(d.held ? { held: d.held } : {}),
        suggestions: chips.filter((c) => !c.reopens).map((c) => c.chip),
        reopening: chips.filter((c) => c.reopens).map((c) => c.chip),
      };
    });
  const scope = describeLedgerScope(p, index, selection, vehicle);
  return {
    title: copy.ledgerTitle,
    ...(scope ? { scope } : {}),
    suggestLabel: copy.ledgerSuggest,
    reopensLabel: copy.ledgerReopens,
    rows,
    key: STANDINGS.filter((st) => rows.some((r) => r.standing === st)).map((st) => ({ standing: st, label: p.content.standings[st] })),
    keyLabel: copy.keyLabel,
    notNeeded: ledger.filter((r) => !r.needed).map((r) => describeLedgerRow(p, index, r, vehicle).notNeeded!),
    balance: {
      title: copy.balanceTitle,
      parties: partyBalance(p, ledger).map((b) => ({
        party: b.party,
        label: p.content.parties[b.party]?.plural ?? b.party,
        shortfall: b.shortfall,
        ruledOut: b.ruledOut,
        text: describeBalance(p, b, ledger),
      })),
      key: copy.balanceKey,
      keyRuledOut: copy.balanceKeyRuledOut,
    },
  };
}

/** Seats per chamber, majority caucus first (independents beside the caucus they sit with). */
export function seatsDisplay(p: Politics, index: DatasetIndex, selection: Selection, vehicle: Vehicle): ChamberSeatsDisplay[] {
  return chamberSeats(p, index, selection, vehicle).map((c) => {
    const majority = p.procedure[c.chamber].majority;
    const blocks = [...c.parties].sort(
      (a, b) => Number(b.caucus === majority) - Number(a.caucus === majority) || Number(b.party === b.caucus) - Number(a.party === a.caucus),
    );
    const name = p.actorsByRole.get(`${c.chamber}-majority`)?.group ?? c.chamber;
    return {
      name: capitalize(name),
      size: c.size,
      vacancies: c.vacancies,
      threshold: c.threshold,
      thresholdLabel: describeSeatThreshold(p, c),
      groups: blocks.map((b) => ({
        label: capitalize(p.content.parties[b.party]?.plural ?? b.party),
        party: b.party,
        seats: b.seats,
        standing: b.standing,
        standingLabel: p.content.standings[b.standing],
      })),
    };
  });
}
