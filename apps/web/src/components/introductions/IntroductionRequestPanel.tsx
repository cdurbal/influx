"use client";

// The panel of the brand's introduction request (docs/mvp/10 RG52, RG54; 13 RG14, RG15, RG70; 17 §4.5; D45, D46,
// D48, D78, D128; jalons/l4b line 05; maquette mise-en-relation.js, validated in F): the dialog of the catalogue (C27)
// in its size `sheet`, a modal, a drawer from the bottom edge below 768 px. The campaign (optional, « Sans
// campagne »), the pitch for the commercial and its counter, « Ce qui se passe ensuite » in three steps, the box of the
// CGU, never ticked beforehand, with the version in force and its link; « Envoyer la demande » stays unavailable until
// it is ticked, and a press on it then says so and moves the focus to the box. Sending keeps the panel open; a refusal
// keeps the pitch; the cap tells the message of P5; the success gives the provisional reference and the delay, its
// title takes the focus. No detection of contact details here: the server finds them at the sending (signals). No
// amount (D48, D78).
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { PITCH_MIN_CHARACTERS } from "@influx/contracts/introductions";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import {
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
  MEMBER_FIELD_REQUIRED_CLASSES,
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  memberControlClasses,
} from "@/components/member/ui/field-classes";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { InfoIcon } from "@/components/ui/icons";
import { legalDocumentPath } from "@/lib/legal-documents";
import {
  ACTION_NOTE_CLASSES,
  ACTION_TIP_ICON_CLASSES,
  PANEL_BODY_CLASSES,
  PANEL_CONSENT_CLASSES,
  PANEL_FIELD_CLASSES,
  PANEL_LABEL_ROW_CLASSES,
  PANEL_SECTION_TITLE_CLASSES,
  SENT_TITLE_CLASSES,
} from "./introductions-classes";
import {
  REQUEST_PITCH_MAX,
  termsLabelOf,
  type RequestFailure,
} from "./introductions-view";
import type {
  IntroductionRequest,
  PanelStatus,
} from "./use-introduction-request";

export function IntroductionRequestPanel({
  request,
}: {
  request: IntroductionRequest;
}) {
  const t = useTranslations("introductions");
  const announce = useAnnouncer();
  const consentRef = useRef<HTMLInputElement>(null);
  // each refused press draws the summary again, so that it takes the focus again
  const [presses, setPresses] = useState(0);
  const [consentAsked, setConsentAsked] = useState(false);
  const { status, problem } = request;
  const sending = status.kind === "sending";
  const answered =
    status.kind === "capped" ||
    status.kind === "invited" ||
    status.kind === "already_open";
  const termsReady = request.terms.phase === "ready";
  // an opening starts clean: what a former one showed (a summary, the message of the box) does not outlive it
  const [wasOpen, setWasOpen] = useState(request.open);
  if (request.open !== wasOpen) {
    setWasOpen(request.open);
    if (request.open) {
      setPresses(0);
      setConsentAsked(false);
    }
  }

  async function submit() {
    if (sending || answered) {
      return;
    }
    if (problem !== null) {
      setPresses((count) => count + 1);
      setConsentAsked(!request.accepted);
      return;
    }
    if (!termsReady) {
      return;
    }
    if (!request.accepted) {
      setConsentAsked(true);
      consentRef.current?.focus();
      return;
    }
    const outcome = await request.send();
    if (outcome?.kind === "sent") {
      announce(t("sent.announce", { reference: outcome.reference }));
    }
  }

  const close = (
    <Button variant="secondary" onClick={request.closePanel}>
      {t("sent.close")}
    </Button>
  );
  const actions =
    status.kind === "sent" || answered ? (
      close
    ) : (
      <>
        <Button
          variant="secondary"
          aria-disabled={sending ? true : undefined}
          onClick={sending ? undefined : request.closePanel}
        >
          {t("panel.cancel")}
        </Button>
        <Button
          busy={sending}
          busyLabel={t("panel.sending")}
          aria-disabled={!request.accepted || !termsReady ? true : undefined}
          onClick={() => void submit()}
          data-send-introduction=""
        >
          {t("panel.submit")}
        </Button>
      </>
    );

  return (
    <Dialog
      open={request.open}
      onClose={request.closePanel}
      title={t("panel.title")}
      size="sheet"
      dismissible={!sending}
      data-introduction-panel=""
      actions={request.open ? actions : undefined}
    >
      {request.open ? (
        <>
          <p className={ACTION_NOTE_CLASSES}>
            {t("panel.profile", { alias: request.alias })}
          </p>
          {status.kind === "sent" ? (
            <RequestSentView status={status} />
          ) : (
            <RequestFields
              request={request}
              presses={presses}
              consentAsked={consentAsked}
              consentRef={consentRef}
            />
          )}
        </>
      ) : null}
    </Dialog>
  );
}

