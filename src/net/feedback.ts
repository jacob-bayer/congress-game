/**
 * Sends anonymous player feedback to the feedback Worker (feedback-worker/). The UI never fetches
 * itself: main.ts passes `feedbackSender()` into mountApp, and with no endpoint the page shows no
 * Feedback button.
 *
 * The endpoint is the deployed Worker unless `VITE_FEEDBACK_URL` overrides it; set it to an empty
 * string to build without the button.
 */
const DEFAULT_ENDPOINT = 'https://congress-game-feedback.jacobbayer.workers.dev';

export const FEEDBACK_ENDPOINT: string = import.meta.env.VITE_FEEDBACK_URL ?? DEFAULT_ENDPOINT;

export interface FeedbackSubmission {
  message: string;
  /** Where the player was: the plan link's hash. */
  page: string;
  /** The hidden honeypot field; only a bot fills it in. */
  website?: string;
}

export type SendFeedback = (submission: FeedbackSubmission) => Promise<void>;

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
