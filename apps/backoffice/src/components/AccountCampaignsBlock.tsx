"use client";

// The draft of a campaign opened for a brand, on the record of its account (docs/mvp/09 RG1, RG94, CA61; 17b §3.5
// block 4; E06.1-S18, S19; proto-bo-fiche-compte.html `#draft`; jalons/ruk/modele-po.md E06-Q06; L3C-09): a panel
// inside « Campagnes », opened from the head of the record or from the section (both `aria-expanded`), never by
// itself. An agent opens a DRAFT for a brand that called: a title (1 to 140) and a type, nothing else (never a form
// of eight blocks, never a language). The brand completes it and submits it itself, INFLUXX never does; the act is
// journaled in the agent's name and the brand is told by e-mail. It only collects: the checks spare a round trip,
// the database decides (an account that is not active is refused). What is typed survives a refusal (15 RG116).
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { messages } from "@/messages/fr";
import { ActionFeedback } from "./ActionFeedback";
import { createCampaignForBrand } from "./backoffice-api";
import {
  actFailureOf,
  CAMPAIGN_TYPE_CODES,
  creationCheck,
  type Problem,
} from "./campaign-record-view";
import { Button } from "./ui/Button";
import { Field } from "./ui/Field";
import { memberControlClasses } from "./ui/field-classes";
import { useFieldIds } from "./ui/field-ids";
import { CARD_TITLE } from "./ui/heading-classes";
import { InnerPanel } from "./ui/InnerPanel";
import { useAction } from "./use-action";

const t = messages.campaignRecord;

export type CreatedDraft = { campaignId: string; title: string };

export function CampaignDraftPanel({
  accountId,
  onCreated,
  onCancel,
}: {
  accountId: string;
  /** The draft is created: the record closes the panel, says it and reads the list of the campaigns again. */
  onCreated: (created: CreatedDraft) => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const ids = { title: useFieldIds(), type: useFieldIds() };
  const titleField = useRef<HTMLInputElement>(null);
  const action = useAction();
  const [title, setTitle] = useState("");
  const [campaignType, setCampaignType] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);

  // the keyboard lands on the title when the panel opens (E06a §5)
  useEffect(() => {
    titleField.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.busy) {
      return;
    }
    const checked = creationCheck(accountId, title, campaignType);
    if (!checked.ok) {
      setProblem(checked.problem);
      document
        .getElementById(
          checked.problem.field === "title"
            ? ids.title.control
            : ids.type.control,
        )
        ?.focus();
      return;
    }
    setProblem(null);
    void action.run(
      () => createCampaignForBrand(checked.body),
      (data) =>
        onCreated({ campaignId: data.campaignId, title: checked.body.title }),
      (code, issues) => actFailureOf(code, issues)?.text ?? null,
    );
  }

  const titleProblem = problem?.field === "title" ? problem.text : null;
  const typeProblem = problem?.field === "type" ? problem.text : null;
  return (
    <InnerPanel variant="form" data-campaign-draft="">
      <form
        noValidate
        onSubmit={submit}
        aria-labelledby={titleId}
        className="flex flex-col gap-3"
      >
        <p id={titleId} className={CARD_TITLE}>
          {t.create.panelTitle}
        </p>
        <p className="text-xs text-text-secondary">{t.create.lead}</p>
        <Field
          ids={ids.title}
          kind="single"
          size="bo"
          label={t.create.titleLabel}
          error={titleProblem}
        >
          <input
            ref={titleField}
            id={ids.title.control}
            type="text"
            autoComplete="off"
            value={title}
            aria-invalid={titleProblem !== null || undefined}
            aria-describedby={
              titleProblem === null ? undefined : ids.title.error
            }
            onChange={(event) => setTitle(event.target.value)}
            className={memberControlClasses(titleProblem !== null)}
          />
        </Field>
        <Field
          ids={ids.type}
          kind="single"
          size="bo"
          label={t.create.typeLabel}
          error={typeProblem}
        >
          <select
            id={ids.type.control}
            value={campaignType}
            aria-invalid={typeProblem !== null || undefined}
            aria-describedby={typeProblem === null ? undefined : ids.type.error}
            onChange={(event) => setCampaignType(event.target.value)}
            className={memberControlClasses(typeProblem !== null)}
          >
            <option value="">{t.create.typePlaceholder}</option>
            {CAMPAIGN_TYPE_CODES.map((code) => (
              <option key={code} value={code}>
                {t.campaignTypes[code]}
              </option>
            ))}
          </select>
        </Field>
        <ActionFeedback action={action} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={action.busy} busyLabel={t.actions.busy}>
            {t.create.confirm}
          </Button>
          <Button type="button" variant="text" onClick={onCancel}>
            {messages.common.cancel}
          </Button>
        </div>
      </form>
    </InnerPanel>
  );
}
