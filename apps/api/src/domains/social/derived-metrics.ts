// D61 figures derived by the social foundation from the contents of one sync (RG-SA35: "le socle
// calcule", 07 RG114/RG115). Pure functions, no I/O: the sync worker applies them to the snapshot of
// the same run, so no provider has to call the platform a second time (06 §3 quota path).
import type { NormalizedContentItem } from "./contracts.ts";

const DAY_MS = 86_400_000;
const POSTS_WINDOW_DAYS = 30;
const AVG_COMMENTS_SAMPLE_SIZE = 12;

function isScoredPermanentItem(item: NormalizedContentItem): boolean {
  return item.isPublic && !item.isExcludedFromScoring;
}

/**
 * `posts_last_30_days` (RG-SA35, 07 RG114): public permanent items published in `[now - 30 d, now]`.
 * Private and unlisted videos never count.
 */
export function computePostsLast30Days(
  items: readonly NormalizedContentItem[],
  nowMs: number,
): number {
  const windowStartMs = nowMs - POSTS_WINDOW_DAYS * DAY_MS;
  let count = 0;
  for (const item of items) {
    const publishedMs = Date.parse(item.publishedAt);
    if (
      isScoredPermanentItem(item) &&
      Number.isFinite(publishedMs) &&
      publishedMs >= windowStartMs &&
      publishedMs <= nowMs
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * `avg_comments_last_12` (RG-SA35, 07 RG115): mean of the comment counters over the 12 most recent
 * public items, rounded to an integer. Items whose comments are disabled (counter `NULL`) are left out
 * of the mean, never counted as zero; `null` when no item exposes a counter.
 */
export function computeAvgCommentsLast12(
  items: readonly NormalizedContentItem[],
): number | null {
  const lastTwelve = items
    .filter(isScoredPermanentItem)
    .map((item) => ({ item, publishedMs: Date.parse(item.publishedAt) }))
    .filter((entry) => Number.isFinite(entry.publishedMs))
    .sort((a, b) => b.publishedMs - a.publishedMs)
    .slice(0, AVG_COMMENTS_SAMPLE_SIZE);
  let total = 0;
  let counted = 0;
  for (const { item } of lastTwelve) {
    const comments = item.metrics?.comments ?? null;
    if (comments !== null) {
      total += comments;
      counted += 1;
    }
  }
  return counted === 0 ? null : Math.round(total / counted);
}
