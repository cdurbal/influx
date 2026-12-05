"use client";

// One visual of the portfolio, opened from its thumbnail (E03.5, C27 `wide`; docs/mvp/17 §5.2; 07 RG78 to RG84; jalons/
// ruf, RUF-06, modele-ux.md §6 C45, F0 Q8): the image the API stored (a `data:` source, never an address), its state
// written, the replacement and the caption waiting for their review, the caption with the box of RG83 and its help,
// the notice of the face, then the order, the replacement and the removal in two steps. It displays and reports; the
// flow is use-creator-portfolio.ts and the rules are apps/api's. The caption is saved by its own button (a moderated
// field is not saved at every key, RG9); what is typed stays while the dialog is closed. The box is never pre-ticked.
// The name of a file is never read nor shown.
import type { PortfolioImageResponse } from "@influx/contracts/creator-portfolio";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { Notice } from "@/components/member/ui/Notice";
import {
  MEMBER_FIELD_HELP_CLASSES,
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import { TextField } from "@/components/member/ui/TextField";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ImagePlusIcon,
  Trash2Icon,
} from "@/components/ui/icons";
import {
  CAPTION_MAX_LENGTH,
  captionPlanOf,
  captionSaveOf,
  type CaptionDraft,
  type CaptionEntry,
  type PortfolioFailure,
  type PortfolioShownItem,
} from "./creator-portfolio-view";

const IMAGE_CLASSES =
  "max-h-(--size-portfolio-visual) w-auto max-w-full self-start rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page object-contain";

export type PortfolioVisualDialogProps = {
  /** The visual open, `null` when the dialog is closed. */
  shown: PortfolioShownItem | null;
  /** Its title: « Visuel 2 », « Visuel refusé 1 ». */
  title: string;
  /** Its place among the visuals in place, 1 first (a refused one has none). */
  position: number;
  isFirst: boolean;
  isLast: boolean;
  /** Its state, the word of its thumbnail. */
  stateText: string;
  caption: CaptionEntry | null;
  /** The creator may change the portfolio (a draft, a refused or a published profile). */
  editable: boolean;
  busy: boolean;
  failure: PortfolioFailure | null;
  image: PortfolioImageResponse | undefined;
  replacementImage: PortfolioImageResponse | undefined;
  /** The label of layer of the step, which the caption reads. */
  stepLayerId: string;
  onClose: () => void;
  onCaption: (draft: CaptionDraft) => void;
  move: (delta: -1 | 1) => void;
  replace: () => void;
  remove: () => void;
  saveCaption: (body: {
    caption: string | null;
    brandDeclared: boolean;
  }) => void;
};

function Picture({
  image,
  alt,
}: {
  image: PortfolioImageResponse | undefined;
  alt: string;
}) {
  const t = useTranslations("creatorProfile.portfolio");
  if (image === undefined) {
    return <p className="text-sm text-text-secondary">{t("imageLoading")}</p>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a data: source built by the front
    <img
      src={`data:${image.contentType};base64,${image.data}`}
      alt={alt}
      width={image.width}
      height={image.height}
      className={IMAGE_CLASSES}
    />
  );
}

/** The dialog of a visual (C27 `wide`); its content is drawn only while it is open. */
export function PortfolioVisualDialog(props: PortfolioVisualDialogProps) {
  return (
    <Dialog
      open={props.shown !== null}
      onClose={props.onClose}
      title={props.title}
      size="wide"
      dismissible={!props.busy}
      data-portfolio-dialog=""
      actions={
        props.shown === null ? undefined : (
          <DialogActions {...props} shown={props.shown} />
        )
      }
    >
      {props.shown === null || props.caption === null ? undefined : (
        <VisualBody {...props} shown={props.shown} caption={props.caption} />
      )}
    </Dialog>
  );
}

function canEditCaption(
  props: Pick<PortfolioVisualDialogProps, "editable">,
  shown: PortfolioShownItem,
): boolean {
  return props.editable && shown.state !== "rejected";
}

