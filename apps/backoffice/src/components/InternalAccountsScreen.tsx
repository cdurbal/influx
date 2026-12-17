"use client";

// Internal accounts and their invitations, admin only (docs/mvp/15 RG99, RG101, RG103, RG106; 17b §3.13.a, §3.13.b;
// 03 MFA-1, B-8), as proto-bo-admin draws them (RUK-08, E21.5 `comptes`; the internal invitation in the pattern of
// E21.4, E21-Q18; jalons/ruk/modele-ux.md §5, modele-secu.md S5, S7). One named person per account; no sign-up, an
// invitation only. The break-glass account is in the list, never hidden, under its permanent notice, its row tinted and
// said in words, with no gesture. No deactivation nor transfer here (E21-Q17, Lot 5). Creating an invitation asks for R
// (apps/api); an admin invitation is usable only once its dual control is confirmed (EC-J8-12): the screen leads there.
// An agent who reaches the address leaves one trace, the refusal of the main read: the invitations are read for an
// administrator only (S5).
import {
  INTERNAL_INVITATION_REASONS,
  type InternalAccountsResponse,
  type InternalInvitationsResponse,
} from "@influx/contracts/backoffice-invitations";
import { INTERNAL_ROLES } from "@influx/contracts/backoffice-auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import { columnInstant } from "./account-record-view";
import {
  createInternalInvitation,
  readInternalAccounts,
  readInternalInvitations,
} from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import {
  AccountStateWords,
  controlClasses,
  FIELD_CLASSES,
  FIELD_GROW_CLASSES,
  FIELD_LABEL_CLASSES,
  FIELDS_ROW_CLASSES,
  LinkBlock,
  LIST_TITLE_CLASSES,
  NOTE_CLASSES,
  PANEL_ACTIONS_CLASSES,
  PANEL_TITLE_CLASSES,
  RevokeLine,
  ROW_BUTTON_CLASSES,
  ROW_LINK_CLASSES,
  StateWords,
} from "./InvitationParts";
import {
  accountStateOf,
  breakGlassNoticeOf,
  expiryCellOf,
  hasBreakGlass,
  internalGestureOf,
  internalStateOf,
  isReader,
  personOf,
} from "./invitations-view";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { CheckIcon, PlusIcon } from "./ui/icons";
import { innerPanelClasses } from "./ui/inner-panel-classes";
import { Notice } from "./ui/Notice";
import { PageHeader } from "./ui/PageHeader";
import { useAction } from "./use-action";
import { EMAIL_SHAPE } from "./view-model";

const t = messages.internalAccounts;
const ti = messages.invitations;
type Account = InternalAccountsResponse["accounts"][number];
type Invitation = InternalInvitationsResponse["invitations"][number];
type Role = (typeof INTERNAL_ROLES)[number];
type Reason = (typeof INTERNAL_INVITATION_REASONS)[number];

const ACCOUNT_COLUMNS = [
  { id: "person", label: t.columns.person },
  { id: "role", label: t.columns.role },
  { id: "factor", label: t.columns.factor },
  { id: "owned", label: t.columns.owned },
  { id: "state", label: t.columns.state },
];

const INVITATION_COLUMNS = [
  { id: "email", label: ti.columns.email },
  { id: "role", label: ti.columns.role },
  { id: "created", label: ti.columns.created },
  { id: "expires", label: ti.columns.expires },
  { id: "state", label: ti.columns.state },
  { id: "action", label: ti.columns.action, labelHidden: true },
];

/** The link of the invitation just created, in memory only (RUK-S S7), and its dual control when it is an admin's. */
type Created = {
  email: string;
  link: string;
  expiresAt: string;
  dualControlRequestId: string | null;
};

type Load =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "ready"; accounts: Account[]; invitations: Invitation[] };

