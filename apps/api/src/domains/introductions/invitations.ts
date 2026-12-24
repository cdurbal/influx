// The invitation of an introduction, its acceptance, its decline and the revealed reads, from the answers
// of the doors to the strict contract (docs/mvp/13 RG61, RG68 to RG70, RG73, RG76, RG77, RG88, RG89; 17
// §7.2; D46, D78, D128; archives/jalons/l4d/modele.md §1 to §3, §7). Each row of a door is checked WHOLE and
// strict before it is mapped: a door's answer of another shape fails here (a 500) rather than reach a
// member. Nothing is filtered out of an answer: the doors serve no contact detail and no amount, the
// contract declares none. The reveal (identity_revealed_at, the conversation, the e-mails) is the
// base's, written by the door of the acceptance alone; this module never names it.
import {
  invitationResponseSchema,
  type DeclinePayload,
  type IntroductionCard,
  type InvitationResponse,
  type AcceptancePayload,
} from "@influx/contracts/introductions";
import {
  revealedPartyResponseSchema,
  type RevealedPartyResponse,
} from "@influx/contracts/introduction-reveal";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import {
  IntroductionNotVisibleError,
  readOwnIntroduction,
} from "./introductions.ts";
import {
  callAcceptIntroduction,
  callDeclineIntroduction,
  readInvitationRows,
  readRevealedPartyRows,
  type InvitationRow,
  type RevealedPartyRow,
} from "./repository.ts";

/** A deliverable of the snapshot as the door builds it (0426, EC-L4D-01-4): three keys exactly. */
const doorDeliverablesSchema = z.array(
  z.strictObject({
    networkCode: z.string(),
    formatCode: z.string(),
    quantity: z.number(),
  }),
);

/** The answer of an act: the caller's row of read_own_introductions() (0408), its id checked. */
const doorActAnswerSchema = z.looseObject({ introduction_id: z.uuid() });

/**
 * The act a party may no longer perform: its introduction is its own and visible to it, but its state
 * moved on (pending, refused, withdrawn, expired, declined, revealed, or its own acceptance valid).
 * Answered 409; a third party never reaches it (the projection refuses it first: 404).
 */
export class IntroductionUnavailableError extends Error {
  constructor() {
    super("introduction unavailable");
    this.name = "IntroductionUnavailableError";
  }
}

function invitationOf(row: InvitationRow): InvitationResponse {
  const terms =
    row.terms_version_id === null ||
    row.terms_version_label === null ||
    row.terms_effective_from === null
      ? null
      : {
          versionId: row.terms_version_id,
          label: row.terms_version_label,
          effectiveFrom: row.terms_effective_from,
        };
  return invitationResponseSchema.parse({
    invitation: {
      introductionId: row.introduction_id,
      reference: row.reference,
      origin: row.origin,
      side: row.side,
      ownerFirstName: row.owner_first_name,
      campaignTitle: row.campaign_title,
      campaignDeliverables: doorDeliverablesSchema.parse(
        row.campaign_deliverables,
      ),
      campaignStartsOn: row.campaign_starts_on,
      campaignEndsOn: row.campaign_ends_on,
      creatorAlias: row.creator_alias,
      creatorHeadline: row.creator_headline,
      brandName: row.brand_name,
      brandSectorCode: row.brand_sector_code,
      brandSizeBand: row.brand_size_band,
      reasonText: row.reason_text,
      reasonAuthor: row.reason_author,
      expiresAt: row.expires_at,
      terms,
    },
  });
}

/** GET /v1/me/introductions/:id/invitation: a party of an approved introduction not revealed (RG69). */
export async function readInvitation(
  tx: Transaction,
  introductionId: string,
): Promise<InvitationResponse> {
  const [row] = await readInvitationRows(tx, introductionId.toLowerCase());
  if (row === undefined) {
    // the door raises rather than answer nothing; held here all the same (T18 e)
    throw new IntroductionNotVisibleError();
  }
  return invitationOf(row);
}

/**
 * Runs the door of an act in a savepoint; its refusal `introduction_forbidden` is a 409 only when the
 * caller's own projection still shows the introduction (its state moved on), else the projection's
 * own refusal answers (404, T18 e: no oracle for a third party). Answers the introduction as it now
 * stands, read in the same transaction.
 */
async function act(
  tx: Transaction,
  introductionId: string,
  door: (savepoint: Transaction) => Promise<unknown>,
): Promise<IntroductionCard> {
  try {
    const answer = await tx.transaction((savepoint) => door(savepoint));
    if (doorActAnswerSchema.parse(answer).introduction_id !== introductionId) {
      throw new Error("the door answered another introduction");
    }
  } catch (error) {
    if (
      sqlStateOf(error) === "42501" &&
      sqlDetailOf(error) === "introduction_forbidden"
    ) {
      await readOwnIntroduction(tx, introductionId);
      throw new IntroductionUnavailableError();
    }
    throw error;
  }
  return readOwnIntroduction(tx, introductionId);
}

/** POST /v1/me/introductions/:id/acceptance: box and CGU version checked again by the door (RG68, RG70). */
export async function accept(
  tx: Transaction,
  introductionId: string,
  body: AcceptancePayload,
): Promise<IntroductionCard> {
  const id = introductionId.toLowerCase();
  return act(tx, id, (savepoint) =>
    callAcceptIntroduction(
      savepoint,
      id,
      body.confirmed,
      body.termsVersionId.toLowerCase(),
    ),
  );
}

/** POST /v1/me/introductions/:id/decline: a reason of list B, no comment (RG88, RG89, D128.3). */
export async function decline(
  tx: Transaction,
  introductionId: string,
  body: DeclinePayload,
): Promise<IntroductionCard> {
  const id = introductionId.toLowerCase();
  return act(tx, id, (savepoint) =>
    callDeclineIntroduction(savepoint, id, body.reasonCode),
  );
}

function networkOf(row: RevealedPartyRow) {
  return {
    networkCode: row.network_code,
    isPrimary: row.is_primary,
    handle: row.handle,
    pseudonym: row.pseudonym,
    profileUrl: row.profile_url,
    followersCount: row.followers_count,
    postsLast30Days: row.posts_last_30_days,
    avgCommentsPerPost: row.avg_comments_per_post,
    avgReachPerPost: row.avg_reach_per_post,
    engagementRateBp: row.engagement_rate_bp,
    figuresSource: row.figures_source,
    figuresMeasuredAt: row.figures_measured_at,
  };
}

/**
 * GET /v1/me/introductions/:id/revealed: once revealed only (RG76, RG77). The brand's rows are the
 * creator's lines (0 to n); the creator's one row carries the first name of the brand's contact and no
 * line. The side is the door's when it answers a row, the session's role otherwise (a brand whose
 * creator holds no line).
 */
export async function readRevealedParty(
  tx: Transaction,
  introductionId: string,
  role: "advertiser" | "creator",
): Promise<RevealedPartyResponse> {
  const id = introductionId.toLowerCase();
  const rows = await readRevealedPartyRows(tx, id);
  const side = rows[0]?.side ?? role;
  if (side === "creator" && rows.some((row) => row.network_code !== null)) {
    // the creator's row carries a first name and no line (0427): another shape is a fault, not an answer
    throw new Error("the door served a line to the creator's side");
  }
  return revealedPartyResponseSchema.parse({
    revealed: {
      introductionId: rows[0]?.introduction_id ?? id,
      side,
      interlocutorFirstName:
        side === "creator" ? (rows[0]?.interlocutor_first_name ?? null) : null,
      networks: side === "advertiser" ? rows.map(networkOf) : [],
    },
  });
}
