"use client";

// The official connection of a network account, as « Mes réseaux » and the page of a network of the profile draw it
// (archives/jalons/sae, line 04; modele.md §1 and §2; docs/social-apis/06 §1.2, §5.3; D107, D100, D116, D127): the state in a
// written badge, the scopes and the mentions read BEFORE the button that goes to the consent screen, « Actualiser »
// (unavailable, and dated, until the API lets it run again), « Déconnecter » behind a dialog, and the notice of the
// return of the consent screen. It draws; what each state says and offers is social-connection-view.ts, the calls
// use-social-connections.ts. YouTube is a name in text, never a logo made here. No amount, rate or price (D78).
import type { OAuthReturnContext } from "@influx/contracts/social";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { INLINE_LINK_CLASSES } from "@/components/account/account-classes";
import { Link } from "@/i18n/navigation";
import { formatVerificationDate } from "@/components/verification/verification-view";
import {
  SCOPE_READING_ORDER,
  YOUTUBE_LEGAL_LINKS,
  connectionOfLine,
  connectionViewOf,
  isProviderOffered,
  type ConnectionStateCode,
} from "./social-connection-view";
import type { SocialConnectionsState } from "./use-social-connections";

const STATE_ICONS = {
  none: CircleDashedIcon,
  connected: CircleCheckIcon,
  partial: TriangleAlertIcon,
  reauth: TriangleAlertIcon,
  revoked: CircleAlertIcon,
  unavailable: ClockIcon,
  suspended: CircleAlertIcon,
} as const satisfies Record<ConnectionStateCode, unknown>;

const BLOCK_CLASSES = "flex flex-col items-start gap-3";
const TITLE_CLASSES = cn(CARD_TITLE, "text-sm text-text-primary");
const SENTENCE_CLASSES = "text-sm text-text-secondary";
const ACTIONS_CLASSES = "flex flex-wrap items-center gap-x-4 gap-y-2";

export type SocialConnectionBlockProps = {
  state: SocialConnectionsState;
  /** The line of the profile that the connection belongs to: its identifier is the `socialAccountId` of the API. */
  lineId: string;
  networkCode: string;
  /** Where the relay brings the creator back to: the hub, or the page of the network. */
  returnContext: OAuthReturnContext;
  /** The address of the audiences of the line, which the notice of a connection offers. */
  shareHref: string;
  /** The title as a sentence of the hub (D107: the `h2` stays the one title), or as the heading of a group of a page. */
  titleAs: "p" | "h4";
  /** The notice of the return is written here and not on another line of the same page. */
  showNotice: boolean;
  className?: string;
};

