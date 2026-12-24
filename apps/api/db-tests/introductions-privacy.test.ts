// L4A-11 (L4A-T11; jalons/l4a/11.md; modele §3, §10, §11; 04 §9 amended; 15 RG75; art. 15, 17, 20
// GDPR): the introductions, submissions, drafts and messages in the export and the erasure (0411).
// - The export serves a member its introductions as it reads them (the projection of 0408), its own
//   submission and drafts, the messages of ITS channels; never the other party's acceptance, refusal
//   B, reason or comment, never a request it never saw; the activity log adds the acts of INFLUX it
//   sees, never the other party's acts nor a queue mechanic. Without any of them: identical.
// - The erasure deletes the drafts, empties the texts of the submissions (erased_at), expires a
//   running introduction not revealed (creator_unavailable, advertiser_suspended) with the neutral
//   e-mail to the other party that saw it, empties the free comments, KEEPS a revealed one (deal,
//   register, messages) and closes its conversation compte_supprime with party.account_deleted.
// - The rights: the projection for the privacy owner alone; nothing kept may be deleted or changed.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures
// outside the guards and acts as apps/api and the privacy worker do.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  bindRequestSession,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";
type Origin =
  "brand_contact_request" | "creator_application" | "influx_proposal";

const agentA = accountIdOf("agent", "a");
const PITCH = `L4A-T11 pitch ${"p".repeat(130)}`;
const CONCEPT = "L4A-T11 concept of the application";
const DRAFT_PITCH = "L4A-T11 draft pitch, never sent";
const DECLINE_COMMENT = "L4A-T11 the private comment of a refusal B";
const REJECTION_COMMENT = "L4A-T11 the internal comment of a refusal A";

let adminA: string;
let adminB: string;

beforeAll(async () => {
  const dataSet = await testDataSet();
  adminA = dataSet.accounts.admin.a.id;
  adminB = dataSet.accounts.admin.b.id;
});

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...rows] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome !== "rows") {
    throw new Error(
      `expected rows, got ${outcome.code} ${outcome.detail ?? ""}`,
    );
  }
  return outcome.rows;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (the unique key would make two cases wait). */
