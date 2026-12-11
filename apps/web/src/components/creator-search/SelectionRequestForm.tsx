"use client";

// The form of the request to the INFLUXX team and its confirmation (docs/mvp/10 RG61, RG61.1 to RG61.6, CA39; 17 §4.4;
// D45, D46, D48, D78; jalons/ruh line 08, E09.3-S02 to S09): ONE component for the block « Et ensuite ? » of a selection
// and for the page of the request (E09-Q9). The brand ticks (by default) the one selection joined, picks a campaign,
// writes a few words (1 000 at most, no e-mail, no telephone: everything goes through INFLUXX) and sends. The texts
// say what RG61.6 says and nothing more: no number of profiles, no promise of a contact, no lot, no name of an agent;
// the confirmation names a DAY the team answers by, never a result. Nothing is decided here: `useSelectionRequest`
// holds what is typed and the one `POST`, the base holds the bounds.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, type FormEvent } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import {
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  memberControlClasses,
} from "@/components/member/ui/field-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import {
  REQUEST_ACTIONS_CLASSES,
  REQUEST_CAMPAIGN_CLASSES,
  REQUEST_NOTE_CLASSES,
  REQUEST_STACK_CLASSES,
} from "./creator-search-classes";
import { deadlineTextOf, SELECTION_MESSAGE_MAX } from "./shortlists-view";
import type { SelectionRequest } from "./use-selection-request";
import type { OriginCampaign, SourceState } from "./use-search-sources";

export type SelectionRequestFormProps = {
  request: SelectionRequest;
  /** The campaigns a request may name, read by the screen (once). */
  campaigns: SourceState<OriginCampaign[]>;
  /** The block of a selection folds back (« Annuler »); the page has no such action. */
  onCancel?: () => void;
  /**
   * Without a selection joined, the block says what the request is in a neutral sentence; the page has said it already
   * above its criteria.
   */
  explainWithoutList: boolean;
  /** A label of the form for a screen reader: the title of the request. */
  label: string;
};