export function InternalAccountsScreen() {
  const router = useRouter();
  const me = useMe();
  const admin = me.role === "admin";
  const ids = {
    form: useId(),
    title: useId(),
    email: useId(),
    role: useId(),
    reason: useId(),
    error: useId(),
    list: useId(),
  };
  const openerRef = useRef<HTMLButtonElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const gestures = useRef(new Map<string, HTMLButtonElement>());
  const action = useAction();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [reason, setReason] = useState<Reason | "">("");
  const [formError, setFormError] = useState<"email" | "reason" | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // S5: the main read alone for anyone else than an administrator, whose refusal is the one trace
    const invited = admin ? readInternalInvitations() : Promise.resolve(null);
    void Promise.all([readInternalAccounts(), invited]).then(
      ([team, invitations]) => {
        if (!active) {
          return;
        }
        if (
          team.kind === "unauthenticated" ||
          invitations?.kind === "unauthenticated"
        ) {
          router.replace("/");
          return;
        }
        if (
          team.kind !== "ok" ||
          invitations === null ||
          invitations.kind !== "ok"
        ) {
          const forbidden =
            (team.kind === "failed" && team.code === "forbidden") ||
            (invitations?.kind === "failed" &&
              invitations.code === "forbidden");
          setLoad({
            kind: "failed",
            message: forbidden ? messages.failure.forbidden : t.error,
          });
          return;
        }
        setLoad({
          kind: "ready",
          accounts: team.data.accounts,
          invitations: invitations.data.invitations,
        });
      },
    );
    return () => {
      active = false;
    };
  }, [admin, reload, router]);

  useEffect(() => {
    if (focusRequest > 0) {
      emailRef.current?.focus();
    }
  }, [focusRequest]);

  function openForm() {
    // the link of the last invitation is gone for good once the form opens again (shown once)
    setCreated(null);
    setOpen(true);
    setFocusRequest((count) => count + 1);
  }

  function closeForm() {
    // what was typed stays, for the next opening (RG116)
    setOpen(false);
    setFormError(null);
    openerRef.current?.focus();
  }

  function reinvite(invitation: Invitation) {
    setEmail(invitation.email);
    setRole(invitation.role);
    setFormError(null);
    openForm();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL_SHAPE.test(address)) {
      setFormError("email");
      emailRef.current?.focus();
      return;
    }
    if (reason === "") {
      setFormError("reason");
      return;
    }
    setFormError(null);
    void action.run(
      () =>
        createInternalInvitation({ email: address, role, reasonCode: reason }),
      (data) => {
        setCreated({
          email: address,
          link: data.link,
          expiresAt: data.expiresAt,
          dualControlRequestId: data.dualControlRequestId,
        });
        setOpen(false);
        setEmail("");
        setReload((count) => count + 1);
      },
      (code) => (code === "forbidden" ? ti.refusedInternal : null),
    );
  }

  function closeRevoke(id: string) {
    setRevoking(null);
    gestures.current.get(id)?.focus();
  }

  function gestureOf(invitation: Invitation): ReactNode {
    switch (internalGestureOf(invitation)) {
      case "revoke":
        return (
          <button
            type="button"
            ref={(node) => {
              if (node === null) {
                gestures.current.delete(invitation.id);
              } else {
                gestures.current.set(invitation.id, node);
              }
            }}
            aria-expanded={revoking === invitation.id}
            aria-label={ti.revokeOf(invitation.email)}
            onClick={() =>
              setRevoking(revoking === invitation.id ? null : invitation.id)
            }
            className={ROW_BUTTON_CLASSES}
          >
            {ti.revoke}
          </button>
        );
      case "reinvite":
        return (
          <button
            type="button"
            aria-label={ti.reinviteOf(invitation.email)}
            onClick={() => reinvite(invitation)}
            className={ROW_BUTTON_CLASSES}
          >
            {ti.reinvite}
          </button>
        );
      default:
        return null;
    }
  }

  const now = new Date();
  const notice = breakGlassNoticeOf();
  const ready = load.kind === "ready" ? load : null;
  return (
    <>
      <PageHeader
        title={t.title}
        className="-my-4"
        lead={`${t.namedPerson} ${t.byInvitation}`}
        actions={
          ready === null ? undefined : (
            <Button
              ref={openerRef}
              icon={<PlusIcon className="size-(--size-icon-sm)" />}
              aria-expanded={open}
              aria-controls={open ? ids.form : undefined}
              onClick={() => (open ? closeForm() : openForm())}
            >
              {t.invite}
            </Button>
          )
        }
      />
      {ready !== null && hasBreakGlass(ready.accounts) ? (
        <Notice
          tone="warning"
          announce={false}
          title={notice.title}
          data-break-glass-notice=""
        >
          {notice.rest}
        </Notice>
      ) : null}
      {load.kind === "failed" ? (
        <ErrorNotice>{load.message}</ErrorNotice>
      ) : null}
      {open ? (
        <form
          id={ids.form}
          noValidate
          onSubmit={submit}
          aria-labelledby={ids.title}
          className={innerPanelClasses("form")}
        >
          <h2 id={ids.title} className={PANEL_TITLE_CLASSES}>
            {ti.internalTitle}
          </h2>
          <p className={NOTE_CLASSES}>{ti.internalLead}</p>
          <div className={FIELDS_ROW_CLASSES}>
            <div className={FIELD_GROW_CLASSES}>
              <label htmlFor={ids.email} className={FIELD_LABEL_CLASSES}>
                {ti.email}
              </label>
              <input
                id={ids.email}
                ref={emailRef}
                type="email"
                inputMode="email"
                spellCheck={false}
                autoComplete="off"
                value={email}
                aria-invalid={formError === "email" || undefined}
                aria-describedby={formError === "email" ? ids.error : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFormError(null);
                }}
                className={controlClasses(formError === "email")}
              />
            </div>
            <div className={FIELD_CLASSES}>
              <label htmlFor={ids.role} className={FIELD_LABEL_CLASSES}>
                {ti.role}
              </label>
              <select
                id={ids.role}
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                className={controlClasses()}
              >
                {INTERNAL_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {messages.roles[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className={FIELD_CLASSES}>
              <label htmlFor={ids.reason} className={FIELD_LABEL_CLASSES}>
                {messages.common.reason}
              </label>
              <select
                id={ids.reason}
                value={reason}
                aria-invalid={formError === "reason" || undefined}
                aria-describedby={
                  formError === "reason" ? ids.error : undefined
                }
                onChange={(event) => {
                  setReason(event.target.value as Reason | "");
                  setFormError(null);
                }}
                className={controlClasses(formError === "reason")}
              >
                <option value="">{messages.common.reasonPlaceholder}</option>
                {INTERNAL_INVITATION_REASONS.map((code) => (
                  <option key={code} value={code}>
                    {ti.reasons[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {formError === null ? null : (
            <ErrorNotice id={ids.error} announce={false}>
              {formError === "email"
                ? ti.emailInvalid
                : messages.common.reasonPlaceholder}
            </ErrorNotice>
          )}
          <ActionFeedback action={action} fieldWidth="xs" />
          <div className={PANEL_ACTIONS_CLASSES}>
            <Button
              type="submit"
              busy={action.busy}
              busyLabel={messages.common.busy}
            >
              {ti.create}
            </Button>
            <Button variant="text" onClick={closeForm}>
              {messages.common.cancel}
            </Button>
          </div>
        </form>
      ) : null}
      {created === null ? null : (
        <LinkBlock
          email={created.email}
          link={created.link}
          expiresAt={created.expiresAt}
          lead={ti.sendYourself}
        >
          {created.dualControlRequestId === null ? null : (
            <Notice
              tone="info"
              announce={false}
              action={
                <Link
                  href={`/double-validation/${created.dualControlRequestId}`}
                  className={ROW_LINK_CLASSES}
                >
                  {ti.openDualControl}
                </Link>
              }
            >
              {ti.adminPending}
            </Notice>
          )}
        </LinkBlock>
      )}
      {load.kind === "failed" ? null : (
        <>
          <DenseTable
            caption={t.title}
            state={ready === null ? "loading" : "ready"}
            columns={ACCOUNT_COLUMNS}
            rows={(ready?.accounts ?? []).map((account) => {
              const state = accountStateOf(account, now);
              return {
                id: account.id,
                tone: account.breakGlass ? ("warning" as const) : undefined,
                attributes: account.breakGlass
                  ? { "data-break-glass": "" }
                  : undefined,
                cells: [
                  <span key="person">
                    <b className="font-semibold">{personOf(account)}</b>
                    {isReader(account, me.email) ? (
                      <span className="text-text-tertiary"> {t.you}</span>
                    ) : null}
                  </span>,
                  messages.roles[account.role],
                  account.secondFactorActive ? (
                    <span
                      key="factor"
                      className="inline-flex items-center gap-1 text-feedback-success-text"
                    >
                      <CheckIcon
                        aria-hidden="true"
                        className="size-(--size-icon-sm) shrink-0"
                      />
                      {t.factorActive}
                    </span>
                  ) : (
                    t.factorMissing
                  ),
                  <span key="owned" className="tabular-nums">
                    {t.owned(account.ownedAccounts)}
                  </span>,
                  <AccountStateWords key="state" state={state} />,
                ],
              };
            })}
          />
          <p className={NOTE_CLASSES}>{t.lastSignInLater}</p>
        </>
      )}
      {ready === null ? null : (
        <section aria-labelledby={ids.list} className="flex flex-col gap-3">
          <h2 id={ids.list} className={LIST_TITLE_CLASSES}>
            {ti.listTitle}
          </h2>
          <DenseTable
            caption={ti.listTitle}
            state={ready.invitations.length === 0 ? "empty" : "ready"}
            message={<p className="text-sm text-text-secondary">{ti.empty}</p>}
            columns={INVITATION_COLUMNS}
            rows={ready.invitations.map((invitation) => ({
              id: invitation.id,
              cells: [
                invitation.email,
                messages.roles[invitation.role],
                <span key="created" className="tabular-nums">
                  {columnInstant(invitation.createdAt, now)}
                </span>,
                <span
                  key="expires"
                  className={
                    invitation.state === "pending" ||
                    invitation.state === "awaiting_dual_control"
                      ? "tabular-nums"
                      : "tabular-nums text-text-tertiary"
                  }
                >
                  {expiryCellOf(invitation, now)}
                </span>,
                <span key="state" className="inline-flex flex-wrap gap-x-2">
                  <StateWords state={internalStateOf(invitation.state)} />
                  {invitation.state === "awaiting_dual_control" &&
                  invitation.dualControlRequestId !== null ? (
                    <Link
                      href={`/double-validation/${invitation.dualControlRequestId}`}
                      className={ROW_LINK_CLASSES}
                    >
                      {ti.openDualControl}
                    </Link>
                  ) : null}
                </span>,
                gestureOf(invitation),
              ],
              note:
                revoking === invitation.id ? (
                  <RevokeLine
                    kind="internal"
                    id={invitation.id}
                    email={invitation.email}
                    onCancel={() => closeRevoke(invitation.id)}
                    onRevoked={() => {
                      setRevoking(null);
                      setReload((count) => count + 1);
                    }}
                  />
                ) : undefined,
            }))}
          />
        </section>
      )}
    </>
  );
}
