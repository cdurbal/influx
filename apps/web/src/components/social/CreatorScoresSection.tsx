"use client";

// « Mes scores » (docs/mvp/jalons/sah/modele.md §3; D114, D117, D120, D122; EC-SAH-4): at the end of « Mes réseaux », one
// card per network (its Trust and Performance scores, the detail per format, the points T1 to T6, the advice), then the
// overall score when the API serves one. Read by the creator alone on their session (invariant 7): no format, no point and
// no advice ever reaches the profile a brand opens. This file draws; what it says is creator-scores-view.ts, and the
// words of a score are the ones of the catalogue components (`scoreTextsOf`). Nothing is computed, rounded or compared.
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useNetworkName } from "@/components/verification/JourneyParts";
import { formatCalendarDay } from "@/components/verification/verification-view";
import { Card } from "@/components/member/ui/Card";
import { Button } from "@/components/member/ui/Button";
import {
  CARD_TITLE,
  SECTION_TITLE,
} from "@/components/member/ui/heading-classes";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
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
import { Skeleton } from "@/components/member/ui/Skeleton";
import { cn } from "@/components/ui/class-names";
import {
  creatorScoresViewOf,
  type CompositeView,
  type FormatRow,
  type NetworkScoresView,
  type ScoreBlock,
} from "./creator-scores-view";
import { useSocialScores } from "./use-social-scores";

/** The anchor of the section: « Mes réseaux » can lead to it. */
export const SCORES_ANCHOR = "scores";

const SECTION_CLASSES =
  "flex flex-col gap-4 border-t-(length:--border-width-thin) border-border-default pt-5";
const CARD_CLASSES = "min-w-0";
const CARD_TITLE_CLASSES = cn(
  CARD_TITLE,
  "flex flex-wrap items-center gap-2 text-text-primary",
);
const PAIR_CLASSES = "grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2";
const BLOCK_CLASSES = "flex min-w-0 flex-col gap-4";
const SUBTITLE_CLASSES = "text-sm font-semibold text-text-primary";
const SENTENCE_CLASSES = "text-sm text-text-secondary";
const LIST_CLASSES = "flex flex-col gap-3";
const FORMAT_CLASSES =
  "flex min-w-0 flex-col gap-3 border-t-(length:--border-width-thin) border-border-subtle pt-3 first:border-t-0 first:pt-0";
const DIMENSIONS_CLASSES =
  "grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 text-sm sm:grid-cols-2";
const DIMENSION_CLASSES = "flex items-baseline justify-between gap-3";
const TERM_CLASSES = "text-text-secondary";
const FIGURE_CLASSES = "tabular-nums text-text-primary";
const POINT_CLASSES =
  "flex items-baseline justify-between gap-3 border-t-(length:--border-width-thin) border-border-subtle py-2 text-sm first:border-t-0";
const ADVICE_CLASSES =
  "flex list-disc flex-col gap-1 pl-5 text-sm text-text-primary marker:text-text-tertiary";

export function CreatorScoresSection() {
  const t = useTranslations("creatorProfile");
  const tLoading = useTranslations("account");
  const state = useSocialScores();

  let body: ReactNode;
  if (state.phase === "ready" && state.view !== null) {
    const view = creatorScoresViewOf(state.view);
    body = view.isEmpty ? (
      <Notice tone="info" announce={false} data-scores-empty="">
        {t("scores.empty")}
      </Notice>
    ) : (
      <>
        <p className={SENTENCE_CLASSES}>{t("scores.lead")}</p>
        <p className={SENTENCE_CLASSES}>{t("scores.differs")}</p>
        {view.networks.map((network) => (
          <NetworkCard key={network.network} network={network} />
        ))}
        {view.composite === null ? null : (
          <CompositeCard composite={view.composite} />
        )}
      </>
    );
  } else if (state.phase === "unavailable") {
    body = (
      <div className="flex flex-col items-start gap-2" data-scores-failed="">
        <Notice tone="warning" announce={false}>
          {t("scores.failed")}
        </Notice>
        <Button variant="secondary" onClick={state.retry}>
          {t("scores.retry")}
        </Button>
      </div>
    );
  } else {
    body = <Skeleton shape="row" count={2} label={tLoading("loading")} />;
  }

  return (
    <section
      aria-labelledby={SCORES_ANCHOR}
      data-creator-scores=""
      className={SECTION_CLASSES}
    >
      <h2
        id={SCORES_ANCHOR}
        tabIndex={-1}
        className={cn(SECTION_TITLE, "text-text-primary")}
      >
        {t("scores.title")}
      </h2>
      {body}
    </section>
  );
}

