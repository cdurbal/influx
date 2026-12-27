// L4H line 07 — the reports queue, the detections to classify and the event alerts, through fastify.inject(), straight to
// apps/api, the doors of 0439 and 0440 behind (docs/mvp/12 RG45 to RG50, RG79 to RG85, RG140; 15 file 10, RG64, RG69,
// RG70; 03 C(26), C(27); 18 T14; jalons/l4h/modele.md §3 to §5, §8):
//   - L4H-R3, queue 10: a report appears with its reporter's side, its reason, its deadline and the counters of the queue;
//     opening is claiming (a colleague reads it read-only and names the holder), a decision without a live claim is the
//     409 `claim_not_held`, the holder decides once with a typed outcome (a second decision: 409 `already_decided`) and
//     the reporter then reads `handled`, never the measure; `blocage_impose` poses an INFLUXX block in the same step;
//   - C(27), RG140: a report on an agent's message is neither listed, opened, released nor decided by an agent, nor by the
//     administrator who wrote the message (the 404 of an address that does not exist), and is instructed by another
//     administrator; its AL11 reaches the administrators but its author alone;
//   - detections: the responsible agent reads type and positions, those sent despite the warning first, never a character
//     of the message, classifies each once (a second review is a 409), the last one closes the AL9 of the message; an agent
//     who does not see the thread gets the 404; the detection of an agent's message is an administrator's alone (RG49);
//   - event alerts: listed by recipient (AL9, AL75), closed with a typed reason (`other` needs a comment), never AL9 nor
//     AL11 by the generic closure; the answers carry no message content, the register no body.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the doors wrote
// when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Member } from "./campaign-routes-kit.ts";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { letterName, localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/me/conversations";
const BO_BASE = "/v1/bo/conversations";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4H-07).";
const NUMBER = "06 12 34 56 78";

type Channel = "common" | "advertiser_private" | "creator_private";
type Thread = {
  brand: Member;
  creator: Member;
  introduction: string;
  conversation: string;
};
type Issue = { path: string; issue: string };
type ReportItem = {
  id: string;
  conversationId: string;
  messageId: string | null;
  reporterSide: string | null;
  reasonCode: string;
  comment: string | null;
  status: string;
  slaDueAt: string;
  overdue: boolean;
  claim: {
    holder: { accountId: string; displayName: string | null } | null;
    heldByCaller: boolean;
  };
  outcomeCode: string | null;
};
type DetectionItem = {
  id: string;
  type: string;
  matchStart: number;
  matchEnd: number;
  warnedBeforeSend: boolean;
  sentDespiteWarning: boolean;
  review: { outcome: string } | null;
};
type AlertItem = {
  id: string;
  alertCode: string;
  subjectType: string;
  subjectId: string;
  closedByDecisionOnly: boolean;
  conversationId: string | null;
  introductionReference: string | null;
  messageChannel: string | null;
};

let kit: ReviewKit;
let owner: Internal;
let colleague: Internal;
let outsider: Internal;
let admin: Internal;
let secondAdmin: Internal;
let terms: string;
const introductions: string[] = [];
const internals: string[] = [];
const messageIds: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.87.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

function call(
  member: Member,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
): Promise<LightMyRequestResponse> {
  return sendAsMember(kit.server, member, method, url, body, freshAddress());
}

function bo(
  who: Internal,
  method: "GET" | "POST",
  url: string,
  body?: object,
): Promise<LightMyRequestResponse> {
  return kit.bo(method, url, who.session, body);
}

const issues = (response: LightMyRequestResponse): Issue[] =>
  kit.fx.issuesOf(response);

function words(): string {
  return `Merci ${letterName(randomUUID().slice(0, 10))}`;
}

async function newThread(): Promise<Thread> {
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2107-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${owner.accountId}::uuid, now())
      returning id::text`;
    if (row === undefined) throw new Error("no introduction");
    introductions.push(row.id);
    await tx`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
      values (${row.id}, ${brand.accountId}, 'advertiser', 'brand_contact_request', ${PITCH},
              ${terms})`;
    return row.id;
  });
  const acceptance = await call(
    creator,
    "POST",
    `${INTRODUCTIONS}/${introduction}/acceptance`,
    { confirmed: true, termsVersionId: terms },
  );
  expect(acceptance.statusCode, acceptance.body).toBe(200);
  const [conversation] = await localSuperuser()<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${introduction}`;
  if (conversation === undefined)
    throw new Error("the reveal opened no thread");
  return { brand, creator, introduction, conversation: conversation.id };
}

