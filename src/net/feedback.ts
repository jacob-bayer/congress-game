/**
 * Sends anonymous player feedback to the feedback Worker (feedback-worker/). The UI never fetches
 * itself: main.ts passes `feedbackSender()` into mountApp, and with no endpoint the page shows no
 * Feedback button.
 *
 * The endpoint is the deployed Worker unless `VITE_FEEDBACK_URL` overrides it; set it to an empty
 * string to build without the button.
 */
// The UI defines what it sends (src/ui/feedback.ts); this module only delivers it. Importing into
// src/net from src/ui is fine: the boundary test limits what src/ui imports, not who imports it.
import type { SendFeedback } from '../ui/feedback';

const DEFAULT_ENDPOINT = 'https://congress-game-feedback.jacobbayer.workers.dev';

export const FEEDBACK_ENDPOINT: string = import.meta.env.VITE_FEEDBACK_URL ?? DEFAULT_ENDPOINT;

/** A sender for the configured endpoint, or undefined when none is set. Rejects on any failure. */
export function feedbackSender(endpoint: string = FEEDBACK_ENDPOINT): SendFeedback | undefined {
  if (!endpoint) return undefined;
  return async (submission) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error(`Feedback not sent (HTTP ${response.status})`);
  };
}
