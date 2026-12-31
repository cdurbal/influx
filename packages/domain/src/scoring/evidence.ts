// The statements and the contents the engine may rely on. A verified statement comes from an
// official API or an agent's observation; a declared figure is never one (05 §2.2 T2, T3).
import { dayNumberOf } from "./days.ts";
import type {
  ScoringAccount,
  ScoringContent,
  SnapshotProvenance,
} from "./types.ts";
import { OFFICIAL_PROVENANCES, VERIFIED_PROVENANCES } from "./types.ts";

/**
 * The one gate of every count the engine reads (followers, exposure, interactions, declared and
 * official figures): a finite, non-negative number is kept, anything else (`NaN`, an infinity, a
 * negative count) is a MISSING figure, `null`, never a zero in its place.
 */
export function countOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

export type DatedSnapshot = {
  readonly day: number;
  readonly provenance: SnapshotProvenance;
  readonly followers: number | null;
};

/**
 * Verified statements taken no later than day `today`, oldest first. An unreadable follower count
 * leaves the statement dated, with `followers: null`.
 */
export function verifiedSnapshotsOf(
  account: ScoringAccount,
  today: number,
): DatedSnapshot[] {
  const dated: DatedSnapshot[] = [];
  for (const snapshot of account.snapshots) {
    const day = dayNumberOf(snapshot.collectedAt);
    if (day === null || day > today) continue;
    if (!VERIFIED_PROVENANCES.some((kind) => kind === snapshot.provenance)) {
      continue;
    }
    dated.push({
      day,
      provenance: snapshot.provenance,
      followers: countOrNull(snapshot.followers),
    });
  }
  return dated.sort((left, right) => left.day - right.day);
}

export function isOfficial(provenance: SnapshotProvenance): boolean {
  return OFFICIAL_PROVENANCES.some((kind) => kind === provenance);
}

export type DatedContent = {
  readonly content: ScoringContent;
  readonly day: number;
};

/** Public, non-excluded contents published between two days (inclusive), oldest first. */
export function analyzableContentsOf(
  account: ScoringAccount,
  fromDay: number,
  toDay: number,
): DatedContent[] {
  const dated: DatedContent[] = [];
  for (const content of account.contents) {
    if (!content.isPublic || content.excluded) continue;
    const day = dayNumberOf(content.publishedAt);
    if (day === null || day < fromDay || day > toDay) continue;
    dated.push({ content, day });
  }
  return dated.sort(
    (left, right) =>
      left.day - right.day || left.content.id.localeCompare(right.content.id),
  );
}
