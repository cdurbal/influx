// How a served score is drawn (docs/mvp/jalons/sah/modele.md §1, §2; D114, D117, D120): one shape, one tone, one icon
// and one set of text keys per status, decided here and not in the component. Nothing is computed from the score:
// no rounding, no threshold (they live in `weights.ts` on the server alone), and a score without a value is never
// turned into a 0 or an empty gauge. The words are composed from the keys below by `scoreTextsOf`, so that the state
// is carried by a word and an icon, the colour only reinforcing it.
import {
  VALUELESS_SCORE_STATUSES,
  type ScoreConfidence,
  type ScoreExplanationCode,
  type ScoreStatus,
} from "@influx/contracts/scoring";

/** What the gauge is the score of; a value of `data-score`. */
export type ScoreKind = "trust" | "performance" | "global" | "format";

/** The icons of the catalogue (`icons.ts`) a status uses; the word beside it says what it means. */
export type ScoreIcon =
  "circle-check" | "circle-dashed" | "clock" | "hourglass";

/** Never `error`: a score not verified is not a bad score; never the brand green either. */
export type ScoreTone = "success" | "info" | "warning" | "neutral";

/** Which band fills the gauge: the data band of a score to trust, or the one of a score to refresh. */
export type ScoreBand = "calculated" | "to_refresh";

/** A score as the API served it, or a part of one: a format carries neither a confidence nor a period. */
export type ServedScore = {
  status: ScoreStatus;
  value: number | null;
  confidence?: ScoreConfidence;
  periodStart?: string;
  periodEnd?: string;
};

export type ScoreDisplayView = {
  status: ScoreStatus;
  tone: ScoreTone;
  icon: ScoreIcon;
  /** The served value of a status that has one, else `null`: the screen draws no number and no gauge for it. */
  value: number | null;
  /** `null` when there is no value: a gauge of zero would say "bad", and "not verified" is not that. */
  band: ScoreBand | null;
  /** Key (relative to `creatorSearch`) of the sentence under a score without a value, else `null`. */
  statusNoteKey: string | null;
  /** The keys of the confidence word and of its sentence, and the period they are joined to (D117), else `null`. */
  confidence: {
    labelKey: string;
    hintKey: string;
    periodStart: string;
    periodEnd: string;
  } | null;
};

const SHAPES: Readonly<
  Record<
    ScoreStatus,
    { tone: ScoreTone; icon: ScoreIcon; band: ScoreBand | null }
  >
> = {
  computed: { tone: "success", icon: "circle-check", band: "calculated" },
  partial: { tone: "info", icon: "circle-dashed", band: "calculated" },
  stale: { tone: "warning", icon: "clock", band: "to_refresh" },
  insufficient_data: { tone: "neutral", icon: "hourglass", band: null },
  unverified: { tone: "neutral", icon: "circle-dashed", band: null },
};

const STATUS_NOTE_KEYS: Partial<Record<ScoreStatus, string>> = {
  insufficient_data: "scores.statusNote.insufficient_data",
  unverified: "scores.statusNote.unverified",
};

const isValueless = (status: ScoreStatus): boolean =>
  VALUELESS_SCORE_STATUSES.some((valueless) => valueless === status);

export function scoreDisplayViewOf(score: ServedScore): ScoreDisplayView {
  const shape = SHAPES[score.status];
  // A status without value shows none, whatever the payload holds; a status with one and a `null` shows none either.
  const value =
    score.value !== null && !isValueless(score.status) ? score.value : null;
  const { confidence, periodStart, periodEnd } = score;
  const joined =
    value !== null &&
    confidence !== undefined &&
    confidence !== "none" &&
    periodStart !== undefined &&
    periodEnd !== undefined;
  return {
    status: score.status,
    tone: shape.tone,
    icon: shape.icon,
    value,
    band: value === null ? null : shape.band,
    statusNoteKey:
      value === null ? (STATUS_NOTE_KEYS[score.status] ?? null) : null,
    confidence: joined
      ? {
          labelKey: `scores.confidence.${confidence}`,
          hintKey: `scores.confidence.hint.${confidence}`,
          periodStart,
          periodEnd,
        }
      : null,
  };
}

/** The scale of a note, written beside it: a unit of the figure, not a sentence. */
export const SCORE_SCALE = "/100";

/** The key (relative to `creatorSearch`) of the title of an explanation. */
export const EXPLANATION_TITLE_KEY = "scores.explain";

/** The keys of the codes to explain, each one translated at `scores.code.<code>`, in the order the API served. */
export function explanationKeysOf(
  codes: readonly ScoreExplanationCode[],
): string[] {
  return codes.map((code) => `scores.code.${code}`);
}

/** What a translation function of `creatorSearch` is, as far as the scores are concerned. */
export type ScoreTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** The words of a gauge, already translated: the component draws them and derives nothing. */
export type ScoreGaugeTexts = {
  /** The label of the kind; `null` for the overall score, named by the title of its card. */
  kind: string | null;
  status: string;
  /** « 82 sur 100 », read by a screen reader in place of the drawn figure; `null` without a value. */
  value: string | null;
  statusNote: string | null;
  /** The word of the confidence (« Fiabilité élevée »), the trigger of the tip; `null` without a value. */
  confidence: string | null;
  /** « Reference period: 1 to 31 May », a line under the note, read without a gesture (D117); `null` without a confidence. */
  period: string | null;
  /** The sentence of the confidence, the content of the tip; empty without a value. */
  tip: readonly string[];
};

export function scoreTextsOf(
  score: ServedScore,
  kind: ScoreKind,
  translate: ScoreTranslate,
  formatDay: (day: string) => string,
): ScoreGaugeTexts {
  const view = scoreDisplayViewOf(score);
  return {
    kind: kind === "global" ? null : translate(`scores.kind.${kind}`),
    status: translate(`scores.status.${view.status}`),
    value:
      view.value === null
        ? null
        : translate("scores.value", { value: view.value }),
    statusNote:
      view.statusNoteKey === null ? null : translate(view.statusNoteKey),
    confidence:
      view.confidence === null ? null : translate(view.confidence.labelKey),
    period:
      view.confidence === null
        ? null
        : translate("scores.period", {
            start: formatDay(view.confidence.periodStart),
            end: formatDay(view.confidence.periodEnd),
          }),
    tip: view.confidence === null ? [] : [translate(view.confidence.hintKey)],
  };
}
