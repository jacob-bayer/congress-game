import {
  formatBillions,
  selectedOverlaps,
  taxFraction,
  type Category,
  type DatasetIndex,
  type Group,
  type Option,
  type Selection,
} from '../engine';
import { h, setText } from './dom';

export interface SectionActions {
  onToggle(id: string): void;
  /**
   * Optional extra block placed right after an option's row (its <label>), not inside it, so its
   * own buttons and links never tick the box. The political layer's stance line uses it.
   */
  decorate?(option: Option, row: HTMLElement): Node | null;
}

/** The kind most options in a category have; used to flag the exceptions. */
function majorityKind(category: Category): 'tax' | 'spending' {
  const options = category.items.flatMap((item) => (item.type === 'group' ? item.options : [item]));
  const tax = options.filter((o) => taxFraction(o) >= 0.5).length;
  return tax > options.length / 2 ? 'tax' : 'spending';
}

/** True when the option adds to the deficit in any target year. */
const addsToDeficit = (option: Option) => Object.values(option.savings).some((v) => v < 0);

/**
 * "Counts as a tax increase" etc. Shown only where the kind differs from the rest of the section
 * (e.g. a tax break under Health Care), and for options that add to the deficit.
 */
export function kindNote(option: Option, sectionKind: 'tax' | 'spending'): string | null {
  if (addsToDeficit(option)) return 'Adds to the deficit';
  const fraction = taxFraction(option);
  if (fraction > 0 && fraction < 1) {
    const taxPct = Math.round(fraction * 100);
    return `Counts as ${taxPct}% tax increase, ${100 - taxPct}% spending cut`;
  }
  const kind = fraction === 1 ? 'tax' : 'spending';
  if (kind === sectionKind) return null;
  return kind === 'tax' ? 'Counts as a tax increase' : 'Counts as a spending cut';
}

/** An option's amount in one year: "$43 billion", and "$0" rather than "$0 billion" (UX P3 #6). */
export function optionAmount(value: number): string {
  return value === 0 ? '$0' : formatBillions(value);
}

/** True when the option saves nothing in `year` but does in a later target year: its savings start later. */
export function startsLater(option: Option, years: readonly string[], year: string): boolean {
  if ((option.savings[year] ?? 0) !== 0) return false;
  return years.slice(years.indexOf(year) + 1).some((later) => (option.savings[later] ?? 0) !== 0);
}

/** "Saves $17 billion in 2015 and adds $38 billion to the deficit in 2030." */
export function amountsPhrase(option: Option, years: readonly string[]): string {
  const parts = years.map((year) => {
    const v = option.savings[year] ?? 0;
    if (v === 0) return `saves nothing in ${year}`;
    return v < 0 ? `adds ${formatBillions(-v)} to the deficit in ${year}` : `saves ${formatBillions(v)} in ${year}`;
  });
  const sentence = parts.join(' and ');
  return `${sentence[0]!.toUpperCase()}${sentence.slice(1)}.`;
}