function RequestFields({
  request,
  presses,
  consentAsked,
  consentRef,
}: {
  request: IntroductionRequest;
  presses: number;
  consentAsked: boolean;
  consentRef: RefObject<HTMLInputElement | null>;
}) {
  const t = useTranslations("introductions");
  const campaignId = useId();
  const pitchId = useId();
  const consentId = useId();
  const consentErrorId = useId();
  const nextTitleId = useId();
  const summaryId = useId();
  const { status, campaigns, problem } = request;
  const sending = status.kind === "sending";
  const termsReady = request.terms.phase === "ready";

  const pitchError =
    presses > 0 && problem === "empty"
      ? t("panel.error.empty")
      : (presses > 0 && problem === "too_short") ||
          (status.kind === "refused" && status.failure === "too_short")
        ? t("panel.error.tooShort", { min: PITCH_MIN_CHARACTERS })
        : null;
  const consentMissing = consentAsked && !request.accepted;
  const summaryItems =
    presses > 0 && problem !== null
      ? [
          { fieldId: pitchId, label: pitchError ?? t("panel.error.empty") },
          ...(request.accepted || !termsReady
            ? []
            : [{ fieldId: consentId, label: t("panel.error.consent") }]),
        ]
      : [];

  return (
    <div className={PANEL_BODY_CLASSES}>
      <ErrorSummary
        key={presses}
        id={summaryId}
        title={t("panel.summary")}
        items={summaryItems}
        // Not the DOM attribute: C20 focuses its box when it appears, only after a refused press; each press
        // remounts it (`key`).
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
      <div className={PANEL_FIELD_CLASSES}>
        <div className={PANEL_LABEL_ROW_CLASSES}>
          <label htmlFor={campaignId} className={MEMBER_FIELD_LABEL_CLASSES}>
            {t("panel.campaign")}
          </label>
          <span className={MEMBER_FIELD_REQUIRED_CLASSES}>
            {t("panel.optional")}
          </span>
        </div>
        <select
          id={campaignId}
          name="campaign"
          value={request.campaignId ?? ""}
          disabled={sending}
          onChange={(event) =>
            request.setCampaignId(
              event.target.value === "" ? null : event.target.value,
            )
          }
          className={memberControlClasses(false)}
          data-request-campaign=""
        >
          <option value="">{t("panel.noCampaign")}</option>
          {(campaigns.phase === "ready" ? campaigns.value : []).map(
            (campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.title ?? t("panel.untitledCampaign")}
              </option>
            ),
          )}
        </select>
        {campaigns.phase === "failed" ? (
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("panel.campaignsFailed")}
          </p>
        ) : null}
      </div>
      <div className="relative">
        <TextAreaField
          id={pitchId}
          name="pitch"
          label={t("panel.message")}
          requiredLabel={t("panel.required")}
          help={t("panel.messageHelp")}
          value={request.pitch}
          onChange={request.setPitch}
          maxLength={REQUEST_PITCH_MAX}
          counterText={(count, max) => t("panel.counter", { count, max })}
          rows={5}
          disabled={sending}
          error={pitchError}
          data-request-pitch=""
        />
        <InfoTip
          className="absolute top-0 right-0"
          tip={[
            t("panel.messageTip"),
            t("panel.messageMinimum", { min: PITCH_MIN_CHARACTERS }),
          ]}
        >
          <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
          <span className="sr-only">{t("action.detail")}</span>
        </InfoTip>
      </div>
      <div className={PANEL_FIELD_CLASSES}>
        <p id={nextTitleId} className={PANEL_SECTION_TITLE_CLASSES}>
          {t("panel.nextTitle")}
        </p>
        <NumberedSteps
          aria-labelledby={nextTitleId}
          items={[
            { label: t("panel.next1") },
            { label: t("panel.next2") },
            { label: t("panel.next3") },
          ]}
        />
      </div>
      <ConsentBlock
        request={request}
        consentId={consentId}
        consentErrorId={consentErrorId}
        consentRef={consentRef}
        missing={consentMissing}
      />
      <PanelAnswer status={status} />
    </div>
  );
}

