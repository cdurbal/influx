"use client";

// The blocks of a score that the creator's « Mes scores » and the profile a brand opens draw alike
// (docs/mvp/jalons/sah/modele.md §3, §4; D114, D117, D122): a gauge with what explains it, and the overall score with
// the notice of its disparity. The words are the catalogue's (`scoreTextsOf`); nothing is computed, rounded or compared.
import { useLocale, useTranslations } from "next-intl";
import { Notice } from "@/components/member/ui/Notice";
import { ScoreExplanation } from "@/components/member/ui/ScoreExplanation";
import { ScoreGauge } from "@/components/member/ui/ScoreGauge";
import {
  EXPLANATION_TITLE_KEY,
  scoreTextsOf,
  type ScoreGaugeTexts,
  type ScoreKind,
  type ScoreTranslate,
  type ServedScore,
} from "@/components/member/ui/score-display-view";
import { formatCalendarDay } from "@/components/verification/verification-view";
import type { CompositeView, ScoreBlock } from "./creator-scores-view";

/** Trust beside Performance from 768 px, one under the other below. */
export const SCORE_PAIR_CLASSES =
  "grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2";
const BLOCK_CLASSES = "flex min-w-0 flex-col gap-4";

/** The words of a gauge, composed from the catalogue keys; `label` replaces the kind under which the score is read. */
export function useScoreTexts(): (
  score: ServedScore,
  kind: ScoreKind,
  label?: string,
) => ScoreGaugeTexts {
  const tSearch = useTranslations("creatorSearch");
  const locale = useLocale();
  const translate: ScoreTranslate = (key, values) =>
    tSearch(key as Parameters<typeof tSearch>[0], values);
  return (score, kind, label) => {
    const texts = scoreTextsOf(score, kind, translate, (day) =>
      formatCalendarDay(day, locale),
    );
    return label === undefined ? texts : { ...texts, kind: label };
  };
}

function useExplanationTitle(): string {
  const tSearch = useTranslations("creatorSearch");
  return tSearch(EXPLANATION_TITLE_KEY as Parameters<typeof tSearch>[0]);
}

function useSearchTexts(): (keys: readonly string[]) => string[] {
  const tSearch = useTranslations("creatorSearch");
  return (keys) =>
    keys.map((key) => tSearch(key as Parameters<typeof tSearch>[0]));
}

/** A score and what explains it: its gauge, then its codes translated, in the served order. */
export function ScoreAndWhy({
  block,
  kind,
}: {
  block: ScoreBlock;
  kind: ScoreKind;
}) {
  const textsOf = useScoreTexts();
  const title = useExplanationTitle();
  const searchTexts = useSearchTexts();
  return (
    <div className={BLOCK_CLASSES}>
      <ScoreGauge
        score={block.score}
        kind={kind}
        texts={textsOf(block.score, kind)}
      />
      <ScoreExplanation
        title={title}
        items={searchTexts(block.explanationKeys)}
      />
    </div>
  );
}

/** The overall score (D122): its gauge, its codes, and the disparity by its own notice, the code not repeated. */
export function CompositeScoreBody({
  composite,
}: {
  composite: CompositeView;
}) {
  const tSearch = useTranslations("creatorSearch");
  const textsOf = useScoreTexts();
  const title = useExplanationTitle();
  const searchTexts = useSearchTexts();
  return (
    <>
      <ScoreGauge
        score={composite.score}
        kind="global"
        texts={textsOf(composite.score, "global")}
      />
      <ScoreExplanation
        title={title}
        items={searchTexts(composite.explanationKeys)}
      />
      {composite.disparityKey === null ? null : (
        <Notice tone="info" announce={false} data-scores-disparity="">
          {tSearch(composite.disparityKey as Parameters<typeof tSearch>[0])}
        </Notice>
      )}
    </>
  );
}
