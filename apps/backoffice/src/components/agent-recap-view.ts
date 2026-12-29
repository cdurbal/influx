// The recap an agent proposes and reads, in words and in rules of the screen (docs/mvp/12 RG156 to RG161, RG166; 17b; 20 §7;
// D48, D78; l4j/modele.md §7; L4J-10). Pure functions, outside the components (CLAUDE.md §5): the prefill from the campaign
// the API read (never a budget nor a currency), what the form checks to spare a round trip (the base and the API judge
// again), the sentence of each refusal, and the card of a recap as the API served it, in its order. There is NO agreement
// here: an agent never agrees (RG158), the card has no gesture of the kind. An amount is refused by the API under the one
// rule amt-1 (RG157); nothing of it is measured here, and no amount is read, kept or computed.
import {
  RECAP_AMOUNT_FORBIDDEN_LABEL,
  RECAP_FIELDS,
  type AgentConversationFrame,
  type AgentRecap,
  type ProposeRecapPayload,
  type RecapDraftResponse,
  type RecapField,
} from "@influx/contracts/backoffice-conversations";
import { RECAP_FIELD_MAX_LENGTH } from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import { countCharacters, limitCharacters } from "./agent-composer-view";
import { agentLabelOf } from "./agent-thread-view";
import { humanCode } from "./queue-review-facts";
import { networkWords } from "./verification-queue-view";
import { countryName, formatDay, formatLongDate } from "./view-model";

const t = messages.agentRecap;
const r = messages.campaignReview;

export { RECAP_FIELDS, RECAP_FIELD_MAX_LENGTH };
export type { RecapField };

// ------------------------------------------------------------------ where a recap can be proposed

/**
 * Whether « Proposer un récapitulatif » is offered (RG156): an agent who takes part, in the common space of an introduction
 * that is open or active, with writing open. Never in an aparté nor in a direct exchange.
 */
export function canProposeRecapOf(
  frame: Pick<
    AgentConversationFrame,
    "kind" | "state" | "isParticipant" | "writeRefusal"
  >,
  space: string,
): boolean {
  return (
    space === "common" &&
    frame.kind === "introduction" &&
    frame.isParticipant &&
    (frame.state === "open" || frame.state === "active") &&
    frame.writeRefusal === null
  );
}

// ------------------------------------------------------------------ the form

/** The four texts of a proposal, as typed. */
export type RecapForm = Readonly<Record<RecapField, string>>;

export const EMPTY_RECAP_FORM: RecapForm = {
  deliverables: "",
  schedule: "",
  validation: "",
  usageRights: "",
};

/** The fields that must be filled (RG156): the others may stay empty. */
export const REQUIRED_RECAP_FIELDS: readonly RecapField[] = [
  "deliverables",
  "schedule",
];

type Draft = RecapDraftResponse["draft"];

function dayWords(day: string | null): string | null {
  return day !== null && /^\d{4}-\d{2}-\d{2}/.test(day)
    ? formatDay(day.slice(0, 10))
    : null;
}

/**
 * The form prefilled from what the campaign published (RG156): deliverables, dates, review delay and rights, each in
 * words and cut to the limit. Nothing of a budget or a currency is in the draft; a campaign that says nothing gives an
 * empty field, never a guess.
 */
export function recapPrefillOf(draft: Draft | null): RecapForm {
  if (draft === null) {
    return EMPTY_RECAP_FORM;
  }
  const deliverables = draft.deliverables
    .filter((item) => item.networkCode !== null || item.formatCode !== null)
    .map((item) =>
      t.prefill.deliverable(
        item.quantity,
        networkWords(item.networkCode),
        item.formatCode === null ? "" : humanCode(item.formatCode),
      ),
    );
  const due = dayWords(draft.contentDueOn);
  const from = dayWords(draft.startsOn);
  const to = dayWords(draft.endsOn);
  const schedule = [
    due === null ? null : t.prefill.dueOn(due),
    from === null && to === null ? null : t.prefill.period(from, to),
  ].filter((line): line is string => line !== null);
  const validation =
    draft.contentReviewDelay === null
      ? ""
      : t.prefill.reviewDelay(
          r.reviewDelays[draft.contentReviewDelay] ??
            humanCode(draft.contentReviewDelay),
        );
  const territory =
    draft.usageRightsTerritoryScope === null
      ? null
      : (r.territoryScopes[draft.usageRightsTerritoryScope] ??
        humanCode(draft.usageRightsTerritoryScope));
  const countries = draft.usageRightsTerritories.map(countryName);
  const usageParts = [
    draft.usageRightsCode === null ? null : humanCode(draft.usageRightsCode),
    draft.usageRightsDuration === null
      ? null
      : (r.usageDurations[draft.usageRightsDuration] ??
        humanCode(draft.usageRightsDuration)),
    territory === null
      ? null
      : countries.length === 0
        ? territory
        : `${territory} (${countries.join(", ")})`,
  ].filter((part): part is string => part !== null);
  const cut = (text: string) => limitCharacters(text, RECAP_FIELD_MAX_LENGTH);
  return {
    deliverables: cut(deliverables.join("\n")),
    schedule: cut(schedule.join("\n")),
    validation: cut(validation),
    usageRights: cut(
      usageParts.length === 0 ? "" : t.prefill.usage(usageParts),
    ),
  };
}

