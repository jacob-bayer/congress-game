/**
 * The political layer's contract (docs/politics/00-synthesis.md §3–4): the shapes of
 * data/facts/positions.json, data/facts/procedure.json and data/content/politics-2026.json, the
 * compiled `Politics`, and the result types the UI renders. Rules name roles, never parties: party
 * ids appear only in procedure facts and in content labels.
 */
import type { ContextClaim, FactSource, SourceEntry } from './facts';

// ---- Vocabularies ---------------------------------------------------------------------------------

/** The five actors, in the fixed display order (majority first is a fact, not a preference). */
export const ROLES = ['president', 'house-majority', 'house-minority', 'senate-majority', 'senate-minority'] as const;
export type Role = (typeof ROLES)[number];

/** Strongest support first. `none` ("no public position found") is the default and is never inferred. */
export const STANCES = ['wants', 'open', 'divided', 'opposes', 'rules-out', 'none'] as const;
export type Stance = (typeof STANCES)[number];

/** The evidence ladder, strongest first (§4.1). */
export const EVIDENCE = ['formal', 'official', 'reported', 'inferred'] as const;
export type Evidence = (typeof EVIDENCE)[number];

/** How closely the cited statement matches the option's scale (§4.1). */
export const FITS = ['exact', 'similar', 'directional'] as const;
export type Fit = (typeof FITS)[number];

/** Commitments that apply to a plan as a whole. `net-tax-increase`: fires only if the plan's tax-kind savings sum above zero in either target year. */
export const SCOPES = ['net-tax-increase'] as const;
export type Scope = (typeof SCOPES)[number];

/** Table order, which is also the tie-break order for "Best available" (§4.3). These ids appear in share links. */
export const VEHICLES = ['funding-bill', 'reconciliation', 'sixty-vote-bill'] as const;
export type Vehicle = (typeof VEHICLES)[number];

export const ELIGIBILITY_STATUSES = ['eligible', 'contested', 'ineligible'] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];

/** Best first: Has a path · Needs a trade · Long shot · No path in 2027. */
export const RATINGS = ['path', 'trade', 'long-shot', 'no-path'] as const;
export type Rating = (typeof RATINGS)[number];

/** An actor's standing on a plan (§4.2), best first. `offset` = every opposed area offset and a known position on every item (rating-options B). */
export const STANDINGS = ['supports', 'offset', 'divided', 'opposed', 'ruled-out'] as const;
export type Standing = (typeof STANDINGS)[number];

/**
 * Why a step (or a plan) rates "Needs a trade" (ux P1-A): the rating covers four states, and every place it
 * appears says which. A trade already in the plan (`offset`); a needed side divided, or with no public position
 * (`divided`); some votes needed from a side that opposes part of the plan, which more asks could offset
 * (`opposed`); whether the bill can carry an option is unsettled (`contested`). Fixed order.
 */
export const TRADE_BASES = ['offset', 'divided', 'opposed', 'contested'] as const;
export type TradeBasis = (typeof TRADE_BASES)[number];

/** "whole" = the gate needs the role nearly united; "part" = it needs only some of its members. */
export type Share = 'whole' | 'part';
export type Chamber = 'house' | 'senate';
/** Fixed institution order. */
export const GATES = ['house', 'senate', 'president'] as const;
export type Gate = (typeof GATES)[number];

/** How a chamber passes something: a majority of those serving, cloture (three-fifths of senators sworn), or two-thirds (a veto override). */
export type VoteRule = 'majority' | 'cloture' | 'two-thirds';

// ---- data/facts/positions.json --------------------------------------------------------------------

/** What a position covers: a whole area, or specific fact ids (which override the area's cell). */
export type AppliesTo = { area: string } | { factIds: string[] };

