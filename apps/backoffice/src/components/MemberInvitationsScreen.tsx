"use client";

// Member invitations, agent and admin (docs/mvp/05 RG116 to RG119, D54; 21 EC-J8-2, EC-J8-3, EC-J8-31), as
// proto-bo-admin draws them (RUK-08, E21.4 `invitations` and `invitation-creee`; jalons/ruk/modele-ux.md §5,
// modele-secu.md §4, S7). The proposed role is only proposed: the person chooses at sign-up (RG117). « Inviter un
// membre » opens the form in the page; the link is shown once, in place of the form, and copied by the agent, who
// becomes the responsible salesperson of the account created with it. An agent lists their own invitations, an admin
// every one (apps/api); the address is written whole, as served (E21-Q15: no false masking). « Réinviter » puts the
// expired one back into the form, in memory, and sends nothing (E21-Q16); « Révoquer » asks its reason under the row.
import {
  MEMBER_INVITATION_ROLES,
  type MemberInvitationsResponse,
} from "@influx/contracts/backoffice-invitations";
import { UI_LOCALES } from "@influx/contracts/auth";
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
  createMemberInvitation,
  readMemberInvitations,
} from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import {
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
  expiryCellOf,
  memberGestureOf,
  memberPrefillOf,
  memberStateOf,
} from "./invitations-view";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { PlusIcon } from "./ui/icons";
import { innerPanelClasses } from "./ui/inner-panel-classes";
import { PageHeader } from "./ui/PageHeader";
import { useAction } from "./use-action";
import { EMAIL_SHAPE } from "./view-model";

const t = messages.invitations;
type Invitation = MemberInvitationsResponse["invitations"][number];
type ProposedRole = (typeof MEMBER_INVITATION_ROLES)[number];
type Language = (typeof UI_LOCALES)[number];

const COLUMNS = [
  { id: "email", label: t.columns.email },
  { id: "role", label: t.columns.proposedRole },
  { id: "created", label: t.columns.created },
  { id: "expires", label: t.columns.expires },
  { id: "state", label: t.columns.state },
  { id: "action", label: t.columns.action, labelHidden: true },
];

/** The link of the invitation just created, in memory only (RUK-S S7), with the address it was made for. */
type Created = { email: string; link: string; expiresAt: string };

