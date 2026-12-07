"use client";

// The two tabs of « Ce que voit une marque » (docs/mvp/07 RG16, RG84, RG102, RG104; 17 §5.2, §7.1; jalons/l2g, commit
// 14; RUF fix-12, D97 (4)): the creator reads his own card as the platform serves it, before and after an
// introduction, on « Mon profil ». It draws the answer of `GET /v1/me/creator-profile/preview` and nothing else: no
// recomputation, no addition (RG104); the rows are creator-preview-view.ts, the words creator-preview-labels.ts. The
// card has no image when no visual is approved (RG84); the visuals are decorative (`alt=""`), their caption beside
// them. No amount, rate, net or price (D48, D78, RG103).
import type { PortfolioImageResponse } from "@influx/contracts/creator-portfolio";
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import { useTranslations } from "next-intl";
import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Notice } from "@/components/member/ui/Notice";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CheckIcon } from "@/components/ui/icons";
import { CreatorCardView } from "./CreatorCardView";
import type { PreviewSection } from "./creator-profile-steps";
import {
  afterEmptyOf,
  previewCardOf,
  type PreviewLabels,
  type PreviewTab,
} from "./creator-preview-view";

const TABS: readonly PreviewTab[] = ["before", "after"];
const TABLIST_CLASSES = "flex flex-wrap items-center gap-2";

/** The two tabs, one panel at a time; arrows, Home and End move between them (WAI-ARIA tabs). */
export function CreatorPreviewTabs({
  preview,
  images,
  labels,
  published,
  edit,
}: {
  preview: CreatorPreviewResponse;
  images: Readonly<Record<string, PortfolioImageResponse>>;
  labels: PreviewLabels;
  published: boolean;
  /** The links « Modifier » of each section of the card, absent while the profile is frozen (D97 (1)). */
  edit?: Readonly<Record<PreviewSection, ReactNode>>;
}) {
  const t = useTranslations("creatorProfile");
  const [tab, setTab] = useState<PreviewTab>("before");
  const base = useId();
  const refs = useRef<Partial<Record<PreviewTab, HTMLButtonElement | null>>>(
    {},
  );
  const card = useMemo(
    () => previewCardOf(preview, tab, labels),
    [preview, tab, labels],
  );
  const empty = tab === "after" ? afterEmptyOf(card) : null;
  const select = (next: PreviewTab) => {
    setTab(next);
    refs.current[next]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      select(TABS[(index + 1) % TABS.length] ?? tab);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      select(TABS[(index + TABS.length - 1) % TABS.length] ?? tab);
    } else if (event.key === "Home") {
      select(TABS[0] ?? tab);
    } else if (event.key === "End") {
      select(TABS[TABS.length - 1] ?? tab);
    } else {
      return;
    }
    event.preventDefault();
  };
  return (
    <div className="flex flex-col gap-4">
      {published ? null : (
        <Notice tone="info">{t("preview.notPublished")}</Notice>
      )}
      <div
        role="tablist"
        aria-label={t("preview.tabs")}
        className={TABLIST_CLASSES}
      >
        {TABS.map((name) => {
          const selected = name === tab;
          return (
            <button
              key={name}
              ref={(node) => {
                refs.current[name] = node;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${name}`}
              aria-selected={selected}
              aria-controls={`${base}-panel`}
              tabIndex={selected ? 0 : -1}
              data-preview-tab={name}
              onClick={() => setTab(name)}
              onKeyDown={onKeyDown}
              className={buttonClasses(selected ? "primary" : "secondary")}
            >
              {selected ? (
                <CheckIcon
                  aria-hidden="true"
                  className="size-(--size-icon-sm) shrink-0"
                />
              ) : null}
              {t(`preview.${name}`)}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${tab}`}
        data-preview-panel={tab}
        className="flex flex-col gap-4"
      >
        {empty === null ? (
          <>
            <p className="text-sm text-text-secondary">
              {t(
                tab === "before" ? "preview.beforeIntro" : "preview.afterIntro",
              )}
            </p>
            <CreatorCardView
              card={card}
              images={images}
              noVisualText={t("preview.noVisual")}
              edit={edit}
            />
          </>
        ) : (
          // The same card twice would read as a tab that does not work: the screen says why instead.
          <Notice tone="info">
            <span data-preview-after-empty={empty}>
              {t(`preview.afterEmpty.${empty}`)}
            </span>
          </Notice>
        )}
      </div>
    </div>
  );
}