export interface PositionRecord {
  /** Stable id (lowercase, digits, hyphens), cited by reasons and rating diffs. */
  id: string;
  actor: Role;
  appliesTo: AppliesTo;
  stance: Stance;
  evidence: Evidence;
  fit: Fit;
  /** Verbatim and short. Required unless evidence is `inferred`. */
  quote?: string;
  /** "Our read": required when evidence is `inferred`. Our words, so the vocabulary lint applies. */
  rationale?: string;
  source: FactSource;
  /**
   * Corroborating sources. `reported` needs one (on-record remarks reported by two outlets), and
   * `rules-out` on `official` evidence needs one (repeated official statements).
   */
  additionalSources?: FactSource[];
  /** The statement's date. */
  asOf: string;
  /** When a reviewer last checked the quote against the archived source. */
  verifiedOn: string;
  /** Two distinct reviewers accept a record before it ships; records with fewer are drafts. */
  reviewers: string[];
  scope?: Scope;
  /** Bloc notes and other context (our words, linted). Shown to players in the "Why" panel. */
  notes?: string;
  /**
   * For maintainers, never rendered: how the record was coded, internal references, and what new
   * evidence would change it ("once a source confirms the signing, the evidence becomes formal").
   */
  researchNotes?: string;
}

export interface PositionsFile {
  /** Area id → the fact ids it covers. Every shipped fact id belongs to exactly one area. */
  areas: Record<string, string[]>;
  positions: PositionRecord[];
}

// ---- data/facts/procedure.json --------------------------------------------------------------------

/** A dated, cited fact. */
export interface Dated {
  asOf: string;
  source: FactSource;
}

export interface SeatCount {
  /** Party code, e.g. "D", "R", "I". Labels come from content. */
  party: string;
  seats: number;
  /** For independents: the caucus they sit with (a party code). Defaults to `party`. */
  caucusesWith?: string;
}

export interface Vacancy {
  /** e.g. "MN-02" or "Minnesota (Class 2)". */
  seat: string;
  /** Party code of the last holder. */
  lastHeldBy: string;
  since: string;
  source: FactSource;
}

export interface ChamberRecord extends Dated {
  size: number;
  /** Seats filled, by party. Seats plus vacancies must sum to `size`. */
  seats: SeatCount[];
  vacancies: Vacancy[];
  /** The majority caucus (a party code). Exactly two caucuses per chamber. */
  majority: string;
}

export interface VehicleRule {
  /** How the Senate passes it while the filibuster stands. */
  senate: 'cloture' | 'majority';
  /** Legal citations (e.g. Budget Act §310(e), §310(g), §313). */
  citations: FactSource[];
}

/** One tagging decision: these fact ids on this vehicle have this status, with a citation. */
export interface EligibilityRule {
  id: string;
  vehicle: Vehicle;
  status: EligibilityStatus;
  factIds: string[];
  /** Required unless status is `eligible`. */
  source?: FactSource;
  notes?: string;
}

export interface ProcedureFile {
  house: ChamberRecord;
  senate: ChamberRecord;
  president: Dated & { party: string };
  /** Breaks Senate ties. */
  vicePresident: Dated & { party: string };
  filibuster: Dated & { inEffect: boolean };
  budgetResolution: Dated & { adopted: boolean };
  /** Citations for the vote rules the engine applies (Senate Rule XXII; U.S. Const. art. I §7). */
  rules: { cloture: FactSource; override: FactSource };
  vehicles: Record<Vehicle, VehicleRule>;
  /** Every shipped fact id × every vehicle must be covered exactly once. */
  eligibility: EligibilityRule[];
}

// ---- data/content/politics-2026.json --------------------------------------------------------------

export interface PartyLabels {
  /** "Democrats" */
  plural: string;
  /** "Democratic" */
  adjective: string;
  /** "D" */
  short: string;
}

export interface VehicleContent {
  id: Vehicle;
  /**
   * A claim id in data/facts/context.json whose value is a date (YYYY-MM-DD). This vehicle's strings
   * may then use `{deadline}` ("March 19, 2027") and `{deadline.short}` ("March 19"), filled at compile time.
   */
  deadline?: string;
  /** "{deadline.short} funding bill" */
  name: string;
  /** Short form for the gate strip, e.g. "a 60-vote bill". */
  short: string;
  description: string;
  /** What can ride it, in a line. */
  canCarry: string;
  /** Shown whenever the vehicle is in play (e.g. "Sets fiscal 2027 only …"). */
  note?: string;
}

export interface WindowContent {
  id: string;
  /** A claim id in data/facts/context.json: the forcing event and its date. */
  claim: string;
  /** Area ids this window may unblock. Windows are listed in date order; the first match wins. */
  areas: string[];
  /** Player wording, e.g. "As the Social Security trust fund nears depletion". */
  text: string;
}