function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(
  tx: Tx,
  role: Side,
  profile = false,
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4a-t11-${id}@example.test`}, now(), 'FR', 'fr',
            'L4A T11 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  if (profile && role === "creator") {
    await tx`
      insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
      values (${id}, profiles.new_creator_alias(), 'FR')`;
  }
  if (profile && role === "advertiser") {
    await tx`
      insert into profiles.advertiser_profiles
        (account_id, legal_name, primary_sector_code, company_size_band, website_domain,
         presentation, exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
      values (${id}, 'L4A T11 Brand', 'beauty_personal_care', '11_50', 'l4a-t11-brand.example',
              'A brand of the L4A-T11 tests, which writes its own words.', 'le_3m', 'recurring',
              true, 'partnerships_influence')`;
  }
  return id;
}

type Pair = { brand: string; creator: string };

async function newPair(tx: Tx, profiles = false): Promise<Pair> {
  return {
    brand: await newAccount(tx, "advertiser", profiles),
    creator: await newAccount(tx, "creator", profiles),
  };
}

async function termsInForce(tx: Tx): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

type IntroFields = {
  origin?: Origin;
  status?: "pending_review" | "approved" | "rejected";
  brandAccepted?: boolean;
  creatorAccepted?: boolean;
  rejection?: string;
  rejectionComment?: string;
  /** Its campaign: none for a contact request, campaign a otherwise, unless given. */
  campaign?: string | null;
};

/** One introduction written by the superuser: an approved contact request by default. */
async function newIntro(
  tx: Tx,
  pair: Pair,
  fields: IntroFields = {},
): Promise<string> {
  const origin = fields.origin ?? "brand_contact_request";
  const status = fields.status ?? "approved";
  const proposal = origin === "influx_proposal";
  const terms = await termsInForce(tx);
  const decided = proposal || status !== "pending_review";
  const brandAccepted = fields.brandAccepted ?? false;
  const creatorAccepted = fields.creatorAccepted ?? false;
  const campaign =
    fields.campaign !== undefined
      ? fields.campaign
      : origin === "brand_contact_request"
        ? null
        : CAMPAIGN_IDS.a;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at,
       decided_at, advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
       creator_terms_version_id, rejection_reason_code, rejection_comment)
    values (${nextReference()}, ${origin},
            ${proposal ? "L4A-T11 INFLUXX proposes this creator for the brief" : null},
            ${pair.brand}, ${pair.creator}, ${campaign},
            ${decided ? agentA : null}, 'FR', 'FR', ${status},
            ${proposal ? null : "2099-01-01T00:00:00Z"},
            case when ${decided}::boolean then now() end,
            case when ${brandAccepted}::boolean then now() end,
            case when ${brandAccepted}::boolean then ${terms}::uuid end,
            case when ${creatorAccepted}::boolean then now() end,
            case when ${creatorAccepted}::boolean then ${terms}::uuid end,
            ${fields.rejection ?? null}, ${fields.rejectionComment ?? null})
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  return row.id;
}

/** What a party wrote into an introduction, with one format. */
async function submit(
  tx: Tx,
  intro: string,
  author: string,
  side: Side,
): Promise<void> {
  const application = side === "creator";
  const [row] = await tx<{ id: string }[]>`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
       pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values (${intro}, ${author}, ${side},
            ${application ? "creator_application" : "brand_contact_request"},
            ${application ? CAMPAIGN_IDS.a : null}, ${application ? 1 : null}, ${PITCH},
            ${application ? CONCEPT : null}, ${application ? true : null},
            ${application ? true : null}, ${await termsInForce(tx)})
    returning id::text`;
  if (row === undefined) throw new Error("no submission");
  await tx`
    insert into matching.interest_submission_formats (submission_id, network_code, format_code)
    values (${row.id}, 'instagram', 'instagram_reel')`;
}

async function draft(tx: Tx, creator: string): Promise<void> {
  await tx`
    insert into matching.application_drafts
      (creator_account_id, campaign_id, pitch, concept, accepts_gift)
    values (${creator}, ${CAMPAIGN_IDS.a}, ${DRAFT_PITCH}, 'L4A-T11 draft concept', true)`;
  await tx`
    insert into matching.application_draft_formats
      (creator_account_id, campaign_id, network_code, format_code)
    values (${creator}, ${CAMPAIGN_IDS.a}, 'instagram', 'instagram_reel')`;
}

function session(side: Side, accountId: string): UserContext {
  return { accountId, role: side, aal: "aal1" };
}

function asParty<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    session(side, account),
    () => run<T>(tx, statement, parameters),
  );
}

// 0430 (L4DS-2): the members' one door of an acceptance, the box ticked, the CGU version shown
const ACCEPT =
  "select matching.accept_introduction($1::uuid, true, $2::uuid) as answer";
const DECLINE =
  "select matching.record_introduction_decline($1::uuid, $2::text, $3::text) as answer";
const READ =
  "select r.state, r.reason_code from matching.read_own_introductions($1::uuid) r";

/** The brand accepted at creation; the creator's acceptance reveals: the conversation's id. */
async function revealed(
  tx: Tx,
  pair: Pair,
): Promise<{ intro: string; conversation: string }> {
  const intro = await newIntro(tx, pair, { brandAccepted: true });
  rowsOf(
    await asParty(tx, "creator", pair.creator, ACCEPT, [
      intro,
      await termsInForce(tx),
    ]),
  );
  const [row] = await tx<{ id: string }[]>`
    select id::text from messaging.conversations where introduction_id = ${intro}`;
  if (row === undefined) throw new Error("no conversation at the reveal");
  return { intro, conversation: row.id };
}

/** A member message, as the base checks it (the sender is the context's account). */
async function say(
  tx: Tx,
  conversation: string,
  account: string,
  side: Side,
  channel: string,
  body: string,
): Promise<void> {
  await tx`select pg_catalog.set_config('influx.account', ${account}, true)`;
  await tx`
    insert into messaging.messages
      (conversation_id, channel, kind, sender_account_id, sender_role, body)
    values (${conversation}, ${channel}::messaging.message_channel, 'member', ${account},
            ${side}::messaging.participant_role, ${body})`;
  await tx`select pg_catalog.set_config('influx.account', '', true)`;
}

async function declineReason(tx: Tx): Promise<string> {
  const [row] = await tx<{ code: string }[]>`
    select code from matching.decline_reasons
     where is_active and available_to_side in ('creator', 'any') and not requires_comment
     order by sort_order limit 1`;
  if (row === undefined) throw new Error("no reason B");
  return row.code;
}

async function reasonA(
  tx: Tx,
  origin: Exclude<Origin, "influx_proposal"> = "brand_contact_request",
): Promise<string> {
  const [row] = await tx<{ code: string }[]>`
    select code from matching.rejection_reasons
     where applies_to = ${origin} and is_active order by position limit 1`;
  if (row === undefined) throw new Error("no reason A");
  return row.code;
}

// the export and the erasure, as E-5 runs them (the helpers of t8-privacy-execution) --------------

async function deposit(
  tx: Tx,
  account: string,
  type: "access" | "erasure",
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into backoffice.data_subject_requests (request_type, requester_account_id)
    values (${type}::backoffice.data_request_type, ${account})
    returning id::text`;
  if (row === undefined) throw new Error("no request");
  return row.id;
}

function asAdmin<T>(tx: Tx, account: string, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_admin",
    { accountId: account, role: "admin", aal: "aal2" },
    fn,
  );
}

