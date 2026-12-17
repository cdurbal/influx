"use client";

// Pieces shared by the two settings screens (E21.6 and E21b §10; proto-bo-admin state `apollo`, the pattern of the
// search settings, jalons/ruk/modele-ux.md §6): a section of settings under its hairline, the reason of a request and
// the notice of each request still waiting for its second validation. The notices are read once when the screen
// opens, for an administrator only (RUK-S S5, E21-Q19): an agent leaves one trace, the refusal of the main read.
import type { DualControlViewBody } from "@influx/contracts/backoffice-actions";
import Link from "next/link";
import { useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import { readDualControls } from "./backoffice-api";
import { pendingRequestsOf, type PendingRequest } from "./dual-control-view";
import { ErrorNotice } from "./ErrorNotice";
import {
  controlClasses,
  FIELD_CLASSES,
  FIELD_LABEL_CLASSES,
  ROW_LINK_CLASSES,
} from "./InvitationParts";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { HourglassIcon } from "./ui/icons";
import {
  noticeBodyClasses,
  noticeIconClasses,
  noticeRowClasses,
} from "./ui/notice-classes";

/** A section of settings (`.sec2`): a hairline above, 12 px between its parts, 60 rem at most. */
export const SETTING_SECTION_CLASSES =
  "flex max-w-(--container-bo-page) flex-col gap-3 border-t-(length:--border-width-thin) border-border-default pt-5";

/** The value in force of a setting (`.setv`). */
export const SETTING_VALUE_CLASSES = "text-sm font-semibold text-text-primary";

/** A line of help under a value or a list (`p.xs.c2`). */
export const SETTING_HELP_CLASSES = "text-xs text-text-secondary";

/** The content of an open fold « Changer » (`details.chg > div`). */
export const SETTING_FOLD_CLASSES = "flex flex-col items-start gap-3 py-2";

/** The request of a change: the secondary button of a fold. */
export function RequestButton({
  busy,
  label,
}: {
  busy: boolean;
  label: string;
}) {
  return (
    <Button
      type="submit"
      variant="secondary"
      busy={busy}
      busyLabel={messages.common.busy}
    >
      {label}
    </Button>
  );
}

/** The closed reason of a request, its problem under the list (RG116: what was chosen stays). */
export function ReasonField<Code extends string>({
  id,
  label,
  placeholder,
  codes,
  words,
  value,
  problem,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  codes: readonly Code[];
  words: Readonly<Record<Code, string>>;
  value: Code | null;
  problem?: string | null | undefined;
  onChange: (value: Code | null) => void;
}) {
  const invalid = typeof problem === "string";
  return (
    <div className={cn(FIELD_CLASSES, "w-full max-w-(--container-field-sm)")}>
      <label htmlFor={id} className={FIELD_LABEL_CLASSES}>
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-problem` : undefined}
        onChange={(event) =>
          onChange(codes.find((code) => code === event.target.value) ?? null)
        }
        className={controlClasses(invalid)}
      >
        <option value="">{placeholder}</option>
        {codes.map((code) => (
          <option key={code} value={code}>
            {words[code]}
          </option>
        ))}
      </select>
      {invalid ? (
        <ErrorNotice id={`${id}-problem`} announce={false}>
          {problem}
        </ErrorNotice>
      ) : null}
    </div>
  );
}

type Code = DualControlViewBody["action"]["code"];

/**
 * E21.6-S02, CA02: one notice per request of these actions still waiting, with the way to its own screen; nothing
 * when none is open, nor when the list cannot be read. `codes` is a constant of its screen.
 */
export function PendingRequests({ codes }: { codes: readonly Code[] }) {
  const admin = useMe().role === "admin";
  const [pending, setPending] = useState<readonly PendingRequest[]>([]);

  useEffect(() => {
    if (!admin) {
      return undefined;
    }
    let active = true;
    void readDualControls().then((result) => {
      if (active && result.kind === "ok") {
        setPending(pendingRequestsOf(result.data.requests, codes));
      }
    });
    return () => {
      active = false;
    };
  }, [admin, codes]);

  return pending.map((request) => (
    <div
      key={request.id}
      data-pending-request=""
      className={noticeRowClasses("info")}
    >
      <HourglassIcon
        aria-hidden="true"
        className={cn(noticeIconClasses(), "text-feedback-info-icon")}
      />
      <p className={noticeBodyClasses()}>
        {messages.dualControl.pendingNotice(request.object)}{" "}
        <Link
          href={`/double-validation/${request.id}`}
          className={ROW_LINK_CLASSES}
        >
          {messages.invitations.openDualControl}
        </Link>
      </p>
    </div>
  ));
}