/** The reason templates the engine emits; content supplies the words. */
export const REASON_TEMPLATES = [
  'ineligible',
  'contested',
  'threshold-majority',
  'threshold-minority',
  'threshold-unreachable',
  'president-signs',
  'override',
  'standing-ruled-out',
  'standing-opposed',
  'standing-offset',
  'standing-divided',
  'standing-no-position',
  'asks',
] as const;
export type ReasonTemplate = (typeof REASON_TEMPLATES)[number];

export interface RatingRules {
  /** §4.4 standing → gate rating, per share. */
  gate: Record<Share, Record<Standing, Rating>>;
  /** An override is never rated better than this (Long shot). */
  overrideCap: Rating;
  /** A contested item caps the rating at this (Needs a trade). */
  contestedCap: Rating;
  /** An ineligible item gives this (No path on this vehicle). */
  ineligible: Rating;
  /** The overlap plan keeps options that rate at least this on their own (Needs a trade). */
  overlapFloor: Rating;
}

export interface StalenessRule {
  /** A cell older than this many days is stale. */
  days: number;
  /** The tighter limit while a deadline is near. */
  nearDeadlineDays: number;
  /** "Near" = a deadline within this many days. */
  deadlineWithinDays: number;
  /** Claim ids (context.json, full-date values) that tighten the limit for every cell. Windows tighten it for their areas. */
  deadlines: string[];
}