/** The whole approval: the dual control requested by B, confirmed and consumed by A. */
async function approve(
  tx: Tx,
  dataRequest: string,
  type: "access" | "erasure",
): Promise<void> {
  const payload = JSON.stringify({
    request_id: dataRequest,
    request_type: type,
  });
  const requested = await asAdmin(tx, adminB, () =>
    run<{ id: string }>(
      tx,
      "select backoffice.request_dual_control('privacy.approve_data_request', $1::text::jsonb, $2)::text as id",
      [payload, "request_instructed"],
    ),
  );
  const dualControl = String(rowsOf(requested)[0]?.id);
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${adminA}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  const sessionId = String(session?.id);
  await asAdmin(tx, adminA, async () => {
    await bindRequestSession(tx, sessionId);
    rowsOf(
      await run(
        tx,
        "select backoffice.confirm_dual_control($1::uuid, $2::uuid, $3) as mode",
        [sessionId, dualControl, null],
      ),
    );
    rowsOf(
      await run(
        tx,
        "select backoffice.approve_data_request_execution($1::uuid, $2::uuid, $3::uuid, " +
          "$4::backoffice.data_request_type, $5)",
        [sessionId, dualControl, dataRequest, type, "request_instructed"],
      ),
    );
  });
}

async function execute(
  tx: Tx,
  dataRequest: string,
  notice: unknown,
): Promise<void> {
  rowsOf(
    await actAs(tx, "privacy", () =>
      run(
        tx,
        "select request_type from privacy.execute_request($1::uuid, $2::text::jsonb)",
        [dataRequest, notice === null ? null : JSON.stringify(notice)],
      ),
    ),
  );
}

const CATEGORIES = [
  "account",
  "advertiser_profile",
  "creator_profile",
  "consents",
  "terms_acceptances",
  "sessions",
  "transactional_emails",
  "email_changes",
  "email_delivery_incidents",
  "delivery_reports",
  "brevo_events",
  "activity_log",
  "error_reports",
  "data_requests",
  "recipients",
] as const;

const NOTICE = {
  language: "en",
  title: "Your data held by INFLUXX",
  categories: Object.fromEntries(
    CATEGORIES.map((key) => [key, `Purpose and retention of ${key}`]),
  ),
};

type Exported = { content: string; data: Record<string, unknown> };

async function exportOf(tx: Tx, account: string): Promise<Exported> {
  const dataRequest = await deposit(tx, account, "access");
  await approve(tx, dataRequest, "access");
  await execute(tx, dataRequest, NOTICE);
  const [stored] = await tx<{ content: string }[]>`
    select content from privacy.data_exports where request_id = ${dataRequest}`;
  const content = String(stored?.content);
  const file = JSON.parse(content) as { data: Record<string, unknown> };
  return { content, data: file.data };
}

async function eraseOf(tx: Tx, account: string): Promise<void> {
  const dataRequest = await deposit(tx, account, "erasure");
  await approve(tx, dataRequest, "erasure");
  await execute(tx, dataRequest, null);
}

function profileOf(file: Exported, side: Side): Row {
  const key = side === "advertiser" ? "advertiser_profile" : "creator_profile";
  const profile = file.data[key];
  if (profile === null || typeof profile !== "object")
    throw new Error(`no ${key}`);
  return profile as Row;
}

function listOf(profile: Row, key: string): Row[] {
  const list = profile[key];
  return Array.isArray(list) ? (list as Row[]) : [];
}

type LogLine = { code: string; actor: string };

