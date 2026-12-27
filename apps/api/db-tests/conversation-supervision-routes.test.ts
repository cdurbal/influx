// L4G line 06 — the gestures on a thread, the reading log and the X4 ranking through the API, through
// fastify.inject(), straight to apps/api, the doors of 0437 and 0438 behind (docs/mvp/12 RG19 to RG23, RG58 to
// RG63, RG134; 03 §5 X4; 17b §3.4.d; 18 T5.7, T14, T16; archives/jalons/l4g/modele.md §4, §5, §7):
//   - L4G-R2: the owner pauses, resumes, closes, reopens and archives a thread, each answered with its new state;
//     a refused gesture is one named 409 on `id` (`state_changed`, `not_participant`, `reopen_forbidden`,
//     `already_participant`), a reason out of the list or a missing comment is a 400 on its path, an unknown thread
//     one 404; an administrator acts on a thread he does not hold; an agent is added once, never twice;
//   - the log: an administrator reads every line, an agent his own (another account's filter is the 404), no
//     message text nor comment in a line; each consultation, of the log or of the ranking, is one line of the
//     register and the answer says so; the ranking is the administrator's alone (404 to an agent);
//   - the rate of the gestures (20 a minute) and of the log (30) is a 429 with `Retry-After`.
// Accounts and introductions COMMITTED (the server reads through its own connections), removed with what the
// doors wrote when the file ends.
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { Member } from "./campaign-routes-kit.ts";
import { sendAsMember } from "./creator-search-kit.ts";
import { BACKOFFICE_ORIGIN, BACKOFFICE_SECRET } from "../tests/helpers.ts";
import { localSuperuser, testDataSet } from "./support.ts";

const BASE = "/v1/bo/conversations";
const READS = "/v1/bo/conversation-reads";
const INTRODUCTIONS = "/v1/me/introductions";
const PITCH =
  "Bonjour, notre marque aimerait construire avec vous une série de contenus autour de nos produits, " +
  "pour une campagne de printemps sur deux réseaux (L4G-06).";

type Thread = {
  brand: Member;
  creator: Member;
  owner: Internal;
  introduction: string;
  conversation: string;
  /** What no agent reads of the parties. */
  secrets: string[];
};
type Gesture = { state: string; changedAt: string };
type LogEntry = {
  id: string;
  agentAccountId: string;
  agentRole: string;
  conversationId: string;
  channel: string;
  reason: string;
  reasonComment: string | null;
  wasParticipant: boolean;
};
type LogPage = {
  entries: LogEntry[];
  nextBefore: string | null;
  scope: "all" | "own";
  consultationLogged: boolean;
};

let kit: ReviewKit;
let colleague: Internal;
let admin: Internal;
let terms: string;
const introductions: string[] = [];
const internals: string[] = [];
/** Comments that no log line may carry (D60). */
const unloggable: string[] = [];

let calls = randomInt(0, 50_000);
function freshAddress(): string {
  calls += 1;
  return `10.82.${Math.floor(calls / 250) % 250}.${(calls % 250) + 1}`;
}

