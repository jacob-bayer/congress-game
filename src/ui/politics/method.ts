import { coverageAudit, EVIDENCE, standingTradeBasis, STANDINGS, type Politics, type Rating, type Standing } from '../../engine';
import { h } from '../dom';
import { ratingDisplay } from './adapter';
import { standingGlyph } from './glyphs';
import { ratingEl } from './parts';
import { fill } from './text';

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * "How we rate": the published rules (synthesis §4), rendered from the same content tables the engine
 * applies, the seat arithmetic computed from procedure facts, and the coverage audit (§4.6).
 */
export function renderMethod(p: Politics): DocumentFragment {
  const c = p.content;
  const copy = c.copy;
  const frag = document.createDocumentFragment();
  frag.append(...copy.methodNote.split(/\n\n+/).map((para) => h('p', null, para)));

  if (copy.methodVehicles) {
    const head = [c.chambers.house, c.chambers.senate];
    frag.append(
      h(
        'section',
        { class: 'pol-section' },
        h('h3', null, copy.methodVehicles),
        h(
          'table',
          { class: 'plan-table' },
          h(
            'thead',
            null,
            h('tr', null, h('th', { scope: 'col' }, ''), copy.methodCanCarry ? h('th', { scope: 'col' }, copy.methodCanCarry) : null, head.map((t) => h('th', { scope: 'col', class: 'n' }, t))),
          ),
          h(
            'tbody',
            null,
            p.vehicles.map((v) =>
              h(
                'tr',
                null,
                h('th', { scope: 'row' }, v.name, v.note && h('span', { class: 'stand-date' }, v.note)),
                copy.methodCanCarry ? h('td', null, v.canCarry) : null,
                [v.house, v.senate].map((need) => h('td', { class: 'n' }, `${need.threshold} of ${need.serving}`)),
              ),
            ),
          ),
        ),
        copy.methodOverride && h('p', null, fill(copy.methodOverride, { house: String(p.override.house.threshold), senate: String(p.override.senate.threshold) })),
      ),
    );
  }

  if (copy.methodRatings && copy.shareWhole && copy.sharePart) {
    const rules = c.rules.gate;
    // Each cell as the strip shows it: a "Needs a trade" says which state it is (ux P1-A), and each row names its
    // standing with the glyph and the words the ledger's key uses.
    const cell = (standing: Standing, rating: Rating) => {
      const basis = rating === 'trade' ? standingTradeBasis(standing) : null;
      return h('td', null, ratingEl(ratingDisplay(p, rating, basis ? [basis] : [])));
    };
    frag.append(
      h(
        'section',
        { class: 'pol-section' },
        h('h3', null, copy.methodRatings),
        h(
          'table',
          { class: 'plan-table' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, copy.shareWhole), h('th', { scope: 'col' }, copy.sharePart))),
          h(
            'tbody',
            null,
            STANDINGS.map((standing) =>
              h(
                'tr',
                null,
                h('th', { scope: 'row' }, h('span', { class: 'method-standing' }, standingGlyph(standing), c.standings[standing])),
                cell(standing, rules.whole[standing]),
                cell(standing, rules.part[standing]),
              ),
            ),
          ),
        ),
        copy.methodTrade && h('p', null, copy.methodTrade),
        h('p', null, copy.methodTradeBases),
      ),
    );
  }

  if (copy.methodEvidence) {
    frag.append(h('section', { class: 'pol-section' }, h('h3', null, copy.methodEvidence), h('ol', null, EVIDENCE.map((e) => h('li', null, c.evidence[e])))));
  }

  if (copy.methodCoverage) {
    const audit = coverageAudit(p);
    frag.append(
      h(
        'section',
        { class: 'pol-section' },
        h('h3', null, copy.methodCoverage),
        h(
          'ul',
          null,
          audit.rows.map((row) => {
            const label = p.actorsByRole.get(row.role)?.label ?? row.role;
            return h('li', null, `${label}: `, copy.coverageNoPosition ? fill(copy.coverageNoPosition, { share: percent(row.noPositionShare) }) : percent(row.noPositionShare));
          }),
        ),
        copy.coverageDifference &&
          h('p', null, fill(copy.coverageDifference, { diff: percent(audit.difference), tolerance: percent(audit.tolerance) })),
        audit.documentedReason && h('p', { class: 'caption' }, audit.documentedReason),
      ),
    );
  }
  return frag;
}
