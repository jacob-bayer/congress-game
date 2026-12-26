/**
 * What the political-layer components render: plain, already-worded values. `adapter.ts` builds
 * them from the engine's structured output and the content wording, so these components never
 * compose political copy themselves (synthesis §3 "UI", §4.6 copy rules).
 */
import type { Rating } from '../../engine';

export interface RatingDisplay {
  key: Rating;
  label: string;
  /** Shorter form for the phone bar, if content has one. */
  short?: string;
  /** For "Needs a trade": which state it is ("trade in place; bill rules unsettled", ux P1-A). */
  basis?: string;
  /** The template that joins the two: "{rating} ({basis})". Set with `basis`. */
  basisTemplate?: string;
}

export interface LinkDisplay {
  text: string;
  url?: string;
}

/** One of the five roles, in the fixed order: President; House majority, minority; Senate majority, minority. */
export interface ActorDisplay {
  role: string;
  /** "House Democrats" */
  label: string;
  /** "House"; the President's group is the President alone. */
  group: string;
  /** "D", or "President" for the President. */
  short: string;
}

export interface CellDisplay {
  actor: ActorDisplay;
  /** The engine's stance value: wants | open | divided | opposes | rules-out | none. */
  stance: string;
  /** "Opposes" */
  stanceLabel: string;
  inferred: boolean;
  /** One line in that side's own framing, or a verbatim quote. */
  reason?: string;
  quote?: string;
  /** "Statement", "Our read" */
  evidence?: string;
  /** Formatted date of the statement. */
  date?: string;
  /** "Last confirmed Feb 2025": set only when the cell is older than the staleness threshold. */
  stale?: string;
  sources: LinkDisplay[];
  notes?: string[];
}

export interface OptionDisplay {
  cells: CellDisplay[];
  /** "On its own: {rating}" (content copy; the rating is filled in as an element). */
  ownTemplate: string;
  own: RatingDisplay;
  /** The bill the player picked can't carry the option: the row is dimmed (never deselected). */
  dimmed?: boolean;
  /** "Can't ride a reconciliation bill": on each option the bill in use can't carry (ux-retest P2-C). */
  rideTag?: string;
  /** Under a selected option the chosen bill can't carry: it stays in the plan but doesn't count. */
  ineligible?: string;
  /** The option's own eligibility reasons on the vehicle (contested or ineligible), with links. */
  notes: ReasonDisplay[];
  /** Informational notes on the option, e.g. that the President can also act by executive action. */
  optionNotes: { text: string; sources: LinkDisplay[] }[];
  /** "Positions on this option alone, as of …" */
  foot?: string;
}

/** One entry of the glyph key: "● Wants / Open to". */
export interface LegendItem {
  stance: string;
  label: string;
  inferred?: boolean;
}

export interface StandTableDisplay {
  /** "Positions as of …", the method summary, etc. */
  intro: string[];
  legend: LegendItem[];
  /** What an italic (stale) date means, when the table has one. */
  staleNote?: string;
  /** Column header for the area column, e.g. "Policy area". */
  areaHeading: string;
  actors: ActorDisplay[];
  /** `sub` rows are option-level overrides shown under their area. */
  rows: { area: string; cells: CellDisplay[]; sub?: boolean }[];
}

/**
 * One step of the path, in order: the bill (only when it limits the plan), then the House, the Senate
 * and the President. When the bill can't carry part of the plan, the later steps are not reached.
 */
export interface StepDisplay {
  kind: 'bill' | 'gate';
  /** "Bill", "Senate (60)" */
  label: string;
  rating: RatingDisplay;
  /** false for a step after one the plan can't pass: the strip shows "not reached" instead of a rating. */
  reached: boolean;
  /** Why the step falls short, in order (empty when it has a path). */
  reasons: ReasonDisplay[];
}

export interface ReasonDisplay {
  /** "Senate" */
  gate: string;
  text: string;
  sources: LinkDisplay[];
  /** Set when the reason names two or more options: the same sentence split around them, so they can show as bullets. */
  list?: ListDisplay;
}

/** A sentence around a list: "House Democrats: opposed to" · [titles] · "" (the tail is empty when only a period followed). */
export interface ListDisplay {
  lead: string;
  items: { text: string; /** "(in your plan)", "(covered by your plan)" */ mark?: string }[];
  tail: string;
}

