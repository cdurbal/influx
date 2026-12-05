"use client";

// The portfolio of step 5 of the creator's profile wizard (E03.5-S03, C45 `edit`; docs/mvp/17 §5.2; 07 RG77 to RG85,
// RG111; jalons/ruf, RUF-06, modele-ux.md §6, modele-secu.md §1, §4): the visuals as a grid of 4 / 3 thumbnails, each
// named by its place and its state and opened in its dialog (F0 Q8), the dashed tile of the deposit while fewer than 8;
// under the grid, always, the count, the notice that approved visuals are visible to every registered brand before any
// introduction (the tile reads it, RG85 « before the first deposit »), the formats and the notice of the face, the
// failure of a deposit, and each refused visual with its reason and the day its file is deleted. It displays and
// reports; the flow is use-creator-portfolio.ts, the rules are apps/api's. The name of a file is never read, shown or
// sent: only its bytes leave (RUF-S §4). No amount, rate, net or price (D48, D78).
import { useTranslations, useLocale } from "next-intl";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import {
  PortfolioGrid,
  portfolioThumbId,
  type PortfolioGridItem,
} from "@/components/member/ui/PortfolioGrid";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CaptionsIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
} from "@/components/ui/icons";
import {
  GROUP_TITLE_CLASSES,
  SUBGROUP_RULE_CLASSES,
} from "./creator-profile-classes";
import {
  captionEntryOf,
  focusAfterRemovalOf,
  MAX_ITEMS,
  placeOf,
  placedIdsOf,
  portfolioCountKeyOf,
  portfolioViewOf,
  thumbStateOf,
  type CaptionEntry,
  type PortfolioShownItem,
  type PortfolioThumbState,
} from "./creator-portfolio-view";
import { PortfolioVisualDialog } from "./PortfolioVisualDialog";
import type { CreatorPortfolioState } from "./use-creator-portfolio";

/** The formats the picker offers; the API reads the real type from the bytes and decides. */
const ACCEPTED_FORMATS = "image/png,image/jpeg,image/webp";

const THUMB_STATES: Readonly<
  Record<PortfolioThumbState, Omit<PortfolioGridItem["state"], "text">>
> = {
  approved: { icon: CircleCheckIcon, tone: "success" },
  pending: { icon: ClockIcon, tone: "neutral" },
  change: { icon: ClockIcon, tone: "neutral" },
  rejected: { icon: CircleAlertIcon, tone: "warning" },
  unsaved: { icon: CaptionsIcon, tone: "warning" },
};

const THUMB_STATE_KEYS = {
  approved: "portfolio.approved",
  pending: "portfolio.state.pending",
  change: "portfolio.state.change",
  rejected: "portfolio.state.rejected",
  unsaved: "portfolio.state.unsaved",
} as const;