/** Player-facing copy the layer needs. `{x}` placeholders are filled by the describe* helpers. */
export interface PoliticsCopy {
  viewBudget: string;
  viewLaw: string;
  /** The quiet link under the split and in the completion panel ("Could it pass? ▸", the view's own name; ux-retest P3 #1). */
  entryLink: string;
  betaLabel: string;
  /** The bill as the first step of the gate strip and the debrief ("Bill: No path in 2027"). */
  gateBill: string;
  /** A step after one the plan can't pass ("House: not reached"). */
  gateNotReached: string;
  /** `{rating}`, `{basis}`: a "Needs a trade" with the state it is ("Needs a trade (trade in place)", ux P1-A). */
  ratingBasis: string;
  /** The bill gate's action when the bill can't carry part of the plan: `{count}` ("Remove these 3"), and its one-option form. */
  removeIneligible: string;
  removeIneligibleOne: string;
  /** `{vehicle}`: the same button's accessible name. */
  removeIneligibleName: string;
  /** `{count}`, `{vehicle}`: the toast after it (with Undo), and its one-option form. */
  removedNotice: string;
  removedNoticeOne: string;
  /** `{vehicle}`: the bill gate's other action, when another bill can carry the whole plan. */
  switchVehicle: string;
  /** `{date}` */
  positionsAsOf: string;
  /** `{date}`: shown on a stale cell's Why row. */
  lastConfirmed: string;
  /** `{rating}` */
  onItsOwn: string;
  /** Footer under the per-option Why rows. */
  optionAloneFooter: string;
  /** Replaces an option's glyph line when no actor has a known position (five "?" would say nothing). */
  stanceNoneFound: string;
  /** The line under a selected option the chosen bill can't carry (it stays in the plan). */
  notOnVehicle: string;
  /** `{vehicle}`: the tag on each option the bill in use can't carry ("Can't ride a reconciliation bill", ux-retest P2-C). */
  rideTag: string;
  /** The label of the bill picker ("Bill"). */
  vehicleLabel: string;
  debriefTitle: string;
  /** `{rating}`, `{vehicle}` */
  debriefVerdict: string;
  debriefWhy: string;
  /** The overlap plan's name; it names the rating its options are held to (rules.overlapFloor), so it matches the rating it gets (ux P1-A). */
  debriefOverlap: string;
  overlapCaption: string;
  /** `{vehicle}`: in place of the overlap plan's savings when no option on that bill qualifies. */
  overlapEmpty: string;
  /** `{count}`: under the overlap plan, the options left out because no role has a coded stance on them. */
  overlapLeftOut: string;
  /** The same line when exactly one option is left out. */
  overlapLeftOutOne: string;
  /** The politics view with nothing selected. */
  emptyPlan: string;
  /** `{from}`, `{to}`: the range of statement dates bearing on the plan. */
  positionsRange: string;
  /** The balance bar's key; the UI draws the box before it. */
  balanceKey: string;
  /** The key for the ruled-out box. */
  balanceKeyRuledOut: string;
  // Trade help: the ledger, the balance bar, tags and the seat charts.
  ledgerTitle: string;
  /** One line under "What each side needs" that says what an ask is (the word is used everywhere after). */
  asksExplained: string;
  /** `{areas}` */
  ledgerOpposed: string;
  /** `{options}` */
  ledgerWanted: string;
  /** `{count}` */
  ledgerShortfall: string;
  ledgerShortfallOne: string;
  ledgerSettled: string;
  /** `{actor}` (in-sentence label), `{options}` */
  ledgerRulesOut: string;
  /** `{rating}`: the settled line for a side whose opposition is offset by asks (its step still rates below Has a path). */
  ledgerOffset: string;
  /** `{count}`, `{rating}`: the settled line for a side that is divided or has no position on part of the plan, when that rates below Has a path. */
  ledgerDivided: string;
  ledgerSuggest: string;
  /** "Key": before the ledger's glyph key (ux-retest P3 #4), and the name of the table's key. */
  keyLabel: string;
  /** Label before suggestions that would reopen a closed gap (listed after the safe ones). */
  ledgerReopens: string;
  /** `{actor}` (in-sentence label), `{what}` (a shortfall line or a standing label): what a suggestion would cost another needed side. */
  ledgerEffect: string;
  /** Why a side short of asks gets no suggestion. `{options}`, `{vehicle}` (forms), `{carrier}` (another bill's short name). */
  ledgerHeldVehicle: string;
  /** `{options}`, `{replaced}` */
  ledgerHeldReplace: string;
  /** `{options}`: asks that would make something the side has ruled out apply. */
  ledgerHeldUndercut: string;
  /** `{actor}` (in-sentence label): the side wants no option in the game. */
  ledgerHeldNone: string;
  /** `{actor}` (in-sentence label): every option the side wants is already in the plan. */
  ledgerHeldAllIn: string;
  /** `{actor}`, `{chamber}`, `{vehicle}` (forms): a side whose votes the bill doesn't need, listed after the needed ones. */
  ledgerNotNeeded: string;
  /** `{vehicle}` (forms), `{count}`, `{total}`: above the ledger and the seat chart when the bill can't carry the whole plan (they rate only what it carries). */
  ledgerScope: string;
  /** After an ask in "Wanted by … in this game" that a bigger option in the plan already includes. */
  askCovered: string;
  /** After an ask in "Wanted by … in this game" (the debrief's "What it would take") that the plan already has. */
  askInPlan: string;
  balanceTitle: string;
  /** `{party}`, `{count}` */
  balanceLabel: string;
  /** `{party}` */
  balanceLabelOne: string;
  /**
   * `{total}`, `{parts}`: a party's count split by where its asks are needed, when that is more than one place:
   * "Democrats: 5 more asks needed (House 2, Senate 3)", since one ask can count in both chambers (ux-retest P3 #3).
   */
  balanceSplit: string;
  /** `{where}`, `{count}`: one part, "House 2". */
  balanceSplitPart: string;
  /** `{party}` */
  balanceSettled: string;
  wantedBy: string;
  wantedFilter: string;
  filterAll: string;
  /** `{actor}`: shown when no option is listed as wanted by the side picked in the filter. */
  filterEmpty: string;
  /** The button that clears the filter. */
  filterShowAll: string;
  seatCaption: string;
  /** `{count}` */
  seatThreshold: string;
  debriefTake: string;
  /** `{party}`, `{areas}` */
  concessionOne: string;
  /** `{areas}` */
  concessionBoth: string;
  /** `{party}`, `{asks}` */
  concessionAsks: string;
  /** `{near}`, `{nearYear}`, `{long}`, `{longYear}`: what a concession adds over the most ambitious plan. */
  concessionAdded: string;
  debriefWhen: string;
  /** `{area}`: an area with no mapped window. */
  noWindow: string;
  tableTitle: string;
  /** The area column header. */
  tableArea: string;
  /** `{option}`: the sub-row prefix for an option override. */
  tableOverride: string;
  /** Above the table: what its rows cover (areas, and option overrides), and that a plan is rated as a whole. */
  tableIntro: string;
  /** `{days}`, `{near}` (content.staleness): what an italic date in the table means, shown when one is there (ux-retest P3 #6). */
  tableStale: string;
  methodTitle: string;
  methodNote: string;
  /** Heading for the vehicles × steps table, and its "can carry" column header. */
  methodVehicles: string;
  methodCanCarry: string;
  /** `{house}`, `{senate}`: the override thresholds. */
  methodOverride: string;
  /** Heading for the standing → rating table, and its two column headers. */
  methodRatings: string;
  shareWhole: string;
  sharePart: string;
  methodTrade: string;
  /** What "Needs a trade" can mean, in the words the game shows after it (content.tradeBases). */
  methodTradeBases: string;
  /** Heading for the evidence ladder (strongest first). */
  methodEvidence: string;
  methodCoverage: string;
  /** `{share}` */
  coverageNoPosition: string;
  /** `{diff}`, `{tolerance}` */
  coverageDifference: string;
}