/** Whether a prefill brought anything: the dialog then says where it comes from. */
export function isPrefilled(form: RecapForm): boolean {
  return RECAP_FIELDS.some((field) => form[field].trim() !== "");
}

export type RecapProblem = "required" | "long";

/** What is wrong with a field: empty when required, over the limit once trimmed (counted in characters, as the base does). */
export function recapProblemOf(
  field: RecapField,
  text: string,
): RecapProblem | null {
  const count = countCharacters(text.trim());
  if (count > RECAP_FIELD_MAX_LENGTH) {
    return "long";
  }
  return count === 0 && REQUIRED_RECAP_FIELDS.includes(field)
    ? "required"
    : null;
}

export function recapProblemsOf(
  form: RecapForm,
): Partial<Record<RecapField, RecapProblem>> {
  const problems: Partial<Record<RecapField, RecapProblem>> = {};
  for (const field of RECAP_FIELDS) {
    const problem = recapProblemOf(field, form[field]);
    if (problem !== null) {
      problems[field] = problem;
    }
  }
  return problems;
}

export function problemTextOf(problem: RecapProblem): string {
  return problem === "required"
    ? t.problems.required
    : t.problems.long(RECAP_FIELD_MAX_LENGTH);
}

/** What leaves: the texts trimmed, an optional one left empty is null (the base keeps NULL for it). */
export function recapPayloadOf(form: RecapForm): ProposeRecapPayload {
  const optional = (text: string): string | null =>
    text.trim() === "" ? null : text.trim();
  return {
    deliverables: form.deliverables.trim(),
    schedule: form.schedule.trim(),
    validation: optional(form.validation),
    usageRights: optional(form.usageRights),
  };
}

// ------------------------------------------------------------------ the refusals

/** Why a proposal came back, from its code and its issues, never from a text of the API. */
export type RecapRefusal =
  /** An amount was found (RG157): the fields it sits in, when the answer names them. Nothing was written. */
  | { kind: "amount"; fields: readonly RecapField[] }
  /** A contact detail was found: nothing was written. */
  | { kind: "contact" }
  | { kind: "invalid" }
  | { kind: "not_participant" }
  | { kind: "conversation_paused" }
  | { kind: "conversation_not_writable" }
  | { kind: "rate" }
  | { kind: "missing" }
  | { kind: "failed" };

const CONFLICTS = [
  "not_participant",
  "conversation_paused",
  "conversation_not_writable",
] as const;

function isRecapField(value: string): value is RecapField {
  return (RECAP_FIELDS as readonly string[]).includes(value);
}

export function recapRefusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): RecapRefusal {
  switch (failed.code) {
    case "amount_forbidden": {
      const fields = (failed.details ?? [])
        .filter(
          (detail) =>
            detail.issue === RECAP_AMOUNT_FORBIDDEN_LABEL &&
            isRecapField(detail.path),
        )
        .map((detail) => detail.path as RecapField);
      return { kind: "amount", fields };
    }
    case "contact_forbidden":
      return { kind: "contact" };
    case "validation_failed":
      return { kind: "invalid" };
    case "conflict": {
      const issue = CONFLICTS.find((known) =>
        (failed.issues ?? []).includes(known),
      );
      return issue === undefined ? { kind: "failed" } : { kind: issue };
    }
    case "rate_limited":
      return { kind: "rate" };
    case "not_found":
      return { kind: "missing" };
    default:
      return { kind: "failed" };
  }
}