export function SocialConnectionBlock({
  state,
  lineId,
  networkCode,
  returnContext,
  shareHref,
  titleAs,
  showNotice,
  className,
}: SocialConnectionBlockProps) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const titleId = useId();
  const reasonId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);

  const connection = connectionOfLine(state.connections, lineId, networkCode);
  const view = connectionViewOf(
    connection,
    isProviderOffered(state.providers, networkCode),
  );
  const notice =
    showNotice && state.phase === "ready" && state.notice !== null
      ? state.notice
      : null;

  if (state.phase === "loading") {
    return (
      <div className={cn(BLOCK_CLASSES, className)}>
        <Skeleton shape="row" label={t("social.loading")} />
      </div>
    );
  }
  if (state.phase === "unavailable") {
    return (
      <div className={cn(BLOCK_CLASSES, className)} data-social-state="unread">
        <Button variant="secondary" onClick={state.retry}>
          {t("social.retry")}
        </Button>
      </div>
    );
  }
  if (view === null && notice === null) {
    return null;
  }

  const busy = state.busy;
  const mine = (gesture: string, id: string | null) =>
    busy !== null && busy.gesture === gesture && busy.id === id;
  const Title = titleAs;
  const Icon = view === null ? null : STATE_ICONS[view.state];
  const refreshState =
    connection === null ? undefined : state.refreshes[connection.id];
  const waiting = connection !== null && state.isWaiting(connection.id);

  return (
    <div
      className={cn(BLOCK_CLASSES, className)}
      data-social-connection={networkCode}
      data-social-state={view?.state ?? "none"}
      aria-labelledby={view === null ? undefined : titleId}
      role={view === null ? undefined : "group"}
    >
      {notice === null ? null : (
        <OAuthNoticeView notice={notice} shareHref={shareHref} />
      )}
      {view === null ? null : (
        <>
          <Title id={titleId} tabIndex={-1} className={TITLE_CLASSES}>
            {t("social.title")}
          </Title>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={view.tone}
              icon={Icon ?? undefined}
              data-social-badge=""
            >
              {t(`social.state.${view.state}`)}
            </StatusBadge>
          </div>
          {view.details.map((detail) => (
            <p key={detail.key} className={SENTENCE_CLASSES}>
              {t(`social.${detail.key}`, {
                ...detail.values,
                date:
                  detail.at === null
                    ? ""
                    : formatVerificationDate(detail.at, locale),
              })}
            </p>
          ))}
          {view.readsScopes ? <ScopesAndMentions /> : null}
          <div className={ACTIONS_CLASSES}>
            {view.connect === null ? null : (
              <Button
                variant="primary"
                busy={mine("connect", lineId)}
                onClick={() =>
                  void state.connect(lineId, networkCode, returnContext)
                }
                data-social-action="connect"
              >
                {view.connect === "connect"
                  ? t("social.connect.cta")
                  : t("social.connect.reconnect")}
              </Button>
            )}
            {view.refresh && connection !== null ? (
              <Button
                variant="secondary"
                busy={mine("refresh", connection.id)}
                disabledReason={waiting ? reasonId : undefined}
                onClick={() => void state.refresh(connection.id)}
                data-social-action="refresh"
              >
                {t("social.refresh.cta")}
              </Button>
            ) : null}
            {view.disconnect && connection !== null ? (
              <Button
                variant="text"
                onClick={() => setConfirming(true)}
                data-social-action="disconnect"
              >
                {t("social.disconnect.cta")}
              </Button>
            ) : null}
          </div>
          {refreshState === undefined ||
          refreshState === null ||
          !waiting ? null : (
            <>
              <p
                className={SENTENCE_CLASSES}
                id={refreshState.dated ? undefined : reasonId}
                data-social-refresh="queued"
              >
                {t("social.refresh.queued")}
              </p>
              {refreshState.dated ? (
                <p
                  className={SENTENCE_CLASSES}
                  id={reasonId}
                  data-social-refresh="next"
                >
                  {t("social.refresh.next", {
                    date: formatVerificationDate(
                      refreshState.until.toISOString(),
                      locale,
                    ),
                  })}
                </p>
              ) : null}
            </>
          )}
          {state.failed ? (
            <ErrorNotice>{t("social.failed")}</ErrorNotice>
          ) : null}
          {connection === null ? null : (
            <Dialog
              open={confirming}
              onClose={() => setConfirming(false)}
              title={t("social.disconnect.title")}
              initialFocus={keepRef}
              dismissible={!mine("disconnect", connection.id)}
              actions={
                <>
                  <Button
                    ref={keepRef}
                    variant="secondary"
                    onClick={() => setConfirming(false)}
                    data-social-action="keep"
                  >
                    {t("social.disconnect.keep")}
                  </Button>
                  <Button
                    variant="danger"
                    busy={mine("disconnect", connection.id)}
                    onClick={() =>
                      void state.disconnect(connection.id).then((done) => {
                        setConfirming(false);
                        if (done) {
                          document.getElementById(titleId)?.focus();
                        }
                      })
                    }
                    data-social-action="disconnect-confirm"
                  >
                    {t("social.disconnect.confirm")}
                  </Button>
                </>
              }
            >
              <p>{t("social.disconnect.body")}</p>
            </Dialog>
          )}
        </>
      )}
    </div>
  );
}

/** The scopes read before the button, what is never done, and the mentions of Google and YouTube (06 §1.2, §5.3). */
function ScopesAndMentions() {
  const t = useTranslations("verification");
  return (
    <div className="flex flex-col gap-2" data-social-scopes="">
      <p className={SENTENCE_CLASSES}>{t("social.connect.intro")}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-primary">
        {SCOPE_READING_ORDER.map((key) => (
          <li key={key}>{t(`social.${key}`)}</li>
        ))}
      </ul>
      <p className={SENTENCE_CLASSES}>{t("social.connect.never")}</p>
      <p className={SENTENCE_CLASSES} data-social-legal="">
        {t.rich("social.connect.legal", {
          terms: (chunks) => (
            <LegalLink href={YOUTUBE_LEGAL_LINKS.terms}>{chunks}</LegalLink>
          ),
          privacy: (chunks) => (
            <LegalLink href={YOUTUBE_LEGAL_LINKS.privacy}>{chunks}</LegalLink>
          ),
          perms: (chunks) => (
            <LegalLink href={YOUTUBE_LEGAL_LINKS.perms}>{chunks}</LegalLink>
          ),
        })}
      </p>
    </div>
  );
}

/** A mention of Google or YouTube: opened beside the page, never handing it the page that opened it. */
function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={INLINE_LINK_CLASSES}
    >
      {children}
    </a>
  );
}

/** The notice of the return of the consent screen: its sentence, and the way to the audiences once connected. */
function OAuthNoticeView({
  notice,
  shareHref,
}: {
  notice: NonNullable<SocialConnectionsState["notice"]>;
  shareHref: string;
}) {
  const t = useTranslations("verification");
  const text = t(`social.oauth.${notice.key}`);
  if (notice.tone === "error") {
    return (
      <ErrorNotice className="self-stretch">
        <span data-social-oauth={notice.key}>{text}</span>
      </ErrorNotice>
    );
  }
  return (
    <Notice
      tone={notice.tone}
      className="self-stretch"
      data-social-oauth={notice.key}
      action={
        notice.key === "connected" ? (
          <Link href={shareHref} className={INLINE_LINK_CLASSES}>
            {t("social.oauth.share")}
          </Link>
        ) : undefined
      }
    >
      {text}
    </Notice>
  );
}