export interface OptionNoteContent {
  /** Stable id (lowercase, digits, hyphens). */
  id: string;
  factIds: string[];
  text: string;
  /** Fact id → the context.json claims that back the note for that option (each fact in `factIds` needs at least one). */
  claims: Record<string, string[]>;
}

export interface PoliticsContent {
  id: string;
  parties: Record<string, PartyLabels>;
  chambers: Record<Chamber, string>;
  /** Labels per role; `{party}` and `{chamber}` are filled from procedure and `parties`. */
  actorLabels: Record<Role, string>;
  /** Short labels for the stance line, e.g. "House {short}". */
  actorShortLabels: Record<Role, string>;
  /** In-sentence labels ("the President"), used by `{actor.inline}`; a role left out falls back to `actorLabels`. */
  actorInlineLabels?: Partial<Record<Role, string>>;
  /** Table order (also the "Best available" tie-break order). */
  vehicles: VehicleContent[];
  bestAvailable: string;
  /** Must match the areas in positions.json exactly. */
  areas: Record<string, { label: string; /** In-sentence form ("tariffs in law"); defaults to `label`. */ inline?: string }>;
  stances: Record<Stance, { label: string; glyph: string }>;
  evidence: Record<Evidence, string>;
  /** The same, short, for each Why row ("Formal document"); "How we rate" keeps the full definitions (ux-retest P3 #5). */
  evidenceShort: Record<Evidence, string>;
  fits: Record<Fit, string>;
  standings: Record<Standing, string>;
  /** `short` is for the phone bar. */
  ratings: Record<Rating, { label: string; short: string }>;
  /** The words after a "Needs a trade" rating that say which state it is ("trade in place"), per basis (ux P1-A). */
  tradeBases: Record<TradeBasis, string>;
  /** `{threshold}` is filled from the vehicle's vote rule, e.g. "Senate ({threshold})". */
  gateLabels: Record<Gate, string>;
  eligibility: Record<EligibilityStatus, string>;
  rules: RatingRules;
  /** Needs-language only. Placeholders like `{actor}` must be params the engine supplies. */
  reasons: Record<ReasonTemplate, string>;
  windows: WindowContent[];
  copy: PoliticsCopy;
  staleness: StalenessRule;
  coverage: {
    /** Max difference between the two parties' "no public position" shares. */
    tolerance: number;
    /** Set to accept a larger difference; published in the method note. */
    documentedReason?: string;
  };
  /** Notes shown on options in the politics view, keyed by fact id (e.g. the executive-action note). They never change a rating. */
  optionNotes?: OptionNoteContent[];
  /** Case-insensitive; matched as words or phrases in every content string, rationale and note. */
  bannedWords: string[];
}

// ---- Compiled ---------------------------------------------------------------------------------------

/** Everything compilePolitics needs from the facts side. */
export interface PoliticsFacts {
  sources: { sources: SourceEntry[] };
  positions: PositionsFile;
  procedure: ProcedureFile;
  context: { claims: ContextClaim[] };
}

export interface Actor {
  role: Role;
  chamber: Chamber | null;
  /** Party code (the caucus, for chamber roles). */
  party: string;
  /** "House Democrats", "The President" */
  label: string;
  /** "D", "President" */
  shortLabel: string;
  /** The label mid-sentence: "the President", "House Democrats". */
  inlineLabel: string;
  /** "House", "Senate", or null for the President. */
  group: string | null;
}