/** The box of the CGU (RG70): never ticked beforehand, the version in force and its day, the link to read them. */
function ConsentBlock({
  request,
  consentId,
  consentErrorId,
  consentRef,
  missing,
}: {
  request: IntroductionRequest;
  consentId: string;
  consentErrorId: string;
  consentRef: RefObject<HTMLInputElement | null>;
  missing: boolean;
}) {
  const t = useTranslations("introductions");
  const locale = useLocale();
  const { terms } = request;
  if (terms.phase === "loading") {
    return (
      <p className={ACTION_NOTE_CLASSES} data-terms="loading">
        {t("panel.termsLoading")}
      </p>
    );
  }
  if (terms.phase === "failed") {
    return (
      <Notice
        tone="warning"
        action={
          <Button variant="secondary" size="sm" onClick={request.reloadTerms}>
            {t("action.retry")}
          </Button>
        }
      >
        <span data-terms="failed">{t("panel.termsFailed")}</span>
      </Notice>
    );
  }
  return (
    <div className={PANEL_CONSENT_CLASSES}>
      <label className={memberChoiceRowClasses()}>
        <input
          ref={consentRef}
          id={consentId}
          type="checkbox"
          name="consent"
          checked={request.accepted}
          disabled={request.status.kind === "sending"}
          onChange={(event) => request.setAccepted(event.target.checked)}
          aria-invalid={missing ? true : undefined}
          aria-describedby={missing ? consentErrorId : undefined}
          className={memberChoiceInputClasses()}
          data-request-consent=""
        />
        <span>{t("panel.consent", termsLabelOf(terms.value, locale))}</span>
      </label>
      <a
        href={legalDocumentPath("terms_of_service", terms.value.locale)}
        target="_blank"
        rel="noopener noreferrer"
        className={TEXT_LINK_CLASSES}
      >
        {t("panel.readTerms")}
        <span className="sr-only"> {t("panel.newTab")}</span>
      </a>
      {missing ? (
        <FieldMessage kind="error" id={consentErrorId}>
          {t("panel.error.consentField")}
        </FieldMessage>
      ) : null}
    </div>
  );
}

/** What the door answered when it did not take the request: a refusal, the cap, or a pair already on its way. */
function PanelAnswer({ status }: { status: PanelStatus }) {
  const t = useTranslations("introductions");
  const refusalText = (failure: Exclude<RequestFailure, "too_short">) => {
    switch (failure) {
      case "stale_terms":
        return t("panel.error.staleTerms");
      case "unavailable":
        return t("panel.error.unavailable");
      case "rate_limited":
        return t("panel.error.rateLimited");
      case "failed":
        return t("panel.error.failed");
    }
  };
  switch (status.kind) {
    case "refused":
      return status.failure === "too_short" ? null : (
        <ErrorNotice>
          <span data-request-failure={status.failure}>
            {refusalText(status.failure)}
          </span>
        </ErrorNotice>
      );
    case "capped":
      return (
        <Notice tone="warning">
          <span data-request-answer="capped">
            {t("panel.capped", { cap: status.cap })}
          </span>
        </Notice>
      );
    case "invited":
      return (
        <Notice tone="info">
          <span data-request-answer="invited">{t("panel.invited")}</span>
        </Notice>
      );
    case "already_open":
      return (
        <Notice tone="info">
          <span data-request-answer="already_open">
            {t("panel.alreadyOpen")}
          </span>
        </Notice>
      );
    default:
      return null;
  }
}

/** The success (17 §4.5): the provisional reference and the delay; its title takes the focus. */
function RequestSentView({
  status,
}: {
  status: Extract<PanelStatus, { kind: "sent" }>;
}) {
  const t = useTranslations("introductions");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <div className={PANEL_BODY_CLASSES}>
      <h3
        ref={title}
        tabIndex={-1}
        data-request-sent=""
        className={SENT_TITLE_CLASSES}
      >
        {t("sent.title")}
      </h3>
      <Notice tone="success" announce={false}>
        <span data-request-reference={status.reference}>
          {t("sent.text", { reference: status.reference })}
        </span>{" "}
        <InfoTip tip={[t("sent.referenceTip")]}>
          <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
          <span className="sr-only">{t("action.detail")}</span>
        </InfoTip>
      </Notice>
      <p className={ACTION_NOTE_CLASSES}>{t("sent.note")}</p>
      {status.signal ? (
        <Notice tone="warning" announce={false}>
          <span data-request-signal="">{t("sent.signal")}</span>
        </Notice>
      ) : null}
    </div>
  );
}
