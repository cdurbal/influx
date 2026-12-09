"use client";

// The photos of a campaign, right after the public summary of step 1, always shown and told « (facultatif) » as the
// delivery date is (E07.1, C45 `edit`; docs/mvp/09 RG45; D99; jalons/rug, fix-11, fix-13): up to three, none required, as a grid of 4 / 3 thumbnails each named by its place and its state and opened
// in its dialog (C27), the dashed tile of the deposit while fewer than three and while the campaign is written (a
// draft or a refused one). Under the grid, always, the sentence that the photos are read with the campaign and carry
// no contact and no price (RG45, D78), the formats, the count, the full notice, and the failure of a deposit. It
// displays and reports; the flow is use-campaign-photos.ts, the rules are apps/api's. The name of a file is never read,
// shown or sent: only its bytes leave. No amount, rate, net or price (D48, D78).
import { CAMPAIGN_PHOTOS_MAX } from "@influx/contracts/campaign";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import {
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_REQUIRED_CLASSES,
} from "@/components/member/ui/field-classes";
import {
  PortfolioGrid,
  portfolioThumbId,
  type PortfolioGridItem,
} from "@/components/member/ui/PortfolioGrid";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { CircleCheckIcon } from "@/components/ui/icons";
import { CampaignPhotoDialog } from "./CampaignPhotoDialog";
import { focusAfterRemovalOf, photosInOrderOf } from "./campaign-photos-view";
import type { CampaignPhotosState } from "./use-campaign-photos";

/** The formats the picker offers; the API reads the real type from the bytes and decides. */
const ACCEPTED_FORMATS = "image/png,image/jpeg,image/webp";

export function CampaignPhotosField({
  state,
  editable,
  stepLayerId,
}: {
  state: CampaignPhotosState;
  /** A draft or a refused campaign: the photos may change (a campaign sent or published is frozen). */
  editable: boolean;
  /** The id of the label of the layer of the step, which describes the tile of the deposit. */
  stepLayerId: string;
}) {
  const t = useTranslations("campaign.photos");
  const tField = useTranslations("campaign.field");
  // « (facultatif) » after the title, as Field.tsx tells an optional field outside a fold (the delivery date).
  const optionalText = ` (${tField("optional")})`;
  const announce = useAnnouncer();
  const ids = useId();
  const titleId = `${ids}-title`;
  const noticeId = `${ids}-notice`;
  const addId = `${ids}-add`;
  const picker = useRef<HTMLInputElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { activity } = state;
  const placed = photosInOrderOf(state.photos);
  const shownIds = placed.map((photo) => photo.id);
  const full = placed.length >= CAMPAIGN_PHOTOS_MAX;

  // Each gesture done is told once, by the one live region of the page (C29).
  const told = useRef(activity);
  const fromTile = useRef(false);
  const removing = useRef<{ id: string; before: readonly string[] } | null>(
    null,
  );
  useEffect(() => {
    if (told.current === activity) {
      return;
    }
    told.current = activity;
    switch (activity.kind) {
      case "uploaded": {
        announce(t("status.uploaded"));
        // At three the tile goes: the focus it held goes to the last photo.
        if (fromTile.current && full) {
          const last = shownIds[shownIds.length - 1];
          if (last !== undefined) {
            document.getElementById(portfolioThumbId(last))?.focus();
          }
        }
        fromTile.current = false;
        break;
      }
      case "removed": {
        announce(t("status.removed"));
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
      case "failed":
        removing.current = null;
        fromTile.current = false;
        break;
      default:
        break;
    }
  }, [activity, announce, t, full, shownIds, addId]);

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can be chosen again after a refusal; the name of the file is never read.
    event.target.value = "";
    if (file !== undefined) {
      fromTile.current = true;
      state.choose(file);
    }
  }

  const open = placed.find((photo) => photo.id === openId) ?? null;
  // A photo removed meanwhile closes its dialog.
  if (openId !== null && open === null) {
    setOpenId(null);
  }
  const gridItems: PortfolioGridItem[] = placed.map((photo) => {
    const text = t("state.stored");
    return {
      id: photo.id,
      src: imageSrcOf(state, photo.id),
      label: t("thumb", { position: photo.position, state: text }),
      state: { text, icon: CircleCheckIcon, tone: "success" },
      attributes: { "data-campaign-photo-item": photo.id },
    };
  });
  const failure = activity.kind === "failed" ? activity.failure : null;

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="flex flex-col gap-3"
      data-section="campaign-photos"
    >
      <p id={titleId} className="text-md font-semibold text-text-primary">
        {t("title")}
        <span className={MEMBER_FIELD_REQUIRED_CLASSES}>{optionalText}</span>
      </p>
      <input
        ref={picker}
        type="file"
        accept={ACCEPTED_FORMATS}
        hidden
        onChange={onPick}
      />
      <PortfolioGrid
        variant="edit"
        items={gridItems}
        max={CAMPAIGN_PHOTOS_MAX}
        onOpen={setOpenId}
        loadingLabel={t("imageLoading")}
        add={
          !editable || full
            ? undefined
            : {
                id: addId,
                label: t("add"),
                busyLabel: t("uploading"),
                busy: state.busy,
                describedBy: `${stepLayerId} ${noticeId}`,
                onAdd: () => picker.current?.click(),
              }
        }
      />
      <p className="text-sm font-semibold text-text-primary">
        {t("count", { count: placed.length })}
      </p>
      {full && editable ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>{t("full")}</p>
      ) : null}
      <p id={noticeId} className="text-sm text-text-primary">
        {t("notice")}
      </p>
      <p className={MEMBER_FIELD_HELP_CLASSES}>{t("help")}</p>
      {failure === null ? null : (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>{t(`errors.${failure}`)}</ErrorNotice>
          {state.canRetry ? (
            <Button
              variant="secondary"
              aria-disabled={state.busy || undefined}
              onClick={state.retry}
            >
              {t("retry")}
            </Button>
          ) : null}
        </div>
      )}
      <CampaignPhotoDialog
        shown={open}
        editable={editable}
        busy={state.busy}
        image={open === null ? undefined : state.images[open.id]}
        onClose={() => setOpenId(null)}
        remove={() => {
          if (open === null) {
            return;
          }
          removing.current = { id: open.id, before: shownIds };
          state.remove(open.id);
          setOpenId(null);
        }}
      />
    </div>
  );
}

function imageSrcOf(state: CampaignPhotosState, id: string) {
  const image = state.images[id];
  return image === undefined
    ? undefined
    : `data:${image.contentType};base64,${image.data}`;
}