/** An administrator takes part in the thread as the other agents do (an agent participant row). */
async function joinThread(who: Internal, thread: Thread): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into messaging.conversation_participants
        (conversation_id, account_id, participant_role, added_by_account_id)
      values (${thread.conversation}, ${who.accountId}, 'agent', ${owner.accountId})`;
  });
}

async function sentId(response: LightMyRequestResponse): Promise<string> {
  expect(response.statusCode, response.body).toBe(201);
  const { messageId } = response.json() as { messageId: string };
  messageIds.push(messageId);
  return messageId;
}

function memberSend(
  member: Member,
  thread: Thread,
  body: string,
  warningToken?: string,
  channel: Channel = "common",
): Promise<LightMyRequestResponse> {
  return call(member, "POST", `${BASE}/${thread.conversation}/messages`, {
    channel,
    body,
    idempotencyKey: randomUUID(),
    ...(warningToken === undefined ? {} : { warningToken }),
  });
}

/** A member message with a phone number, sent after the warning (the token proves it). */
async function sendDespiteWarning(
  member: Member,
  thread: Thread,
  body: string,
): Promise<string> {
  const warned = await memberSend(member, thread, body);
  expect(warned.statusCode, warned.body).toBe(409);
  const token = issues(warned).find((i) => i.path === "warningToken")?.issue;
  if (token === undefined) throw new Error("no warning token");
  return sentId(await memberSend(member, thread, body, token));
}

function agentSend(
  who: Internal,
  thread: Thread,
  body: string,
): Promise<LightMyRequestResponse> {
  return bo(who, "POST", `${BO_BASE}/${thread.conversation}/messages`, {
    channel: "common",
    body,
    idempotencyKey: randomUUID(),
  });
}

async function reportsOf(who: Internal, query = ""): Promise<ReportItem[]> {
  const response = await bo(who, "GET", `/v1/bo/reports${query}`);
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { items: ReportItem[] }).items;
}

async function alertsOf(who: Internal): Promise<AlertItem[]> {
  const response = await bo(who, "GET", "/v1/bo/event-alerts");
  expect(response.statusCode, response.body).toBe(200);
  return (response.json() as { items: AlertItem[] }).items;
}

async function detectionsOf(
  who: Internal,
  message: string,
): Promise<LightMyRequestResponse> {
  return bo(who, "GET", `/v1/bo/messages/${message}/detections`);
}

async function reportOf(
  reporter: Member,
  thread: Thread,
  payload: Record<string, unknown>,
): Promise<string> {
  const response = await call(
    reporter,
    "POST",
    `${BASE}/${thread.conversation}/reports`,
    payload,
  );
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { reportId: string }).reportId;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  owner = await kit.newInternal("agent", "Capucine");
  colleague = await kit.newInternal("agent", "Basile");
  outsider = await kit.newInternal("agent", "Eloi");
  admin = await kit.newInternal("admin", "Hortense");
  secondAdmin = await kit.newInternal("admin", "Prosper");
  internals.push(
    owner.accountId,
    colleague.accountId,
    outsider.accountId,
    admin.accountId,
    secondAdmin.accountId,
  );
  const [row] = await localSuperuser()<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  terms = row.id;
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    const ids = introductions;
    const rows = await tx<{ id: string }[]>`
      select id::text from messaging.conversations where introduction_id = any(${ids}::uuid[])`;
    const conversationIds = rows.map((row) => row.id);
    const messages = await tx<{ id: string }[]>`
      select id::text from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    const everyMessage = [...messages.map((row) => row.id), ...messageIds];
    const reports = await tx<{ id: string }[]>`
      select id::text from messaging.reports where conversation_id = any(${conversationIds}::uuid[])`;
    const blocks = await tx<{ id: string }[]>`
      select b.id::text from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
       where i.id = any(${ids}::uuid[])`;
    await tx`
      delete from backoffice.alert_instances
       where subject_id = any(${[...everyMessage, ...reports.map((row) => row.id), ...blocks.map((row) => row.id)]}::text[])`;
    await tx`delete from messaging.reports where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from matching.party_blocks where id = any(${blocks.map((row) => row.id)}::uuid[])`;
    await tx`delete from messaging.contact_detections where message_id = any(${everyMessage}::uuid[])`;
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.message_cap_refusals
       where account_id = any(${internals}::uuid[])
          or account_id in (select advertiser_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))
          or account_id in (select creator_account_id from matching.introductions
                             where id = any(${ids}::uuid[]))`;
    await tx`delete from messaging.messages where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_channel_activity
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from messaging.conversation_participants
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${conversationIds}::uuid[])`;
    await tx`
      delete from backoffice.ownership_assignments
       where introduction_id = any(${ids}::uuid[])
          or deal_id in (select id from billing.deals where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from billing.deals where introduction_id = any(${ids}::uuid[])`;
    const outbox = await tx<{ id: string }[]>`
      select outbox_event_id::text as id from matching.introduction_emails
       where introduction_id = any(${ids}::uuid[]) and outbox_event_id is not null`;
    await tx`delete from matching.introduction_emails where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from leads.outbox_events where id = any(${outbox.map((row) => row.id)}::bigint[])`;
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
  await kit?.close();
});

describe("L4H-R3 queue 10, the reports (12 RG79 to RG85; 15 file 10; modele §5, §8)", () => {
  it("lists a report with its side, its reason, its deadline and the counters of the queue, and claims it exclusively: a colleague reads it read-only and a decision without a live claim is the 409 `claim_not_held`", async () => {
    const t = await newThread();
    const said = await sentId(await memberSend(t.brand, t, words()));
    const comment = `Un propos déplacé ${letterName(randomUUID().slice(0, 8))}`;
    const reportId = await reportOf(t.creator, t, {
      messageId: said,
      reasonCode: "autre",
      comment,
    });

    const response = await bo(owner, "GET", "/v1/bo/reports");
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const list = response.json() as {
      counters: {
        pending: number;
        overdue: number;
        unclaimed: number;
        policy: { decisionMinutes: number; businessHours: boolean };
      };
      items: ReportItem[];
    };
    const item = list.items.find((entry) => entry.id === reportId);
    expect(item).toMatchObject({
      conversationId: t.conversation,
      messageId: said,
      reporterSide: "creator",
      reasonCode: "autre",
      comment,
      status: "open",
      overdue: false,
      outcomeCode: null,
      claim: { holder: null, heldByCaller: false },
    });
    expect(Date.parse(item?.slaDueAt ?? "")).toBeGreaterThan(Date.now());
    expect(list.counters.pending).toBeGreaterThanOrEqual(1);
    expect(list.counters.unclaimed).toBeGreaterThanOrEqual(1);
    expect(list.counters.policy).toMatchObject({
      decisionMinutes: 480,
      businessHours: true,
    });
    // the reporter's account, e-mail and phone are nowhere (D46)
    expect(response.body).not.toContain(t.creator.accountId);
    expect(response.body).not.toMatch(/@example\.test/);

    // a decision before any claim
    const early = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      {
        outcomeCode: "sans_suite",
      },
    );
    expect(early.statusCode, early.body).toBe(409);
    expect(issues(early)).toEqual([{ path: "claim", issue: "claim_not_held" }]);

    const opened = await bo(owner, "POST", `/v1/bo/reports/${reportId}/open`);
    expect(opened.statusCode, opened.body).toBe(200);
    const first = opened.json() as {
      outcome: string;
      holder: { accountId: string; displayName: string | null };
      report: ReportItem;
    };
    expect(first.outcome).toBe("claimed");
    expect(first.holder.accountId).toBe(owner.accountId);
    expect(first.report.status).toBe("in_review");
    expect(first.report.claim.heldByCaller).toBe(true);

    const readOnly = await bo(
      colleague,
      "POST",
      `/v1/bo/reports/${reportId}/open`,
    );
    expect(readOnly.statusCode, readOnly.body).toBe(200);
    const second = readOnly.json() as {
      outcome: string;
      holder: { accountId: string; displayName: string | null };
      report: ReportItem;
    };
    expect(second.outcome).toBe("read_only");
    expect(second.holder).toEqual({
      accountId: owner.accountId,
      displayName: "Capucine",
    });
    expect(second.report.claim.heldByCaller).toBe(false);

    const refused = await bo(
      colleague,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      { outcomeCode: "sans_suite" },
    );
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toEqual([
      { path: "claim", issue: "claim_not_held" },
    ]);
    const stranger = await bo(
      colleague,
      "POST",
      `/v1/bo/reports/${reportId}/release`,
    );
    expect(stranger.statusCode, stranger.body).toBe(409);

    // the holder gives it back, the colleague takes it
    const released = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/release`,
    );
    expect(released.json()).toEqual({ released: true });
    const taken = await bo(
      colleague,
      "POST",
      `/v1/bo/reports/${reportId}/open`,
    );
    expect((taken.json() as { outcome: string }).outcome).toBe("claimed");
  });

  it("decides once with a typed outcome: the reporter reads `handled` and never the measure, the AL11 closes, a second decision is the 409 `already_decided`", async () => {
    const t = await newThread();
    const reportId = await reportOf(t.creator, t, {
      reasonCode: "contenu_deplace_ou_agressif",
    });
    expect(
      (await alertsOf(owner)).some(
        (alert) => alert.alertCode === "AL11" && alert.subjectId === reportId,
      ),
    ).toBe(true);
    await bo(owner, "POST", `/v1/bo/reports/${reportId}/open`);

    const decided = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      { outcomeCode: "avertissement" },
    );
    expect(decided.statusCode, decided.body).toBe(200);
    expect(decided.json()).toMatchObject({
      reportId,
      outcomeCode: "avertissement",
      partyBlockId: null,
    });
    const again = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      { outcomeCode: "sans_suite" },
    );
    expect(again.statusCode, again.body).toBe(409);
    expect(issues(again)).toEqual([
      { path: "entry", issue: "already_decided" },
    ]);
    const reopened = await bo(owner, "POST", `/v1/bo/reports/${reportId}/open`);
    expect((reopened.json() as { outcome: string }).outcome).toBe("closed");

    // the pending list no longer carries it; the decided list does, with its outcome
    expect((await reportsOf(owner)).some((r) => r.id === reportId)).toBe(false);
    const decidedList = await reportsOf(owner, "?decided=true");
    expect(decidedList.find((r) => r.id === reportId)).toMatchObject({
      status: "decided",
      outcomeCode: "avertissement",
    });
    // AL11 closed by its decision
    expect(
      (await alertsOf(owner)).some((alert) => alert.subjectId === reportId),
    ).toBe(false);
    const closure = await localSuperuser()<{ closure_reason_code: string }[]>`
      select closure_reason_code from backoffice.alert_instances
       where alert_code = 'AL11' and subject_id = ${reportId}`;
    expect(closure[0]?.closure_reason_code).toBe("traitee");

    // the reporter reads `handled`, never the measure (RG84)
    const own = await call(t.creator, "GET", "/v1/me/reports");
    expect(own.statusCode, own.body).toBe(200);
    expect(own.body).toContain("handled");
    expect(own.body).not.toMatch(/avertissement|outcome|sans_suite/i);
    const register = await kit.register(reportId, "report.decided");
    expect(register).toHaveLength(1);
    expect(register[0]?.payload).toEqual({ outcome_code: "avertissement" });
  });

  it("poses an INFLUXX block with `blocage_impose` in the same step; a reason of a party's side is refused 400 on `blockReasonCode` and keeps the claim", async () => {
    const t = await newThread();
    const reportId = await reportOf(t.creator, t, {
      reasonCode: "tentative_de_sortie_de_plateforme",
    });
    await bo(owner, "POST", `/v1/bo/reports/${reportId}/open`);

    const wrong = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      {
        outcomeCode: "blocage_impose",
        blockReasonCode: "not_interested",
      },
    );
    expect(wrong.statusCode, wrong.body).toBe(400);
    expect(issues(wrong)).toEqual([
      { path: "blockReasonCode", issue: "invalid_reason" },
    ]);
    const other = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      {
        outcomeCode: "blocage_impose",
        blockReasonCode: "other",
      },
    );
    expect(other.statusCode, other.body).toBe(400);
    expect(issues(other)).toEqual([
      { path: "blockComment", issue: "comment_required" },
    ]);

    const decided = await bo(
      owner,
      "POST",
      `/v1/bo/reports/${reportId}/decision`,
      {
        outcomeCode: "blocage_impose",
        blockReasonCode: "policy_breach",
      },
    );
    expect(decided.statusCode, decided.body).toBe(200);
    const { partyBlockId } = decided.json() as { partyBlockId: string | null };
    expect(partyBlockId).not.toBeNull();
    const [block] = await localSuperuser()<
      {
        blocked_by_side: string;
        reason_code: string;
        lifted_at: string | null;
      }[]
    >`
      select blocked_by_side, reason_code, lifted_at::text
        from matching.party_blocks where id = ${partyBlockId}::uuid`;
    expect(block).toEqual({
      blocked_by_side: "influx",
      reason_code: "policy_breach",
      lifted_at: null,
    });
    const refused = await memberSend(t.creator, t, words());
    expect(refused.statusCode, refused.body).toBe(409);
    expect(issues(refused)).toEqual([{ path: "id", issue: "pair_blocked" }]);
  });

  it("C(27): a report on an agent's message is neither listed, opened, released nor decided by an agent, nor by the administrator who wrote it; another administrator instructs it and its AL11 reaches the administrators but its author", async () => {
    const t = await newThread();
    await joinThread(admin, t);
    const byAdmin = await sentId(
      await agentSend(admin, t, `${words()}, retour sur le brief`),
    );
    const byAgent = await sentId(
      await agentSend(owner, t, `${words()}, un point sur le calendrier`),
    );
    const onAdmin = await reportOf(t.creator, t, {
      messageId: byAdmin,
      reasonCode: "contenu_deplace_ou_agressif",
    });
    const onAgent = await reportOf(t.brand, t, {
      messageId: byAgent,
      reasonCode: "contenu_deplace_ou_agressif",
    });

    const seenBy = async (who: Internal) =>
      (await reportsOf(who)).map((report) => report.id);
    for (const who of [owner, colleague, outsider]) {
      const ids = await seenBy(who);
      expect(ids, who.name).not.toContain(onAdmin);
      expect(ids, who.name).not.toContain(onAgent);
    }
    // the administrator who wrote one does not see it, but sees the other
    const adminIds = await seenBy(admin);
    expect(adminIds).not.toContain(onAdmin);
    expect(adminIds).toContain(onAgent);
    // another administrator sees both
    const otherIds = await seenBy(secondAdmin);
    expect(otherIds).toContain(onAdmin);
    expect(otherIds).toContain(onAgent);

    // the same 404 as an address that does not exist, on every route, body included
    const unknown = randomUUID();
    const gestures: [string, object | undefined][] = [
      ["open", undefined],
      ["release", undefined],
      ["decision", { outcomeCode: "sans_suite" }],
    ];
    for (const [gesture, body] of gestures) {
      const absent = await bo(
        owner,
        "POST",
        `/v1/bo/reports/${unknown}/${gesture}`,
        body,
      );
      expect(absent.statusCode).toBe(404);
      for (const [who, id] of [
        [owner, onAgent],
        [colleague, onAdmin],
        [admin, onAdmin],
      ] as const) {
        const got = await bo(
          who,
          "POST",
          `/v1/bo/reports/${id}/${gesture}`,
          body,
        );
        expect(got.statusCode, `${who.name} ${gesture}`).toBe(404);
        expect(got.json()).toEqual({
          error: {
            ...(absent.json() as { error: Record<string, unknown> }).error,
            requestId: (got.json() as { error: { requestId: string } }).error
              .requestId,
          },
        });
      }
    }

    // AL11: the administrators receive it but the author; an agent never
    const alertOn = (items: AlertItem[], id: string) =>
      items.some(
        (alert) => alert.alertCode === "AL11" && alert.subjectId === id,
      );
    expect(alertOn(await alertsOf(owner), onAdmin)).toBe(false);
    expect(alertOn(await alertsOf(owner), onAgent)).toBe(false);
    expect(alertOn(await alertsOf(admin), onAdmin)).toBe(false);
    expect(alertOn(await alertsOf(secondAdmin), onAdmin)).toBe(true);

    // the other administrator instructs it
    const opened = await bo(
      secondAdmin,
      "POST",
      `/v1/bo/reports/${onAdmin}/open`,
    );
    expect((opened.json() as { outcome: string }).outcome).toBe("claimed");
    const decided = await bo(
      secondAdmin,
      "POST",
      `/v1/bo/reports/${onAdmin}/decision`,
      { outcomeCode: "avertissement" },
    );
    expect(decided.statusCode, decided.body).toBe(200);
  });
});

