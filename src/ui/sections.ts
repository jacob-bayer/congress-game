import { selectedOverlaps, taxFraction, type DatasetIndex, type Group, type Kind, type Option, type Selection } from '../engine';
import { externalLink, h, setText } from './dom';
import { createJumpBar } from './jump-bar';
import {
  addsToDeficit,
  amountsPhrase,
  coveredNote,
  estimateNote,
  isEstimate,
  kindNote,
  kindPhrase,
  majorityKind,
  optionAmount,
  replacesNote,
  startsLater,
  staticOverlapNote,
} from './option-text';

export interface SectionActions {
  onToggle(id: string): void;
  /**
   * Optional extra block placed right after an option's row (its <label>), not inside it, so its
   * own buttons and links never tick the box. The political layer's stance line uses it.
   */
  decorate?(option: Option, row: HTMLElement): Node | null;
}

/**
 * The option's citation line: an "Estimate" tag where it applies, then "Source: …", linked when
 * the source has a URL. Inside the row's <label>: a link there follows the link and never ticks
 * the box. Null when the option has neither.
 */
function sourceLine(option: Option, years: readonly string[]): HTMLElement | null {
  const estimate = isEstimate(option);
  if (!option.source && !estimate) return null;
  const tag = estimate
    ? [
        h('span', { class: 'estimate-tag', title: estimateNote(years) }, 'Estimate'),
        h('span', { class: 'visually-hidden' }, `: ${estimateNote(years)}`),
        option.source ? ' ' : null,
      ]
    : null;
  const cite = option.source
    ? option.source.url
      ? externalLink(
          option.source.url,
          { class: 'opt-source-link' },
          `Source: ${option.source.text}`,
          h('span', { class: 'ext', 'aria-hidden': 'true' }, ' ↗'),
          h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'),
        )
      : h('span', { class: 'opt-source-text' }, `Source: ${option.source.text}`)
    : null;
  return h('span', { class: 'opt-source' }, tag, cite);
}

/** What `update` needs to restate one option row. */
interface OptionRow {
  row: HTMLElement;
  input: HTMLInputElement;
  /** The "Included in your plan via …" line and its "Use this instead" button: a sibling after the row, attached only while covered. */
  coverLine: HTMLElement;
  coverNote: HTMLElement;
  /** "Choosing it replaces “X” in your plan." inside the row. */
  replaces: HTMLElement;
  /** aria-describedby of the checkbox when nothing covers the option. */
  describedBy: string;
}

