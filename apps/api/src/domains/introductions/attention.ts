// What awaits an answer from a member, one source for the homes and the bell (docs/mvp/17 M1, C1, §6.5; 12 RG90,
// RG155; 06 RG77; 18 T14, T15, T16; D45, D48, D78; jalons/l4k/modele.md §4):
// - GET /v1/me/attention  both member roles, `no-store`: `{ items: [{ kind, count }], total }`, zeros omitted.
// The counts are read under the rights of the caller, through the doors and the grants that exist (no door of its
// own): the introductions to accept from the projection of the member's own cards (0419), the threads with an unread
// message from the list door (0433), the refusals of a brand from its own campaigns and entries (0307, 0452).
// Only a number per kind leaves: no message text, no alias nor name before the reveal, no amount, no view counter,
// and nothing that waits for INFLUXX. A suspended account has no session (05 RG69): the guard answers before this.
// The bound per account is this route's own (a bell read at each navigation and focus, never polled); the bound per
// client address is server.ts's. A log line names an outcome, never an account (D60).
import {
  attentionResponseSchema,
  type AttentionItem,
  type AttentionKind,
  type AttentionResponse,
} from "@influx/contracts/introductions";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { RetryLaterError } from "../../platform/errors.ts";
import { MinuteCounter } from "../../platform/minute-counter.ts";
import { readOwnRefusalCounts } from "../campaigns/campaign.ts";
import { countUnreadConversations } from "../conversations/conversations.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { readOwnIntroductionCards } from "./repository.ts";

export const ATTENTION_ROUTE = "/v1/me/attention";
/** Reads a minute per account: a screen asks once per navigation and per return of the focus (T15). */
export const ATTENTION_READS_PER_MINUTE = 60;

/**
 * The introductions that wait for the member's own acceptance: validated by INFLUXX, not revealed, the member's
 * acceptance absent or given under a version no longer in force (13 RG68), not declined. The same reading as the
 * invitations screen, on the raw projection.
 */
export async function countIntroductionsToAccept(
  tx: Transaction,
): Promise<number> {
  const cards = await readOwnIntroductionCards(tx, null);
  return cards.filter(
    (card) =>
      card.state === "approved" &&
      card.origin !== null &&
      !card.acceptance_current &&
      card.declined_at === null,
  ).length;
}

/** GET /v1/me/attention: the kinds that apply to the role, each once, zeros omitted, in the order of the model. */
export async function readOwnAttention(
  tx: Transaction,
  role: "advertiser" | "creator",
): Promise<AttentionResponse> {
  const counts: Partial<Record<AttentionKind, number>> = {
    introductions_to_accept: await countIntroductionsToAccept(tx),
    unread_conversations: await countUnreadConversations(tx),
  };
  if (role === "advertiser") {
    const refusals = await readOwnRefusalCounts(tx);
    counts.campaigns_rejected = refusals.campaignsRejected;
    counts.revisions_rejected = refusals.revisionsRejected;
  }
  const items: AttentionItem[] = [];
  for (const kind of [
    "introductions_to_accept",
    "unread_conversations",
    "campaigns_rejected",
    "revisions_rejected",
  ] as const) {
    const count = counts[kind] ?? 0;
    if (count > 0) {
      items.push({ kind, count });
    }
  }
  return attentionResponseSchema.parse({
    items,
    total: items.reduce((sum, item) => sum + item.count, 0),
  });
}

export type AttentionRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export function registerAttentionRoutes(
  app: IdentityApp,
  dependencies: AttentionRoutesDependencies,
): void {
  const { database, now } = dependencies;
  const reads = new MinuteCounter(now);

  app.get(
    ATTENTION_ROUTE,
    { schema: { response: { 200: attentionResponseSchema } } },
    async (request, reply): Promise<AttentionResponse> => {
      void reply.header("cache-control", "no-store");
      return withMemberSession(
        database,
        request,
        reply,
        now,
        async (tx, context: MemberContext) => {
          if (
            !reads.take(
              `attention:${context.accountId}`,
              ATTENTION_READS_PER_MINUTE,
            )
          ) {
            request.log.info({ outcome: "rate_limited" }, "attention.read");
            throw new RetryLaterError("rate_limited", reads.secondsLeft());
          }
          return readOwnAttention(tx, context.role);
        },
      );
    },
  );
}