/** « Fermer », then « Enregistrer la légende » for a visual whose caption may change. */
function DialogActions(
  props: PortfolioVisualDialogProps & { shown: PortfolioShownItem },
) {
  const t = useTranslations("creatorProfile");
  const { shown, caption, position, busy } = props;
  const editable = canEditCaption(props, shown);
  const blocked = !editable || busy;
  const save =
    caption === null
      ? null
      : captionSaveOf(caption.draft, caption.base, blocked);
  return (
    <>
      <Button variant="secondary" onClick={props.onClose}>
        {t("portfolio.close")}
      </Button>
      {!editable || caption === null || save === null ? null : (
        <Button
          variant={save.variant}
          aria-label={t("portfolio.saveCaptionNamed", { position })}
          aria-describedby={
            save.unsaved ? `portfolio-item-unsaved-${shown.item.id}` : undefined
          }
          aria-disabled={blocked || !save.unsaved || undefined}
          onClick={() => {
            if (blocked || !save.unsaved) {
              return;
            }
            // An invalid caption is told under its field and not sent.
            const plan = captionPlanOf(caption.draft);
            if (plan.ok) {
              props.saveCaption(plan.body);
            }
          }}
        >
          {t("portfolio.saveCaption")}
        </Button>
      )}
    </>
  );
}