describe("L4H-R3 the detections to classify (12 RG47 to RG50; 03 C(26); modele §3, §8)", () => {
  it("reads type and positions only, those sent despite the warning first; classifies each once; the last closes the AL9; an agent outside the thread gets the 404", async () => {
    const t = await newThread();
    const body = `${words()}, appelle-moi au ${NUMBER} ou écris à ${letterName(randomUUID().slice(0, 8))}@example.test`;
    const message = await sendDespiteWarning(t.creator, t, body);
    expect(
      (await alertsOf(owner)).some(
        (alert) => alert.alertCode === "AL9" && alert.subjectId === message,
      ),
    ).toBe(true);

    const read = await detectionsOf(owner, message);
    expect(read.statusCode, read.body).toBe(200);
    expect(read.headers["cache-control"]).toBe("no-store");
    const { detections } = read.json() as { detections: DetectionItem[] };
    expect(detections.map((d) => d.type)).toEqual(["phone", "email"]);
    const phone = detections[0];
    expect(phone).toMatchObject({
      matchStart: body.indexOf(NUMBER),
      matchEnd: body.indexOf(NUMBER) + NUMBER.length,
      warnedBeforeSend: true,
      sentDespiteWarning: true,
      review: null,
    });
    // never a character of the message (C(26))
    expect(read.body).not.toContain(NUMBER);
    expect(read.body).not.toContain("@example.test");
    expect(read.body).not.toContain("appelle-moi");

    // the thread is not the outsider's: the 404 of an unknown message
    const absent = await detectionsOf(outsider, randomUUID());
    const hidden = await detectionsOf(outsider, message);
    expect(hidden.statusCode).toBe(404);
    expect({
      ...(hidden.json() as { error: Record<string, unknown> }).error,
      requestId: undefined,
    }).toEqual({
      ...(absent.json() as { error: Record<string, unknown> }).error,
      requestId: undefined,
    });
    const unreadable = await bo(
      outsider,
      "POST",
      `/v1/bo/detections/${phone?.id}/review`,
      { outcome: "legitimate" },
    );
    expect(unreadable.statusCode).toBe(404);

    // the first classification leaves the AL9 open, the last one closes it
    const first = await bo(
      owner,
      "POST",
      `/v1/bo/detections/${phone?.id}/review`,
      {
        outcome: "circumvention_suspected",
      },
    );
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json()).toMatchObject({
      detectionId: phone?.id,
      outcome: "circumvention_suspected",
      alertClosedReason: null,
    });
    expect(
      (await alertsOf(owner)).some((alert) => alert.subjectId === message),
    ).toBe(true);
    const twice = await bo(
      owner,
      "POST",
      `/v1/bo/detections/${phone?.id}/review`,
      {
        outcome: "legitimate",
      },
    );
    expect(twice.statusCode, twice.body).toBe(409);
    expect(issues(twice)).toEqual([{ path: "id", issue: "already_reviewed" }]);
    const last = await bo(
      owner,
      "POST",
      `/v1/bo/detections/${detections[1]?.id}/review`,
      { outcome: "false_positive" },
    );
    expect(last.json()).toMatchObject({ alertClosedReason: "traitee" });
    expect(
      (await alertsOf(owner)).some((alert) => alert.subjectId === message),
    ).toBe(false);
    const after = (
      (await detectionsOf(owner, message)).json() as {
        detections: DetectionItem[];
      }
    ).detections;
    expect(after.map((d) => d.review?.outcome)).toEqual([
      "circumvention_suspected",
      "false_positive",
    ]);

    // the register names types and outcomes, never the text
    const register = await kit.register(
      phone?.id ?? "",
      "contact_detection.reviewed",
    );
    expect(JSON.stringify(register)).not.toContain(NUMBER);
    expect(register[0]?.payload).toMatchObject({
      detection_type: "phone",
      review_outcome: "circumvention_suspected",
    });

    // the people in the thread learn nothing (RG50)
    for (const member of [t.brand, t.creator]) {
      const seen = await call(
        member,
        "GET",
        `${BASE}/${t.conversation}/messages?channel=common`,
      );
      expect(seen.statusCode, seen.body).toBe(200);
      expect(seen.body).not.toMatch(
        /detect|warn|despite|review|circumvention/i,
      );
    }
  });

  it("closes the AL9 `faux_positif` when every detection is one", async () => {
    const t = await newThread();
    const message = await sendDespiteWarning(
      t.brand,
      t,
      `${words()}, mon numéro ${NUMBER}`,
    );
    const [detection] = (
      (await detectionsOf(owner, message)).json() as {
        detections: DetectionItem[];
      }
    ).detections;
    const review = await bo(
      owner,
      "POST",
      `/v1/bo/detections/${detection?.id}/review`,
      { outcome: "false_positive" },
    );
    expect(review.json()).toMatchObject({ alertClosedReason: "faux_positif" });
  });

  it("RG49: the detection of an agent's message is an administrator's alone, and its AL9 reaches the administrators", async () => {
    const t = await newThread();
    const message = await sentId(
      await agentSend(owner, t, `${words()}, appelez-moi au ${NUMBER}`),
    );
    for (const who of [owner, colleague, outsider]) {
      const refused = await detectionsOf(who, message);
      expect(refused.statusCode, who.name).toBe(404);
    }
    const read = await detectionsOf(admin, message);
    expect(read.statusCode, read.body).toBe(200);
    const { detections } = read.json() as { detections: DetectionItem[] };
    expect(detections).toHaveLength(1);
    expect(detections[0]).toMatchObject({
      type: "phone",
      warnedBeforeSend: false,
      sentDespiteWarning: false,
    });
    const alerts = (items: AlertItem[]) =>
      items.some(
        (alert) => alert.alertCode === "AL9" && alert.subjectId === message,
      );
    expect(alerts(await alertsOf(admin))).toBe(true);
    expect(alerts(await alertsOf(owner))).toBe(false);
    const review = await bo(
      secondAdmin,
      "POST",
      `/v1/bo/detections/${detections[0]?.id}/review`,
      { outcome: "legitimate" },
    );
    expect(review.statusCode, review.body).toBe(200);
    const byAgent = await bo(
      owner,
      "POST",
      `/v1/bo/detections/${detections[0]?.id}/review`,
      { outcome: "legitimate" },
    );
    expect(byAgent.statusCode).toBe(404);
  });
});