export function SelectionRequestForm({
  request,
  campaigns,
  onCancel,
  explainWithoutList,
  label,
}: SelectionRequestFormProps) {
  const t = useTranslations("creatorSearch");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const campaignFieldId = useId();
  const { status, campaignId, joinable } = request;
  const options = campaigns.phase === "ready" ? campaigns.value : [];
  const known =
    campaignId === null || options.some((item) => item.id === campaignId);
  const sending = status.kind === "sending";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const outcome = await request.send();
    if (outcome?.kind === "sent") {
      announce(
        t("selectionRequest.sent.announce", {
          date: deadlineTextOf(outcome.answerBy, locale),
        }),
      );
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className={REQUEST_STACK_CLASSES}
      aria-label={label}
    >
      {joinable === null ? null : (
        <label className={memberChoiceRowClasses()}>
          <input
            type="checkbox"
            checked={request.attached}
            onChange={(event) => request.setAttached(event.target.checked)}
            className={memberChoiceInputClasses()}
            data-attach-selection=""
          />
          <span>
            {t("selectionRequest.attach", {
              name: joinable.name,
              count: joinable.count,
            })}
          </span>
        </label>
      )}
      <div className={REQUEST_CAMPAIGN_CLASSES}>
        <label htmlFor={campaignFieldId} className={MEMBER_FIELD_LABEL_CLASSES}>
          {t("selectionRequest.campaign")}
        </label>
        <select
          id={campaignFieldId}
          name="campaign"
          value={campaignId ?? ""}
          onChange={(event) =>
            request.setCampaignId(
              event.target.value === "" ? null : event.target.value,
            )
          }
          className={memberControlClasses(false)}
        >
          <option value="">{t("campaign.none")}</option>
          {known || campaignId === null ? null : (
            <option value={campaignId}>{t("campaign.current")}</option>
          )}
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title ?? t("campaign.untitled")}
            </option>
          ))}
        </select>
        {campaigns.phase === "failed" ? (
          <p className={MEMBER_FIELD_HELP_CLASSES}>{t("campaign.failed")}</p>
        ) : null}
      </div>
      <TextAreaField
        name="message"
        label={t("selectionRequest.message")}
        help={t("selectionRequest.messageHelp")}
        value={request.message}
        onChange={request.setMessage}
        maxLength={SELECTION_MESSAGE_MAX}
        counterText={(count, max) =>
          t("selectionRequest.counter", { count, max })
        }
        rows={5}
        error={
          status.kind === "refused" && status.failure === "invalid_message"
            ? t("shortlist.refusal.invalid_message")
            : null
        }
      />
      {request.attached ? (
        <p className={REQUEST_NOTE_CLASSES} data-request-reassure="">
          {t("selectionRequest.reassure")}
        </p>
      ) : explainWithoutList ? (
        <p className={REQUEST_NOTE_CLASSES} data-request-reassure="">
          {t("selectionRequest.explain")}
        </p>
      ) : null}
      {status.kind === "refused" && status.failure !== "invalid_message" ? (
        <ErrorNotice>
          <span data-request-failure={status.failure}>
            {t(`selectionRequest.refusal.${status.failure}`)}
          </span>
        </ErrorNotice>
      ) : null}
      {status.kind === "not_published" ? (
        <Notice tone="warning">
          <p data-state="brand_not_published">
            {tBrand("search.blockedUntilPublished")}
          </p>
          <Link
            href={memberPageHref("accountProfile", locale)}
            className={TEXT_LINK_CLASSES}
          >
            {t("notPublished.action")}
          </Link>
        </Notice>
      ) : null}
      <div className={REQUEST_ACTIONS_CLASSES}>
        <Button
          type="submit"
          busy={sending}
          busyLabel={t("selectionRequest.sending")}
          aria-disabled={request.problem !== null ? true : undefined}
          className="max-sm:w-full"
          data-send-request=""
        >
          {t("selectionRequest.submit")}
        </Button>
        {onCancel === undefined ? null : (
          <Button
            variant="text"
            className="max-sm:w-full"
            onClick={onCancel}
            data-cancel-request=""
          >
            {t("list.delete.cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}

/**
 * The confirmation (E09.3-S08, S09): the day the team answers by, as the base fixed it; the sentence that this is a
 * delay and no number of profiles (frozen, whole, RU-30); and, when a selection went with it, that its profiles are
 * fixed in the request while the brand can keep editing the selection (RG61.2). Its title takes the focus, the one
 * region of the page says it (C29, in the form).
 */
export function RequestSent({
  answerBy,
  joined,
  level,
}: {
  answerBy: string;
  joined: boolean;
  /** The level of the title: 2 on the page of the request, 3 under the title of the block of a selection. */
  level: 2 | 3;
}) {
  const t = useTranslations("creatorSearch");
  const locale = useLocale() as AppLocale;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const titleProps = {
    ref: title,
    tabIndex: -1,
    "data-request-sent": "",
    className: CARD_TITLE,
  };
  return (
    <div className={REQUEST_STACK_CLASSES}>
      <Notice tone="success" announce={false}>
        <div className="flex flex-col gap-1">
          {level === 2 ? (
            <h2 {...titleProps}>{t("selectionRequest.sent.title")}</h2>
          ) : (
            <h3 {...titleProps}>{t("selectionRequest.sent.title")}</h3>
          )}
          <p>
            {t("selectionRequest.sent.text", {
              date: deadlineTextOf(answerBy, locale),
            })}
          </p>
          <p className={REQUEST_NOTE_CLASSES}>
            {t("selectionRequest.sent.note")}
          </p>
        </div>
      </Notice>
      {joined ? (
        <p className={REQUEST_NOTE_CLASSES} data-request-frozen="">
          {t("selectionRequest.frozen")}
        </p>
      ) : null}
    </div>
  );
}