/** The words of a gauge, composed from the catalogue keys; `kind` is the label under which the score is read. */
function useScoreTexts(): (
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

function ScoreAndWhy({ block, kind }: { block: ScoreBlock; kind: ScoreKind }) {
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

function NetworkCard({ network }: { network: NetworkScoresView }) {
  const t = useTranslations("creatorProfile");
  const name = useNetworkName(network.network);
  const adviceKeys = network.adviceKeys;
  return (
    <Card
      as="section"
      className={CARD_CLASSES}
      data-scores-network={network.network}
      aria-labelledby={`scores-${network.network}`}
    >
      <h3 id={`scores-${network.network}`} className={CARD_TITLE_CLASSES}>
        <NetworkIcon code={network.network} />
        {name}
      </h3>
      <div className={PAIR_CLASSES}>
        <ScoreAndWhy block={network.trust} kind="trust" />
        <ScoreAndWhy block={network.performance} kind="performance" />
      </div>
      {network.formats.length === 0 ? null : (
        <FormatsDetail formats={network.formats} />
      )}
      <PointsDetail network={network} />
      {adviceKeys.length === 0 ? null : (
        <div className="flex flex-col gap-2" data-scores-advice="">
          <h4 className={SUBTITLE_CLASSES}>{t("scores.advice.title")}</h4>
          <ul className={ADVICE_CLASSES}>
            {adviceKeys.map((key) => (
              <li key={key}>{t(key as Parameters<typeof t>[0])}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function FormatsDetail({ formats }: { formats: readonly FormatRow[] }) {
  const t = useTranslations("creatorProfile");
  const tSearch = useTranslations("creatorSearch");
  const textsOf = useScoreTexts();
  return (
    <div className="flex flex-col gap-3" data-scores-formats="">
      <h4 className={SUBTITLE_CLASSES}>{t("scores.formats.title")}</h4>
      <ul className={LIST_CLASSES}>
        {formats.map((row) => {
          const label = t(row.labelKey as Parameters<typeof t>[0]);
          return (
            <li
              key={row.format}
              className={FORMAT_CLASSES}
              data-scores-format={row.format}
            >
              <ScoreGauge
                score={row.score}
                kind="format"
                texts={textsOf(row.score, "format", label)}
              />
              <dl className={DIMENSIONS_CLASSES}>
                {row.dimensions.map((dimension) => (
                  <div key={dimension.dimension} className={DIMENSION_CLASSES}>
                    <dt className={TERM_CLASSES}>
                      {t(dimension.labelKey as Parameters<typeof t>[0])}
                    </dt>
                    <dd
                      className={FIGURE_CLASSES}
                      data-dimension={dimension.dimension}
                    >
                      {dimension.value === null
                        ? t("scores.dimension.none")
                        : tSearch("scores.value", { value: dimension.value })}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PointsDetail({ network }: { network: NetworkScoresView }) {
  const t = useTranslations("creatorProfile");
  return (
    <div className="flex flex-col gap-1" data-scores-points="">
      <h4 className={SUBTITLE_CLASSES}>{t("scores.points.title")}</h4>
      <ul>
        {network.points.map((row) => (
          <li
            key={row.component}
            className={POINT_CLASSES}
            data-points={row.component}
          >
            <span className={TERM_CLASSES}>
              {t(row.labelKey as Parameters<typeof t>[0])}
            </span>
            <span className={FIGURE_CLASSES}>
              {t("scores.points.value", { points: row.points, max: row.max })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CompositeCard({ composite }: { composite: CompositeView }) {
  const tSearch = useTranslations("creatorSearch");
  const textsOf = useScoreTexts();
  const title = useExplanationTitle();
  const searchTexts = useSearchTexts();
  return (
    <Card
      as="section"
      className={CARD_CLASSES}
      data-scores-composite=""
      aria-labelledby="scores-global"
    >
      <h3 id="scores-global" className={CARD_TITLE_CLASSES}>
        {tSearch("scores.kind.global")}
      </h3>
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
    </Card>
  );
}
