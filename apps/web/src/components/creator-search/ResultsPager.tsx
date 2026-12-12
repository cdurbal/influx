"use client";

// The foot of the results (ux-recette-3 §3; docs/mvp/10 RG59, RG63; D103; jalons/ruh, line R3e): « Page n sur N » and
// every page number up to seven, so that a far page is one click away. The total is the API's `pageCount`, capped at
// `max_pages`: never a count of results. The current page carries `aria-current="page"` and a contour, a ground and a
// weight (not the colour alone); « Précédent » and « Suivant » are absent at the ends, their place kept. One page, or the
// results left readable under a refusal: no foot. A group, not a `nav`: the shell owns the only one (D74).
import { useTranslations } from "next-intl";
import { Button } from "@/components/member/ui/Button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/components/ui/class-names";
import {
  RESULTS_PAGER_CLASSES,
  RESULTS_PAGER_CURRENT_CLASSES,
  RESULTS_PAGER_GAP_CLASSES,
  RESULTS_PAGER_NUMBER_CLASSES,
  RESULTS_PAGER_ROW_CLASSES,
  RESULTS_PAGER_SIDE_CLASSES,
  RESULTS_PAGER_SUMMARY_CLASSES,
} from "./creator-search-classes";
import { pagerSlotsOf } from "./creator-search-view";

/** The mark of the numbers skipped; decorative (`aria-hidden`), the pages around it are the ones that count. */
const GAP_MARK = "\u2026";

export function ResultsPager({
  page,
  pageCount,
  onGo,
}: {
  page: number;
  pageCount: number;
  /** A page other than the one shown: one search, the address follows its answer. */
  onGo: (page: number) => void;
}) {
  const t = useTranslations("creatorSearch");
  if (pageCount <= 1) {
    return null;
  }
  const hasPrevious = page > 1;
  const hasNext = page < pageCount;
  const side = (direction: "previous" | "next", present: boolean) => (
    <Button
      variant="secondary"
      data-direction={direction}
      className={cn(RESULTS_PAGER_SIDE_CLASSES, !present && "invisible")}
      aria-hidden={present ? undefined : true}
      tabIndex={present ? undefined : -1}
      icon={
        direction === "previous" ? (
          <ChevronLeftIcon className="size-(--size-icon-sm)" />
        ) : undefined
      }
      iconEnd={
        direction === "next" ? (
          <ChevronRightIcon className="size-(--size-icon-sm)" />
        ) : undefined
      }
      onClick={() => onGo(direction === "previous" ? page - 1 : page + 1)}
    >
      <span className="max-form:sr-only">{t(`results.${direction}`)}</span>
    </Button>
  );
  return (
    <div
      role="group"
      aria-label={t("results.pager")}
      data-pager="pages"
      data-page={page}
      className={RESULTS_PAGER_CLASSES}
    >
      <p className={RESULTS_PAGER_SUMMARY_CLASSES}>
        {t("results.pageOf", { page, total: pageCount })}
      </p>
      <div className={RESULTS_PAGER_ROW_CLASSES}>
        {side("previous", hasPrevious)}
        {pagerSlotsOf(page, pageCount).map((slot, index) =>
          slot === "gap" ? (
            <span
              key={`gap-${index}`}
              aria-hidden="true"
              className={RESULTS_PAGER_GAP_CLASSES}
            >
              {GAP_MARK}
            </span>
          ) : (
            <button
              key={slot}
              type="button"
              data-page-number={slot}
              aria-current={slot === page ? "page" : undefined}
              aria-label={t("results.goToPage", { page: slot })}
              className={cn(
                RESULTS_PAGER_NUMBER_CLASSES,
                slot === page && RESULTS_PAGER_CURRENT_CLASSES,
              )}
              onClick={() => {
                if (slot !== page) {
                  onGo(slot);
                }
              }}
            >
              {slot}
            </button>
          ),
        )}
        {side("next", hasNext)}
      </div>
    </div>
  );
}
