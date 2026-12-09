"use client";

// One photo of a campaign, opened from its thumbnail (E07.1, C27 `wide`; docs/mvp/09 RG45; D99; jalons/rug, fix-11): the
// image the API stored (a `data:` source, never an address), its place and its state written, then the removal in two
// steps (« Retirer ? », « Retirer » / « Garder »), the focus going to « Garder » and coming back to « Retirer ». It
// displays and reports; the flow is use-campaign-photos.ts and the rules are apps/api's. The name of a file is never
// read nor shown. A campaign no longer written (sent, published) keeps the photo to read, without the removal.
import type { CampaignPhotoImageResponse } from "@influx/contracts/campaign";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { Trash2Icon } from "@/components/ui/icons";

const IMAGE_CLASSES =
  "max-h-(--size-portfolio-visual) w-auto max-w-full self-start rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page object-contain";

export type CampaignPhotoDialogProps = {
  /** The photo open, `null` when the dialog is closed: its identifier and its place. */
  shown: { id: string; position: number } | null;
  /** The brand may remove the photo (a draft or a refused campaign). */
  editable: boolean;
  busy: boolean;
  image: CampaignPhotoImageResponse | undefined;
  onClose: () => void;
  remove: () => void;
};

/** The dialog of a photo (C27 `wide`); its content is drawn only while it is open. */
export function CampaignPhotoDialog(props: CampaignPhotoDialogProps) {
  const t = useTranslations("campaign.photos");
  const { shown } = props;
  return (
    <Dialog
      open={shown !== null}
      onClose={props.onClose}
      title={shown === null ? "" : t("item", { position: shown.position })}
      size="wide"
      dismissible={!props.busy}
      data-campaign-photo-dialog=""
      actions={
        <Button variant="secondary" onClick={props.onClose}>
          {t("close")}
        </Button>
      }
    >
      {shown === null ? undefined : <PhotoBody {...props} shown={shown} />}
    </Dialog>
  );
}

function PhotoBody({
  shown,
  editable,
  busy,
  image,
  remove,
}: CampaignPhotoDialogProps & {
  shown: NonNullable<CampaignPhotoDialogProps["shown"]>;
}) {
  const t = useTranslations("campaign.photos");
  const { id, position } = shown;
  // The removal in two steps: the focus goes to « Garder », then comes back to « Retirer ».
  const [confirming, setConfirming] = useState(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const answered = useRef(false);
  useEffect(() => {
    if (confirming) {
      keepButton.current?.focus();
    } else if (answered.current) {
      removeButton.current?.focus();
    }
  }, [confirming]);
  return (
    <div className="flex flex-col gap-4" data-campaign-photo={id}>
      {image === undefined ? (
        <p className="text-sm text-text-secondary">{t("imageLoading")}</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a data: source built by the front
        <img
          src={`data:${image.contentType};base64,${image.data}`}
          alt={t("item", { position })}
          width={image.width}
          height={image.height}
          className={IMAGE_CLASSES}
        />
      )}
      <p
        className="text-sm font-semibold text-text-primary"
        data-dialog-state=""
      >
        {t("state.stored")}
      </p>
      {editable ? (
        confirming ? (
          <div
            role="group"
            aria-labelledby={`campaign-photo-remove-${id}`}
            className="flex flex-wrap items-center gap-2"
          >
            <p
              id={`campaign-photo-remove-${id}`}
              className="text-md font-semibold text-text-primary"
            >
              {t("removeConfirm")}
            </p>
            <Button
              variant="danger"
              aria-label={t("removeNow", { position })}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) {
                  remove();
                }
              }}
            >
              <Trash2Icon
                aria-hidden="true"
                className="size-(--size-icon-md) shrink-0"
              />
              {t("short.remove")}
            </Button>
            <Button
              ref={keepButton}
              variant="secondary"
              aria-label={t("removeKeepNamed", { position })}
              onClick={() => {
                answered.current = true;
                setConfirming(false);
              }}
            >
              {t("removeKeep")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              ref={removeButton}
              variant="secondary"
              aria-label={t("removeNamed", { position })}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) {
                  setConfirming(true);
                }
              }}
            >
              <Trash2Icon
                aria-hidden="true"
                className="size-(--size-icon-md) shrink-0"
              />
              {t("short.remove")}
            </Button>
          </div>
        )
      ) : null}
    </div>
  );
}