/** “A”, “A” and “B”, “A”, “B” and “C”. */
function quotedList(options: readonly Option[]): string {
  const names = options.map((o) => `“${o.title}”`);
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * The live note on an option the plan already covers (docs/03, Mechanics: overlapping options),
 * one template for every option: "Included in your plan via “X”." and/or "Overlaps with “Y”,
 * which is in your plan." Null when nothing selected contains or overlaps it.
 */
export function coveredNote(covering: { includedIn: readonly Option[]; overlaps: readonly Option[] }): string | null {
  const parts: string[] = [];
  if (covering.includedIn.length) parts.push(`Included in your plan via ${quotedList(covering.includedIn)}.`);
  if (covering.overlaps.length) {
    parts.push(`Overlaps with ${quotedList(covering.overlaps)}, which ${covering.overlaps.length > 1 ? 'are' : 'is'} in your plan.`);
  }
  return parts.length ? parts.join(' ') : null;
}

/** For an option that contains selected ones: "Choosing it replaces “X” in your plan." */
export function replacesNote(includes: readonly Option[]): string | null {
  return includes.length ? `Choosing it replaces ${quotedList(includes)} in your plan.` : null;
}

/**
 * True when an option's figures aren't CBO's own values for each target year (facts `confidence`
 * other than `cbo-year`): another group's estimate, a 10-year total spread over the years, a
 * scaled or a rough calculation. Datasets without `confidence` (the 2010 fixture) never say so.
 */
export function isEstimate(option: Option): boolean {
  return option.confidence !== undefined && option.confidence !== 'cbo-year';
}

/** Why an option carries the "Estimate" tag, for its tooltip and for screen readers. */
export function estimateNote(years: readonly string[]): string {
  return `Not the Congressional Budget Office’s own figures for ${years.join(' and ')}; derived from the source.`;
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
      ? h(
          'a',
          { class: 'opt-source-link', href: option.source.url, target: '_blank', rel: 'noopener noreferrer' },
          `Source: ${option.source.text}`,
          h('span', { class: 'ext', 'aria-hidden': 'true' }, ' ↗'),
          h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'),
        )
      : h('span', { class: 'opt-source-text' }, `Source: ${option.source.text}`)
    : null;
  return h('span', { class: 'opt-source' }, tag, cite);
}

function kindPhrase(option: Option): string {
  if (addsToDeficit(option)) return '';
  const fraction = taxFraction(option);
  if (fraction === 1) return 'Tax increase.';
  if (fraction === 0) return 'Spending cut.';
  const taxPct = Math.round(fraction * 100);
  return `${taxPct}% tax increase, ${100 - taxPct}% spending cut.`;
}

/**
 * O-3: a row of section chips for phones ("Domestic · Defense · Health …"), with the section on
 * screen marked. It lives in the compact bar, which repeats the scoreboard and is hidden from
 * screen readers, so the chips are a touch and mouse shortcut, out of the tab order: keyboard and
 * screen-reader users move by the section headings. Buttons, not links: a link would replace the
 * plan in the URL. Hidden by CSS on wider screens.
 */
function createJumpBar(categories: readonly Category[], sections: readonly HTMLElement[]): HTMLElement {
  const chips = categories.map((category, i) => {
    const chip = h('button', { type: 'button', class: 'jump-chip', tabindex: '-1' }, category.shortTitle ?? category.title);
    chip.addEventListener('click', () => {
      // The page's scroll padding already clears the compact bar, this row included.
      sections[i]!.scrollIntoView({ block: 'start' });
      chip.blur();
    });
    return chip;
  });
  const bar = h('div', { class: 'jump-bar' }, chips);

  let current = -1;
  let frame = 0;
  const markCurrent = () => {
    frame = 0;
    if (bar.getClientRects().length === 0) return; // not shown (wider screens)
    // The current section is the last one whose heading is within 40 px of the bar (a jump lands
    // it 12 px below, the page's scroll padding).
    const line = Math.max(0, bar.getBoundingClientRect().bottom) + 40;
    let next = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line) next = i;
    });
    if (next === current) return;
    chips[current]?.classList.remove('is-current');
    current = next;
    const chip = chips[current]!;
    chip.classList.add('is-current');
    bar.scrollTo({ left: Math.max(0, chip.offsetLeft - 24) });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(markCurrent);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  schedule();
  return bar;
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

  function optionRow(option: Option, sectionKind: 'tax' | 'spending') {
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
    const title = (id: string) => `“${index.optionsById.get(id)!.title}”`;
    const lists = (a: string, b: string) => index.includes.get(a)?.has(b) ?? false;
    const conflicts = index.options.filter((o) => index.conflicts.get(option.id)?.has(o.id)).map((o) => o.id);
    const includes = conflicts.filter((id) => lists(option.id, id) && !lists(id, option.id));
    const includedIn = conflicts.filter((id) => lists(id, option.id) && !lists(option.id, id));
    const overlaps = conflicts.filter((id) => lists(id, option.id) && lists(option.id, id));
    const overlapNote = [
      includes.length ? `Already includes ${includes.map(title).join(', ')}.` : '',
      includedIn.length ? `Already included in ${includedIn.map(title).join(', ')}.` : '',
      overlaps.length ? `Overlaps with ${overlaps.map(title).join(', ')}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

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
    const useInstead = h('button', { type: 'button', class: 'btn cover-btn', 'aria-describedby': `${base}-title ${base}-cover` }, 'Use this instead');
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

  function groupBlock(group: Group, sectionKind: 'tax' | 'spending') {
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
          h('h2', { class: 'category-title', id: headingId }, category.title),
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
