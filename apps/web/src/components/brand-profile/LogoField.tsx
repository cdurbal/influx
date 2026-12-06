"use client";

// The logo field of step 1 of "mon profil de marque" (docs/mvp/06 RG15, cas limites 2 et 6, CA45,
// RG62; 17 §4.2; D80; E10.1-S14 to S16; ruf/modele-ux.md §7): the plate of 64 px (dashed while empty),
// « Déposer / Remplacer » beside it and « Retirer » as a link of action, the formats and the size said
// before the choice, the preview only once the API has validated and re-encoded the image (a `data:`
// source, never a URL), one message per refusal, and "à redéposer" with a new attempt when the service
// did not answer. Without a logo, a neutral note says it is recommended, never a missing field (RG15).
// It displays and reports; the flow is use-brand-logo.ts, the rules are apps/api's. The name of the
// chosen file is never shown, nor read beyond its size (RUF-S §4).
import { useId, useRef, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { Notice } from "@/components/member/ui/Notice";
import {
  MEMBER_FIELD_CLASSES,
  MEMBER_FIELD_HEADER_CLASSES,
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
} from "@/components/member/ui/field-classes";
import { logoPlateClasses } from "@/components/member/ui/logo-plate-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { InfoIcon } from "@/components/ui/icons";
import type { FieldReview } from "./brand-profile-view";
import type { BrandLogoState } from "./use-brand-logo";

/** The formats the picker offers; the API reads the real type from the bytes and decides. */
const ACCEPTED_FORMATS = "image/png,image/jpeg,image/webp";

/** The plate and its gestures: side by side, the gestures under the plate on a narrow phone. */
const LOGO_ROW_CLASSES = "flex flex-wrap items-center gap-4";

/** The gestures: « Déposer / Remplacer » and « Retirer », which wrap under one another. */
const LOGO_ACTIONS_CLASSES = "flex flex-wrap items-center gap-x-4 gap-y-2";

/** The neutral note of a brand without a logo (E10.1-S16, C19): its icon, then 12 px of secondary text. */
const LOGO_NOTE_CLASSES =
  "flex items-start gap-1 text-xs font-semibold text-text-secondary";
const LOGO_NOTE_ICON_CLASSES =
  "mt-px size-(--size-icon-sm) shrink-0 text-text-tertiary";

/**
 * `review`: how the logo stands under RG9 on a published profile (told before, and while it waits).
 * `describedBy`: the label of the layer of the step, which the group points to (F0 Q5).
 */
export function LogoField({
  logo,
  review,
  describedBy,
}: {
  logo: BrandLogoState;
  review: FieldReview;
  describedBy?: string;
}) {
  const t = useTranslations("brandProfile");
  const ids = useId();
  const labelId = `${ids}-label`;
  const helpId = `${ids}-help`;
  const picker = useRef<HTMLInputElement>(null);
  const { activity } = logo;

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can be chosen again after a refusal.
    event.target.value = "";
    if (file !== undefined) {
      logo.choose(file);
    }
  }

  const statusKey =
    activity.kind === "failed"
      ? null
      : activity.kind === "idle"
        ? logo.phase === "loading"
          ? "loading"
          : null
        : activity.kind;
  const state = statusKey === null ? null : t(`logo.status.${statusKey}`);
  const hasLogo = logo.logo !== null || logo.pendingLogo !== null;

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      aria-describedby={
        describedBy === undefined ? helpId : `${helpId} ${describedBy}`
      }
      data-logo-field=""
      className={MEMBER_FIELD_CLASSES}
    >
      <div className={MEMBER_FIELD_HEADER_CLASSES}>
        <span id={labelId} className={MEMBER_FIELD_LABEL_CLASSES}>
          {t("logo.label")}
        </span>
      </div>
      <p id={helpId} className={MEMBER_FIELD_HELP_CLASSES}>
        {t("logo.help")}
        {review === "regime" ? ` ${t("logo.review.regime")}` : ""}
      </p>
      {review === "set" || review === "clear" ? (
        <Notice tone="info" announce={false} className="self-start">
          {t(review === "set" ? "logo.review.set" : "logo.review.clear")}
        </Notice>
      ) : null}
      <div className={LOGO_ROW_CLASSES}>
        {logo.logo === null ? (
          logo.pendingLogo === null ? (
            // The empty plate, dashed: decorative, the note below says it in words.
            <span
              aria-hidden="true"
              data-logo-empty=""
              className={logoPlateClasses(64, "plate", true)}
            />
          ) : null
        ) : (
          <LogoPlate
            src={`data:${logo.logo.contentType};base64,${logo.logo.data}`}
            name={t("logo.alt")}
            size={64}
            shape="plate"
          />
        )}
        {logo.pendingLogo === null ? null : (
          <figure className="flex items-center gap-2">
            <LogoPlate
              src={`data:${logo.pendingLogo.contentType};base64,${logo.pendingLogo.data}`}
              name={t("logo.pendingAlt")}
              size={64}
              shape="plate"
            />
            <figcaption className={MEMBER_FIELD_HELP_CLASSES}>
              {t("logo.pendingCaption")}
            </figcaption>
          </figure>
        )}
        <div className={LOGO_ACTIONS_CLASSES}>
          <input
            ref={picker}
            type="file"
            accept={ACCEPTED_FORMATS}
            hidden
            onChange={onPick}
          />
          <Button
            variant="secondary"
            aria-disabled={logo.busy || undefined}
            onClick={() => picker.current?.click()}
          >
            {hasLogo ? t("logo.replace") : t("logo.choose")}
          </Button>
          {hasLogo ? (
            <ActionLink
              aria-disabled={logo.busy || undefined}
              onClick={logo.busy ? undefined : logo.remove}
            >
              {t("logo.remove")}
            </ActionLink>
          ) : null}
        </div>
      </div>
      {!hasLogo && logo.phase === "ready" ? (
        <p data-logo-recommended="" className={LOGO_NOTE_CLASSES}>
          <InfoIcon aria-hidden="true" className={LOGO_NOTE_ICON_CLASSES} />
          <span>{t("logo.recommended")}</span>
        </p>
      ) : null}
      {state === null ? null : (
        <Notice tone="info" className="self-start">
          {state}
        </Notice>
      )}
      {logo.phase === "unavailable" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>{t("logo.errors.loadFailed")}</ErrorNotice>
          <Button variant="secondary" onClick={logo.reload}>
            {t("logo.reload")}
          </Button>
        </div>
      ) : null}
      {activity.kind === "failed" ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNotice>
            {t(
              activity.during === "removal" &&
                activity.failure === "unavailable"
                ? "logo.errors.removalFailed"
                : `logo.errors.${activity.failure}`,
            )}
          </ErrorNotice>
          {logo.canRetry ? (
            <Button
              variant="secondary"
              aria-disabled={logo.busy || undefined}
              onClick={logo.retry}
            >
              {t("logo.retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
