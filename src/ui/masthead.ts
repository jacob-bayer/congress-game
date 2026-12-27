import type { Dataset } from '../engine';
import { h } from './dom';

/**
 * The page header: the title, then the task in one bold sentence, then the context paragraph
 * (UX P2-14: the task used to come last). On phones the context folds behind a "More context"
 * button, so the first option is on the first screen; wider screens always show it. A dataset
 * without a task line (the 2010 fixture) shows its intro as before. A placeholder dataset (dev only)
 * opens with a banner saying its figures are dummies.
 */
export function createMasthead(dataset: Dataset): HTMLElement {
  const banner = dataset.placeholder
    ? h(
        'p',
        { class: 'placeholder-banner', role: 'note' },
        h('strong', null, 'Placeholder data. '),
        'Every figure on this page is a dummy value for development, not a real estimate.',
      )
    : null;
  const title = h('h1', null, dataset.title);
  const intro = h('p', { class: 'intro', id: 'intro' }, dataset.intro);
  if (!dataset.task) return h('header', { class: 'masthead' }, banner, title, intro);

  const toggle = h('button', { type: 'button', class: 'intro-toggle', 'aria-expanded': 'false', 'aria-controls': 'intro' }, 'More context');
  const header = h('header', { class: 'masthead has-task' }, banner, title, h('p', { class: 'task' }, dataset.task), toggle, intro);
  toggle.addEventListener('click', () => {
    const open = header.classList.toggle('is-expanded');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Less context' : 'More context';
  });
  return header;
}