function logOf(file: Exported): LogLine[] {
  return file.data.activity_log as LogLine[];
}

async function eventsOf(tx: Tx, subject: string) {
  return tx<{ event_type: string; payload: Row }[]>`
    select event_type, payload from audit.audit_events
     where subject_id = ${subject} order by seq`;
}

// the export ----------------------------------------------------------------------------------------

describe("L4A-T11 the export of an access request (modele §11; 04 §9.1 amended)", () => {
  it("serves its introductions as it reads them and its own submission, never the other party's acceptance", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const intro = await newIntro(tx, pair, { creatorAccepted: true });
      await submit(tx, intro, pair.brand, "advertiser");

      const brand = await exportOf(tx, pair.brand);
      const [line] = listOf(profileOf(brand, "advertiser"), "introductions");
      expect(Object.keys(line ?? {}).sort()).toEqual([
        "acceptance_current",
        "accepted_at",
        "campaign_id",
        "declined_at",
        "opened_at",
        "origin",
        "own_submission",
        "reason",
        "reference",
        "state",
        "submitted_at",
      ]);
      expect(line).toMatchObject({
        state: "approved",
        origin: "brand_contact_request",
        reference: null,
        accepted_at: null,
        acceptance_current: false,
        opened_at: null,
      });
      expect((line?.own_submission as Row).pitch).toBe(PITCH);
      expect(brand.content).not.toContain(pair.creator);
      expect(brand.data.creator_profile).toBeNull();

      const creator = await exportOf(tx, pair.creator);
      const [own] = listOf(profileOf(creator, "creator"), "introductions");
      expect(own).toMatchObject({
        state: "approved",
        own_submission: null,
        acceptance_current: true,
      });
      expect(own?.accepted_at).not.toBeNull();
      expect(creator.content).not.toContain(PITCH);
      expect(creator.content).not.toContain(pair.brand);
    });
  });

  it("never serves a request it never saw; serves the creator's drafts and their formats", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const intro = await newIntro(tx, pair, { status: "pending_review" });
      await submit(tx, intro, pair.brand, "advertiser");
      await draft(tx, pair.creator);

      const creator = await exportOf(tx, pair.creator);
      const profile = profileOf(creator, "creator");
      expect(listOf(profile, "introductions")).toEqual([]);
      expect(listOf(profile, "conversations")).toEqual([]);
      expect(listOf(profile, "application_drafts")).toMatchObject([
        {
          campaign_id: CAMPAIGN_IDS.a,
          pitch: DRAFT_PITCH,
          formats: [
            { network_code: "instagram", format_code: "instagram_reel" },
          ],
        },
      ]);
      expect(creator.content).not.toContain(PITCH);
      expect(creator.content).not.toContain(intro);

      const brand = await exportOf(tx, pair.brand);
      expect(
        listOf(profileOf(brand, "advertiser"), "introductions"),
      ).toMatchObject([{ state: "pending", reference: null }]);
    });
  });

  it("never serves the other party's refusal B, its reason, its comment or its date", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const intro = await newIntro(tx, pair, { brandAccepted: true });
      const reason = await declineReason(tx);
      rowsOf(
        await asParty(tx, "creator", pair.creator, DECLINE, [
          intro,
          reason,
          DECLINE_COMMENT,
        ]),
      );

      const brand = await exportOf(tx, pair.brand);
      expect(
        listOf(profileOf(brand, "advertiser"), "introductions"),
      ).toMatchObject([
        { state: "not_opened", declined_at: null, reason: null },
      ]);
      expect(brand.content).not.toContain(DECLINE_COMMENT);
      expect(brand.content).not.toContain(`"${reason}"`);
      expect(logOf(brand).map((l) => l.code)).not.toContain(
        "introduction.party_declined",
      );

      const creator = await exportOf(tx, pair.creator);
      const [own] = listOf(profileOf(creator, "creator"), "introductions");
      expect(own?.state).toBe("not_opened");
      expect(own?.declined_at).not.toBeNull();
      expect(logOf(creator)).toContainEqual({
        code: "introduction.party_declined",
        actor: "self",
        occurred_at: expect.any(String),
      });
    });
  });

  it("serves the messages of its channels only, without the sender's account nor the parameters", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const { intro, conversation } = await revealed(tx, pair);
      await say(
        tx,
        conversation,
        pair.brand,
        "advertiser",
        "common",
        "L4A-T11 common words",
      );
      await say(
        tx,
        conversation,
        pair.brand,
        "advertiser",
        "advertiser_private",
        "L4A-T11 brand aside",
      );
      await say(
        tx,
        conversation,
        pair.creator,
        "creator",
        "creator_private",
        "L4A-T11 creator aside",
      );

      const brand = await exportOf(tx, pair.brand);
      const [reference] = await tx<{ reference: string }[]>`
        select reference from matching.introductions where id = ${intro}`;
      const [thread] = listOf(profileOf(brand, "advertiser"), "conversations");
      expect(thread).toMatchObject({
        kind: "introduction",
        state: "active",
        reference: reference?.reference,
      });
      const messages = (thread?.messages ?? []) as Row[];
      expect(
        messages
          .map((m) => String(m.body))
          .filter((b) => b !== "null")
          .sort(),
      ).toEqual(["L4A-T11 brand aside", "L4A-T11 common words"]);
      expect(messages.map((m) => m.channel)).not.toContain("creator_private");
      expect(messages).toContainEqual(
        expect.objectContaining({
          kind: "system",
          system_event_code: "conversation.opened",
        }),
      );
      expect(Object.keys(messages[0] ?? {}).sort()).toEqual([
        "body",
        "channel",
        "created_at",
        "kind",
        "sender_role",
        "system_event_code",
      ]);
      expect(brand.content).not.toContain("L4A-T11 creator aside");
      expect(brand.content).not.toContain(pair.creator);
      expect(brand.content).not.toContain(conversation);
    });
  });

  it("logs its acts and those of INFLUX it sees; never the other party's acts nor a queue mechanic", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const other = await newPair(tx);
      const { intro, conversation } = await revealed(tx, pair);
      const unseen = await newIntro(tx, other);
      await tx`select audit.append('introduction.claimed', 'introduction', ${intro}::uuid, '{}'::jsonb)`;
      await tx`select audit.append('introduction.reviewed', 'introduction', ${intro}::uuid, '{}'::jsonb)`;
      await tx`select audit.append('introduction.reassigned', 'introduction', ${intro}::uuid, '{}'::jsonb)`;
      await tx`select audit.append('introduction.approved', 'introduction', ${intro}::uuid, '{}'::jsonb)`;
      await tx`select audit.append('introduction.approved', 'introduction', ${unseen}::uuid, '{}'::jsonb)`;
      await tx`select audit.append('conversation.paused', 'conversation', ${conversation}::uuid, '{}'::jsonb)`;

      const codes = (file: Exported) =>
        logOf(file).map((l) => `${l.code}:${l.actor}`);
      const brand = codes(await exportOf(tx, pair.brand));
      expect(brand).toContain("introduction.identity_revealed:INFLUX");
      expect(brand).toContain("conversation.paused:INFLUX");
      expect(
        brand.filter((c) => c === "introduction.approved:INFLUX"),
      ).toHaveLength(1);
      expect(
        brand.filter((c) => c.startsWith("introduction.party_accepted")),
      ).toEqual([]);
      for (const hidden of ["claimed", "reviewed", "reassigned"]) {
        expect(
          brand.filter((c) => c.startsWith(`introduction.${hidden}`)),
        ).toEqual([]);
      }

      const creator = codes(await exportOf(tx, pair.creator));
      expect(
        creator.filter((c) => c.startsWith("introduction.party_accepted")),
      ).toEqual(["introduction.party_accepted:self"]);
      expect(creator).toContain("introduction.identity_revealed:self");
    });
  });

  it("0412 (L4AS-1): a party attached in the queue is exported as its initiator: the same introduction line, introduction.created where the register keeps its party_accepted, never the real reason", async () => {
    await scenario(async (tx) => {
      // the member acts of the fixtures journaled as apps/api journals them (rolled back with the case)
      await tx.unsafe(
        "grant usage on schema audit to influx_advertiser, influx_creator",
      );
      await tx.unsafe(
        "grant execute on function audit.append(text, text, uuid, jsonb) " +
          "to influx_advertiser, influx_creator",
      );
      const journal = async (
        side: Side,
        account: string,
        event: string,
        intro: string,
        payload: Row,
      ) =>
        rowsOf(
          await asParty(
            tx,
            side,
            account,
            "select audit.append($1::text, 'introduction', $2::uuid, $3::text::jsonb) as seq",
            [event, intro, JSON.stringify(payload)],
          ),
        );
      const real = await reasonA(tx, "creator_application");

      // the creator applied, the brand's request joined it in the queue, INFLUXX refused it
      const attachedPair = await newPair(tx, true);
      const attached = await newIntro(tx, attachedPair, {
        origin: "creator_application",
        status: "rejected",
        brandAccepted: true,
        creatorAccepted: true,
        rejection: real,
      });
      await submit(tx, attached, attachedPair.creator, "creator");
      await submit(tx, attached, attachedPair.brand, "advertiser");
      await journal(
        "creator",
        attachedPair.creator,
        "introduction.created",
        attached,
        {
          origin: "creator_application",
        },
      );
      await journal(
        "advertiser",
        attachedPair.brand,
        "introduction.party_accepted",
        attached,
        { side: "advertiser" },
      );
      await tx`select audit.append('introduction.rejected', 'introduction', ${attached}::uuid, '{}'::jsonb)`;

      // the brand that started its own request, refused with the neutral reason
      const initiatorPair = await newPair(tx, true);
      const initiator = await newIntro(tx, initiatorPair, {
        origin: "brand_contact_request",
        campaign: CAMPAIGN_IDS.a,
        status: "rejected",
        brandAccepted: true,
        rejection: "not_retained",
      });
      await submit(tx, initiator, initiatorPair.brand, "advertiser");
      await journal(
        "advertiser",
        initiatorPair.brand,
        "introduction.created",
        initiator,
        { origin: "brand_contact_request" },
      );
      await tx`select audit.append('introduction.rejected', 'introduction', ${initiator}::uuid, '{}'::jsonb)`;

      const lines = (file: Exported) =>
        listOf(profileOf(file, "advertiser"), "introductions");
      const introLog = (file: Exported) =>
        logOf(file)
          .filter((line) => line.code.startsWith("introduction."))
          .map((line) => `${line.code}:${line.actor}`);
      const asAttached = await exportOf(tx, attachedPair.brand);
      const asInitiator = await exportOf(tx, initiatorPair.brand);
      expect(lines(asAttached)).toEqual(lines(asInitiator));
      expect(lines(asAttached)).toMatchObject([
        {
          state: "rejected",
          origin: "brand_contact_request",
          reason: "not_retained",
        },
      ]);
      expect(introLog(asAttached)).toEqual([
        "introduction.created:self",
        "introduction.rejected:INFLUX",
      ]);
      expect(introLog(asAttached)).toEqual(introLog(asInitiator));
      expect(asAttached.content).not.toContain(real);
      expect(asAttached.content).not.toContain(attachedPair.creator);

      // the initiator of the joined application keeps its lines, never the brand's attachment
      const creator = await exportOf(tx, attachedPair.creator);
      expect(introLog(creator)).toEqual([
        "introduction.created:self",
        "introduction.rejected:INFLUX",
      ]);
      // the register keeps the attachment as written
      expect((await eventsOf(tx, attached)).map((e) => e.event_type)).toEqual([
        "introduction.created",
        "introduction.party_accepted",
        "introduction.rejected",
      ]);
    });
  });

  it("an account without any introduction, draft or conversation: the export it had before 0411", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx, true);
      const brand = await exportOf(tx, pair.brand);
      expect(Object.keys(brand.data).sort()).toEqual([...CATEGORIES].sort());
      const advertiser = profileOf(brand, "advertiser");
      for (const key of [
        "introductions",
        "conversations",
        "application_drafts",
      ]) {
        expect(advertiser).not.toHaveProperty(key);
      }
      const creator = profileOf(await exportOf(tx, pair.creator), "creator");
      for (const key of [
        "introductions",
        "conversations",
        "application_drafts",
      ]) {
        expect(creator).not.toHaveProperty(key);
      }
    });
  });
});

