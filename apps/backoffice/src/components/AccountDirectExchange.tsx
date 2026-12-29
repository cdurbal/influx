"use client";

// « Écrire à ce membre » on the record of a member account (docs/mvp/12 RG148; 17b §3.5; jalons/l4j/modele.md §8;
// L4J-09): a panel opened by the button of the head, never by itself. An agent opens a direct exchange, outside any
// campaign, for an ACTIVE member account, under a subject of 3 to 80 characters. When one is already open for the
// member, it is returned and nothing is written. It only collects: the base decides (an inactive account, a second
// open exchange). What is typed survives a refusal. Nothing of the member beyond his role is shown (D46).
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import {
  DIRECT_SUBJECT_MAX_LENGTH,
  DIRECT_SUBJECT_MIN_LENGTH,
  openRefusalOf,
  openedOf,
  subjectCheck,
  subjectLengthOf,
  type OpenedExchange,
} from "./account-direct-view";
import { ActionFeedback } from "./ActionFeedback";
import { openDirectExchangeFromAccount } from "./backoffice-api";
import { Button } from "./ui/Button";
import { Field } from "./ui/Field";
import { memberControlClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import { CARD_TITLE } from "./ui/heading-classes";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { useAction } from "./use-action";

const t = messages.accountDirect;

const LINK_CLASSES =
  "font-semibold text-feedback-success-text underline underline-offset-2";

export function AccountDirectExchange({
  accountId,
  role,
  onCancel,
}: {
  accountId: string;
  role: "advertiser" | "creator";
  onCancel: () => void;
}) {
  const titleId = useId();
  const ids = useFieldIds();
  const field = useRef<HTMLInputElement>(null);
  const action = useAction();
  const [subject, setSubject] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [opened, setOpened] = useState<OpenedExchange | null>(null);

  // the keyboard lands on the subject when the panel opens
  useEffect(() => {
    field.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const checked = subjectCheck(subject);
    if (!checked.ok) {
      setProblem(checked.text);
      field.current?.focus();
      return;
    }
    setProblem(null);
    void action.run(
      () => openDirectExchangeFromAccount(accountId, checked.subject),
      (data) => setOpened(openedOf(data, role)),
      (code, issues) => openRefusalOf(code, issues),
    );
  }

  if (opened !== null) {
    return (
      <InnerPanel variant="form" data-account-direct="opened">
        <Notice tone="success">
          {opened.words}{" "}
          <Link
            href={opened.threadHref}
            className={LINK_CLASSES}
            data-account-direct-thread=""
          >
            {t.openThread}
          </Link>
        </Notice>
      </InnerPanel>
    );
  }

  return (
    <InnerPanel variant="form" data-account-direct="form">
      <form
        noValidate
        onSubmit={submit}
        aria-labelledby={titleId}
        className="flex flex-col gap-3"
      >
        <p id={titleId} className={CARD_TITLE}>
          {t.panelTitle}
        </p>
        <p className="text-xs text-text-secondary">{t.lead}</p>
        <Field
          ids={ids}
          kind="single"
          size="bo"
          label={t.subjectLabel}
          help={t.subjectHelp(
            DIRECT_SUBJECT_MIN_LENGTH,
            DIRECT_SUBJECT_MAX_LENGTH,
          )}
          error={problem}
          counter={{
            value: subjectLengthOf(subject),
            max: DIRECT_SUBJECT_MAX_LENGTH,
          }}
        >
          <input
            ref={field}
            id={ids.control}
            type="text"
            autoComplete="off"
            value={subject}
            aria-invalid={problem !== null || undefined}
            aria-describedby={describedByOf(
              ids.help,
              ids.counter,
              problem !== null && ids.error,
            )}
            onChange={(event) => setSubject(event.target.value)}
            className={memberControlClasses(problem !== null)}
          />
        </Field>
        <ActionFeedback action={action} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={action.busy} busyLabel={t.busy}>
            {t.confirm}
          </Button>
          <Button type="button" variant="text" onClick={onCancel}>
            {messages.common.cancel}
          </Button>
        </div>
      </form>
    </InnerPanel>
  );
}
