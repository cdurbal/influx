// Queue 16, « Messages sans commercial », in words (docs/mvp/12 RG147 to RG152; 15 file 16, AL1, AL77; 17b §2;
// jalons/l4j/modele.md §2, §8; L4J-09). Pure functions, outside the components (CLAUDE.md §5). Nothing is decided here:
// apps/api says which direct exchanges wait for a commercial (active, no responsible agent or a responsible who left),
// in the order of the longest wait, how late they are and who wins a concurrent take; the database refuses the loser.
// A row carries the ROLE of the member and the link to his record, the member's own subject as plain text, and the
// delays; never the text of a message, an e-mail nor a phone (D46, RG155), never an amount nor a rate (D48, D78). The
// words are French alone (D36).
import type {
  DirectQueueCounters,
  DirectQueueResponse,
  DirectQueueRow,
} from "@influx/contracts/backoffice-conversations";
import { messages } from "@/messages/fr";
import { accountHref } from "./campaign-record-view";
import { durationWords, minutesBetween, policyWords } from "./queue-view-model";
import { plainText } from "./team-selection-view";
import { formatShortDateTime } from "./view-model";

const t = messages.directQueue;

/** The address of the screen of the queue. */
export const DIRECT_QUEUE_LIST = "/files/messages-sans-commercial";

/** One line of the table: the served row and its words. */
export type DirectQueueLine = {
  id: string;
  accountHref: string;
  /** « Marque » or « Créateur »: a role, never a name nor an address. */
  memberWords: string;
  /** The member's own subject as plain text, or « Sans objet ». */
  subject: string;
  /** « Depuis le 12/05 09 h 42 »: the oldest message of the member nobody answered, else the opening. */
  waitWords: string;
  /** « À prendre avant … » / « Délai de prise dépassé depuis … » / « Aucun délai de prise ». */
  claimWords: string;
  /** The delay of the take is past: the line says so in words (WCAG), never by a colour alone. */
  late: boolean;
  /** The state of the entry, in short sentences. */
  stateWords: string[];
  /** The thread the take opens: the member's own aparté. */
  threadHref: string;
};

function wordsOrNull(text: string | null): string | null {
  if (text === null) {
    return null;
  }
  const clean = plainText(text).trim();
  return clean === "" ? null : clean;
}

/** The thread a taken exchange opens on: the aparté of its member, brand side or creator side (RG150). */
export function threadHrefOf(
  row: Pick<DirectQueueRow, "conversationId" | "memberRole">,
): string {
  return `/conversations/${row.conversationId}/${
    row.memberRole === "advertiser" ? "marque" : "createur"
  }`;
}

export function lineOf(row: DirectQueueRow, asOf: string): DirectQueueLine {
  const late =
    row.claimDueAt !== null && Date.parse(row.claimDueAt) < Date.parse(asOf);
  const stateWords: string[] = [
    row.previousOwnerAgentId === null ? t.state.neverTaken : t.state.ownerLeft,
  ];
  if (row.awaitingReply) {
    stateWords.push(t.state.awaiting);
  }
  if (row.dormant) {
    stateWords.push(t.state.dormant);
  }
  return {
    id: row.conversationId,
    accountHref: accountHref(row.memberAccountId),
    memberWords: t.roles[row.memberRole],
    subject: wordsOrNull(row.subject) ?? t.noSubject,
    waitWords: t.since(formatShortDateTime(row.waitingSince ?? row.openedAt)),
    claimWords:
      row.claimDueAt === null
        ? t.claim.none
        : late
          ? t.claim.late(formatShortDateTime(row.claimDueAt))
          : t.claim.before(formatShortDateTime(row.claimDueAt)),
    late,
    stateWords,
    threadHref: threadHrefOf(row),
  };
}

/** The figures over the table, as served: never recomputed here; a figure of an inactive alert is left out. */
export type DirectQueueSummary = {
  pending: number;
  oldest: string | null;
  awaitingReply: number;
  neverClaimed: number | null;
  dormant: number | null;
  policy: string | null;
};

export function summaryOf(
  counters: DirectQueueCounters,
  asOf: string,
): DirectQueueSummary {
  const { claimTargetMinutes } = counters.policy;
  return {
    pending: counters.pending,
    oldest:
      counters.oldestWaitingSince === null
        ? null
        : durationWords(minutesBetween(counters.oldestWaitingSince, asOf)),
    awaitingReply: counters.awaitingReply,
    neverClaimed: counters.neverClaimed,
    dormant: counters.dormant,
    policy:
      claimTargetMinutes === null
        ? null
        : t.policy(policyWords(claimTargetMinutes, true)),
  };
}

export type DirectQueueView = {
  lines: DirectQueueLine[];
  summary: DirectQueueSummary;
};

export function viewOf(response: DirectQueueResponse): DirectQueueView {
  return {
    lines: response.items.map((row) => lineOf(row, response.asOf)),
    summary: summaryOf(response.counters, response.asOf),
  };
}

const ISSUES: Readonly<Record<string, string>> = t.take.issues;

/** The sentence of a refused take, read from the code and the issues of the answer, never from a text of the API. */
export function takeRefusalOf(
  code: string | undefined,
  issues: readonly string[],
): string {
  if (code === "rate_limited") {
    return t.take.rate;
  }
  for (const issue of issues) {
    const words = ISSUES[issue];
    if (words !== undefined) {
      return words;
    }
  }
  if (code === "forbidden") {
    return t.take.forbidden;
  }
  return code === "not_found" ? t.take.gone : t.take.failed;
}

/** Whether the refusal says that the queue on screen is no longer the real one: it is read again. */
export function staleTake(
  code: string | undefined,
  issues: readonly string[],
): boolean {
  return (
    code === "not_found" ||
    issues.some(
      (issue) => issue === "already_taken" || issue === "entry_closed",
    )
  );
}