// the erasure -------------------------------------------------------------------------------------

describe("L4A-T11 the erasure (modele §11; 04 §9.2 amended)", () => {
  it("deletes the drafts, empties the texts of its submissions and keeps the submission", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx);
      await draft(tx, pair.creator);
      const intro = await newIntro(tx, pair, {
        origin: "creator_application",
        status: "pending_review",
      });
      await submit(tx, intro, pair.creator, "creator");

      await eraseOf(tx, pair.creator);

      const [counts] = await tx<Row[]>`
        select (select count(*)::int from matching.application_drafts
                 where creator_account_id = ${pair.creator}) as drafts,
               (select count(*)::int from matching.application_draft_formats
                 where creator_account_id = ${pair.creator}) as draft_formats,
               (select count(*)::int from matching.interest_submission_formats f
                  join matching.interest_submissions s on s.id = f.submission_id
                 where s.introduction_id = ${intro}) as submission_formats`;
      expect(counts).toEqual({
        drafts: 0,
        draft_formats: 0,
        submission_formats: 1,
      });
      const submissions = await tx<Row[]>`
        select pitch, concept, erased_at is not null as erased, kind
          from matching.interest_submissions where introduction_id = ${intro}`;
      expect(submissions).toEqual([
        {
          pitch: null,
          concept: null,
          erased: true,
          kind: "creator_application",
        },
      ]);
      // the brand never saw a pending application: no neutral closure to it
      const [mails] = await tx<{ n: number }[]>`
        select count(*)::int as n from matching.introduction_emails where introduction_id = ${intro}`;
      expect(mails?.n).toBe(0);
    });
  });

  it("an erased creator: the running introduction expires creator_unavailable, neutral to the brand that saw it", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { brandAccepted: true });

      await eraseOf(tx, pair.creator);

      const [row] = await tx<Row[]>`
        select status, expiry_reason, identity_revealed_at, owner_agent_id::text as owner
          from matching.introductions where id = ${intro}`;
      expect(row).toEqual({
        status: "expired",
        expiry_reason: "creator_unavailable",
        identity_revealed_at: null,
        owner: agentA,
      });
      expect(await eventsOf(tx, intro)).toContainEqual({
        event_type: "introduction.expired",
        payload: {
          from_status: "approved",
          expiry_reason: "creator_unavailable",
        },
      });
      const mails = await tx<Row[]>`
        select recipient_account_id::text as recipient, recipient_side, email_kind
          from matching.introduction_emails where introduction_id = ${intro}`;
      expect(mails).toEqual([
        {
          recipient: pair.brand,
          recipient_side: "advertiser",
          email_kind: "expiry_neutral",
        },
      ]);
      // the brand reads a neutral closure, nothing of the erasure
      const read = rowsOf(
        await asParty(tx, "advertiser", pair.brand, READ, [intro]),
      );
      expect(read).toEqual([{ state: "closed", reason_code: null }]);
    });
  });

  it("an erased brand: its pending request expires advertiser_suspended, nothing to a creator who never saw it", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx);
      const intro = await newIntro(tx, pair, { status: "pending_review" });
      await submit(tx, intro, pair.brand, "advertiser");

      await eraseOf(tx, pair.brand);

      const [row] = await tx<Row[]>`
        select status, expiry_reason from matching.introductions where id = ${intro}`;
      expect(row).toEqual({
        status: "expired",
        expiry_reason: "advertiser_suspended",
      });
      expect(await eventsOf(tx, intro)).toContainEqual({
        event_type: "introduction.expired",
        payload: {
          from_status: "pending_review",
          expiry_reason: "advertiser_suspended",
        },
      });
      const [mails] = await tx<{ n: number }[]>`
        select count(*)::int as n from matching.introduction_emails where introduction_id = ${intro}`;
      expect(mails?.n).toBe(0);
      const read = await asParty(tx, "creator", pair.creator, READ, [intro]);
      expect(read.outcome === "error" ? read.code : "served").toBe("42501");
    });
  });

  it("a revealed introduction is kept with its deal, register and messages; its conversation closed compte_supprime", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx);
      const { intro, conversation } = await revealed(tx, pair);
      await say(
        tx,
        conversation,
        pair.creator,
        "creator",
        "common",
        "L4A-T11 creator words",
      );
      const before = await tx<Row[]>`
        select status, identity_revealed_at, reference from matching.introductions where id = ${intro}`;
      const [counts] = await tx<{ events: number; messages: number }[]>`
        select (select count(*)::int from audit.audit_events where subject_id = ${intro}) as events,
               (select count(*)::int from messaging.messages
                 where conversation_id = ${conversation}) as messages`;

      await eraseOf(tx, pair.brand);

      expect(
        await tx<Row[]>`
          select status, identity_revealed_at, reference from matching.introductions where id = ${intro}`,
      ).toEqual(before);
      const [deal] = await tx<{ n: number }[]>`
        select count(*)::int as n from billing.deals where introduction_id = ${intro}`;
      expect(deal?.n).toBe(1);
      const [events] = await tx<{ n: number }[]>`
        select count(*)::int as n from audit.audit_events where subject_id = ${intro}`;
      expect(events?.n).toBe(counts?.events);
      const [closed] = await tx<Row[]>`
        select state, closure_reason_code, closed_by_account_id::text as closed_by,
               closed_at is not null as dated
          from messaging.conversations where id = ${conversation}`;
      expect(closed).toEqual({
        state: "closed",
        closure_reason_code: "compte_supprime",
        closed_by: agentA,
        dated: true,
      });
      const messages = await tx<Row[]>`
        select kind, channel, body, system_event_code, system_params
          from messaging.messages where conversation_id = ${conversation}
         order by created_at, id`;
      expect(messages).toHaveLength((counts?.messages ?? 0) + 1);
      expect(messages.map((m) => m.body)).toContain("L4A-T11 creator words");
      expect(messages).toContainEqual({
        kind: "system",
        channel: "common",
        body: null,
        system_event_code: "party.account_deleted",
        system_params: { side: "advertiser" },
      });
      expect(await eventsOf(tx, conversation)).toContainEqual({
        event_type: "conversation.closed",
        payload: { reason_code: "compte_supprime" },
      });
    });
  });

  it("empties the free comments of its introductions and changes nothing else of a finished one", async () => {
    await scenario(async (tx) => {
      const pair = await newPair(tx);
      const refused = await newIntro(tx, pair, {
        status: "rejected",
        rejection: await reasonA(tx),
        rejectionComment: REJECTION_COMMENT,
      });
      const second = await newPair(tx);
      second.creator = pair.creator;
      const declined = await newIntro(tx, second, { brandAccepted: true });
      rowsOf(
        await asParty(tx, "creator", pair.creator, DECLINE, [
          declined,
          await declineReason(tx),
          DECLINE_COMMENT,
        ]),
      );

      await eraseOf(tx, pair.creator);

      const rows = await tx<Row[]>`
        select status, rejection_reason_code is not null as reasoned, rejection_comment,
               decline_comment
          from matching.introductions where id in (${refused}, ${declined})
         order by id = ${refused} desc`;
      expect(rows).toEqual([
        {
          status: "rejected",
          reasoned: true,
          rejection_comment: null,
          decline_comment: null,
        },
        {
          status: "rejected",
          reasoned: true,
          rejection_comment: null,
          decline_comment: null,
        },
      ]);
    });
  });
});