export function MemberInvitationsScreen() {
  const router = useRouter();
  const admin = useMe().role === "admin";
  const ids = {
    form: useId(),
    title: useId(),
    email: useId(),
    role: useId(),
    language: useId(),
    error: useId(),
  };
  const openerRef = useRef<HTMLButtonElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const gestures = useRef(new Map<string, HTMLButtonElement>());
  const action = useAction();
  const [invitations, setInvitations] = useState<Invitation[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ProposedRole>("creator");
  const [language, setLanguage] = useState<Language>("fr");
  const [emailError, setEmailError] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void readMemberInvitations().then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setInvitations(result.data.invitations);
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setLoadError(true);
      }
    });
    return () => {
      active = false;
    };
  }, [reload, router]);

  // The address takes the focus each time the form is opened or filled again (E21.4 §5).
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
    setEmailError(false);
    openerRef.current?.focus();
  }

  function reinvite(invitation: Invitation) {
    const prefill = memberPrefillOf(invitation);
    setEmail(prefill.email);
    setRole(prefill.role);
    setLanguage(prefill.language);
    setEmailError(false);
    openForm();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL_SHAPE.test(address)) {
      setEmailError(true);
      emailRef.current?.focus();
      return;
    }
    setEmailError(false);
    void action.run(
      () =>
        createMemberInvitation({
          email: address,
          proposedRole: role,
          preferredLanguage: language,
        }),
      (data) => {
        setCreated({
          email: address,
          link: data.link,
          expiresAt: data.expiresAt,
        });
        setOpen(false);
        setEmail("");
        setReload((count) => count + 1);
      },
      (code) => (code === "conflict" ? t.takenMember : null),
    );
  }

  function closeRevoke(id: string) {
    setRevoking(null);
    gestures.current.get(id)?.focus();
  }

  function gestureOf(invitation: Invitation): ReactNode {
    switch (memberGestureOf(invitation)) {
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
            aria-label={t.revokeOf(invitation.email)}
            onClick={() =>
              setRevoking(revoking === invitation.id ? null : invitation.id)
            }
            className={ROW_BUTTON_CLASSES}
          >
            {t.revoke}
          </button>
        );
      case "record":
        return (
          <Link
            href={`/inscrits/${invitation.accountId ?? ""}`}
            aria-label={t.recordOf(invitation.email)}
            className={ROW_LINK_CLASSES}
          >
            {t.record}
          </Link>
        );
      case "reinvite":
        return (
          <button
            type="button"
            aria-label={t.reinviteOf(invitation.email)}
            onClick={() => reinvite(invitation)}
            className={ROW_BUTTON_CLASSES}
          >
            {t.reinvite}
          </button>
        );
      default:
        return null;
    }
  }

  const now = new Date();
  return (
    <>
      <PageHeader
        title={t.memberTitle}
        className="-my-4"
        lead={
          <>
            {t.memberIntro}
            {admin ? (
              <>
                {" "}
                {t.memberToTeam.before}
                <Link href="/comptes-internes" className={ROW_LINK_CLASSES}>
                  {t.memberToTeam.link}
                </Link>
                {t.memberToTeam.after}
              </>
            ) : null}
          </>
        }
        actions={
          <Button
            ref={openerRef}
            icon={<PlusIcon className="size-(--size-icon-sm)" />}
            aria-expanded={open}
            aria-controls={open ? ids.form : undefined}
            onClick={() => (open ? closeForm() : openForm())}
          >
            {t.inviteMember}
          </Button>
        }
      />
      {open ? (
        <form
          id={ids.form}
          noValidate
          onSubmit={submit}
          aria-labelledby={ids.title}
          className={innerPanelClasses("form")}
        >
          <h2 id={ids.title} className={PANEL_TITLE_CLASSES}>
            {t.memberFormTitle}
          </h2>
          <div className={FIELDS_ROW_CLASSES}>
            <div className={FIELD_GROW_CLASSES}>
              <label htmlFor={ids.email} className={FIELD_LABEL_CLASSES}>
                {t.email}
              </label>
              <input
                id={ids.email}
                ref={emailRef}
                type="email"
                inputMode="email"
                spellCheck={false}
                autoComplete="off"
                value={email}
                aria-invalid={emailError || undefined}
                aria-describedby={emailError ? ids.error : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(false);
                }}
                className={controlClasses(emailError)}
              />
            </div>
            <div className={FIELD_CLASSES}>
              <label htmlFor={ids.role} className={FIELD_LABEL_CLASSES}>
                {t.proposedRole}
              </label>
              <select
                id={ids.role}
                value={role}
                onChange={(event) =>
                  setRole(event.target.value as ProposedRole)
                }
                className={controlClasses()}
              >
                {MEMBER_INVITATION_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {messages.roles[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className={FIELD_CLASSES}>
              <label htmlFor={ids.language} className={FIELD_LABEL_CLASSES}>
                {t.language}
              </label>
              <select
                id={ids.language}
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value as Language)
                }
                className={controlClasses()}
              >
                {UI_LOCALES.map((value) => (
                  <option key={value} value={value}>
                    {messages.languages[value]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className={NOTE_CLASSES}>{t.proposedRoleHelp}</p>
          {emailError ? (
            <ErrorNotice id={ids.error} announce={false}>
              {t.emailInvalid}
            </ErrorNotice>
          ) : null}
          <ActionFeedback action={action} fieldWidth="xs" />
          <div className={PANEL_ACTIONS_CLASSES}>
            <Button
              type="submit"
              busy={action.busy}
              busyLabel={messages.common.busy}
            >
              {t.create}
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
          lead={t.memberLead}
        />
      )}
      <section aria-labelledby="member-list" className="flex flex-col gap-3">
        <h2 id="member-list" className={LIST_TITLE_CLASSES}>
          {t.listTitle}
        </h2>
        <DenseTable
          caption={t.listTitle}
          landmark={false}
          state={
            loadError
              ? "error"
              : invitations === null
                ? "loading"
                : invitations.length === 0
                  ? "empty"
                  : "ready"
          }
          message={
            loadError ? (
              <ErrorNotice>{t.error}</ErrorNotice>
            ) : (
              <p className="text-sm text-text-secondary">{t.empty}</p>
            )
          }
          columns={COLUMNS}
          rows={(invitations ?? []).map((invitation) => ({
            id: invitation.id,
            cells: [
              invitation.email,
              messages.roles[invitation.proposedRole],
              <span key="created" className="tabular-nums">
                {columnInstant(invitation.createdAt, now)}
              </span>,
              <span
                key="expires"
                className={
                  invitation.state === "pending"
                    ? "tabular-nums"
                    : "tabular-nums text-text-tertiary"
                }
              >
                {expiryCellOf(invitation, now)}
              </span>,
              <StateWords
                key="state"
                state={memberStateOf(invitation.state)}
              />,
              gestureOf(invitation),
            ],
            note:
              revoking === invitation.id ? (
                <RevokeLine
                  kind="member"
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
    </>
  );
}
