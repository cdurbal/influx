// The cadences of the polling of the conversations (docs/mvp/12 §K; archives/jalons/l4f/modele.md §1, D132): one module, so that
// no screen holds a number of its own. The transport is the API polled through the relay, never a standing connection
// and never Supabase. A visible tab polls at the base delay of what it shows; a hidden tab stops and reads again on its
// return; a failure doubles the delay up to a minute; a send is followed by a read at once (the screens call `reload`).

/** The base delays, in milliseconds: the channel on screen, the frame of a thread, the list. */
export const POLL_MS = {
  channel: 5_000,
  conversation: 15_000,
  list: 30_000,
} as const;

/** The longest delay a run of failures reaches. */
export const POLL_BACKOFF_MAX_MS = 60_000;

/** The delay before the next read: the base delay doubled for each failure in a row, 60 s at most. */
export function pollDelayOf(baseMs: number, failures: number): number {
  const doubled = baseMs * 2 ** Math.max(0, Math.floor(failures));
  return Math.min(doubled, Math.max(baseMs, POLL_BACKOFF_MAX_MS));
}
