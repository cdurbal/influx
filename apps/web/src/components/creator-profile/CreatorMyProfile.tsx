"use client";

// « Mon profil » of a creator (D97 (1), (4); docs/mvp/17 §5.2; 07 RG3, RG4, RG8 to RG10, RG87, RG90, RG104; jalons/ruf,
// fix-12): the preview « Ce que voit une marque » in place of the review (E03.6) and of the list of lines (E03.7). The
// alias and the state (text and icon), what waits or was refused; a draft or a refused profile has the block « Publier »
// first (what is missing as links C20, the verified account, the switch of the search, « Publier mon profil »
// `aria-disabled` while something is missing: the API alone says what, RU-33); then the page as the platform serves it
// to a brand, on the body of the anonymous profile in the frame of a preview (E15.1, jalons/ruh line 09), its two tabs,
// and a « Modifier » per step, none while the profile is frozen; its loading in C09. No internal field (RUBS-4:
// the legal identity, the e-mail, the city and the refused sectors are read in their step), no `href` nor `src` from an
// entry (RUBS-5), no amount, rate, net or price (D48, D78). It draws; the state is the screen's hooks'.
import type {
  CreatorNetworkLine,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import {
  CARD_TITLE,
  SECTION_TITLE,
} from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { EDIT_NAME_SEPARATOR } from "@/components/member/ui/Recap";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  HourglassIcon,
  LockIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import {
  memberPagePath,
  memberStepNetworkPath,
  memberStepPath,
} from "@/lib/member-paths";
import type { CreatorVerificationState } from "@/components/verification/use-creator-verification";
import { NetworkCheckStatus } from "./NetworkCheckStatus";
import {
  PendingChangesNotice,
  PublicationRefusal,
} from "./CreatorPublicationNotices";
import { CreatorPreviewTabs } from "./CreatorPreviewTabs";
import { CreatorVisibility } from "./CreatorVisibility";
import { networkParamOf } from "./creator-networks-view";
import {
  STEP_OF_PREVIEW_SECTION,
  stepOfRequired,
  type CreatorStep,
  type PreviewSection,
} from "./creator-profile-steps";
import { isEditable, type RequiredCode } from "./creator-profile-view";
import {
  accountVerifiedOf,
  frozenNoticeKeyOf,
} from "./creator-publication-view";
import {
  checkControlSelectorOf,
  hasEstablishedOwnership,
  publishContentsOf,
  refusalLinesOf,
  sentViewOf,
  submissionRequestIdsOf,
  type PublishContent,
  type RefusalLine,
  type SentView,
} from "./network-check-view";
import type { CreatorPublicationState } from "./use-creator-publication";
import type { NetworkChecksState } from "./use-network-checks";
import { useCreatorPreview } from "./use-creator-preview";

/** The step of the networks, where the code of a network is obtained (RUH-12). */
const NETWORKS_STEP = 3;

/** The badge of each state this page shows: text and icon (E03.7-CA03). */
const STATE_BADGES = {
  draft: { tone: "neutral", icon: undefined },
  pending_review: { tone: "info", icon: HourglassIcon },
  published: { tone: "success", icon: CircleCheckIcon },
  rejected: { tone: "warning", icon: TriangleAlertIcon },
  suspended: { tone: "neutral", icon: LockIcon },
} as const;

/** The block « Publier » first: a draft or a refused profile (D97 (4)). */
const PUBLISH_BLOCK_CLASSES = cn(
  "flex flex-col gap-4 rounded-card border-(length:--border-width-thin) border-border-default",
  "bg-surface-card p-inset-card",
);

/**
 * The page: the head, the notices and the block « Publier » in the narrow column; the preview takes the width of the
 * frame (E15 §2), its reading in two columns from 1 024 px.
 */
const MY_PROFILE_PAGE_CLASSES =
  "flex w-full max-w-(--container-max) flex-col gap-6 [&>*:not([data-preview])]:max-w-(--container-narrow)";

/** The sections of the card, in its order, each with the step its « Modifier » leads to. */
const PREVIEW_SECTIONS = Object.keys(
  STEP_OF_PREVIEW_SECTION,
) as PreviewSection[];

export function ProfileStateBadge({
  status,
}: {
  status: CreatorProfileResponse["status"];
}) {
  const t = useTranslations("creatorProfile");
  const { tone, icon } = STATE_BADGES[status];
  return (
    <StatusBadge tone={tone} icon={icon}>
      {t(`state.${status}`)}
    </StatusBadge>
  );
}

/**
 * The sentence of trust of the block (08 RG16 at the issue, RUH-12): a « Compte vérifié » that stands is said; a missing
 * one leads to the step « Réseaux », where the code of a network is obtained and goes with the profile; an ownership
 * prepared or sent says nothing here (« Ce qui part avec votre profil » says it).
 */
function AccountTrustLine({ trust }: { trust: "verified" | "missing" }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const verified = trust === "verified";
  const Icon = verified ? CircleCheckIcon : CircleAlertIcon;
  return (
    <div className="flex flex-col gap-2" data-trust-verified={verified}>
      <p className="flex items-start gap-2 text-md text-text-primary">
        <Icon
          aria-hidden="true"
          className={
            verified
              ? "mt-1 size-(--size-icon-md) shrink-0 text-feedback-success-icon"
              : "mt-1 size-(--size-icon-md) shrink-0 text-feedback-warning-icon"
          }
        />
        {verified ? t("trust.verified") : t("trust.missing")}
      </p>
      {verified ? null : (
        <a
          href={memberStepPath("accountProfile", locale, NETWORKS_STEP)}
          className="inline-flex min-h-(--size-touch-target) items-center self-start text-md text-text-primary underline"
        >
          {t("trust.go")}
        </a>
      )}
    </div>
  );
}

/** What the block knows of the networks: their lines, their verifications, the gestures of step 3 (RUH-12). */
export type PublishNetworks = {
  lines: readonly CreatorNetworkLine[];
  verification: CreatorVerificationState;
  checks: NetworkChecksState;
  labelOf: (networkCode: string) => string;
  /** A link to the page of a network was followed: the screen focuses this control once the page is drawn. */
  onFix: (selector: string) => void;
};

/** The address of the page of the network that speaks for `networkCode`, and that line; null when it has none. */
function pageOfNetwork(
  networks: PublishNetworks,
  networkCode: string,
  locale: AppLocale,
): { href: string; lineId: string } | null {
  const ofNetwork = networks.lines.filter(
    (line) => line.networkCode === networkCode,
  );
  const host = ofNetwork.find((line) => line.isPrimary) ?? ofNetwork[0];
  return host === undefined
    ? null
    : {
        lineId: host.id,
        href: memberStepNetworkPath(
          "accountProfile",
          locale,
          NETWORKS_STEP,
          networkParamOf(host, networks.lines),
        ),
      };
}

/**
 * « Rien n'a été envoyé. » (B §7, G6): the refusal of the one click, in the head of the block and focused, a line per
 * refusal (the profile, then each request: its network and its message of D95 and RG57), each request with « Corriger
 * » to the page of its network, the control that answers it focused there.
 */
function RefusedNotice({
  missing,
  refusals,
  networks,
}: {
  missing: number;
  refusals: readonly RefusalLine[];
  networks: PublishNetworks;
}) {
  const t = useTranslations("creatorProfile");
  const tVerification = useTranslations("verification");
  const locale = useLocale() as AppLocale;
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    notice.current?.focus();
  }, []);
  return (
    <div ref={notice} tabIndex={-1} data-publish-refused="">
      <ErrorNotice>
        <div className="flex flex-col gap-2">
          <p className="font-semibold">{t("publish.refused.title")}</p>
          <ul className="flex flex-col gap-2">
            {missing === 0 ? null : (
              <li data-refused-line="profile">
                {t("publish.refused.profileLine", {
                  message: t("publish.missingTitle", { count: missing }),
                })}
              </li>
            )}
            {refusals.map((refusal) => {
              const message = tVerification(refusal.messageKey);
              const page =
                refusal.networkCode === null
                  ? null
                  : pageOfNetwork(networks, refusal.networkCode, locale);
              return (
                <li
                  key={refusal.requestId}
                  data-refused-line={refusal.networkCode ?? ""}
                  className="flex flex-wrap items-center gap-x-3"
                >
                  <span>
                    {refusal.networkCode === null
                      ? message
                      : t("publish.refused.line", {
                          network: networks.labelOf(refusal.networkCode),
                          message,
                        })}
                  </span>
                  {page === null ? null : (
                    <ActionLink
                      href={page.href}
                      onClick={() =>
                        networks.onFix(
                          checkControlSelectorOf(page.lineId, refusal.control),
                        )
                      }
                    >
                      {t("publish.refused.fix")}
                      <span className="sr-only">
                        {EDIT_NAME_SEPARATOR}
                        {networks.labelOf(refusal.networkCode ?? "")}
                      </span>
                    </ActionLink>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </ErrorNotice>
    </div>
  );
}

/** « Ce qui part avec votre profil » (C07, B §7): each network with its status; « À demander » leads to its code. */
function PublishContents({
  contents,
  networks,
}: {
  contents: readonly PublishContent[];
  networks: PublishNetworks;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const titleId = useId();
  if (contents.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2"
      data-publish-contents=""
    >
      <h3 id={titleId} className={cn(CARD_TITLE, "text-text-primary")}>
        {t("publish.contents.title")}
      </h3>
      <PropertyList
        items={contents.map((content) => {
          const page = pageOfNetwork(networks, content.networkCode, locale);
          const name = networks.labelOf(content.networkCode);
          return {
            label: name,
            value: (
              <span data-content-network={content.networkCode}>
                <NetworkCheckStatus check={content.check} />
              </span>
            ),
            sub:
              content.check.kind === "toRequest" && page !== null ? (
                <ActionLink
                  href={page.href}
                  dense
                  onClick={() =>
                    networks.onFix(
                      checkControlSelectorOf(page.lineId, "getCode"),
                    )
                  }
                >
                  {t("publish.contents.getCode")}
                  <span className="sr-only">
                    {EDIT_NAME_SEPARATOR}
                    {name}
                  </span>
                </ActionLink>
              ) : undefined,
          };
        })}
      />
    </section>
  );
}

/**
 * The block « Publier » (E03.6 folded into the preview; RUH-12, B §7): the refusal of the last click, what is missing as
 * links (C20), what goes with the profile, the sentence of trust, the switch (RG8) and the one button that sends the
 * profile and the verifications prepared on step 3, in one call, all or nothing (G6); inactive while something is
 * missing (a click then gives the list the focus, nothing is sent), while the verifications load (what goes with the
 * profile is not known yet, R6f) and while it sends (a second click sends nothing, G7). A salesperson reads before
 * publishing; no delay is promised (D94).
 */
function PublishBlock({
  profile,
  publication,
  networks,
  onMissingLink,
}: {
  profile: CreatorProfileResponse;
  publication: CreatorPublicationState;
  networks: PublishNetworks;
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const [now] = useState(() => new Date());
  const missing = profile.missingRequired;
  const sending = publication.submit.kind === "submitting";
  const lacking = missing.length > 0;
  const { verification } = networks;
  const reading = verification.phase === "loading";
  const read = verification.phase === "ready";
  const requestIds = read
    ? submissionRequestIdsOf(verification.lines, now)
    : [];
  const contents = read
    ? publishContentsOf(
        networks.lines,
        verification.lines,
        networks.checks.failedNetworks,
        now,
      )
    : [];
  const trust =
    read && hasEstablishedOwnership(verification.lines)
      ? "verified"
      : missing.includes("accountVerified")
        ? "missing"
        : null;
  const refused =
    publication.submit.kind === "refused" ? publication.submit : null;
  // How many clicks on the button while something is missing: the list takes the focus after one.
  const [clicks, setClicks] = useState(0);
  const title = t("publish.missingTitle", { count: missing.length });
  useEffect(() => {
    if (lacking && clicks > 0) {
      announce(`${title}.`);
    }
  }, [lacking, clicks, title, announce]);
  return (
    <section
      aria-labelledby="creator-publish-title"
      data-publish-block=""
      className={PUBLISH_BLOCK_CLASSES}
    >
      <h2 id="creator-publish-title" className="sr-only">
        {t("wizard.review.title")}
      </h2>
      {refused === null ? null : (
        <RefusedNotice
          key={JSON.stringify(refused)}
          missing={refused.missing.length}
          refusals={refusalLinesOf(refused.refusals, verification.lines)}
          networks={networks}
        />
      )}
      <p className="text-md text-text-secondary">{t("wizard.review.intro")}</p>
      {lacking ? (
        <ErrorSummary
          key={clicks}
          data-publish-missing=""
          // The one focus it takes: after a click on the button, never at the first render.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={clicks > 0}
          title={title}
          items={missing.map((code) => {
            const step = stepOfRequired(code);
            return step === null
              ? {
                  fieldId: code,
                  label: t("publish.missingAccount"),
                  href: memberStepPath("accountProfile", locale, NETWORKS_STEP),
                  reveal: () => onMissingLink(code),
                }
              : {
                  fieldId: code,
                  label: t("publish.missingItem", {
                    step,
                    missing: t(`required.${code}`),
                  }),
                  href: memberStepPath("accountProfile", locale, step),
                  reveal: () => onMissingLink(code),
                };
          })}
        />
      ) : null}
      <PublishContents contents={contents} networks={networks} />
      <div data-section="trust" className="flex flex-col gap-4">
        {trust === null ? null : <AccountTrustLine trust={trust} />}
        <CreatorVisibility
          isSearchable={profile.isSearchable}
          publication={publication}
          disabled={false}
        />
      </div>
      {publication.submit.kind === "failed" ? (
        <ErrorNotice>{t("publish.failed")}</ErrorNotice>
      ) : null}
      <Button
        className="w-full sm:w-auto sm:self-start"
        aria-disabled={lacking || reading || sending || undefined}
        data-publish-send=""
        onClick={() => {
          if (lacking) {
            setClicks((count) => count + 1);
          } else if (!reading && !sending) {
            publication.publish(
              requestIds,
              sentViewOf(requestIds, verification.lines),
            );
          }
        }}
      >
        {sending
          ? t("publish.sending")
          : requestIds.length > 0
            ? t("publish.submitAll")
            : t("publish.submitProfile")}
      </Button>
    </section>
  );
}

/**
 * What follows the one click (B §7, C17 success, no figure): with the verifications, what INFLUXX examines first, the
 * way to « Mes vérifications » (E14.1) and whether the profile waits for an ownership (G5); without, the sentence of
 * before. The title takes the focus (the screen gives it).
 */
function SentNotice({ sent }: { sent: SentView }) {
  const t = useTranslations("creatorProfile");
  const tVerification = useTranslations("verification");
  const locale = useLocale() as AppLocale;
  if (!sent.withRequests) {
    return (
      <Notice tone="success" announce={false}>
        {t("publish.submitted")}
      </Notice>
    );
  }
  return (
    <Notice tone="success" announce={false} data-sent-all="">
      <div className="flex flex-col gap-2">
        <h2
          tabIndex={-1}
          data-sent-title=""
          className={cn(CARD_TITLE, "text-text-primary")}
        >
          {t("publish.sentAll.title")}
        </h2>
        <p>{t("publish.sentAll.text")}</p>
        <p>
          {sent.awaitsOwnership
            ? t("publish.sentAll.awaitsOwnership")
            : t("publish.sentAll.profileReview")}
        </p>
        <ActionLink
          href={memberPagePath("accountVerifications", locale)}
          className="self-start"
        >
          {tVerification("meta.hub")}
        </ActionLink>
      </div>
    </Notice>
  );
}

/** The link « Modifier » of a section, to its step (D97 (4)): its name begins with the word shown (2.5.3). */
function EditLink({
  step,
  onEdit,
}: {
  step: CreatorStep;
  onEdit: (step: CreatorStep) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  return (
    <ActionLink
      href={memberStepPath("accountProfile", locale, step)}
      dense
      data-edit-step={step}
      onClick={() => onEdit(step)}
    >
      {t("recap.edit")}
      <span className="sr-only">
        {EDIT_NAME_SEPARATOR}
        {t(`wizard.steps.${step}.short`)}
      </span>
    </ActionLink>
  );
}

export function CreatorMyProfile({
  profile,
  publication,
  sent,
  focusEdit,
  onEditFocused,
  onEdit,
  onMissingLink,
  networks,
}: {
  profile: CreatorProfileResponse;
  publication: CreatorPublicationState;
  /** The profile has just been sent (with its verifications or alone): the success is told under the title. */
  sent: SentView | null;
  /** The networks of the profile and what step 3 prepared for the one button (RUH-12). */
  networks: PublishNetworks;
  /** The « Modifier » the creator left by, given the focus back once the card is drawn; null for none. */
  focusEdit: CreatorStep | null;
  /** The focus has been given back (or the card could not be read): the screen forgets the « Modifier ». */
  onEditFocused: () => void;
  /** A « Modifier » was followed: the screen keeps which one, to give it the focus back. */
  onEdit: (step: CreatorStep) => void;
  /** A link of what is missing was followed: the screen focuses its control once the step is drawn. */
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const { signedOut } = useMember();
  const preview = useCreatorPreview({ onSignedOut: () => signedOut(null) });
  const editable = isEditable(profile);
  const frozenKey = frozenNoticeKeyOf(profile.status);
  const verified = accountVerifiedOf(profile.missingRequired);
  const publishing =
    profile.status === "draft" || profile.status === "rejected";

  // A « Modifier » per section, none on a frozen profile (D97 (1)).
  const edit = editable
    ? (Object.fromEntries(
        PREVIEW_SECTIONS.map((section) => [
          section,
          <EditLink
            key={section}
            step={STEP_OF_PREVIEW_SECTION[section]}
            onEdit={onEdit}
          />,
        ]),
      ) as Record<PreviewSection, ReactNode>)
    : undefined;

  // The « Modifier » left by takes the focus back once the card is drawn; without a card, the title takes it.
  const { phase } = preview;
  useEffect(() => {
    if (focusEdit === null || phase === "loading") {
      return;
    }
    const target =
      phase === "ready"
        ? document.querySelector<HTMLElement>(`[data-edit-step="${focusEdit}"]`)
        : null;
    (
      target ?? document.querySelector<HTMLElement>("[data-profile-page] h1")
    )?.focus();
    onEditFocused();
  }, [focusEdit, phase, onEditFocused]);

  let card: ReactNode;
  if (preview.preview === null) {
    card =
      phase === "loading" ? (
        // C09 at the shapes of the page to come: the gallery, the lines of who; nothing before one second
        <div className="flex flex-col gap-5">
          <Skeleton shape="photo" label={t("preview.loading")} />
          <Skeleton shape="line" count={3} label={t("preview.loading")} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ErrorNotice>{t("preview.unavailable")}</ErrorNotice>
          <Button
            variant="secondary"
            className="self-start"
            onClick={preview.reload}
          >
            {t("page.retry")}
          </Button>
        </div>
      );
  } else {
    card = (
      <CreatorPreviewTabs
        preview={preview.preview}
        pending={preview.pending}
        images={preview.images}
        failed={preview.failed}
        edit={edit}
      />
    );
  }

  return (
    <div
      data-profile-page=""
      data-publication={profile.status}
      className={MY_PROFILE_PAGE_CLASSES}
    >
      <PageHeader
        title={t("page.title")}
        titleSize="section"
        meta={
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-bold text-text-primary">
              {t("alias.name", { alias: profile.alias ?? "" })}
            </span>
            <ProfileStateBadge status={profile.status} />
          </div>
        }
      />
      {profile.status === "published" ? (
        <p className="text-sm text-text-secondary">{t("status.published")}</p>
      ) : null}
      {sent === null || profile.status !== "pending_review" ? null : (
        <SentNotice sent={sent} />
      )}
      {frozenKey === null ? null : (
        <Notice tone="info" announce={false}>
          {t(frozenKey)}
        </Notice>
      )}
      <PendingChangesNotice profile={profile} />
      <PublicationRefusal profile={profile} />
      {publishing ? (
        <PublishBlock
          profile={profile}
          publication={publication}
          networks={networks}
          onMissingLink={onMissingLink}
        />
      ) : (
        <>
          {verified ? null : (
            <Notice tone="warning" announce={false}>
              <div className="flex flex-col gap-2" data-trust-verified="false">
                <p>{t("trust.missing")}</p>
                <a
                  href={memberStepPath("accountProfile", locale, NETWORKS_STEP)}
                  className="inline-flex min-h-(--size-touch-target) items-center self-start underline"
                >
                  {t("trust.go")}
                </a>
              </div>
            </Notice>
          )}
          {/* RG8: the switch answers at any time but for a suspended profile. */}
          <CreatorVisibility
            isSearchable={profile.isSearchable}
            publication={publication}
            disabled={profile.status === "suspended"}
          />
        </>
      )}
      <section
        aria-labelledby="creator-preview-title"
        data-preview=""
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <h2
            id="creator-preview-title"
            className={cn(SECTION_TITLE, "text-text-primary")}
          >
            {t("preview.title")}
          </h2>
          <p className="text-md text-text-secondary">{t("preview.explain")}</p>
        </div>
        {card}
      </section>
    </div>
  );
}