export function PortfolioFields({
  state,
  editable,
  stepLayerId,
}: {
  state: CreatorPortfolioState;
  /** A draft, a refused or a published profile: the portfolio may change (a suspended or waiting one is frozen). */
  editable: boolean;
  stepLayerId: string;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = useId();
  const noticeId = `${ids}-notice`;
  const faceId = `${ids}-face`;
  const addId = `${ids}-add`;
  const picker = useRef<HTMLInputElement>(null);
  // The visual the next file stands for: none for a new deposit, an approved one for a replacement.
  const replaces = useRef<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [captions, setCaptions] = useState<
    Readonly<Record<string, CaptionEntry>>
  >({});
  const { activity, items } = state;
  const view = portfolioViewOf(items);
  const placedIds = placedIdsOf(items);
  const shownIds = view.placed.map((shown) => shown.item.id);
  const full = state.deposited >= MAX_ITEMS;

  // Each gesture done is told once, by the one live region of the page (C29).
  const told = useRef(activity);
  const removing = useRef<{ id: string; before: readonly string[] } | null>(
    null,
  );
  const fromTile = useRef(false);
  useEffect(() => {
    if (told.current === activity) {
      return;
    }
    told.current = activity;
    switch (activity.kind) {
      case "uploaded":
        announce(t("portfolio.status.uploaded"));
        // At 8 the tile goes: the focus it held goes to the last visual (RUF-B §6).
        if (fromTile.current && full) {
          const last = shownIds[shownIds.length - 1];
          if (last !== undefined) {
            document.getElementById(portfolioThumbId(last))?.focus();
          }
        }
        fromTile.current = false;
        break;
      case "removed": {
        announce(t("portfolio.status.removed"));
        const removed = removing.current;
        removing.current = null;
        if (removed !== null) {
          const next = focusAfterRemovalOf(
            removed.before,
            shownIds,
            removed.id,
          );
          document
            .getElementById(next === null ? addId : portfolioThumbId(next))
            ?.focus();
        }
        break;
      }
      case "ordered": {
        const place = placeOf(view, activity.itemId);
        announce(
          place === null
            ? t("portfolio.status.ordered")
            : t("portfolio.status.moved", place),
        );
        break;
      }
      case "captionApplied":
      case "captionPending":
        // The caption typed gives way to the API's once it says it (captionEntryOf).
        announce(t(`portfolio.status.${activity.kind}`));
        break;
      case "failed":
        removing.current = null;
        fromTile.current = false;
        break;
      default:
        break;
    }
  }, [activity, announce, t, full, shownIds, view, addId]);

  function openPicker(target: string | null) {
    replaces.current = target;
    fromTile.current = target === null;
    picker.current?.click();
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can be chosen again after a refusal; the name of the file is never read.
    event.target.value = "";
    if (file !== undefined) {
      state.choose(file, replaces.current);
    }
  }

  const failure = activity.kind === "failed" ? activity : null;
  const openShown: PortfolioShownItem | null =
    openId === null
      ? null
      : ([...view.placed, ...view.refused].find(
          (shown) => shown.item.id === openId,
        ) ?? null);
  // A visual removed meanwhile closes its dialog.
  if (openId !== null && openShown === null && state.phase === "ready") {
    setOpenId(null);
  }
  const failureInDialog =
    failure !== null && openShown !== null && failure.itemId === openId;
  const captionOf = (shown: PortfolioShownItem) =>
    captionEntryOf(captions[shown.item.id], shown.item);
  const unsavedOf = (shown: PortfolioShownItem) => {
    const entry = captionOf(shown);
    return (
      entry.draft.caption !== entry.base.caption ||
      entry.draft.brandDeclared !== entry.base.brandDeclared
    );
  };
  const stateTextOf = (shown: PortfolioShownItem) =>
    t(THUMB_STATE_KEYS[thumbStateOf(shown, unsavedOf(shown))]);
  const imageOf = (id: string) => {
    const image = state.images[id];
    return image === undefined
      ? undefined
      : `data:${image.contentType};base64,${image.data}`;
  };
  const gridItems: PortfolioGridItem[] = [
    ...view.placed.map((shown, index) => {
      const text = stateTextOf(shown);
      return {
        id: shown.item.id,
        src: imageOf(shown.item.id),
        label: t("portfolio.thumb", { position: index + 1, state: text }),
        state: {
          text,
          ...THUMB_STATES[thumbStateOf(shown, unsavedOf(shown))],
        },
        caption: shown.item.caption ?? undefined,
        attributes: {
          "data-portfolio-item": shown.item.id,
          "data-state": shown.state,
        },
      };
    }),
    ...view.refused.map((shown, index) => ({
      id: shown.item.id,
      src: imageOf(shown.item.id),
      label: t("portfolio.refusedItem", { position: index + 1 }),
      state: { text: t("portfolio.state.rejected"), ...THUMB_STATES.rejected },
      attributes: {
        "data-portfolio-item": shown.item.id,
        "data-state": "rejected",
      },
    })),
  ];
  const openIndex =
    openShown === null
      ? -1
      : openShown.state === "rejected"
        ? view.refused.indexOf(openShown)
        : view.placed.indexOf(openShown);
  const dateOf = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
      new Date(iso),
    );

  return (
    <div className={`flex flex-col gap-3 ${SUBGROUP_RULE_CLASSES}`}>
      <h3 className={GROUP_TITLE_CLASSES}>{t("sections.portfolio")}</h3>
      <input
        ref={picker}
        type="file"
        accept={ACCEPTED_FORMATS}
        hidden
        onChange={onPick}
      />
      {state.phase === "loading" ? (
        <p className="text-sm text-text-secondary">{t("portfolio.loading")}</p>
      ) : null}
      {state.phase === "unavailable" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>{t("portfolio.unavailable")}</ErrorNotice>
          <Button variant="secondary" onClick={state.reload}>
            {t("portfolio.reload")}
          </Button>
        </div>
      ) : null}
      {state.phase === "ready" ? (
        <PortfolioGrid
          variant="edit"
          items={gridItems}
          max={MAX_ITEMS + view.refused.length}
          onOpen={setOpenId}
          loadingLabel={t("portfolio.imageLoading")}
          add={
            !editable || full
              ? undefined
              : {
                  id: addId,
                  label: t("portfolio.add"),
                  busyLabel: t("portfolio.uploading"),
                  busy: state.busy,
                  describedBy: `${noticeId} ${faceId}`,
                  onAdd: () => openPicker(null),
                }
          }
        />
      ) : null}
      <p className="text-sm font-semibold text-text-primary">
        {t(`portfolio.${portfolioCountKeyOf(state.deposited)}`, {
          count: state.deposited,
        })}
      </p>
      {state.phase === "ready" &&
      view.placed.length === 0 &&
      view.refused.length === 0 ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>{t("portfolio.empty")}</p>
      ) : null}
      {full && editable ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>{t("portfolio.full")}</p>
      ) : null}
      <p id={noticeId} className="text-sm text-text-primary">
        {t("portfolio.notice")}
      </p>
      <p className={MEMBER_FIELD_HELP_CLASSES}>{t("portfolio.help")}</p>
      <p id={faceId} className={MEMBER_FIELD_HELP_CLASSES}>
        {t("portfolio.faceNotice")}
      </p>
      {failure === null || failureInDialog ? null : (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>{t(`portfolio.errors.${failure.failure}`)}</ErrorNotice>
          {state.canRetry ? (
            <Button
              variant="secondary"
              aria-disabled={state.busy || undefined}
              onClick={state.retry}
            >
              {t("portfolio.retry")}
            </Button>
          ) : null}
        </div>
      )}
      {view.refused.length === 0 ? null : (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-text-primary">
            {t("portfolio.refusedTitle")}
          </p>
          {view.refused.map((shown, index) => (
            <Notice
              key={shown.item.id}
              tone="warning"
              announce={false}
              title={t("portfolio.refusedItem", { position: index + 1 })}
            >
              {t("portfolio.rejected", {
                reason:
                  shown.item.reasonCode === null
                    ? ""
                    : t(`portfolio.reason.${shown.item.reasonCode}`),
              })}
              {shown.item.deleteAfter === null ? null : (
                <>
                  {" "}
                  {t("portfolio.deleteAfter", {
                    date: dateOf(shown.item.deleteAfter),
                  })}
                </>
              )}
            </Notice>
          ))}
        </div>
      )}
      <PortfolioVisualDialog
        shown={openShown}
        title={
          openShown === null
            ? ""
            : openShown.state === "rejected"
              ? t("portfolio.refusedItem", { position: openIndex + 1 })
              : t("portfolio.item", { position: openIndex + 1 })
        }
        position={openIndex + 1}
        isFirst={openShown !== null && placedIds[0] === openShown.item.id}
        isLast={
          openShown !== null &&
          placedIds[placedIds.length - 1] === openShown.item.id
        }
        stateText={openShown === null ? "" : stateTextOf(openShown)}
        caption={openShown === null ? null : captionOf(openShown)}
        editable={editable}
        busy={state.busy}
        failure={failureInDialog && failure !== null ? failure.failure : null}
        image={openShown === null ? undefined : state.images[openShown.item.id]}
        replacementImage={
          openShown?.replacement === null || openShown === null
            ? undefined
            : state.images[openShown.replacement.id]
        }
        stepLayerId={stepLayerId}
        onClose={() => setOpenId(null)}
        onCaption={(draft) => {
          if (openShown === null) {
            return;
          }
          const base = captionOf(openShown).base;
          setCaptions((previous) => ({
            ...previous,
            [openShown.item.id]: { base, draft },
          }));
        }}
        move={(delta) => {
          if (openShown !== null) {
            state.move(openShown.item.id, delta);
          }
        }}
        replace={() => {
          if (openShown !== null) {
            openPicker(openShown.item.id);
          }
        }}
        remove={() => {
          if (openShown === null) {
            return;
          }
          removing.current = { id: openShown.item.id, before: shownIds };
          state.remove(openShown.item.id);
          setOpenId(null);
        }}
        saveCaption={(body) => {
          if (openShown !== null) {
            state.saveCaption(openShown.item.id, body);
          }
        }}
      />
    </div>
  );
}