/** A citation resolved against the manifest, ready to link. */
export interface ResolvedSource {
  sourceId: string;
  locator?: string;
  /** The deep link if the citation has one, else the manifest URL. */
  url: string | null;
  archiveUrl: string | null;
  title: string;
  publisher: string;
  date: string;
}

/** A chamber's arithmetic for one vote rule, computed from seats. */
export interface ChamberNeed {
  chamber: Chamber;
  rule: VoteRule;
  /** Members serving (size minus vacancies). */
  serving: number;
  /** Votes required. */
  threshold: number;
  majorityParty: string;
  majoritySeats: number;
  minorityParty: string;
  minoritySeats: number;
  /** Votes needed from the minority (0 when the majority alone suffices). */
  need: number;
  /** The VP's tie-break counts toward the threshold. */
  tieBreak: boolean;
  /** false when even every member of both caucuses can't reach the threshold. */
  reachable: boolean;
}

export interface VehicleInfo extends VehicleContent {
  senateRule: VoteRule;
  citations: FactSource[];
  house: ChamberNeed;
  senate: ChamberNeed;
}

export interface AreaInfo {
  id: string;
  label: string;
  /** The label mid-sentence ("tariffs in law"). */
  inlineLabel: string;
  factIds: string[];
  /** Shipped option ids in page order. */
  optionIds: string[];
}

export interface CompiledPosition extends PositionRecord {
  /** Shipped option ids this record covers. */
  optionIds: string[];
}

export interface EligibilityCell {
  status: EligibilityStatus;
  rule: string;
  source?: FactSource;
}

export interface Politics {
  content: PoliticsContent;
  actors: Actor[];
  actorsByRole: Map<Role, Actor>;
  vehicles: VehicleInfo[];
  vehiclesById: Map<Vehicle, VehicleInfo>;
  override: { house: ChamberNeed; senate: ChamberNeed };
  areas: AreaInfo[];
  areasById: Map<string, AreaInfo>;
  /** Option id → area id (absent when its fact has no area yet). */
  areaOf: Map<string, string>;
  /** Shipped (reviewed) positions by id. */
  positions: Map<string, CompiledPosition>;
  /** Ids of records left out because they lack two reviewers. They never ship. */
  drafts: string[];
  /** Option id → vehicle → eligibility. */
  eligibility: Map<string, Record<Vehicle, EligibilityCell>>;
  procedure: ProcedureFile;
  sources: Map<string, SourceEntry>;
  claims: Map<string, ContextClaim>;
  /** Latest `verifiedOn` among shipped positions ("Positions as of"), or null if there are none. */
  checkedOn: string | null;
  /** The date staleness is judged against (compile option), or null to skip staleness. */
  today: string | null;
  /** Option id → notes for the politics view (content.optionNotes), in content order. Absent when an option has none. */
  optionNotes: Map<string, Array<{ id: string; text: string; claims: string[] }>>;
  /** Internal lookup: role → option id → candidate cells, most specific first. */
  cellIndex: Map<Role, Map<string, CompiledPosition[]>>;
}

// ---- Results -----------------------------------------------------------------------------------------

/** One actor's resolved cell for one option. */
export interface Cell {
  role: Role;
  stance: Stance;
  /** null for "no public position found". */
  position: CompiledPosition | null;
  /** Whether the cell came from an option override, the area, or the default. */
  via: 'option' | 'area' | 'none';
  /** The position's source (and corroborating sources), resolved. Empty for no position. */
  sources: ResolvedSource[];
  /** Older than the staleness limit on `Politics.today`. */
  stale: boolean;
}

export type ReasonParam =
  | { type: 'number'; value: number }
  | {
      type: 'options';
      ids: string[];
      /** Ids in `ids` the plan already covers through a selected option that includes them (shown with `copy.askCovered`). */
      covered?: string[];
    }
  | { type: 'areas'; ids: string[] }
  | { type: 'actor'; role: Role }
  | { type: 'party'; party: string }
  | { type: 'chamber'; chamber: Chamber }
  | { type: 'vehicle'; vehicle: Vehicle }
  | { type: 'rating'; rating: Rating };

