import type { View } from '../../engine';
import { h } from '../dom';

/**
 * The two-view switch, "Your budget | Could it pass?" (synthesis §1). Two toggle buttons in a group;
 * the pressed one is the current view. Switching views never changes the plan.
 */
export function createViewToggle(labels: Record<View, string>, onChange: (view: View) => void) {
  const buttons = (['budget', 'law'] as const).map((view) => {
    const button = h('button', { type: 'button', class: 'view-toggle-btn', 'data-view': view, 'aria-pressed': 'false' }, labels[view]);
    button.addEventListener('click', () => onChange(view));
    return button;
  });
  const el = h('div', { class: 'view-toggle', role: 'group', 'aria-label': 'View' }, buttons);
  return {
    el,
    update(view: View) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    },
  };
}

/** A button styled as a quiet text link, e.g. "Could this pass? ▸". */
export function linkButton(label: string, onClick: (button: HTMLButtonElement) => void, extraClass = ''): HTMLButtonElement {
  const button = h('button', { type: 'button', class: `link-btn${extraClass ? ` ${extraClass}` : ''}` }, label, h('span', { class: 'caret', 'aria-hidden': 'true' }, ' ▸'));
  button.addEventListener('click', () => onClick(button));
  return button;
}

/**
 * Wires a disclosure button to the panel it shows and hides ("Why ▸" / "Why ▾"). The panel is built
 * lazily on first open, so 64 rows don't each render a five-row table up front.
 */
export function disclosure(button: HTMLButtonElement, panel: HTMLElement, onOpen?: () => void) {
  if (!panel.id) throw new Error('disclosure panel needs an id');
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', panel.id);
  panel.hidden = true;
  const set = (open: boolean) => {
    if (open) onOpen?.();
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  };
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  return {
    get open() {
      return button.getAttribute('aria-expanded') === 'true';
    },
    set,
  };
}
