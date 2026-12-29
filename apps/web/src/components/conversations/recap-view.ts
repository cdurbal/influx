// The view of the agreement recap (docs/mvp/12 RG156 to RG161; 20 §7; D48, D78; l4j/modele.md §7, §8): pure functions,
// outside the components (CLAUDE.md §5). What is shown is what the API served, in its order (the one in force first):
// nothing is sorted, summed or decided here, and there is no field of an amount to show (RG157). The card says it is an
// agreement in principle and never a contract (RG161): the three words are in no other sentence of the card.
import {
  RECAP_SIDES,
  type MemberRecap,
  type RecapConflictIssue,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { agentLabelOf, type Clock, type Say, type Viewer } from "./thread-view";

export type RecapField = {
  key: "deliverables" | "schedule" | "validation" | "usageRights";
  label: string;
  value: string;
};

/** One party of a card: its role in words, who it is for the reader, whether it agreed and when, in words. */
export type RecapParty = {
  side: (typeof RECAP_SIDES)[number];
  role: string;
  name: string;
  agreed: boolean;
  /** Still expected to answer: false once the card is replaced, a party that never answered has nothing left to do (J3). */
  waiting: boolean;
  status: string;
};

export type RecapCard = {
  seq: number;
  inForce: boolean;
  fields: RecapField[];
  parties: RecapParty[];
  /** « Proposé par Thomas — INFLUXX, le 12 décembre 2026 ». */
  proposed: string;
  /** « Je suis d'accord » is offered: the one in force, the reader's side not yet agreed, the thread writable. */
  canAgree: boolean;
};

export type RecapsView = {
  inForce: RecapCard | null;
  /** The older ones, marked « remplacé », kept readable (RG159). */
  replaced: RecapCard[];
};

export const NO_RECAPS: RecapsView = { inForce: null, replaced: [] };

function fieldsOf(recap: MemberRecap, say: Say): RecapField[] {
  const fields: RecapField[] = [
    {
      key: "deliverables",
      label: say("recap.fields.deliverables"),
      value: recap.deliverables,
    },
    {
      key: "schedule",
      label: say("recap.fields.schedule"),
      value: recap.schedule,
    },
  ];
  if (recap.validation !== null && recap.validation.trim() !== "") {
    fields.push({
      key: "validation",
      label: say("recap.fields.validation"),
      value: recap.validation,
    });
  }
  if (recap.usageRights !== null && recap.usageRights.trim() !== "") {
    fields.push({
      key: "usageRights",
      label: say("recap.fields.usageRights"),
      value: recap.usageRights,
    });
  }
  return fields;
}

/** The recaps as cards for a reader: `writable` is whether the common channel accepts a write (the API's refusal is null). */
export function recapsViewOf(
  recaps: readonly MemberRecap[],
  viewer: Viewer,
  other: string,
  writable: boolean,
  clock: Clock,
  say: Say,
): RecapsView {
  const cards = recaps.map((recap): RecapCard => {
    const agreedAt = {
      advertiser: recap.advertiserAgreedAt,
      creator: recap.creatorAgreedAt,
    } as const;
    const parties = RECAP_SIDES.map((side): RecapParty => {
      const at = agreedAt[side];
      return {
        side,
        role: say(
          side === "advertiser" ? "recap.party.brand" : "recap.party.creator",
        ),
        name: side === viewer ? say("recap.party.you") : other,
        agreed: at !== null,
        waiting: at === null && recap.inForce,
        status:
          at !== null
            ? say("recap.agreedOn", { date: clock.day(at) })
            : say(recap.inForce ? "recap.pending" : "recap.noAnswer"),
      };
    });
    const own = agreedAt[viewer];
    return {
      seq: recap.recapSeq,
      inForce: recap.inForce,
      fields: fieldsOf(recap, say),
      parties,
      proposed: say("recap.proposed", {
        agent: agentLabelOf(recap.proposedByFirstName, say),
        date: clock.day(recap.proposedAt),
      }),
      canAgree: recap.inForce && own === null && writable,
    };
  });
  return {
    inForce: cards.find((card) => card.inForce) ?? null,
    replaced: cards.filter((card) => !card.inForce),
  };
}

/** The refusal of an agreement, from the code and the issues of the answer, never from a text. */
export type AgreeRefusal =
  | { kind: "replaced" }
  | { kind: "already" }
  | { kind: "closed" }
  | { kind: "missing" }
  | { kind: "rate" }
  | { kind: "failed" };

export function agreeRefusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): AgreeRefusal {
  switch (failed.code) {
    case "conflict": {
      const issues = (failed.issues ?? []) as readonly string[];
      const has = (issue: RecapConflictIssue) => issues.includes(issue);
      if (has("recap_replaced")) {
        return { kind: "replaced" };
      }
      return has("already_agreed") ? { kind: "already" } : { kind: "closed" };
    }
    case "not_found":
      return { kind: "missing" };
    case "rate_limited":
      return { kind: "rate" };
    default:
      return { kind: "failed" };
  }
}

export function agreeRefusalText(refusal: AgreeRefusal, say: Say): string {
  return say(`recap.refused.${refusal.kind}`);
}
