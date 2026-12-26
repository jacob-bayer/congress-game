/**
 * The political layer's rules (docs/politics/00-synthesis.md §4). Pure: no DOM, no JSON imports.
 * Rules name roles, never parties; party codes only flow through to labels. The engine writes no
 * copy: reasons are structured, and the describe* helpers fill content templates.
 *
 * This file is the layer's public face: it re-exports, by name, what index.ts may expose. The rules live in
 * politics-cells (ratings, cells, standing), politics-assess (gates, assessPlan), politics-debrief (overlap
 * plan, concessions, windows), politics-trades (ledger, balance, seats), politics-audit (coverage, staleness)
 * and politics-describe (every sentence). Their internal helpers stay out of the public API.
 */
export { areaCell, areaOverrides, atLeast, betterRating, cellsFor, eligibilityFor, partyOrder, wantedBy, worseRating } from './politics-cells';
export { assessOption, assessPlan, standingTradeBasis, tradeBases } from './politics-assess';
export { overlapPlan, uncodedOptions, whatItWouldTake, windowsFor } from './politics-debrief';
export { chamberSeats, partyBalance, tradeLedger } from './politics-trades';
export { coverageAudit, staleCells } from './politics-audit';
export {
  describeBalance,
  describeConcession,
  describeLedgerRow,
  describeLedgerScope,
  describeLeftOut,
  describeOverlapEmpty,
  describeReason,
  describeSeatThreshold,
  describeTradeBasis,
  describeWindow,
  optionNotes,
} from './politics-describe';
