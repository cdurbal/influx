"use client";

// « Alertes » (E04.1-S37 to S41; 05 RG104, CA62; 15 §F): one line per code and sentence, the accounts
// of an AL21 group folded under it, then the « SÉCU » lines of the admins: the sign-ins from a new
// browser (B-7, RG145) with the steps of « Ce n'était pas moi » (F0 8), and the `admin` roles granted
// (J8S-4). apps/api returns those two lists empty to an agent. Nothing is done from here (15 RG16).
import type {
  AlertsResponse,
  NewBrowserSignIn,
} from "@influx/contracts/backoffice-actions";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { alertLink, alertSentence } from "./alert-words";
import { accountHref } from "./campaign-record-view";
import { ErrorNotice } from "./ErrorNotice";
import {
  ALERT_AGE_CLASSES,
  ALERT_CODE_CLASSES,
  ALERT_ICON_CLASSES,
  ALERT_LINE_CLASSES,
  DIALOG_STEPS_CLASSES,
  INLINE_LINK_CLASSES,
  LINES_CLASSES,
  SECONDARY_CLASSES,
} from "./home-classes";
import {
  alertCountsOf,
  alertGroupsOf,
  sinceWords,
  type AlertGroup,
} from "./home-view";
import { HomeSkeleton } from "./HomeSkeleton";
import { useMe } from "./Shell";
import { ServicesLink } from "./ServicesLink";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Disclosure } from "./ui/Disclosure";
import { LockIcon, TriangleAlertIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import type { Block } from "./use-block";
import {
  browserLabel,
  formatLongDate,
  formatShortDateTime,
  formatTime,
} from "./view-model";

const t = messages.home;

/** The accounts named before « et n autres ». */
const NAMED_ACCOUNTS = 4;

function Group({ group, asOf }: { group: AlertGroup; asOf: string }) {
  const { alert, accounts } = group;
  const me = useMe();
  const link = alertLink(alert, me.role);
  const others = accounts.length - NAMED_ACCOUNTS;
  return (
    <li className={ALERT_LINE_CLASSES}>
      <TriangleAlertIcon aria-hidden="true" className={ALERT_ICON_CLASSES} />
      <span className={ALERT_CODE_CLASSES}>{alert.code}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span>
          {alertSentence(alert, group.count)}{" "}
          {alert.code === "AL25" || alert.code === "AL26" ? (
            <ServicesLink />
          ) : null}
          {link === null ? null : (
            <Link href={link.href} className={INLINE_LINK_CLASSES}>
              {link.label}
            </Link>
          )}
        </span>
        {accounts.length === 0 ? null : (
          <Disclosure variant="group" summary={t.seeAccounts(accounts.length)}>
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {accounts.slice(0, NAMED_ACCOUNTS).map((account) => (
                <li key={account.id}>
                  <Link
                    href={accountHref(account.id)}
                    className={INLINE_LINK_CLASSES}
                  >
                    {account.name ?? t.unnamedAccount}
                  </Link>
                </li>
              ))}
              {others > 0 ? (
                <li className="text-text-secondary">
                  {t.moreAccounts(others)}
                </li>
              ) : null}
            </ul>
          </Disclosure>
        )}
      </div>
      {group.since === null ? null : (
        <span className={ALERT_AGE_CLASSES}>
          {sinceWords(group.since, asOf)}
        </span>
      )}
    </li>
  );
}

/** A « SÉCU » line: an event, its sentence, its date without a year. */
function Security({ at, children }: { at: string; children: ReactNode }) {
  return (
    <li className={ALERT_LINE_CLASSES}>
      <LockIcon aria-hidden="true" className={ALERT_ICON_CLASSES} />
      <span className={ALERT_CODE_CLASSES}>{t.security}</span>
      <span className="min-w-0 flex-1">{children}</span>
      <span className={ALERT_AGE_CLASSES}>{formatShortDateTime(at)}</span>
    </li>
  );
}

function nameOf(signIn: NewBrowserSignIn): string {
  return signIn.firstName ?? messages.alert.newBrowser.unnamed;
}

/** « Ce n'était pas moi »: the steps to follow, made of existing gestures; it calls nothing. */
function NotMeDialog({
  signIn,
  onClose,
}: {
  signIn: NewBrowserSignIn | null;
  onClose: () => void;
}) {
  const words = messages.alert.newBrowser;
  const close = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={signIn !== null}
      onClose={onClose}
      title={words.notMe}
      initialFocus={close}
      actions={
        <Button ref={close} variant="secondary" onClick={onClose}>
          {words.close}
        </Button>
      }
    >
      {signIn === null ? null : (
        <div className="flex flex-col gap-3">
          <p>
            {words.lead(
              nameOf(signIn),
              formatLongDate(signIn.signedInAt),
              formatTime(signIn.signedInAt),
              browserLabel(signIn.browser),
            )}
          </p>
          <ol className={DIALOG_STEPS_CLASSES}>
            <li>{words.step1}</li>
            <li>{words.step2}</li>
            <li>{words.step3}</li>
          </ol>
        </div>
      )}
    </Dialog>
  );
}

function Lines({ data }: { data: AlertsResponse }) {
  const words = messages.alert;
  const [notMe, setNotMe] = useState<NewBrowserSignIn | null>(null);
  return (
    <>
      <ul className={LINES_CLASSES}>
        {alertGroupsOf(data.alerts).map((group) => (
          <Group key={group.key} group={group} asOf={data.evaluatedAt} />
        ))}
        {data.newBrowserSignIns.map((signIn) => (
          <Security
            key={`${signIn.accountId}-${signIn.signedInAt}`}
            at={signIn.signedInAt}
          >
            {words.newBrowser.line(
              nameOf(signIn),
              browserLabel(signIn.browser),
            )}{" "}
            <button
              type="button"
              aria-haspopup="dialog"
              className={INLINE_LINK_CLASSES}
              onClick={() => setNotMe(signIn)}
            >
              {words.newBrowser.notMe}
            </button>
          </Security>
        ))}
        {data.adminRoleGrants.map((grant) => (
          <Security
            key={`${grant.accountId}-${grant.grantedAt}`}
            at={grant.grantedAt}
          >
            {words.adminGrant.body(
              grant.firstName ?? words.newBrowser.unnamed,
              grant.grantedByFirstName ?? words.adminGrant.unknownGranter,
            )}
          </Security>
        ))}
      </ul>
      <NotMeDialog signIn={notMe} onClose={() => setNotMe(null)} />
    </>
  );
}

export function HomeAlerts({ alerts }: { alerts: Block<AlertsResponse> }) {
  const counts = alerts.data === null ? null : alertCountsOf(alerts.data);
  return (
    <Section
      variant="bo"
      title={
        counts === null || counts.total === 0
          ? t.alertsTitle
          : t.alertsCount(counts.total, counts.groups)
      }
    >
      {alerts.data === null ? (
        alerts.failed ? (
          <ErrorNotice>{t.alertsError}</ErrorNotice>
        ) : (
          <HomeSkeleton />
        )
      ) : counts?.total === 0 ? (
        <p className={SECONDARY_CLASSES}>{t.noAlert}</p>
      ) : (
        <Lines data={alerts.data} />
      )}
    </Section>
  );
}
