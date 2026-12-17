"use client";

// Pieces shared by the two invitation screens (docs/mvp/15 RG99, RG101; 05 RG116 to RG119; 17b §3.13.a; EC-J8-2: the
// two objects are never merged, only their pieces of screen are), as proto-bo-admin draws them (RUK-08, E21.4, the
// pattern of E21.5's internal invitations, E21-Q18). The link is shown ONCE, at creation, in memory only: never in the
// address, a storage, the console nor an announcement, and gone with the screen (RUK-S S7; EC-J8-3: INFLUXX sends no
// invitation e-mail before Lot 5). A revocation carries a typed reason, chosen in a line under its row (E21-Q16).
import { INVITATION_REVOKE_REASONS } from "@influx/contracts/backoffice-invitations";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import { revokeInvitation } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { cn } from "./ui/class-names";
import { Button } from "./ui/Button";
import { useAnnouncer } from "./ui/Announcer";
import {
  CircleCheckIcon,
  FlagIcon,
  LockIcon,
  TriangleAlertIcon,
} from "./ui/icons";
import type { AccountStateView, StateView } from "./invitations-view";
import { useAction } from "./use-action";
import { formatDateTime } from "./view-model";

const t = messages.invitations;

/** « Invitations récentes »: Manrope at 16 px, tightened as a section title (`t-section`, ad:159). */
export const LIST_TITLE_CLASSES =
  "font-display text-md font-bold leading-snug tracking-heading text-balance";

/** The title of a panel (`t-block`, keo:36): Manrope 14 px bold. */
export const PANEL_TITLE_CLASSES =
  "font-display text-sm font-bold leading-snug";

/** The fields of a panel on one line, wrapping, aligned on their foot (`.fl`, ad:59); the address grows (`.grow`). */
export const FIELDS_ROW_CLASSES = "flex flex-wrap items-end gap-3";
export const FIELD_GROW_CLASSES =
  "flex min-w-0 flex-1 basis-(--container-field-sm) flex-col gap-1";
export const FIELD_CLASSES = "flex flex-col gap-1";
export const FIELD_LABEL_CLASSES = "text-sm font-semibold text-text-primary";

/** A control of a panel: the height of the backoffice, 14 px (`.fl .control`, ad:61). */
export function controlClasses(invalid = false): string {
  return cn(
    "min-h-(--size-bo-control) w-full rounded-md bg-surface-page px-2 text-sm text-text-primary",
    invalid
      ? "border-(length:--border-width-thick) border-border-error"
      : "border-(length:--border-width-thin) border-border-strong",
  );
}

/** The help of a panel and the notes under a list: 12 px, secondary (`p.xs.c2`). */
export const NOTE_CLASSES = "text-xs text-text-secondary";

/** The gestures of a panel: the primary, then « Annuler » (`.actions`). */
export const PANEL_ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";

/** A link of a cell or a sentence: underlined, never told by its colour alone. */
export const ROW_LINK_CLASSES =
  "text-sm text-text-primary underline underline-offset-2";

/** A gesture of a row: a button with the look of the link of a cell (`button.link.sm`). */
export const ROW_BUTTON_CLASSES = cn(
  ROW_LINK_CLASSES,
  "cursor-pointer rounded-sm bg-transparent",
);

const ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** E21.4-S09: a state in words, with its check once accepted, in tertiary text once expired or revoked. */
export function StateWords({ state }: { state: StateView }) {
  if (state.tone === "success") {
    return (
      <span className="inline-flex items-center gap-1 text-feedback-success-text">
        <CircleCheckIcon aria-hidden="true" className={ICON_CLASSES} />
        {state.label}
      </span>
    );
  }
  return (
    <span className={state.tone === "muted" ? "text-text-tertiary" : undefined}>
      {state.label}
    </span>
  );
}

/** E21.5-S04: an absence with its flag, the break-glass account with its triangle, never the colour alone. */
export function AccountStateWords({ state }: { state: AccountStateView }) {
  if (state.tone === "absence" || state.tone === "breakGlass") {
    const Icon = state.tone === "absence" ? FlagIcon : TriangleAlertIcon;
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-feedback-warning-text">
        <Icon aria-hidden="true" className={ICON_CLASSES} />
        {state.label}
      </span>
    );
  }
  return (
    <span className={state.tone === "muted" ? "text-text-tertiary" : undefined}>
      {state.label}
    </span>
  );
}