/** « Un montant a été repéré dans Livrables et Calendrier… »: the fields named, never the text nor the amount. */
export function recapRefusalTextOf(refusal: RecapRefusal): string {
  switch (refusal.kind) {
    case "amount": {
      if (refusal.fields.length === 0) {
        return t.refused.amountAny;
      }
      const names = refusal.fields.map((field) => t.fields[field]);
      const last = names[names.length - 1] ?? "";
      const list =
        names.length === 1
          ? last
          : `${names.slice(0, -1).join(", ")} et ${last}`;
      return t.refused.amount(list);
    }
    case "contact":
      return t.refused.contact;
    case "invalid":
      return t.refused.invalid;
    case "not_participant":
      return t.refused.not_participant;
    case "conversation_paused":
      return t.refused.conversation_paused;
    case "conversation_not_writable":
      return t.refused.conversation_not_writable;
    case "rate":
      return t.refused.rate;
    case "missing":
      return t.refused.missing;
    case "failed":
      return t.refused.failed;
  }
}

/** The fields to flag in the form when a refusal names them (the amount of RG157). */
export function flaggedFieldsOf(
  refusal: RecapRefusal | null,
): readonly RecapField[] {
  return refusal?.kind === "amount" ? refusal.fields : [];
}

// ------------------------------------------------------------------ the card

export type RecapCardField = { key: RecapField; label: string; value: string };

/** One party of a card, and whether it agreed: the agent only reads it. */
export type RecapCardParty = {
  side: "advertiser" | "creator";
  role: string;
  name: string;
  agreed: boolean;
  /** Still expected to answer: false once the card is replaced (J3). */
  waiting: boolean;
  status: string;
};

/**
 * One recap as an agent reads it. No field offers an agreement: an agent never agrees (RG158), and the card says an
 * agreement in principle, never a contract (RG161).
 */
export type AgentRecapCard = {
  seq: number;
  inForce: boolean;
  fields: RecapCardField[];
  parties: RecapCardParty[];
  proposed: string;
};

export type AgentRecapsView = {
  inForce: AgentRecapCard | null;
  /** The older ones, marked « remplacé », kept readable (RG159). */
  replaced: AgentRecapCard[];
};

function cardFieldsOf(recap: AgentRecap): RecapCardField[] {
  const fields: RecapCardField[] = [
    {
      key: "deliverables",
      label: t.fields.deliverables,
      value: recap.deliverables,
    },
    { key: "schedule", label: t.fields.schedule, value: recap.schedule },
  ];
  if (recap.validation !== null && recap.validation.trim() !== "") {
    fields.push({
      key: "validation",
      label: t.fields.validation,
      value: recap.validation,
    });
  }
  if (recap.usageRights !== null && recap.usageRights.trim() !== "") {
    fields.push({
      key: "usageRights",
      label: t.fields.usageRights,
      value: recap.usageRights,
    });
  }
  return fields;
}

/** The recaps as cards, in the order the API served (the one in force first); nothing is sorted nor decided here. */
export function agentRecapsViewOf(
  recaps: readonly AgentRecap[],
  names: { brand: string; creator: string },
): AgentRecapsView {
  const cards = recaps.map((recap): AgentRecapCard => {
    const parties: RecapCardParty[] = (
      [
        ["advertiser", recap.advertiserAgreedAt],
        ["creator", recap.creatorAgreedAt],
      ] as const
    ).map(([side, at]) => ({
      side,
      role: side === "advertiser" ? t.card.brand : t.card.creator,
      name: side === "advertiser" ? names.brand : names.creator,
      agreed: at !== null,
      waiting: at === null && recap.inForce,
      status:
        at !== null
          ? t.card.agreedOn(formatLongDate(at))
          : recap.inForce
            ? t.card.pending
            : t.card.noAnswer,
    }));
    return {
      seq: recap.recapSeq,
      inForce: recap.inForce,
      fields: cardFieldsOf(recap),
      parties,
      proposed: t.card.proposed(
        agentLabelOf(recap.proposedByFirstName),
        formatLongDate(recap.proposedAt),
      ),
    };
  });
  return {
    inForce: cards.find((card) => card.inForce) ?? null,
    replaced: cards.filter((card) => !card.inForce),
  };
}
