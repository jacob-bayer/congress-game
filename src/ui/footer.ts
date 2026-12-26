import type { Dataset } from '../engine';
import { externalLink, h } from './dom';

/** The notes, credits and sources at the foot of the page. */
export function createPageNotes(dataset: Dataset): HTMLElement {
  return h(
    'footer',
    { class: 'page-notes' },
    dataset.notes.map((note, i) => h('p', { class: 'notes' }, i === 0 ? h('span', { class: 'notes-label' }, 'Notes: ') : null, note)),
    dataset.credits && h('p', { class: 'credits' }, dataset.credits),
    dataset.sources.length > 0 &&
      h(
        'p',
        { class: 'sources' },
        h('span', { class: 'sources-label' }, 'Sources: '),
        dataset.sources.flatMap((source, i) => [i > 0 ? '; ' : '', source.url ? externalLink(source.url, null, source.text) : source.text]),
      ),
  );
}
