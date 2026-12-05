"use client";

// The state of the verification of ONE network, READ at the foot of its row on step 3 of "mon profil" (docs/mvp/08
// RG13; 17 §5.3; jalons/ruf, commit 04, modele-ux.md §4): a row for the ownership of the account and one for the
// audience, each with its badge, dated, or what stands for it, never a global one. Nothing is asked here: every gesture
// is on « Mes vérifications » (E14.1), where the link leads. Without a handle and a link, the row says so and sends the
// focus to the field. What each row says is verification-hub-view.ts, as on E14.1. No identifier of the account is
// shown here nor written in an address: the anchor takes the code of the network.
import { useLocale, useTranslations } from "next-intl";
import { lineControlIdOf } from "@/components/creator-profile/creator-networks-view";
import { GROUP_TITLE_CLASSES } from "@/components/creator-profile/creator-profile-classes";
import { Button } from "@/components/member/ui/Button";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { cn } from "@/components/ui/class-names";
import {
  CircleAlertIcon,
  ClockIcon,
  HourglassIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import { BadgeLine } from "./BadgeLine";
import type { CreatorVerificationState } from "./use-creator-verification";
import type { HubRow } from "./verification-hub-view";
import {
  formatVerificationDate,
  missingIdentifierOf,
} from "./verification-view";

const BLOCK_CLASSES = "flex flex-col gap-3";
const ROW_CLASSES = "flex flex-col gap-2";
const ROW_LABEL_CLASSES = "text-sm font-semibold text-text-primary";
const VALUE_CLASSES =
  "flex flex-col items-start gap-2 text-sm text-text-primary";

export function NetworkVerificationState({
  line,
  network,
  verification,
  rows,
}: {
  line: {
    id: string;
    networkCode: string;
    handle: string | null;
    profileUrl: string | null;
  };
  /** The name of the network, in the language of the page. */
  network: string;
  verification: CreatorVerificationState;
  /** The rows of this network as verification-hub-view.ts reads them. */
  rows: readonly HubRow[];
}) {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const titleId = `${line.id}-verification-title`;
  return (
    <section
      aria-labelledby={titleId}
      className={BLOCK_CLASSES}
      data-verification-line={line.networkCode}
    >
      <h4 id={titleId} className={GROUP_TITLE_CLASSES}>
        {t("line.title")}
      </h4>
      {verification.phase === "loading" ? (
        <Skeleton shape="row" count={2} label={t("line.loading")} />
      ) : verification.phase === "unavailable" ? (
        <div className={VALUE_CLASSES}>
          <Notice tone="warning" announce={false}>
            {t("line.unavailable")}
          </Notice>
          <Button variant="secondary" onClick={() => void verification.retry()}>
            {t("line.retry")}
          </Button>
        </div>
      ) : (
        <dl className="flex flex-col gap-4">
          {rows.map((row) => (
            <div
              key={row.level}
              className={ROW_CLASSES}
              data-verification-row={row.level}
            >
              <dt className={ROW_LABEL_CLASSES}>
                {row.level === "account_verified"
                  ? t("line.account")
                  : t("line.audience")}
              </dt>
              <dd className={VALUE_CLASSES}>
                <LevelState row={row} line={line} network={network} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <Link
        href={`${memberPageHref("accountVerifications", locale)}#reseau-${line.networkCode}`}
        className={cn(actionLinkClasses("inline", true), "self-start")}
        data-verification-hub=""
      >
        {tAccount("nav.accountVerifications")}
        <span className="sr-only"> {t("line.cta.on", { network })}</span>
      </Link>
    </section>
  );
}

/** What one level holds, read: its badge, a removal, its request, or the sentence that says there is nothing. */
function LevelState({
  row,
  line,
  network,
}: {
  row: HubRow;
  line: { id: string; handle: string | null; profileUrl: string | null };
  network: string;
}) {
  const t = useTranslations("verification");
  const missing =
    row.action?.kind === "identify" ? missingIdentifierOf(line) : null;
  return (
    <>
      {row.badge === null ? null : (
        <BadgeLine badge={row.badge} network={network} />
      )}
      {row.revocation === null ? null : (
        <Dated
          at={row.revocation.decidedAt}
          textKey="hub.revokedOn"
          state={{ "data-revocation": "" }}
        />
      )}
      <Request request={row.request} />
      {row.absent === null ? null : (
        <p className="text-text-secondary">{t(`line.absent.${row.absent}`)}</p>
      )}
      {missing === null ? null : (
        <>
          <Notice tone="info" announce={false}>
            {t("line.needIdentifier")}
          </Notice>
          <a
            href={`#${lineControlIdOf(line.id, missing)}`}
            className={buttonClasses("secondary")}
            data-verification-action="fillIdentifier"
            onClick={(event) => {
              const field = document.getElementById(
                lineControlIdOf(line.id, missing),
              );
              if (field !== null) {
                event.preventDefault();
                field.focus();
              }
            }}
          >
            {t("line.cta.fillIdentifier")}
            <span className="sr-only"> {t("line.cta.on", { network })}</span>
          </a>
        </>
      )}
    </>
  );
}

/** A state of alert with its date: a removal or a refusal. */
function Dated({
  at,
  textKey,
  state,
}: {
  at: string;
  textKey: "hub.revokedOn" | "state.refused";
  state: Readonly<Record<`data-${string}`, string>>;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <div {...state}>
      <StatusBadge tone="error" icon={CircleAlertIcon}>
        {t(textKey, { date: formatVerificationDate(at, locale) })}
      </StatusBadge>
    </div>
  );
}

function Request({ request }: { request: HubRow["request"] }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  if (request === null) {
    return null;
  }
  if (request.kind === "refused") {
    return (
      <Dated
        at={request.state.refusal.decidedAt}
        textKey="state.refused"
        state={{ "data-request": "refused" }}
      />
    );
  }
  if (request.kind === "codeExpired") {
    return (
      <div data-request="expired">
        <StatusBadge tone="warning" variant="text" icon={ClockIcon}>
          {t("verif.request.expired")}
        </StatusBadge>
      </div>
    );
  }
  return (
    <div data-request={request.kind}>
      <StatusBadge tone="info" icon={HourglassIcon}>
        {t(request.kind === "requested" ? "state.requested" : "state.started", {
          date: formatVerificationDate(request.since, locale),
        })}
      </StatusBadge>
    </div>
  );
}