/** One row of "What it would take". */
export interface ConcessionDisplay {
  /** "If Democrats accepted domestic agency budgets and tariffs in law" */
  heading: string;
  /** "Then the most ambitious plan with a path could save $557 billion more in 2030 and …" */
  added: string;
  /** "Wanted by Democrats in this game:" and the options, each marked when the plan already has it. */
  asks: ListDisplay | null;
}

/** What the player can do when the bill in use can't carry part of the plan (ux-retest P2-C). */
export interface BillActionsDisplay {
  /** "Remove these 3": the selected options the bill can't carry, the button's name, and the toast after it. */
  remove?: { ids: string[]; label: string; name: string; notice: string };
  /** "Switch to a bipartisan bill": another bill that can carry the whole plan (the best-rated one). */
  switchTo?: { vehicle: string; label: string };
}

export interface AssessmentDisplay {
  overall: RatingDisplay;
  steps: StepDisplay[];
  /** "not reached" */
  notReached: string;
  /** "Positions as of Dec 24, 2026" */
  asOf: string;
  stale: boolean;
  /** "Your plan: Long shot (a bipartisan bill)" */
  verdict: string;
  /** When the overall rating is below every step's (an eligibility cap), the engine's reason text for it. */
  cap?: string;
}

// ---- Trades: "What each side needs", the balance of asks, the seat chart -------------------------

export interface LedgerRowDisplay {
  actor: ActorDisplay;
  standing: string;
  standingLabel: string;
  /** The visible text already says the standing ("Opposes: …", a rules-out line), so screen readers skip the label (ux P3 #7). */
  standingInText: boolean;
  /** "Opposes Medicare premiums", "Gets “x” they want": either may be absent. */
  parts: string[];
  /** "2 more asks needed" / "No more asks needed". */
  shortfall: string;
  settled: boolean;
  /** "the President has ruled out …, which a trade can't offset". */
  rulesOut?: string;
  /** Why a side short of asks gets no chip: its asks can't ride this bill, would replace part of the plan, … */
  held?: string;
  /** Chips that reopen no closed gap, then (under their own label) those that would. */
  suggestions: SuggestionDisplay[];
  reopening: SuggestionDisplay[];
}

/** One suggestion chip: the option, its budget effect in each target year, and what it would cost other needed sides. */
export interface SuggestionDisplay {
  id: string;
  title: string;
  /** "2030: −$339B" (short, shown) and "2030: −$339 billion" (read out); `reopens` marks a year whose closed gap it reopens. */
  amounts: { text: string; long: string; cost: boolean; reopens: boolean }[];
  /** "Then Senate Democrats: 1 more ask needed" */
  effects: string[];
}

export interface BalanceDisplay {
  title: string;
  /** The two parties, in the fixed order. `party` is the code ("D"), for the party color. */
  parties: { party: string; label: string; shortfall: number; ruledOut: number; text: string }[];
  /** "= one more ask that side needs", drawn after a box. */
  key: string;
  /** "= a ruled-out item, …", drawn after ⊘ (shown only when one is on the bar). */
  keyRuledOut: string;
}

export interface LedgerDisplay {
  title: string;
  /**
   * Set when the bill can't carry the whole plan ("These rate only the choices in your plan that the funding bill
   * can carry: 2 of 4."). The ledger, its balance and the seat chart rate only what the bill carries, as the gates do.
   */
  scope?: string;
  suggestLabel: string;
  /** "Would reopen your gap:" */
  reopensLabel: string;
  rows: LedgerRowDisplay[];
  /** What each glyph in the rows means: the standings present, in a fixed order. */
  key: { standing: string; label: string }[];
  /** "Key", shown before it. */
  keyLabel: string;
  /** One muted line per side whose votes this bill doesn't need ("House Republicans: not needed to pass the House on …"). */
  notNeeded: string[];
  balance: BalanceDisplay;
}

export interface SeatGroupDisplay {
  /** "Democrats" */
  label: string;
  /** The seat holders' party code ("D", "I"), for the party color. */
  party: string;
  seats: number;
  standing: string;
  standingLabel: string;
}

export interface ChamberSeatsDisplay {
  name: string;
  size: number;
  groups: SeatGroupDisplay[];
  vacancies: number;
  threshold: number;
  /** "218 needed" */
  thresholdLabel: string;
}