export interface ReasonSource {
  kind: 'position' | 'eligibility' | 'procedure' | 'claim';
  /** Position id, eligibility rule id, procedure path (e.g. "senate", "rules.cloture") or claim id. */
  id: string;
  source: FactSource;
  asOf?: string;
}

/** A structured reason: the engine never writes copy; `formatReason` fills the content template. */
export interface Reason {
  template: ReasonTemplate;
  params: Record<string, ReasonParam>;
  sources: ReasonSource[];
}

export interface RoleStanding {
  role: Role;
  standing: Standing;
  /** Selected option ids (eligible or contested on the vehicle), page order, by resolved cell. */
  ruledOut: string[];
  opposed: string[];
  /** Areas containing an `opposes` cell: what the trade rule counts. */
  opposedAreas: string[];
  wanted: string[];
  divided: string[];
  /** Cells with no public position. */
  unknown: string[];
  /** Ids of the positions that bear on the plan. */
  positions: string[];
}

export interface RoleStep {
  role: Role;
  share: Share;
  standing: RoleStanding;
  rating: Rating;
}

export interface OverrideResult {
  /** Capped at `rules.overrideCap`. */
  rating: Rating;
  uncapped: Rating;
  house: ChamberNeed;
  senate: ChamberNeed;
  steps: RoleStep[];
}

export interface GateResult {
  gate: Gate;
  /** From content gateLabels, e.g. "Senate (60)". */
  label: string;
  rating: Rating;
  /** House and Senate gates: the vote arithmetic. */
  need?: ChamberNeed;
  steps: RoleStep[];
  /** President gate only: the fallback. The gate takes the better of the President and the override. */
  override?: OverrideResult;
  /** Empty when the gate has a path. */
  reasons: Reason[];
}

export interface Assessment {
  vehicle: Vehicle;
  /** The player picked the vehicle, or the engine picked the best one. */
  chosen: 'player' | 'best-available';
  overall: Rating;
  gates: GateResult[];
  /** Selected option ids, page order. */
  ineligible: string[];
  contested: string[];
  /** Eligibility reasons, then each gate's reasons in institution order. */
  reasons: Reason[];
  /** Areas with a selected option that a `rules-out` cell blocks (input for windowsFor). */
  ruledOutAreas: string[];
  /** The newest `asOf` among the positions that bear on the plan, or null. With `asOf`, the strip can show a range. */
  asOfNewest: string | null;
  /** The oldest `asOf` among the positions that bear on the plan, or null. */
  asOf: string | null;
  /** Some position that bears on the plan is stale (never changes a rating; the UI says so). */
  stale: boolean;
  /** Every vehicle's overall rating, table order. */
  byVehicle: Array<{ vehicle: Vehicle; overall: Rating; /** Why it rates "Needs a trade" (empty otherwise). */ bases: TradeBasis[] }>;
}

export interface OverlapPlan {
  vehicle: Vehicle;
  /** Shipped options no role has a coded stance on, page order. They are left out of the search: an unknown is not a path. */
  leftOut: string[];
  /** Option ids in page order. */
  ids: string[];
  near: number;
  long: number;
  assessment: Assessment;
}

export interface Concession {
  /** Party codes relaxed: one party per row (pairs in fixed order), then both. */
  parties: string[];
  /** The plan with those parties' `opposes` cells relaxed to `open`. */
  plan: OverlapPlan;
  /** Added savings over the overlap plan. */
  added: { near: number; long: number };
  /** Areas whose relaxed `opposes` cells the new plan uses. */
  conceded: string[];
  /** Options the relaxed parties want, page order (their savings are their costs). */
  asks: string[];
}

export interface Window {
  area: string;
  /** null when no window is mapped to the area. */
  window: (WindowContent & { claimRecord: ContextClaim }) | null;
}

export interface CoverageRow {
  role: Role;
  party: string;
  /** stance → evidence → count, over areas (a role's cell per area). */
  counts: Record<Stance, Record<Evidence | 'none', number>>;
  /** Share of areas with no public position. */
  noPositionShare: number;
}

export interface CoverageAudit {
  rows: CoverageRow[];
  /** Party code → share of that party's role × area cells with no public position. */
  noPositionByParty: Record<string, number>;
  difference: number;
  tolerance: number;
  ok: boolean;
  documentedReason?: string;
}

