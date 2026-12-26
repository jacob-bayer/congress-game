/**
 * What the political-layer components render: plain, already-worded values. `adapter.ts` builds
 * them from the engine's structured output and the content wording, so these components never
 * compose political copy themselves (synthesis §3 "UI", §4.6 copy rules).
 */

export type RatingKey = 'path' | 'trade' | 'long-shot' | 'no-path';

export interface RatingDisplay {
  key: RatingKey;
  label: string;
  /** Shorter form for the phone bar, if content has one. */
  short?: string;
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
  /** Set when the option can't ride on the chosen vehicle (dimmed, never deselected). */
  ineligible?: string;
  /** The option's own eligibility reasons on the vehicle (contested or ineligible), with links. */
  notes: ReasonDisplay[];
  /** Informational notes on the option, e.g. that the President can also act by executive action. */
  optionNotes: { text: string; sources: LinkDisplay[] }[];
  /** "Positions on this option alone, as of …" */
  foot?: string;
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
  /** "Asks of Democrats in this game:" and the options, each marked when the plan already has it. */
  asks: ListDisplay | null;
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