export function createSections(index: DatasetIndex, actions: SectionActions) {
  const { years } = index.dataset;
  const rows = new Map<string, OptionRow>();
  let firstOption = true;

  function optionRow(option: Option, sectionKind: Kind) {
    const base = `opt-${option.id}`;
    const input = h('input', { type: 'checkbox', id: base, class: 'check', 'aria-labelledby': `${base}-title` });
    input.addEventListener('change', () => actions.onToggle(option.id));
    // While the plan covers this option, a click on the row (or Space on the box) does nothing:
    // swapping out the bigger option takes the explicit "Use this instead" button.
    input.addEventListener('click', (event) => {
      if (input.getAttribute('aria-disabled') === 'true') event.preventDefault();
    });

    const hint = firstOption
      ? h('span', { class: 'hint', 'aria-hidden': 'true' }, h('span', { class: 'hint-arrow' }, '↑'), 'Check this box')
      : null;
    firstOption = false;

    const note = kindNote(option, sectionKind);
    const kind = taxFraction(option) >= 0.5 ? 'tax' : 'spending';
    const overlapNote = staticOverlapNote(index, option.id);

    const replaces = h('span', { class: 'replaces-note', id: `${base}-replaces`, hidden: true });
    const row = h(
      'label',
      { class: `option kind-${kind}${addsToDeficit(option) ? ' is-cost' : ''}`, for: base, 'data-id': option.id },
      h('span', { class: 'control' }, input, hint),
      h(
        'span',
        { class: 'text' },
        h('span', { class: 'title', id: `${base}-title` }, option.title),
        option.description && h('span', { class: 'desc', id: `${base}-desc` }, option.description),
        note && h('span', { class: 'kind-note' }, note),
        overlapNote && h('span', { class: 'overlap-note', id: `${base}-overlap` }, overlapNote),
        replaces,
        sourceLine(option, years),
        h('span', { class: 'visually-hidden', id: `${base}-sr` }, `${amountsPhrase(option, years)} ${kindPhrase(option)}`.trim()),
      ),
      h(
        'span',
        { class: 'nums', 'aria-hidden': 'true' },
        years.map((year) => {
          const value = option.savings[year] ?? 0;
          return h(
            'span',
            { class: `num${value < 0 ? ' is-cost' : ''}` },
            h('span', { class: 'num-year' }, `${year}: `),
            optionAmount(value),
            startsLater(option, years, year) && h('span', { class: 'num-note' }, ' starts later'),
          );
        }),
      ),
    );
    // Screen readers hear the amounts and kind, the description, then any overlap ("Already
    // includes …"), so the deselection a click may cause is never a surprise.
    const describedBy = [`${base}-sr`, option.description && `${base}-desc`, overlapNote && `${base}-overlap`, `${base}-replaces`]
      .filter(Boolean)
      .join(' ');
    input.setAttribute('aria-describedby', describedBy);

    // Shown only while a selected option contains or overlaps this one (update() attaches it right
    // after the row). A sibling, not inside the <label>, so the button never ticks the box.
    const coverNote = h('span', { class: 'cover-note', id: `${base}-cover` });
    // Several can show at once: the hidden part names the option, so each button has its own name
    // ("Use this instead (Cut foreign aid …)"), which still starts with what the button says.
    const useInstead = h(
      'button',
      { type: 'button', class: 'btn cover-btn', 'aria-describedby': `${base}-cover` },
      'Use this instead',
      h('span', { class: 'visually-hidden' }, ` (${option.title})`),
    );
    useInstead.addEventListener('click', () => {
      actions.onToggle(option.id);
      // The button goes away with the cover line; keep focus on the row, now selected.
      input.focus({ preventScroll: true });
    });
    const coverLine = h(
      'div',
      { class: 'cover-line', 'data-id': option.id },
      h('span', { class: 'cover-mark', 'aria-hidden': 'true' }, '✓'),
      coverNote,
      useInstead,
    );
    rows.set(option.id, { row, input, coverLine, coverNote, replaces, describedBy });
    const extra = actions.decorate?.(option, row);
    return extra ? [row, extra] : row;
  }

  function groupBlock(group: Group, sectionKind: Kind) {
    const labelId = `grp-${group.id}`;
    return h(
      'div',
      { class: `group${group.exclusive ? ' is-exclusive' : ''}`, role: 'group', 'aria-labelledby': labelId },
      h('p', { class: 'group-label', id: labelId }, group.label, group.exclusive ? ': choose one or none' : ''),
      group.options.map((o) => optionRow(o, sectionKind)),
    );
  }

  const sectionEls: HTMLElement[] = [];
  const el = h(
    'div',
    { class: 'categories' },
    index.dataset.categories.map((category) => {
      const headingId = `cat-${category.id}`;
      const sectionKind = majorityKind(category);
      const section = h(
        'section',
        { class: 'category', 'aria-labelledby': headingId },
        h(
          'div',
          { class: 'category-head' },
          // Focusable from script: the phone jump bar moves focus here.
          h('h2', { class: 'category-title', id: headingId, tabindex: '-1' }, category.title),
          h(
            'div',
            { class: 'col-head', 'aria-hidden': 'true' },
            h('span', { class: 'col-caption' }, 'Projected savings to deficit in:'),
            years.map((year) => h('span', { class: 'col-year' }, year)),
          ),
        ),
        category.intro && h('p', { class: 'category-intro' }, category.intro),
        h(
          'div',
          { class: 'category-items' },
          category.items.map((item) => (item.type === 'group' ? groupBlock(item, sectionKind) : optionRow(item, sectionKind))),
        ),
      );
      sectionEls.push(section);
      return section;
    }),
  );
  const jumpBar = createJumpBar(index.dataset.categories, sectionEls);

  return {
    el,
    /** The phone section jump bar; app.ts places it in the compact bar. */
    jumpBar,
    update(selection: Selection) {
      for (const [id, r] of rows) {
        const on = selection.has(id);
        if (r.input.checked !== on) r.input.checked = on;
        r.row.classList.toggle('is-selected', on);

        // P2-3: an option the plan already covers reads as included, not as a live checkbox.
        const overlaps = selectedOverlaps(index, selection, id);
        const note = coveredNote(overlaps);
        r.row.classList.toggle('is-covered', note !== null);
        // Contained in a selected option (a dimmed check), or only overlapping one (an empty box).
        r.row.classList.toggle('is-overlap', note !== null && overlaps.includedIn.length === 0);
        if (note === null) {
          r.input.removeAttribute('aria-disabled');
          r.input.setAttribute('aria-describedby', r.describedBy);
          r.coverLine.remove();
        } else {
          r.input.setAttribute('aria-disabled', 'true');
          // The live note replaces the static "Already included in …" note while it shows.
          const describedBy = r.describedBy.split(' ').filter((ref) => !ref.endsWith('-overlap'));
          r.input.setAttribute('aria-describedby', [r.coverNote.id, ...describedBy].join(' '));
          setText(r.coverNote, note);
          if (r.row.nextElementSibling !== r.coverLine) r.row.after(r.coverLine);
        }
        const replaces = replacesNote(overlaps.includes);
        r.replaces.hidden = replaces === null;
        setText(r.replaces, replaces ?? '');
      }
    },
  };
}