/** Focus the element of a ref once it is drawn (a panel opened, a block created): the reader lands on it. */
export function useFocusOnMount<Element extends HTMLElement>(
  ref: RefObject<Element | null>,
): void {
  useEffect(() => {
    ref.current?.focus();
  }, [ref]);
}

/**
 * E21.4-S06, S07 (C52): « Invitation créée pour {adresse} », the sentence, the link and « Copier », then the lock and the
 * frozen sentence with its expiry. Drawn once, in place of the form; its title takes the focus.
 */
export function LinkBlock({
  email,
  link,
  expiresAt,
  lead,
  children,
}: {
  email: string;
  link: string;
  expiresAt: string;
  lead?: string;
  children?: ReactNode;
}) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useFocusOnMount(titleRef);
  const announce = useAnnouncer();
  const [copied, setCopied] = useState<"no" | "yes" | "refused">("no");
  function copy() {
    void navigator.clipboard.writeText(link).then(
      () => {
        setCopied("yes");
        announce(messages.common.copied);
      },
      () => setCopied("refused"),
    );
  }
  return (
    <section
      aria-labelledby={titleId}
      data-invitation-link=""
      className="flex max-w-(--container-bo-form) animate-rise-in flex-col gap-3 rounded-md bg-surface-raised p-4"
    >
      <h2
        id={titleId}
        ref={titleRef}
        tabIndex={-1}
        className={PANEL_TITLE_CLASSES}
      >
        {t.createdFor(email)}
      </h2>
      {lead === undefined ? null : <p className="text-sm">{lead}</p>}
      <div className="flex flex-wrap items-center gap-3 rounded-md border-(length:--border-width-thin) border-border-strong bg-surface-page px-3 py-2 text-sm">
        <code className="min-w-0 flex-1 basis-(--container-field-sm) font-mono text-sm wrap-anywhere text-text-primary">
          {link}
        </code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied === "yes" ? t.copiedButton : t.copy}
        </Button>
      </div>
      {copied === "refused" ? <ErrorNotice>{t.copyRefused}</ErrorNotice> : null}
      <p className={NOTE_CLASSES}>
        <LockIcon
          aria-hidden="true"
          className={cn(ICON_CLASSES, "mr-1 inline align-text-bottom")}
        />
        {t.linkOnce} {t.expires(formatDateTime(expiresAt))}
      </p>
      {children}
    </section>
  );
}

type RevokeReason = (typeof INVITATION_REVOKE_REASONS)[number];

/**
 * E21-Q16: the revocation of one invitation, in the line under its row: the typed reason (0131), its confirmation and
 * « Annuler ». The reason takes the focus; it survives a failed call (RG116).
 */
export function RevokeLine({
  kind,
  id,
  email,
  onCancel,
  onRevoked,
}: {
  kind: "internal" | "member";
  id: string;
  email: string;
  onCancel: () => void;
  onRevoked: () => void;
}) {
  const selectId = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  useFocusOnMount(selectRef);
  const action = useAction();
  const announce = useAnnouncer();
  const [reason, setReason] = useState<RevokeReason | "">("");
  return (
    <div data-revoke-line="" className="flex flex-col gap-2 whitespace-normal">
      <div className={FIELDS_ROW_CLASSES}>
        <div className={FIELD_CLASSES}>
          <label htmlFor={selectId} className={FIELD_LABEL_CLASSES}>
            {t.revokeReason(email)}
          </label>
          <select
            id={selectId}
            ref={selectRef}
            value={reason}
            onChange={(event) => setReason(event.target.value as RevokeReason)}
            className={controlClasses()}
          >
            <option value="">{messages.common.reasonPlaceholder}</option>
            {INVITATION_REVOKE_REASONS.map((code) => (
              <option key={code} value={code}>
                {t.revokeReasons[code]}
              </option>
            ))}
          </select>
        </div>
        <div className={PANEL_ACTIONS_CLASSES}>
          <Button
            variant="secondary"
            busy={action.busy}
            busyLabel={messages.common.busy}
            aria-disabled={reason === "" || undefined}
            onClick={() => {
              if (reason !== "" && !action.busy) {
                void action.run(
                  () => revokeInvitation(kind, id, reason),
                  () => {
                    announce(t.revoked);
                    onRevoked();
                  },
                );
              }
            }}
          >
            {t.revokeConfirm}
          </Button>
          <Button variant="text" onClick={onCancel}>
            {messages.common.cancel}
          </Button>
        </div>
      </div>
      <ActionFeedback action={action} fieldWidth="xs" />
    </div>
  );
}