function VisualBody(
  props: PortfolioVisualDialogProps & {
    shown: PortfolioShownItem;
    caption: CaptionEntry;
  },
) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const { shown, caption, position, busy } = props;
  const { item, state, replacement } = shown;
  const editable = canEditCaption(props, shown);
  const blocked = !editable || busy;
  const draft = caption.draft;
  const { unsaved } = captionSaveOf(draft, caption.base, blocked);
  const invalid = unsaved && !captionPlanOf(draft).ok;
  const hasCaption = draft.caption.trim() !== "";
  const unsavedId = `portfolio-item-unsaved-${item.id}`;
  const consentHelpId = `brand-declared-help-${item.id}`;
  // L2GU-4: the removal in two steps (focus goes to « Garder », then comes back to « Retirer »).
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

  if (state === "rejected") {
    const reason =
      item.reasonCode === null ? "" : t(`portfolio.reason.${item.reasonCode}`);
    return (
      <div className="flex flex-col gap-4" data-portfolio-visual={item.id}>
        <Picture image={props.image} alt={props.title} />
        <Notice tone="warning" announce={false}>
          {t("portfolio.rejected", { reason })}
          {item.deleteAfter === null ? null : (
            <>
              {" "}
              {t("portfolio.deleteAfter", {
                date: new Intl.DateTimeFormat(locale, {
                  dateStyle: "long",
                }).format(new Date(item.deleteAfter)),
              })}
            </>
          )}
        </Notice>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-portfolio-visual={item.id}>
      <Picture image={props.image} alt={props.title} />
      <p
        className="text-sm font-semibold text-text-primary"
        data-dialog-state=""
      >
        {props.stateText}
      </p>
      {state === "pending" ? (
        <Notice tone="info" announce={false}>
          {t("portfolio.pending")}
        </Notice>
      ) : null}
      {item.replacementPending ? (
        <Notice tone="info" announce={false}>
          {t("portfolio.replacementPending")}
        </Notice>
      ) : null}
      {replacement === null ? null : (
        <Picture
          image={props.replacementImage}
          alt={t("portfolio.replacementAlt")}
        />
      )}
      {item.captionPending ? (
        <Notice tone="info" announce={false}>
          {t("portfolio.captionPending")}
        </Notice>
      ) : null}
      <TextField
        name={`caption-${item.id}`}
        label={t("portfolio.caption")}
        value={draft.caption}
        maxLength={CAPTION_MAX_LENGTH}
        disabled={blocked}
        describedBy={props.stepLayerId}
        error={invalid ? t("portfolio.errors.captionInvalid") : null}
        onChange={(text) =>
          props.onCaption({
            caption: text,
            // The declaration means nothing without a caption (RG83).
            brandDeclared: text.trim() === "" ? false : draft.brandDeclared,
          })
        }
      />
      {/* L2GU-5: a caption is not saved at every key (RG9), so the change not yet sent is told. */}
      {unsaved ? (
        <p id={unsavedId} className="text-sm font-semibold text-text-primary">
          {t("portfolio.unsaved")}
        </p>
      ) : null}
      {hasCaption ? (
        <div className="flex flex-col gap-1">
          <label className={memberChoiceRowClasses(blocked)}>
            <input
              type="checkbox"
              name={`brand-declared-${item.id}`}
              className={memberChoiceInputClasses(blocked)}
              checked={draft.brandDeclared}
              disabled={blocked}
              aria-describedby={consentHelpId}
              onChange={(event) =>
                props.onCaption({
                  ...draft,
                  brandDeclared: event.target.checked,
                })
              }
            />
            <span>{t("portfolio.brandConsent")}</span>
          </label>
          {/* L2GU-16: what happens when the box stays unchecked (07 RG83). */}
          <p id={consentHelpId} className={MEMBER_FIELD_HELP_CLASSES}>
            {t("portfolio.brandConsentHelp")}
          </p>
        </div>
      ) : null}
      <p className={MEMBER_FIELD_HELP_CLASSES}>{t("portfolio.faceNotice")}</p>
      {props.editable ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            aria-label={t("portfolio.moveUp", { position })}
            aria-disabled={busy || props.isFirst || undefined}
            onClick={() => {
              if (!busy && !props.isFirst) {
                props.move(-1);
              }
            }}
          >
            <ArrowUpIcon
              aria-hidden="true"
              className="size-(--size-icon-md) shrink-0"
            />
            {t("portfolio.short.moveUp")}
          </Button>
          <Button
            variant="secondary"
            aria-label={t("portfolio.moveDown", { position })}
            aria-disabled={busy || props.isLast || undefined}
            onClick={() => {
              if (!busy && !props.isLast) {
                props.move(1);
              }
            }}
          >
            <ArrowDownIcon
              aria-hidden="true"
              className="size-(--size-icon-md) shrink-0"
            />
            {t("portfolio.short.moveDown")}
          </Button>
          {state === "approved" ? (
            <Button
              variant="secondary"
              aria-label={t("portfolio.replaceNamed", { position })}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (!busy) {
                  props.replace();
                }
              }}
            >
              <ImagePlusIcon
                aria-hidden="true"
                className="size-(--size-icon-md) shrink-0"
              />
              {t("portfolio.short.replace")}
            </Button>
          ) : null}
          {confirming ? (
            <div
              role="group"
              aria-labelledby={`portfolio-remove-${item.id}`}
              className="flex flex-wrap items-center gap-2"
            >
              <p
                id={`portfolio-remove-${item.id}`}
                className="text-md font-semibold text-text-primary"
              >
                {t("portfolio.removeConfirm")}
              </p>
              <Button
                variant="danger"
                aria-label={t("portfolio.removeNow", { position })}
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (!busy) {
                    props.remove();
                  }
                }}
              >
                <Trash2Icon
                  aria-hidden="true"
                  className="size-(--size-icon-md) shrink-0"
                />
                {t("portfolio.short.remove")}
              </Button>
              <Button
                ref={keepButton}
                variant="secondary"
                aria-label={t("portfolio.removeKeepNamed", { position })}
                onClick={() => {
                  answered.current = true;
                  setConfirming(false);
                }}
              >
                {t("portfolio.removeKeep")}
              </Button>
            </div>
          ) : (
            <Button
              ref={removeButton}
              variant="secondary"
              aria-label={t("portfolio.removeNamed", { position })}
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
              {t("portfolio.short.remove")}
            </Button>
          )}
        </div>
      ) : null}
      {props.failure === null ? null : (
        <ErrorNotice>{t(`portfolio.errors.${props.failure}`)}</ErrorNotice>
      )}
    </div>
  );
}