// the rights ----------------------------------------------------------------------------------------

describe("L4A-T11 the rights of 0411 (invariants 4, 6, 12, 13)", () => {
  it("the projection is executed by the privacy owner alone; nothing kept may be deleted or changed", async () => {
    await scenario(async (tx) => {
      const [rights] = await tx<Row[]>`
        select
          has_function_privilege('influx_privacy_definer',
            'matching.introductions_of(uuid, matching.party_side, uuid)', 'EXECUTE') as owner_reads,
          (select bool_or(has_function_privilege(r,
             'matching.introductions_of(uuid, matching.party_side, uuid)', 'EXECUTE'))
             from unnest(array['influx_advertiser', 'influx_creator', 'influx_agent', 'influx_admin',
                               'influx_privacy', 'influx_app']) r) as others_read,
          has_table_privilege('influx_privacy_definer', 'matching.introductions', 'DELETE')
            or has_table_privilege('influx_privacy_definer', 'messaging.conversations', 'DELETE')
            or has_table_privilege('influx_privacy_definer', 'messaging.messages', 'DELETE')
            or has_any_column_privilege('influx_privacy_definer', 'messaging.messages', 'UPDATE')
            as deletes_kept,
          has_column_privilege('influx_privacy_definer', 'matching.introductions',
                               'identity_revealed_at', 'UPDATE')
            or has_column_privilege('influx_privacy_definer', 'matching.introductions',
                                    'creator_accepted_at', 'SELECT')
            or has_column_privilege('influx_privacy_definer', 'matching.introductions',
                                    'decline_reason_code', 'SELECT') as reads_or_writes_reserved,
          has_any_column_privilege('influx_agent', 'messaging.messages', 'SELECT')
            or has_any_column_privilege('influx_admin', 'messaging.messages', 'SELECT')
            as internal_reads_messages`;
      expect(rights).toEqual({
        owner_reads: true,
        others_read: false,
        deletes_kept: false,
        reads_or_writes_reserved: false,
        internal_reads_messages: false,
      });
    });
  });
});