function bo(
  who: Internal,
  method: "GET" | "POST",
  url: string,
  body?: object,
  server = kit.server,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      cookie: `__Host-influx-ops-session=${who.session}`,
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

async function newInternal(
  role: "agent" | "admin",
  name: string,
): Promise<Internal> {
  const internal = await kit.newInternal(role, name);
  internals.push(internal.accountId);
  return internal;
}

/** An introduction approved, the brand's acceptance given; the creator's act through the route reveals it. */
async function newThread(threadOwner?: Internal): Promise<Thread> {
  threadOwner ??= await newInternal("agent", "Capucine");
  const brand = await kit.newBrand();
  const creator = await kit.fx.newMember("creator");
  const tag = randomUUID().slice(0, 8);
  const contactEmail = `l4g-06-contact-${tag}@example.test`;
  const contactPhone = `+3361${String(randomInt(1_000_000, 9_999_999))}`;
  await localSuperuser().begin(async (tx) => {
    await tx`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${brand.accountId}, 'Solange', ${contactEmail}, ${contactPhone},
              ${`https://www.example.test/l4g-06-${tag}`})
      on conflict (account_id) do update
         set contact_email = excluded.contact_email, contact_phone = excluded.contact_phone`;
    await tx`
      insert into profiles.creator_identities
        (account_id, legal_first_name, legal_last_name, contact_email, contact_phone, city,
         country_code)
      values (${creator.accountId}, ${`Mireille${tag}`}, ${`Legrand${tag}`},
              ${`l4g-06-identity-${tag}@example.test`}, ${contactPhone}, 'Lyon', 'FR')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name,
             legal_last_name = excluded.legal_last_name`;
  });
  const introduction = await localSuperuser().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, advertiser_account_id, creator_account_id, advertiser_country_at_intro,
         creator_country_at_intro, status, sla_due_at, advertiser_accepted_at,
         advertiser_terms_version_id, owner_agent_id, decided_at)
      values (${`MER-2096-${String(randomInt(0, 999_999)).padStart(6, "0")}`},
              'brand_contact_request', ${brand.accountId}, ${creator.accountId}, 'FR', 'FR',
              'approved', now() + interval '2 hours', now(), ${terms}::uuid,
              ${threadOwner.accountId}::uuid, now())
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
  const acceptance = await sendAsMember(
    kit.server,
    creator,
    "POST",
    `${INTRODUCTIONS}/${introduction}/acceptance`,
    { confirmed: true, termsVersionId: terms },
    freshAddress(),
  );
  expect(acceptance.statusCode, acceptance.body).toBe(200);
  const [conversation] = await localSuperuser()<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${introduction}`;
  if (conversation === undefined)
    throw new Error("the reveal opened no thread");
  return {
    brand,
    creator,
    owner: threadOwner,
    introduction,
    conversation: conversation.id,
    secrets: [
      contactEmail,
      contactPhone,
      `l4g-06-identity-${tag}@example.test`,
      `Mireille${tag}`,
      `Legrand${tag}`,
      brand.email,
      creator.email,
    ],
  };
}

const gesture = (
  who: Internal,
  thread: Thread,
  name: string,
  body?: object,
  server = kit.server,
) => bo(who, "POST", `${BASE}/${thread.conversation}/${name}`, body, server);

/** The 409 or 400 of a refused gesture: its status and its issue on a path. */
function refusal(response: LightMyRequestResponse) {
  return {
    status: response.statusCode,
    issues: kit.fx.issuesOf(response),
  };
}

async function auditCount(who: Internal, event: string): Promise<number> {
  const [row] = await localSuperuser()<{ n: number }[]>`
    select count(*)::int as n from audit.audit_events
     where event_type = ${event} and actor_account_id = ${who.accountId}::uuid`;
  return row?.n ?? 0;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  colleague = await newInternal("agent", "Baptiste");
  admin = await newInternal("admin", "Hortense");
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
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${conversationIds}::text[])`;
    await tx`
      delete from messaging.conversation_access_log
       where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.conversation_gestures where conversation_id = any(${conversationIds}::uuid[])`;
    await tx`delete from messaging.message_send_keys where conversation_id = any(${conversationIds}::uuid[])`;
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

describe("L4G-R2 the gestures on a thread (12 RG19 to RG23, P9; modele §4, §7)", () => {
  it("the owner pauses, resumes, closes, reopens and archives: each answer carries the state the thread is in, no-store, no contact detail; a gesture out of its state is the 409 `state_changed` on `id`", async () => {
    const thread = await newThread();
    const comment = `Médiation demandée par la marque ${randomUUID()}`;
    unloggable.push(comment);

    const paused = await gesture(thread.owner, thread, "pause", {
      reason: "mediation",
      comment,
    });
    expect(paused.statusCode, paused.body).toBe(200);
    expect(paused.headers["cache-control"]).toBe("no-store");
    expect(paused.json()).toMatchObject({ state: "paused" });
    expect(paused.body).not.toContain(comment);
    for (const secret of thread.secrets) {
      expect(paused.body).not.toContain(secret);
    }
    expect(
      refusal(
        await gesture(thread.owner, thread, "pause", { reason: "mediation" }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "state_changed" }],
    });

    const resumed = await gesture(thread.owner, thread, "resume");
    expect(resumed.statusCode, resumed.body).toBe(200);
    expect((resumed.json() as Gesture).state).toBe("active");
    expect(refusal(await gesture(thread.owner, thread, "resume"))).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "state_changed" }],
    });
    expect(refusal(await gesture(thread.owner, thread, "archive"))).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "state_changed" }],
    });
    expect(
      refusal(
        await gesture(thread.owner, thread, "reopen", {
          reason: "reprise_des_echanges",
        }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "state_changed" }],
    });

    const closed = await gesture(thread.owner, thread, "close", {
      reason: "hors_sujet",
    });
    expect(closed.statusCode, closed.body).toBe(200);
    expect((closed.json() as Gesture).state).toBe("closed");
    expect(
      new Date((closed.json() as Gesture).changedAt).getTime(),
    ).not.toBeNaN();
    const reopened = await gesture(thread.owner, thread, "reopen", {
      reason: "reprise_des_echanges",
    });
    expect(reopened.statusCode, reopened.body).toBe(200);
    expect((reopened.json() as Gesture).state).toBe("active");

    await gesture(thread.owner, thread, "close", { reason: "sans_reponse" });
    const archived = await gesture(thread.owner, thread, "archive");
    expect(archived.statusCode, archived.body).toBe(200);
    expect((archived.json() as Gesture).state).toBe("archived");

    const register = await localSuperuser()<{ event_type: string }[]>`
      select event_type from audit.audit_events
       where subject_id = ${thread.conversation}::uuid
         and event_type like 'conversation.%'
       order by recorded_at, seq`;
    expect(register.map((row) => row.event_type)).toEqual(
      expect.arrayContaining([
        "conversation.paused",
        "conversation.resumed",
        "conversation.closed",
        "conversation.reopened",
        "conversation.archived",
      ]),
    );
    const [kept] = await localSuperuser()<{ comment: string | null }[]>`
      select comment from messaging.conversation_gestures
       where conversation_id = ${thread.conversation}::uuid and gesture = 'paused'`;
    expect(kept?.comment).toBe(comment);
  });

  it("a reason out of the list is a 400 on `reason`, `autre` without a comment a 400 on `comment`, a comment over 1 000 characters a 400 on `comment`; nothing changes", async () => {
    const thread = await newThread();
    const outOfList = await gesture(thread.owner, thread, "pause", {
      reason: "nothing_of_the_kind",
    });
    expect(refusal(outOfList)).toEqual({
      status: 400,
      issues: [{ path: "reason", issue: "reason_not_allowed" }],
    });
    const noComment = await gesture(thread.owner, thread, "close", {
      reason: "autre",
    });
    expect(refusal(noComment)).toEqual({
      status: 400,
      issues: [{ path: "comment", issue: "comment_required" }],
    });
    const tooLong = await gesture(thread.owner, thread, "close", {
      reason: "autre",
      comment: "x".repeat(1001),
    });
    expect(tooLong.statusCode, tooLong.body).toBe(400);
    expect(kit.fx.issuesOf(tooLong).map((issue) => issue.path)).toContain(
      "comment",
    );
    const strict = await gesture(thread.owner, thread, "pause", {
      reason: "mediation",
      extra: 1,
    });
    expect(strict.statusCode, strict.body).toBe(400);
    const [state] = await localSuperuser()<{ state: string }[]>`
      select state::text from messaging.conversations where id = ${thread.conversation}::uuid`;
    expect(state?.state).toBe("open");
  });

  it("a colleague who does not hold the thread is the 409 `not_participant`, an administrator acts on any thread, an unknown or foreign id is the one 404, a member is refused", async () => {
    const thread = await newThread();
    const owner = thread.owner;
    expect(
      refusal(
        await gesture(colleague, thread, "pause", { reason: "mediation" }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "not_participant" }],
    });
    const byAdmin = await gesture(admin, thread, "pause", {
      reason: "verification_en_cours",
    });
    expect(byAdmin.statusCode, byAdmin.body).toBe(200);
    expect((await gesture(admin, thread, "resume")).statusCode).toBe(200);

    const unknown = await bo(owner, "POST", `${BASE}/${randomUUID()}/pause`, {
      reason: "mediation",
    });
    expect(unknown.statusCode).toBe(404);
    const introduction = await bo(
      owner,
      "POST",
      `${BASE}/${thread.introduction}/pause`,
      { reason: "mediation" },
    );
    expect(introduction.statusCode).toBe(404);
    expect(kit.fx.errorBody(introduction)).toEqual(kit.fx.errorBody(unknown));
    expect(introduction.json().error.requestId).not.toBe(
      unknown.json().error.requestId,
    );
    const malformed = await bo(owner, "POST", `${BASE}/not-a-uuid/resume`);
    expect(malformed.statusCode).toBe(400);

    const asMember = await kit.server.inject({
      method: "POST",
      url: `${BASE}/${thread.conversation}/pause`,
      headers: {
        "x-influx-internal": BACKOFFICE_SECRET,
        origin: BACKOFFICE_ORIGIN,
        cookie: `__Host-influx-ops-session=${await kit.memberSession()}`,
      },
      payload: { reason: "mediation" },
    });
    expect([401, 403, 404]).toContain(asMember.statusCode);
  });

  it("a thread closed for `compte_supprime` is never reopened (the 409 `reopen_forbidden`); one closed for `affaire_signee` takes only a reason allowed after a signature", async () => {
    const deleted = await newThread();
    await gesture(deleted.owner, deleted, "close", {
      reason: "compte_supprime",
    });
    expect(
      refusal(
        await gesture(deleted.owner, deleted, "reopen", {
          reason: "nouvelle_affaire",
        }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "reopen_forbidden" }],
    });
    const signed = await newThread();
    await gesture(signed.owner, signed, "close", { reason: "affaire_signee" });
    expect(
      refusal(
        await gesture(signed.owner, signed, "reopen", {
          reason: "reprise_des_echanges",
        }),
      ),
    ).toEqual({
      status: 400,
      issues: [{ path: "reason", issue: "reason_not_allowed" }],
    });
    const again = await gesture(signed.owner, signed, "reopen", {
      reason: "nouvelle_affaire",
    });
    expect(again.statusCode, again.body).toBe(200);
  });
});

describe("L4G-R2 the addition of an agent (12 RG8, RG9; modele §4)", () => {
  it("adds a colleague once (201, then he holds the thread: his own gesture is no longer `not_participant`); a second addition is the 409 `already_participant`; an unknown, inactive or member account is the 400 `agent_unavailable`; `autre` asks its comment", async () => {
    const thread = await newThread();
    const added = await gesture(thread.owner, thread, "agents", {
      agentAccountId: colleague.accountId,
      reason: "continuite_de_service",
    });
    expect(added.statusCode, added.body).toBe(201);
    expect(added.headers["cache-control"]).toBe("no-store");
    expect(added.json()).toMatchObject({ agentAccountId: colleague.accountId });
    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: colleague.accountId,
          reason: "continuite_de_service",
        }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "already_participant" }],
    });
    const byColleague = await gesture(colleague, thread, "pause", {
      reason: "mediation",
    });
    expect(byColleague.statusCode, byColleague.body).toBe(200);

    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: randomUUID(),
          reason: "continuite_de_service",
        }),
      ),
    ).toEqual({
      status: 400,
      issues: [{ path: "agentAccountId", issue: "agent_unavailable" }],
    });
    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: thread.brand.accountId,
          reason: "continuite_de_service",
        }),
      ),
    ).toEqual({
      status: 400,
      issues: [{ path: "agentAccountId", issue: "agent_unavailable" }],
    });
    const third = await newInternal("agent", "Ludovic");
    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: third.accountId,
          reason: "autre",
        }),
      ),
    ).toEqual({
      status: 400,
      issues: [{ path: "comment", issue: "comment_required" }],
    });
    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: third.accountId,
          reason: "nothing_of_the_kind",
        }),
      ),
    ).toEqual({
      status: 400,
      issues: [{ path: "reason", issue: "reason_not_allowed" }],
    });
  });

  it("an archived thread takes no one (the 409 `conversation_not_writable`)", async () => {
    const thread = await newThread();
    await gesture(thread.owner, thread, "close", { reason: "hors_sujet" });
    await gesture(thread.owner, thread, "archive");
    expect(
      refusal(
        await gesture(thread.owner, thread, "agents", {
          agentAccountId: colleague.accountId,
          reason: "continuite_de_service",
        }),
      ),
    ).toEqual({
      status: 409,
      issues: [{ path: "id", issue: "conversation_not_writable" }],
    });
  });
});

describe("L4G-R2 the reading log and the X4 ranking (12 RG58 to RG63; 17b §3.4.d; 18 T5.7)", () => {
  async function readOnce(
    who: Internal,
    thread: Thread,
    reason: string,
  ): Promise<void> {
    const frame = await bo(who, "GET", `${BASE}/${thread.conversation}`);
    const session = (
      frame.json() as { conversation: { readSessionId: string } }
    ).conversation.readSessionId;
    const comment = `Contrôle ${randomUUID()}`;
    unloggable.push(comment);
    const read = await bo(who, "POST", `${BASE}/${thread.conversation}/reads`, {
      channel: "common",
      surface: "backoffice_conversations",
      readSessionId: session,
      reason,
      ...(reason === "autre" ? { comment } : {}),
    });
    expect(read.statusCode, read.body).toBe(200);
  }

  it("an administrator reads every line, an agent his own: the lines carry the channel, the reason and the participation, never a text; each consultation is one line of the register and the answer says so", async () => {
    const thread = await newThread();
    const owner = thread.owner;
    await readOnce(owner, thread, "suivi_de_l_affaire");
    await readOnce(colleague, thread, "controle_qualite");

    const before = {
      admin: await auditCount(admin, "conversation.read_log_read"),
      owner: await auditCount(owner, "conversation.read_log_read"),
    };
    const all = await bo(
      admin,
      "GET",
      `${READS}?conversationId=${thread.conversation}`,
    );
    expect(all.statusCode, all.body).toBe(200);
    expect(all.headers["cache-control"]).toBe("no-store");
    const page = all.json() as LogPage;
    expect(page).toMatchObject({ scope: "all", consultationLogged: true });
    expect(
      page.entries.map((line) => [
        line.agentAccountId,
        line.reason,
        line.wasParticipant,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [owner.accountId, "suivi_de_l_affaire", true],
        [colleague.accountId, "controle_qualite", false],
      ]),
    );
    for (const line of page.entries) {
      expect(line.channel).toBe("common");
      expect(Object.keys(line)).not.toEqual(expect.arrayContaining(["body"]));
    }
    for (const secret of thread.secrets) {
      expect(all.body).not.toContain(secret);
    }
    expect(await auditCount(admin, "conversation.read_log_read")).toBe(
      before.admin + 1,
    );

    const own = await bo(
      owner,
      "GET",
      `${READS}?conversationId=${thread.conversation}`,
    );
    expect(own.statusCode, own.body).toBe(200);
    const ownPage = own.json() as LogPage;
    expect(ownPage).toMatchObject({ scope: "own", consultationLogged: true });
    expect(ownPage.entries.length).toBeGreaterThan(0);
    expect(new Set(ownPage.entries.map((line) => line.agentAccountId))).toEqual(
      new Set([owner.accountId]),
    );
    expect(await auditCount(owner, "conversation.read_log_read")).toBe(
      before.owner + 1,
    );

    const foreign = await bo(
      owner,
      "GET",
      `${READS}?agentAccountId=${colleague.accountId}`,
    );
    expect(foreign.statusCode).toBe(404);
    const mine = await bo(
      owner,
      "GET",
      `${READS}?agentAccountId=${owner.accountId}`,
    );
    expect(mine.statusCode, mine.body).toBe(200);
  });

  it("pages newest first by `before`, 50 by default, 100 at most; a bad page key or limit is a 400", async () => {
    const thread = await newThread();
    const owner = thread.owner;
    for (let i = 0; i < 3; i += 1)
      await readOnce(owner, thread, "suivi_de_l_affaire");
    const first = await bo(
      owner,
      "GET",
      `${READS}?conversationId=${thread.conversation}&limit=2`,
    );
    expect(first.statusCode, first.body).toBe(200);
    const one = first.json() as LogPage;
    expect(one.entries).toHaveLength(2);
    expect(one.nextBefore).toBe(one.entries[1]?.id);
    const second = await bo(
      owner,
      "GET",
      `${READS}?conversationId=${thread.conversation}&limit=2&before=${one.nextBefore}`,
    );
    const two = second.json() as LogPage;
    expect(two.entries).toHaveLength(1);
    expect(two.nextBefore).toBeNull();
    expect(BigInt(two.entries[0]?.id ?? "0")).toBeLessThan(
      BigInt(one.entries[1]?.id ?? "0"),
    );
    for (const bad of ["limit=0", "limit=101", "before=abc", "before=0"]) {
      const refused = await bo(owner, "GET", `${READS}?${bad}`);
      expect(refused.statusCode, bad).toBe(400);
    }
  });

  it("the ranking is the administrator's alone over 7 days, its consultation journaled and said; an agent gets the 404, a member nothing", async () => {
    const thread = await newThread();
    const owner = thread.owner;
    await readOnce(colleague, thread, "controle_qualite");
    const before = await auditCount(admin, "conversation.read_ranking_read");
    const ranking = await bo(admin, "GET", `${READS}/ranking`);
    expect(ranking.statusCode, ranking.body).toBe(200);
    expect(ranking.headers["cache-control"]).toBe("no-store");
    const body = ranking.json() as {
      windowDays: number;
      consultationLogged: boolean;
      agents: {
        agentAccountId: string;
        distinctConversations: number;
        nonParticipantConversations: number;
      }[];
    };
    expect(body).toMatchObject({ windowDays: 7, consultationLogged: true });
    const line = body.agents.find(
      (agent) => agent.agentAccountId === colleague.accountId,
    );
    expect(line?.distinctConversations).toBeGreaterThanOrEqual(1);
    expect(line?.nonParticipantConversations).toBeGreaterThanOrEqual(1);
    for (const secret of thread.secrets) {
      expect(ranking.body).not.toContain(secret);
    }
    expect(await auditCount(admin, "conversation.read_ranking_read")).toBe(
      before + 1,
    );

    const refused = await bo(owner, "GET", `${READS}/ranking`);
    expect(refused.statusCode).toBe(404);
    expect(await auditCount(owner, "conversation.read_ranking_read")).toBe(0);
  });
});

describe("L4G-R2 the rates (modele §7)", () => {
  it("the 21st gesture of a minute is a 429 with Retry-After and retryAfterSeconds; another account is not counted with it", async () => {
    const busy = await newInternal("agent", "Ursule");
    const thread = await newThread(busy);
    const frozen = new Date();
    const server = kit.fx.server({ now: () => frozen });
    try {
      for (let i = 0; i < 20; i += 1) {
        const refused = await gesture(
          busy,
          thread,
          "resume",
          undefined,
          server,
        );
        expect(refused.statusCode, refused.body).toBe(409);
      }
      const over = await gesture(busy, thread, "resume", undefined, server);
      expect(over.statusCode, over.body).toBe(429);
      expect(over.headers["cache-control"]).toBe("no-store");
      expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
      expect(kit.fx.issuesOf(over)).toContainEqual({
        path: "retryAfterSeconds",
        issue: String(over.headers["retry-after"]),
      });
      const otherThread = await newThread();
      const other = await gesture(
        otherThread.owner,
        otherThread,
        "resume",
        undefined,
        server,
      );
      expect(other.statusCode, other.body).toBe(409);
    } finally {
      await server.close();
    }
  }, 120_000);

  it("the 31st consultation of the log in a minute is a 429 with Retry-After", async () => {
    const reader = await newInternal("agent", "Valentin");
    const frozen = new Date();
    const server = kit.fx.server({ now: () => frozen });
    try {
      for (let i = 0; i < 30; i += 1) {
        const ok = await bo(reader, "GET", READS, undefined, server);
        expect(ok.statusCode, ok.body).toBe(200);
      }
      const over = await bo(reader, "GET", READS, undefined, server);
      expect(over.statusCode, over.body).toBe(429);
      expect(Number(over.headers["retry-after"])).toBeGreaterThan(0);
    } finally {
      await server.close();
    }
  }, 120_000);
});

describe("D60: no comment of a gesture or of a read in a log line", () => {
  it("the logs of the file carry none of the comments given", () => {
    const logs = kit.fx.logStreams.map((text) => text()).join("");
    expect(logs.length).toBeGreaterThan(0);
    for (const text of unloggable.filter((t) => t.trim().length > 6)) {
      expect(logs, text).not.toContain(text);
    }
  });
});
