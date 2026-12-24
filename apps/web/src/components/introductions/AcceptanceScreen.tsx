"use client";

// The acceptance screen of an introduction (docs/mvp/13 RG66 to RG73, RG76, RG88, RG89; 17 §7.2; D45, D46, D48, D78,
// D128; jalons/l4d line 07; maquette mise-en-relation.js « accepter »): one full page, never a modal, for both roles.
// The banner of RG66, the eleven points of RG69 in their order (the reference in the title, who proposes, the campaign
// and its remuneration « précisée par {commercial} », the other party in its state of visibility, the initiator's text
// quoted and attributed, the three outcomes as three sections, the supervision announced, the box never ticked
// beforehand with its imposed label, the CGU and their plain summary, the refusal as visible as the acceptance). Then the
// waiting of RG73, the reveal (its title takes the focus, the two e-mails announced), the member's own refusal, an
// introduction closed or withdrawn, and a neutral « introuvable » for anything else. No amount, no contact detail of the
// other party. The state is use-acceptance.ts; nothing is decided here.
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import type { Invitation } from "@influx/contracts/introductions";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useOnline } from "@/components/auth/use-online";
import { CAMPAIGN_PAGE_CLASSES } from "@/components/campaign/campaign-classes";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { Section } from "@/components/member/ui/Section";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { Skeleton } from "@/components/member/ui/Skeleton";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { legalDocumentPath } from "@/lib/legal-documents";
import { memberPageHref } from "@/lib/member-paths";
import {
  agentOf,
  bannerKeyOf,
  declineOptionsOf,
  invitationFactsOf,
  invitationTermsLabelOf,
  invitationTitleOf,
  isDeclineReason,
  outcomesOf,
  reasonOf,
  revealedViewOf,
  stageTextOf,
  type AcceptanceWords,
} from "./acceptance-view";
import type { Translate } from "./applications-view";
import {
  ACCEPTANCE_DECLINE_CLASSES,
  ACCEPTANCE_MAIN_CLASSES,
  ACCEPTANCE_NETWORKS_CLASSES,
  ACCEPTANCE_OUTCOMES_CLASSES,
  ACCEPTANCE_QUOTE_CLASSES,
  ACTION_NOTE_CLASSES,
  APPLICATION_ACTIONS_CLASSES,
  PANEL_CONSENT_CLASSES,
} from "./introductions-classes";
import {
  useAcceptance,
  type AcceptanceMemory,
  type AcceptanceOutcome,
} from "./use-acceptance";
import { useApplicationWords } from "./use-application-words";

/** The translator of the screen as the pure functions take it (acceptance-view.ts). */
function useAcceptanceTranslate(): Translate {
  const t = useTranslations("introductions.acceptance");
  return useCallback(
    (key, values) => t(key as Parameters<typeof t>[0], values),
    [t],
  );
}

/** The words of the screen: the application's, plus a brand's sector and size from brand-profile.json. */
function useAcceptanceWords(): AcceptanceWords {
  const words = useApplicationWords();
  const tBrand = useTranslations("brandProfile");
  return useMemo(() => {
    const label = (key: string): string | null =>
      tBrand.has(key as Parameters<typeof tBrand>[0])
        ? tBrand(key as Parameters<typeof tBrand>[0])
        : null;
    return {
      network: words.network,
      format: words.format,
      civilDate: words.civilDate,
      day: words.day,
      list: words.list,
      sector: (code) => label(`reference.sector.${code}`),
      size: (code) => label(`companySize.${code}`),
    };
  }, [words, tBrand]);
}

