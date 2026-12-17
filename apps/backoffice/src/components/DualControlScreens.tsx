"use client";

// The dual control and its degraded form (docs/mvp/03 §1.3 PD1 to PD7; 15 RG9, RG31, RG107; 17b
// §2.7 queue 15, §3.13.c), as proto-bo-admin draws it (E21.2 `dv-liste`, E21.3 `dv` and `dv-degrade`; RUK-07,
// jalons/ruk/modele-archi.md §5, modele-ux.md §6, modele-secu.md S1, S2, S5). The confirmation is a DISTINCT screen,
// reached by its own gesture (PD2). What THIS admin may do comes from apps/api (`next`, PD7: no flag, no setting):
// confirm as a peer; confirm alone after the 60 seconds written and counted, with a written justification, under the
// notice that says the control is weakened (RG9); wait for a peer; or nothing. R is asked by apps/api at the
// confirmation (PD3): it appears where the mockup draws « Second facteur », only on its 403, and the same call is sent
// again; the countdown is the only artificial delay of the backoffice. PD1 (J8S-2): the object is named by apps/api's
// `target`, never by an identifier alone. The calls are those of J8 (RUK-T3): the list and the team, or the request,
// the team and, for a setting of the search, the settings; `…/confirm` once, `…/cancel`; no refresh. Words of the
// requester, of the object and of a refusal: dual-control-view.ts.
import {
  DEGRADED_JUSTIFICATION_MAX,
  DEGRADED_JUSTIFICATION_MIN,
  type DualControlViewBody,
} from "@influx/contracts/backoffice-actions";
import type { SearchSetting } from "@influx/contracts/search-settings";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import { columnInstant, sentenceInstant } from "./account-record-view";
import { ActionFeedback } from "./ActionFeedback";
import {
  cancelDualControl,
  confirmDualControl,
  readDualControl,
  readDualControls,
  readSearchSettings,
} from "./backoffice-api";
import {
  actionPhraseOf,
  confirmRefusalOf,
  degradedNoticeOf,
  recordHrefOf,
  requesterWords,
  targetUnreadable,
  withdrawalWords,
} from "./dual-control-view";
import { LINK_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import {
  NAME_CLASSES,
  SUMMARY_CLASSES,
  SUMMARY_FIGURE_CLASSES,
} from "./queue-classes";
import {
  facetWords,
  settingChangeOf,
  type SettingsList,
} from "./search-settings-view";
import { usePageCrumb } from "./Shell";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { Notice } from "./ui/Notice";
import { PageHeader } from "./ui/PageHeader";
import { PropertyList, type PropertyListItem } from "./ui/PropertyList";
import { useAction } from "./use-action";
import { useListKeys } from "./use-list-keys";
import { useTeamNames } from "./use-team-names";
import {
  apolloSettingWords,
  countryName,
  formatDate,
  personName,
} from "./view-model";

const t = messages.dualControl;

/** E21.3: the column of one action, 832 px at most, its blocks 16 px apart (`.dvp`, ad:68). */
const ACTION_COLUMN_CLASSES = "flex max-w-(--container-bo-form) flex-col gap-4";

/** E21.3-S04: the properties under a rule, their labels 160 px (`.dvprops`, ad:69). */
const PROPERTIES_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default pt-4 [--size-property-label:var(--size-bo-label-dual-control)]";

/** The consequences on one line, each an item of the list (PD1). */
const CONSEQUENCES_CLASSES = "flex flex-wrap gap-x-1";

/** A sentence of the screen: 14 px; the note of E21.3-S09: 12 px, secondary. */
const SENTENCE_CLASSES = "text-sm text-text-secondary";
const NOTE_CLASSES = "text-xs text-text-secondary";

/** The value in force before the value requested, read as the settings screen reads it (admin only). */
function useSettingChange(setting: SearchSetting | null): {
  current: string;
  requested: string;
} | null {
  const [settings, setSettings] = useState<SettingsList | null | "reading">(
    "reading",
  );
  useEffect(() => {
    if (setting === null) {
      return undefined;
    }
    let active = true;
    void readSearchSettings().then((result) => {
      if (active) {
        setSettings(result.kind === "ok" ? result.data.settings : null);
      }
    });
    return () => {
      active = false;
    };
  }, [setting]);
  if (setting === null) {
    return null;
  }
  const change = settingChangeOf(
    settings === "reading" ? null : settings,
    setting,
  );
  return {
    current:
      settings === "reading"
        ? messages.common.loading
        : (change.current ?? t.target.currentUnknown),
    requested: change.requested,
  };
}

/** PD1 (J8S-2): the lines of the object, in words: the account or the badge, the invitation, the setting. */
function objectItems(view: DualControlViewBody): PropertyListItem[] {
  const { action, target } = view;
  const items: PropertyListItem[] = [];
  const label =
    action.code === "verification.revoke_badge"
      ? t.target.badge
      : action.code === "identity.invite_admin"
        ? t.target.invitation
        : t.target.account;
  if (target === null) {
    // a setting has no target; an account, a badge or an invitation no longer readable is said before the buttons
  } else if (target.kind === "member_account") {
    items.push({
      label,
      value: t.target.member(
        messages.roles[target.role],
        countryName(target.countryCode),
        formatDate(target.createdAt),
      ),
    });
    if (target.companyName !== null) {
      items.push({ label: t.target.legalName, value: target.companyName });
    }
  } else if (target.kind === "badge") {
    items.push(
      {
        label,
        value: t.target.badgeLine(
          messages.verificationQueue.levels[target.level],
          target.networkCode === null
            ? null
            : (messages.verificationQueue.networks[target.networkCode] ??
                target.networkCode),
          messages.accountBadges.state[target.badgeState] ?? target.badgeState,
        ),
      },
      {
        label: t.target.holder,
        value: t.target.holderLine(
          messages.roles[target.memberRole],
          countryName(target.countryCode),
        ),
      },
    );
    if (target.companyName !== null) {
      items.push({ label: t.target.legalName, value: target.companyName });
    }
  } else if (target.kind === "internal_account") {
    items.push({
      label,
      value: t.target.internal(target.firstName ?? t.unknownPerson),
    });
  } else {
    items.push({
      label,
      value: t.target.invited(
        target.email,
        messages.roles[target.role],
        formatDate(target.createdAt),
      ),
    });
  }
  switch (action.code) {
    case "identity.grant_role":
      items.push({ label: t.target.role, value: messages.roles[action.role] });
      break;
    case "identity.change_member_role":
      items.push({ label: t.target.newBrand, value: action.legalName });
      break;
    case "privacy.approve_data_request":
      items.push({
        label: t.target.request,
        value: messages.account.dataRequestType[action.requestType],
      });
      break;
    case "leads.change_apollo_setting":
      items.push({
        label: t.target.setting,
        value: apolloSettingWords(action.setting),
      });
      break;
    case "search.change_facet":
      items.push({
        label: t.target.facet,
        value: t.target.facetLine(
          facetWords(action.facetCode),
          action.isOpen,
          action.displayOrder,
        ),
      });
      break;
    default:
      break;
  }
  return items;
}

/** E21.3-S04 (E21-Q06): the action, its object, the values, the reason, the comment, the message, the consequences. */
function ActionProperties({ view }: { view: DualControlViewBody }) {
  const change = useSettingChange(
    view.action.code === "search.change_setting" ? view.action.setting : null,
  );
  const memberMessage =
    view.target?.kind === "badge" ? view.target.memberMessage : null;
  const items: PropertyListItem[] = [
    // The action alone: its object is the lines that follow (PD1), never said twice.
    {
      label: t.action,
      value: t.actions[view.action.code] ?? view.action.code,
    },
    ...objectItems(view),
    ...(change === null
      ? []
      : [
          { label: t.target.currentSetting, value: change.current },
          { label: t.target.requestedSetting, value: change.requested },
        ]),
    {
      label: t.reason,
      value: t.reasons[view.reasonCode] ?? view.reasonCode,
    },
    ...(view.reasonNote === null
      ? []
      : [{ label: t.note, value: view.reasonNote }]),
    ...(memberMessage === null
      ? []
      : [
          {
            label: t.target.memberMessage,
            value: t.target.quoted(memberMessage),
          },
        ]),
    {
      label: t.consequencesTitle,
      value: (
        <ul className={CONSEQUENCES_CLASSES}>
          {view.recap.consequences.map((code, index) => (
            <li key={code}>
              {index === 0 ? null : (
                <span aria-hidden="true" className="mr-1">
                  {t.separator}
                </span>
              )}
              {t.consequences[code] ?? code}
            </li>
          ))}
        </ul>
      ),
    },
  ];
  const href = recordHrefOf(view.target);
  return (
    <>
      <PropertyList items={items} className={PROPERTIES_CLASSES} />
      {/* The frozen sentences of the scope and of the reversibility (RU-30, RUK-T1): said, never reworded. */}
      <p className="text-sm">{t.scope(view.recap.scope.count)}</p>
      <p className="text-sm font-semibold">
        {t.reversible(view.recap.reversible)}
      </p>
      {href === null ? null : (
        <p className="text-sm">
          <Link href={href} className={LINK_CLASSES}>
            {t.openAccount}
          </Link>
        </p>
      )}
    </>
  );
}

const LIST_COLUMNS = [
  { id: "action", label: t.columns.action },
  { id: "requestedBy", label: t.columns.requestedBy },
  { id: "expires", label: t.columns.expires },
  { id: "next", label: t.columns.next },
];

/** E21.2: the actions awaiting a second administrator (C58), administrators alone (CA63 refuses the others). */
export function DualControlListScreen() {
  const router = useRouter();
  const names = useTeamNames();
  const tableRef = useRef<HTMLDivElement>(null);
  useListKeys(tableRef);
  const [requests, setRequests] = useState<DualControlViewBody[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void readDualControls().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setRequests(result.data.requests);
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setError(
          result.code === "forbidden" ? messages.failure.forbidden : t.error,
        );
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  const now = new Date();
  return (
    <>
      <PageHeader title={t.title} lead={t.lead} className="-my-4" />
      {error !== null ? (
        <ErrorNotice>{error}</ErrorNotice>
      ) : (
        <div ref={tableRef}>
          <DenseTable
            caption={t.title}
            state={
              requests === null
                ? "loading"
                : requests.length === 0
                  ? "empty"
                  : "ready"
            }
            message={<p className={SENTENCE_CLASSES}>{t.empty}</p>}
            columns={LIST_COLUMNS}
            rows={(requests ?? []).map((request) => {
              const phrase = actionPhraseOf(request);
              return {
                id: request.id,
                href: `/double-validation/${request.id}`,
                linkLabel: phrase,
                cells: [
                  <span key="action" className={NAME_CLASSES}>
                    {phrase}
                  </span>,
                  requesterWords(request, names, "cell"),
                  <span key="expires" className="tabular-nums">
                    {columnInstant(request.expiresAt, now)}
                  </span>,
                  request.next.kind === "confirm_as_peer" ? (
                    <b key="next">{t.next[request.next.kind]}</b>
                  ) : (
                    t.next[request.next.kind]
                  ),
                ],
              };
            })}
            LinkComponent={Link}
          />
        </div>
      )}
    </>
  );
}

/**
 * PD2: the seconds left, counted down from apps/api's own count (the database clock) and the
 * instant that count was received; the database refuses an early confirmation anyway.
 */
function useCountdown(
  initial: number | null,
  receivedAt: number | null,
): number | null {
  const [now, setNow] = useState(() => Date.now());
  const running = initial !== null && initial > 0;
  useEffect(() => {
    if (!running) {
      return undefined;
    }
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [running]);
  if (initial === null || receivedAt === null) {
    return null;
  }
  // `now` may predate the answer (set at mount, and never ticking once the count is 0): the time
  // elapsed is never negative, or a count of 0 would read 1 and hold the button for ever.
  const elapsed = Math.max(0, now - receivedAt);
  return Math.max(0, initial - Math.floor(elapsed / 1_000));
}

function Column({ children }: { children: ReactNode }) {
  return (
    <div data-dual-control="" className={ACTION_COLUMN_CLASSES}>
      {children}
    </div>
  );
}

/** E21.3: one action, its object, then the gesture apps/api leaves to the reader. */
export function DualControlScreen({ id }: { id: string }) {
  const router = useRouter();
  const names = useTeamNames();
  usePageCrumb(t.crumb);
  const justificationIds = useFieldIds();
  const countdownId = useId();
  const action = useAction();
  const [loaded, setLoaded] = useState<{
    view: DualControlViewBody;
    at: number;
  } | null>(null);
  const view = loaded?.view ?? null;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [justification, setJustification] = useState("");
  const [justificationError, setJustificationError] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const left = useCountdown(
    view?.next.kind === "confirm_degraded" ? view.next.secondsLeft : null,
    loaded?.at ?? null,
  );

  useEffect(() => {
    let active = true;
    void readDualControl(id).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setLoaded({ view: result.data, at: Date.now() });
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setLoadError(
          result.code === "not_found"
            ? messages.failure.notFound
            : result.code === "forbidden"
              ? messages.failure.forbidden
              : t.error,
        );
      }
    });
    return () => {
      active = false;
    };
  }, [id, router]);

  if (loadError !== null || view === null) {
    return (
      <Column>
        <PageHeader title={t.requestTitle} className="-my-4" />
        {loadError !== null ? (
          <ErrorNotice>{loadError}</ErrorNotice>
        ) : (
          <p role="status" className={SENTENCE_CLASSES}>
            {messages.common.loading}
          </p>
        )}
      </Column>
    );
  }

  const current = view;
  const now = new Date();
  const degraded = view.next.kind === "confirm_degraded";
  const canConfirm =
    view.next.kind === "confirm_as_peer" || (degraded && (left ?? 0) <= 0);
  const notice = degradedNoticeOf();

  function confirm() {
    if (!canConfirm || action.busy) {
      return;
    }
    const text = justification.trim();
    if (degraded && text.length < DEGRADED_JUSTIFICATION_MIN) {
      setJustificationError(true);
      return;
    }
    setJustificationError(false);
    void action.run(
      () => confirmDualControl(current.id, degraded ? text : null),
      (data) =>
        setDone(
          [
            t.done(data.mode === "degraded_single_operator"),
            data.reevaluated === null ? "" : t.reevaluated(data.reevaluated),
          ]
            .filter(Boolean)
            .join(" "),
        ),
      confirmRefusalOf,
    );
  }

  function cancel() {
    if (action.busy) {
      return;
    }
    void action.run(
      () => cancelDualControl(current.id),
      () => setDone(t.cancelled),
    );
  }

  const withdrawal = (
    <Button
      variant={view.next.kind === "confirm_as_peer" ? "secondary" : "text"}
      onClick={cancel}
    >
      {withdrawalWords(view.next.kind)}
    </Button>
  );

  return (
    <Column>
      <PageHeader
        title={t.requestTitle}
        className="-my-4"
        meta={
          <p className={SUMMARY_CLASSES}>
            <span>
              {t.requestedByLead}{" "}
              <b className={SUMMARY_FIGURE_CLASSES}>
                {requesterWords(view, names, "sentence")}
              </b>{" "}
              {t.requestedOn(sentenceInstant(view.requestedAt, now))}
            </span>
            <span>{t.expiresOn(sentenceInstant(view.expiresAt, now))}</span>
          </p>
        }
      />
      {degraded && done === null ? (
        <Notice tone="warning" title={notice.title}>
          {notice.rest}
        </Notice>
      ) : null}
      <ActionProperties view={view} />
      {targetUnreadable(view) ? (
        <Notice tone="warning" announce={false}>
          {t.target.unreadable}
        </Notice>
      ) : null}

      {done !== null ? (
        <Notice tone="success">{done}</Notice>
      ) : view.next.kind === "none" ? (
        <p className={SENTENCE_CLASSES}>
          {view.confirmation !== null
            ? t.confirmedBy(
                personName(names, view.confirmation.by),
                sentenceInstant(view.confirmation.at, now),
              )
            : view.state === "pending"
              ? t.noAction
              : t.states[view.state]}
        </p>
      ) : view.next.kind === "await_peer" ? (
        <>
          <p className={SENTENCE_CLASSES}>{t.awaitPeer}</p>
          <ActionFeedback action={action} fieldWidth="xs" />
          <div className="flex flex-wrap items-center gap-3">{withdrawal}</div>
        </>
      ) : (
        <>
          <ActionFeedback action={action} fieldWidth="xs" />
          {degraded ? (
            <>
              <p
                id={countdownId}
                aria-live="polite"
                className="text-sm tabular-nums"
              >
                {t.countdown(left ?? 0)}
              </p>
              <Field
                ids={justificationIds}
                kind="single"
                label={t.justification(
                  DEGRADED_JUSTIFICATION_MIN,
                  DEGRADED_JUSTIFICATION_MAX,
                )}
              >
                <textarea
                  id={justificationIds.control}
                  maxLength={DEGRADED_JUSTIFICATION_MAX}
                  value={justification}
                  aria-invalid={justificationError || undefined}
                  aria-describedby={
                    justificationError ? justificationIds.error : undefined
                  }
                  onChange={(event) => setJustification(event.target.value)}
                  className={memberTextAreaClasses(justificationError)}
                />
              </Field>
              {justificationError ? (
                <ErrorNotice id={justificationIds.error}>
                  {t.justificationInvalid(DEGRADED_JUSTIFICATION_MIN)}
                </ErrorNotice>
              ) : null}
            </>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={confirm}
              busy={action.busy}
              busyLabel={messages.common.busy}
              disabledReason={canConfirm ? undefined : countdownId}
            >
              {t.confirm}
            </Button>
            {withdrawal}
          </div>
        </>
      )}
      <p className={NOTE_CLASSES}>{t.distinctNote}</p>
    </Column>
  );
}