describe("L4H-R3 the event alerts (15 RG64, RG69, RG70; modele §4, §8)", () => {
  it("lists the alerts by recipient, closes AL75 with a typed reason once, refuses the generic closure of AL9 and AL11, and carries no message content", async () => {
    const t = await newThread();
    const words1 = words();
    const message = await sendDespiteWarning(
      t.creator,
      t,
      `${words1}, mon numéro ${NUMBER}`,
    );
    const reportId = await reportOf(t.brand, t, {
      reasonCode: "contenu_deplace_ou_agressif",
    });
    const blocked = await call(
      t.creator,
      "POST",
      `${BASE}/${t.conversation}/block`,
      {
        reasonCode: "inappropriate_behaviour",
      },
    );
    expect(blocked.statusCode, blocked.body).toBe(201);

    const list = await bo(owner, "GET", "/v1/bo/event-alerts");
    expect(list.statusCode, list.body).toBe(200);
    expect(list.headers["cache-control"]).toBe("no-store");
    const items = (list.json() as { items: AlertItem[] }).items;
    const al9 = items.find(
      (a) => a.alertCode === "AL9" && a.subjectId === message,
    );
    const al11 = items.find(
      (a) => a.alertCode === "AL11" && a.subjectId === reportId,
    );
    const al75 = items.find(
      (a) => a.alertCode === "AL75" && a.subjectType === "party_block",
    );
    expect(al9).toMatchObject({
      subjectType: "message",
      closedByDecisionOnly: true,
    });
    expect(al11).toMatchObject({
      subjectType: "report",
      closedByDecisionOnly: true,
    });
    expect(al75?.closedByDecisionOnly).toBe(false);
    expect(list.body).not.toContain(words1);
    expect(list.body).not.toContain(NUMBER);

    // an agent outside the thread receives neither the detection alert nor the block alert, but the report is the queue's
    const theirs = await alertsOf(outsider);
    expect(theirs.some((a) => a.subjectId === message)).toBe(false);
    // a report on a member's message is the queue's, instructed by any agent (C(27))
    expect(theirs.some((a) => a.subjectId === reportId)).toBe(true);
    expect(theirs.some((a) => a.id === al75?.id)).toBe(false);
    const hiddenClose = await bo(
      outsider,
      "POST",
      `/v1/bo/event-alerts/${al75?.id}/close`,
      { reasonCode: "traitee" },
    );
    expect(hiddenClose.statusCode).toBe(404);

    // AL9 and AL11 close by their decision alone
    for (const alert of [al9, al11]) {
      const refused = await bo(
        owner,
        "POST",
        `/v1/bo/event-alerts/${alert?.id}/close`,
        {
          reasonCode: "traitee",
        },
      );
      expect(refused.statusCode, refused.body).toBe(409);
      expect(issues(refused)).toEqual([
        { path: "id", issue: "alert_closed_by_decision" },
      ]);
    }

    // `other` needs a comment; the comment is bounded by the base
    const bare = await bo(
      owner,
      "POST",
      `/v1/bo/event-alerts/${al75?.id}/close`,
      {
        reasonCode: "other",
      },
    );
    expect(bare.statusCode, bare.body).toBe(400);
    expect(issues(bare)).toEqual([
      { path: "comment", issue: "comment_required" },
    ]);
    const closed = await bo(
      owner,
      "POST",
      `/v1/bo/event-alerts/${al75?.id}/close`,
      {
        reasonCode: "traitee",
      },
    );
    expect(closed.statusCode, closed.body).toBe(200);
    expect(closed.json()).toMatchObject({
      alertId: al75?.id,
      reasonCode: "traitee",
    });
    const again = await bo(
      owner,
      "POST",
      `/v1/bo/event-alerts/${al75?.id}/close`,
      {
        reasonCode: "doublon",
      },
    );
    expect(again.statusCode, again.body).toBe(409);
    expect(issues(again)).toEqual([{ path: "id", issue: "already_closed" }]);
    // a closed alert leaves the list, and the register keeps the code without a comment
    expect((await alertsOf(owner)).some((a) => a.id === al75?.id)).toBe(false);
    const register = await kit.register(al75?.id ?? "", "alert.closed");
    expect(register[0]?.payload).toMatchObject({
      alert_code: "AL75",
      closure_reason_code: "traitee",
      has_comment: false,
    });

    // the unknown alert is the 404 of an address that does not exist
    const unknown = await bo(
      owner,
      "POST",
      `/v1/bo/event-alerts/${randomUUID()}/close`,
      {
        reasonCode: "traitee",
      },
    );
    expect(unknown.statusCode).toBe(404);
  });

  it("closes an alert with `other` and a comment, which the register never keeps", async () => {
    const t = await newThread();
    const blocked = await call(
      t.brand,
      "POST",
      `${BASE}/${t.conversation}/block`,
      {
        reasonCode: "inappropriate_behaviour",
      },
    );
    expect(blocked.statusCode, blocked.body).toBe(201);
    const al75 = (await alertsOf(admin)).find(
      (a) => a.alertCode === "AL75" && a.subjectType === "party_block",
    );
    expect(al75).toBeDefined();
    const comment = `Traité par téléphone ${letterName(randomUUID().slice(0, 8))}`;
    const closed = await bo(
      admin,
      "POST",
      `/v1/bo/event-alerts/${al75?.id}/close`,
      {
        reasonCode: "other",
        comment,
      },
    );
    expect(closed.statusCode, closed.body).toBe(200);
    const register = await kit.register(al75?.id ?? "", "alert.closed");
    expect(JSON.stringify(register)).not.toContain(comment);
    expect(register[0]?.payload).toMatchObject({
      closure_reason_code: "other",
      has_comment: true,
    });
  });

  it("names the thread each alert concerns by identifiers alone (fix-1): AL9 its thread and the channel of an aside's message, AL11 the reported thread, AL75 the thread of the owner's introduction in common; an agent outside the thread receives none of them", async () => {
    const t = await newThread();
    const words1 = words();
    const body = `${words1}, mon numéro ${NUMBER}`;
    const warned = await memberSend(
      t.brand,
      t,
      body,
      undefined,
      "advertiser_private",
    );
    expect(warned.statusCode, warned.body).toBe(409);
    const token = issues(warned).find((i) => i.path === "warningToken")?.issue;
    const message = await sentId(
      await memberSend(t.brand, t, body, token, "advertiser_private"),
    );
    const reportId = await reportOf(t.creator, t, {
      reasonCode: "contenu_deplace_ou_agressif",
    });
    const blocked = await call(
      t.creator,
      "POST",
      `${BASE}/${t.conversation}/block`,
      { reasonCode: "inappropriate_behaviour" },
    );
    expect(blocked.statusCode, blocked.body).toBe(201);
    const [introduction] = await localSuperuser()<{ reference: string }[]>`
      select reference from matching.introductions where id = ${t.introduction}`;

    const list = await bo(owner, "GET", "/v1/bo/event-alerts");
    expect(list.statusCode, list.body).toBe(200);
    expect(list.body).not.toContain(words1);
    expect(list.body).not.toContain(NUMBER);
    const items = (list.json() as { items: AlertItem[] }).items;
    const thread = {
      conversationId: t.conversation,
      introductionReference: introduction?.reference,
    };
    expect(
      items.find((a) => a.alertCode === "AL9" && a.subjectId === message),
    ).toMatchObject({ ...thread, messageChannel: "advertiser_private" });
    expect(
      items.find((a) => a.alertCode === "AL11" && a.subjectId === reportId),
    ).toMatchObject({ ...thread, messageChannel: null });
    expect(
      items.filter(
        (a) => a.alertCode === "AL75" && a.conversationId === t.conversation,
      ),
    ).toMatchObject([{ ...thread, messageChannel: "common" }]);

    const theirs = await alertsOf(outsider);
    expect(theirs.some((a) => a.subjectId === message)).toBe(false);
    expect(
      theirs.some(
        (a) => a.alertCode === "AL75" && a.conversationId === t.conversation,
      ),
    ).toBe(false);
  });
});