export interface StaleCell {
  position: string;
  role: Role;
  asOf: string;
  ageDays: number;
  limitDays: number;
  /** The claim id of the near deadline that tightened the limit, if any. */
  deadline?: string;
}

/** What describeReason / describeWindow / describeConcession return: finished text plus links. */
export interface Described {
  text: string;
  sources: ResolvedSource[];
}

// ---- Trade help (Dec 24, user request) ---------------------------------------------------------------

/** One needed role's side of the trade rule on a plan (§4.2): counts only, no weights. */
export interface LedgerRow {
  role: Role;
  party: string;
  /** The vehicle's gates count this role (the President, each majority, a minority when its votes are needed). */
  needed: boolean;
  standing: Standing;
  /** Area ids holding an `opposes` cell for this role, table order. */
  opposedAreas: string[];
  /** Selected option ids this role wants (each offsets one opposed area). */
  wanted: string[];
  /** max(0, opposedAreas − wanted): wanted items still missing. A rules-out can't be offset, whatever this says. */
  shortfall: number;
  /** Selected option ids whose fired rules-out cell decides this role's standing. */
  ruledOut: string[];
  /** Selected option ids (riding the vehicle) the role is divided on or has no public position on. */
  divided: string[];
  /** The share of the role its step needs: `part` for a minority, `whole` for the President and the majorities. */
  share: Share;
  /** The role's own step rating on this vehicle (rules.gate[share][standing]), before any veto override. */
  rating: Rating;
  /**
   * Up to 3 options that would cut the shortfall (empty when it's 0, something is ruled out, or the role isn't
   * needed): ones that reopen no closed gap first, then ones that leave every other needed role no worse off,
   * then larger long-year savings.
   */
  suggestions: LedgerSuggestion[];
  /** Why no suggestion is offered for a shortfall; null when one is, or none is needed. */
  held: HeldAsks | null;
}

/** A suggested ask and what adding it would do (ux P1-1). The budget effect is the option's own savings. */
export interface LedgerSuggestion {
  id: string;
  /** Target years, near first, whose closed gap adding the option would reopen. */
  reopens: string[];
  /** Other needed roles it would leave worse off by gate rating, actor order. */
  effects: LedgerEffect[];
}

/**
 * Why a needed role short of asks gets no suggestion (ux P2-1): each option it wants that isn't counted yet,
 * by what stops it. All lists empty: every option it wants is already in the plan (`anyWanted`), or it wants none.
 */
export interface HeldAsks {
  /** Wanted options this vehicle can't carry (selected or not) that `carrier` can, page order. */
  offVehicle: string[];
  /** The other vehicle that can carry the most of the plan, then of these asks (table order breaks ties); null when none can. */
  carrier: Vehicle | null;
  /** Wanted options that can't be added without deselecting part of the plan, and the selected options they'd replace. */
  replacing: string[];
  replaced: string[];
  /** Wanted options that would make one of the role's own rules-out cells fire. */
  undercut: string[];
  /** The role wants at least one option in the game. */
  anyWanted: boolean;
}

/** One needed role made worse off by a suggestion, in terms of what it would then need. */
export interface LedgerEffect {
  role: Role;
  /** `asks`: its shortfall rises; `ruled-out`: a rules-out fires; `standing`: its standing slips with no new need (e.g. supports → divided). */
  kind: 'asks' | 'ruled-out' | 'standing';
  /** Its standing and shortfall after the addition. */
  standing: Standing;
  shortfall: number;
}

export interface PartyBalance {
  party: string;
  roles: Role[];
  /** Sum of opposed areas over the party's needed roles. */
  opposed: number;
  /** Sum of wanted items in the plan over those roles. */
  wanted: number;
  shortfall: number;
  /** Roles with a fired rules-out. */
  ruledOut: number;
}

export interface SeatBlock {
  /** The seat holders' party (e.g. "I"). */
  party: string;
  /** The caucus the seats count with. */
  caucus: string;
  seats: number;
  role: Role;
  /** That role's standing on the plan. Shading by party standing, not a vote prediction. */
  standing: Standing;
}

export interface ChamberSeats {
  chamber: Chamber;
  size: number;
  vacancies: number;
  /** Votes needed on the vehicle (same arithmetic as the gates). */
  threshold: number;
  rule: VoteRule;
  parties: SeatBlock[];
}
