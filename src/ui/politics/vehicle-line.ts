import { h, setText } from '../dom';
import { linkButton } from './controls';

export interface VehicleOption {
  /** 'best' or an engine vehicle id. */
  key: string;
  label: string;
}

export interface VehicleLineLabels {
  /** "Vehicle" */
  vehicle: string;
  /** "Where they stand" */
  table: string;
  /** "How we rate" */
  method: string;
  /** "Check my plan" */
  check: string;
  /** "Can carry", the label before what the bill can carry. */
  canCarry: string;
}

export interface VehicleLineDisplay {
  chosen: string;
  /** With "Best available": which vehicle the engine picked, e.g. "(a 60-vote bill)". */
  picked?: string;
  description?: string;
  /** What the bill can carry, e.g. "Discretionary spending only." (shown after the `canCarry` label). */
  canCarry?: string;
  /** e.g. the funding-bill note: "sets fiscal 2027 only; counts in 2030/2036 only with caps". */
  note?: string;
  /** Positions date, if shown here. */
  asOf?: string;
  stale?: boolean;
  /** Each vehicle's overall rating for the current plan, appended to its name in the picker. */
  ratings?: Record<string, string>;
}

export interface VehicleLineActions {
  onVehicle(key: string): void;
  onTable(button: HTMLButtonElement): void;
  onMethod(button: HTMLButtonElement): void;
  onCheck(button: HTMLButtonElement): void;
}

/**
 * Above the first section (synthesis §1 step 2): the vehicle picker, defaulting to "Best available",
 * what that vehicle can carry, the positions date, and links to the table, the rules and the debrief.
 * Changing the vehicle never changes the plan.
 */
export function createVehicleLine(choices: VehicleOption[], labels: VehicleLineLabels, actions: VehicleLineActions) {
  const select = h(
    'select',
    { id: 'vehicle', class: 'select' },
    choices.map((c) => h('option', { value: c.key }, c.label)),
  );
  const optionEls = [...select.options];
  select.addEventListener('change', () => actions.onVehicle(select.value));
  const picked = h('span', { class: 'vehicle-pick' });
  const description = h('p', { class: 'vehicle-desc' });
  const carryText = h('span');
  const carry = h('p', { class: 'vehicle-carry' }, h('strong', null, `${labels.canCarry}: `), carryText);
  const note = h('p', { class: 'vehicle-note' });
  const asOf = h('span', { class: 'asof' });
  const check = h('button', { type: 'button', class: 'btn btn-primary' }, labels.check);
  check.addEventListener('click', () => actions.onCheck(check));

  const el = h(
    'section',
    { class: 'vehicle-line law-only', 'aria-label': labels.vehicle },
    h(
      'div',
      null,
      h('div', { class: 'vehicle-field' }, h('label', { for: 'vehicle' }, labels.vehicle), select, picked),
      description,
      carry,
      note,
    ),
    h(
      'div',
      { class: 'vehicle-meta' },
      asOf,
      h('span', null, linkButton(labels.table, actions.onTable), ' · ', linkButton(labels.method, actions.onMethod)),
      check,
    ),
  );

  return {
    el,
    update(d: VehicleLineDisplay) {
      if (select.value !== d.chosen) select.value = d.chosen;
      setText(picked, d.picked ?? '');
      setText(description, d.description ?? '');
      description.hidden = !d.description;
      setText(carryText, d.canCarry ?? '');
      carry.hidden = !d.canCarry;
      setText(note, d.note ?? '');
      note.hidden = !d.note;
      setText(asOf, d.asOf ?? '');
      asOf.hidden = !d.asOf;
      asOf.classList.toggle('is-stale', !!d.stale);
      choices.forEach((c, i) => {
        const rating = d.ratings?.[c.key];
        setText(optionEls[i]!, rating ? `${c.label}: ${rating}` : c.label);
      });
    },
  };
}