export function AcceptanceScreen({ id }: { id: string }) {
  const t = useTranslations("introductions.acceptance");
  const tr = useAcceptanceTranslate();
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { me } = useMember();
  const announce = useAnnouncer();
  const words = useAcceptanceWords();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusTitle = useRef(false);

  function onOutcome(outcome: AcceptanceOutcome) {
    focusTitle.current = outcome !== "staleTerms";
    if (outcome === "revealed") {
      announce(t("revealed.announce"));
    } else if (outcome === "declined") {
      announce(t("declined.text"));
    } else if (outcome === "waiting") {
      announce(t("waiting.title"));
    }
  }

  const memory = useAcceptance({ id, onOutcome });
  const { screen } = memory;

  useEffect(() => {
    if (focusTitle.current && screen.phase === "ready") {
      focusTitle.current = false;
      titleRef.current?.focus();
    }
  }, [screen]);

  const side = screen.phase === "ready" ? screen.card.side : me.role;
  const back = (
    <Link
      href={memberPageHref(
        side === "advertiser" ? "advertiserRequests" : "creatorApplications",
        locale,
      )}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("back.prefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {side === "advertiser" ? t("back.advertiser") : t("back.creator")}
    </Link>
  );

  let title: string = t("titleNoReference");
  let lead: ReactNode;
  let body: ReactNode;
  if (screen.phase === "loading") {
    body = <Skeleton shape="line" count={6} label={t("loading")} />;
  } else if (screen.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={memory.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  } else if (screen.phase === "notFound") {
    title = t("notFound.title");
    body = (
      <EmptyState
        kind="closed"
        title={t("notFound.text")}
        data-acceptance-stage="not-found"
      />
    );
  } else if (screen.stage === "invitation" && screen.invitation !== null) {
    title = invitationTitleOf(screen.invitation.reference, tr);
    body = (
      <InvitationBody
        invitation={screen.invitation}
        memory={memory}
        words={words}
        termsLocale={me.preferredLanguage}
      />
    );
  } else if (screen.stage === "revealed" && screen.revealed !== null) {
    title = t("revealed.title");
    lead =
      screen.card.reference === null
        ? undefined
        : t("revealed.lead", { reference: screen.card.reference });
    const view = revealedViewOf(screen.revealed, screen.card, tr, words);
    body = (
      <div className={ACCEPTANCE_MAIN_CLASSES} data-acceptance-stage="revealed">
        <Notice tone="success" announce={false}>
          {t("revealed.success")}
        </Notice>
        <Section title={view.partyLabel} variant="account" divider={false}>
          <p className="font-semibold text-text-primary" data-revealed-name="">
            {view.name}
          </p>
          {view.interlocutor === null ? null : (
            <p data-revealed-interlocutor="">{view.interlocutor}</p>
          )}
          {view.lines.length === 0 ? null : (
            <ul
              className={ACCEPTANCE_NETWORKS_CLASSES}
              aria-label={t("revealed.networks")}
            >
              {view.lines.map((line) => (
                <li key={line.network}>
                  {line.network}
                  {line.followers === null ? null : ` · ${line.followers}`}
                </li>
              ))}
            </ul>
          )}
          <p className={ACTION_NOTE_CLASSES}>{t("revealed.noContact")}</p>
        </Section>
        <p>
          {t("revealed.conversation", {
            agent: agentOf(memory.agentFirstName, tr),
          })}
        </p>
        <div>{back}</div>
      </div>
    );
  } else if (screen.stage !== "invitation" && screen.stage !== "revealed") {
    const text = stageTextOf(screen.stage, screen.card, tr, words);
    title = text.title;
    body = (
      <div
        className={ACCEPTANCE_MAIN_CLASSES}
        data-acceptance-stage={screen.stage}
      >
        {memory.acceptFailure === "unavailable" ? (
          <Notice tone="warning" announce={false}>
            {t("error.unavailable")}
          </Notice>
        ) : null}
        <Notice tone="info" announce={false}>
          {text.text}
        </Notice>
        {text.note === null ? null : (
          <p className={ACTION_NOTE_CLASSES}>{text.note}</p>
        )}
        <div>{back}</div>
      </div>
    );
  } else {
    body = (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={memory.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  }

  return (
    <PageBackContext value={back}>
      <div className={CAMPAIGN_PAGE_CLASSES} data-acceptance-page="">
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PageHeader title={title} titleRef={titleRef} lead={lead} />
        {body}
      </div>
    </PageBackContext>
  );
}

function InvitationBody({
  invitation,
  memory,
  words,
  termsLocale,
}: {
  invitation: Invitation;
  memory: AcceptanceMemory;
  words: AcceptanceWords;
  termsLocale: AppLocale;
}) {
  const t = useTranslations("introductions.acceptance");
  const tr = useAcceptanceTranslate();
  const tPanel = useTranslations("introductions.panel");
  const locale = useLocale();
  const consentId = useId();
  const consentErrorId = useId();
  const requiredId = useId();
  const reasonId = useId();
  const consentRef = useRef<HTMLInputElement>(null);
  // 17 §7.2, WCAG 2.4.3: the decline form replaces the buttons inline, so the focus follows it
  // (its title when it opens, « Refuser » when it is cancelled).
  const declineTitleRef = useRef<HTMLHeadingElement>(null);
  const declineButtonRef = useRef<HTMLButtonElement>(null);
  const wasDeclining = useRef(false);
  useEffect(() => {
    const before = wasDeclining.current;
    wasDeclining.current = memory.declining;
    if (before === memory.declining) {
      return;
    }
    if (memory.declining) {
      declineTitleRef.current?.focus();
    } else {
      declineButtonRef.current?.focus();
    }
  }, [memory.declining]);
  const facts = invitationFactsOf(invitation, tr, words);
  const reason = reasonOf(invitation, tr);
  const outcomes = outcomesOf(invitation, tr, words);
  const { terms } = invitation;

  async function onAccept() {
    if (!(await memory.accept())) {
      consentRef.current?.focus();
    }
  }

  async function onDecline() {
    if (!(await memory.decline())) {
      document.getElementById(reasonId)?.focus();
    }
  }

  return (
    <div className={ACCEPTANCE_MAIN_CLASSES} data-acceptance-stage="invitation">
      <Notice tone="info" announce={false}>
        <span data-acceptance-banner={bannerKeyOf(invitation)}>
          {t(`banner.${bannerKeyOf(invitation)}`)}
        </span>
      </Notice>
      <PropertyList
        size="md"
        items={[
          ...facts.map((fact) => ({
            label: fact.label,
            value: <span data-invitation-point={fact.point}>{fact.value}</span>,
            sub: fact.note ?? undefined,
          })),
          {
            label: t("facts.reason"),
            value:
              reason.text === null ? (
                <span data-invitation-point="reason">
                  {t("facts.noReason")}
                </span>
              ) : (
                <blockquote
                  className={ACCEPTANCE_QUOTE_CLASSES}
                  data-invitation-point="reason"
                >
                  {reason.text}
                </blockquote>
              ),
            sub: reason.attribution ?? undefined,
          },
        ]}
      />
      <div className={ACCEPTANCE_OUTCOMES_CLASSES}>
        {outcomes.map((outcome) => (
          <Section
            key={outcome.key}
            title={outcome.title}
            variant="account"
            divider={false}
            data-invitation-point={outcome.point}
          >
            <p className="text-sm">{outcome.text}</p>
          </Section>
        ))}
      </div>
      <Notice tone="info" announce={false}>
        {t("supervision")}
      </Notice>
      {memory.acceptFailure === "stale_terms" ? (
        <ErrorNotice>
          <span data-acceptance-failure="stale_terms">
            {t("error.staleTerms")}
          </span>
        </ErrorNotice>
      ) : null}
      {terms === null ? (
        <Notice
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={memory.reload}>
              {t("retry")}
            </Button>
          }
        >
          <span data-terms="missing">{t("termsMissing")}</span>
        </Notice>
      ) : (
        <div className={PANEL_CONSENT_CLASSES}>
          <label
            className={memberChoiceRowClasses()}
            data-invitation-point="consent"
          >
            <input
              ref={consentRef}
              id={consentId}
              type="checkbox"
              name="consent"
              checked={memory.accepted}
              disabled={memory.acceptBusy || memory.declineBusy}
              onChange={(event) => memory.setAccepted(event.target.checked)}
              aria-invalid={memory.consentMissing ? true : undefined}
              aria-describedby={
                memory.consentMissing ? consentErrorId : undefined
              }
              className={memberChoiceInputClasses()}
              data-acceptance-consent=""
            />
            <span>
              {tPanel("consent", invitationTermsLabelOf(terms, locale))}
            </span>
          </label>
          {memory.consentMissing ? (
            <FieldMessage kind="error" id={consentErrorId}>
              {t("consentError")}
            </FieldMessage>
          ) : null}
          <p className={ACTION_NOTE_CLASSES} data-invitation-point="terms">
            {t("termsSummary", { side: invitation.side })}{" "}
            <a
              href={legalDocumentPath("terms_of_service", termsLocale)}
              target="_blank"
              rel="noopener noreferrer"
              className={TEXT_LINK_CLASSES}
            >
              {tPanel("readTerms")}
              <span className="sr-only"> {tPanel("newTab")}</span>
            </a>
          </p>
        </div>
      )}
      {memory.acceptFailure === "failed" ? (
        <ErrorNotice>
          <span data-acceptance-failure="failed">{t("error.failed")}</span>
        </ErrorNotice>
      ) : null}
      {memory.declining ? (
        <DeclineForm
          memory={memory}
          reasonId={reasonId}
          onSubmit={onDecline}
          titleRef={declineTitleRef}
        />
      ) : (
        <div className={APPLICATION_ACTIONS_CLASSES}>
          {terms === null ? null : (
            <Button
              size="lg"
              onClick={() => void onAccept()}
              busy={memory.acceptBusy}
              busyLabel={t("accepting")}
              aria-disabled={memory.accepted ? undefined : true}
              aria-describedby={memory.accepted ? undefined : requiredId}
              data-acceptance-accept=""
            >
              {memory.acceptFailure === "failed" ? t("retry") : t("accept")}
            </Button>
          )}
          <Button
            ref={declineButtonRef}
            variant="secondary"
            size="lg"
            onClick={memory.openDecline}
            data-invitation-point="refuse"
            data-acceptance-decline=""
          >
            {t("decline")}
          </Button>
          {terms === null || memory.accepted ? null : (
            <p id={requiredId} className={ACTION_NOTE_CLASSES}>
              {t("consentRequired")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The decline inline (17 §7.2: no modal): list B, mandatory, the reason never told to the other party (RG89). */
function DeclineForm({
  memory,
  reasonId,
  onSubmit,
  titleRef,
}: {
  memory: AcceptanceMemory;
  reasonId: string;
  onSubmit: () => Promise<void>;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("introductions.acceptance");
  const options = declineOptionsOf(useAcceptanceTranslate());
  return (
    <Section
      title={t("declineForm.title")}
      titleRef={titleRef}
      variant="account"
      divider={false}
      className={ACCEPTANCE_DECLINE_CLASSES}
      data-acceptance-decline-form=""
    >
      <SingleChoiceField
        id={reasonId}
        name="declineReason"
        display="radios"
        options={options}
        value={memory.reason}
        onChange={(code) => {
          if (isDeclineReason(code)) {
            memory.setReason(code);
          }
        }}
        label={t("declineForm.legend")}
        requiredLabel={t("declineForm.required")}
        help={t("declineForm.help")}
        error={memory.reasonMissing ? t("declineForm.error") : null}
        disabled={memory.declineBusy}
      />
      {memory.declineFailure === "failed" ? (
        <ErrorNotice>
          <span data-acceptance-failure="decline">
            {t("error.declineFailed")}
          </span>
        </ErrorNotice>
      ) : null}
      <div className={APPLICATION_ACTIONS_CLASSES}>
        <Button
          variant="danger"
          onClick={() => void onSubmit()}
          busy={memory.declineBusy}
          busyLabel={t("declineForm.sending")}
          data-acceptance-decline-submit=""
        >
          {t("declineForm.submit")}
        </Button>
        <Button variant="secondary" onClick={memory.cancelDecline}>
          {t("declineForm.cancel")}
        </Button>
      </div>
    </Section>
  );
}
