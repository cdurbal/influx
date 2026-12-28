// L4I line 01 — the documents of a conversation, deposited by channel and read by their members, 0444
// (l4i/01.md; l4i/modele.md §2 to §7; 04 §5.7, §5.7.2 (2); 12 RG66 to RG75; CA37, CA41, CA82 to CA84;
// 18 TB1, TB2, TB3, TB7).
//   L4I-T1  the six labels (never contrat, devis nor facture), autre with its comment; the reservation and its key
//           computed by the base, its replay; the confirmation: a party's document in common waits for its review
//           (pending, review_due_at of queue 11, NO message), in its aparté it is available at once with the system
//           message document.shared {document_id, uploader_role}; the other party's raw payload (list, frame,
//           thread, activity, unread, documents) is identical before the available_at; the read of a document
//           writes its download line first; 10 per depositor and conversation, under concurrency too; the write
//           conditions of a message; the quota; no grant on original_filename; the guards of the tables.
// Each case runs in a rolled-back transaction of the local superuser, which writes the fixtures; the race alone
// commits its rows and removes them when the file ends.
import {
  accountIdOf,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { createHash, randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  actAsInternal,
  actAsMember,
  backendPid,
  bindRequestSession,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;
type Side = "advertiser" | "creator";

const agentA = accountIdOf("agent", "a");

// the doors, as apps/api will call them (L4I line 03)
const BEGIN =
  "select outcome, upload_id::text as upload_id, object_key, document_id::text as document_id " +
  "from messaging.begin_document_upload($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::text, $5::text, $6::integer, $7::uuid)";
const DISCARD = "select messaging.discard_document_upload($1::uuid) as done";
const FAIL = "select messaging.fail_document_upload($1::uuid) as done";
const STORE =
  "select outcome, document_id::text as document_id, state, available_at " +
  "from messaging.store_document($1::uuid, $2::text, $3::integer, $4::integer, $5::integer, $6::text)";
const LIST =
  "select document_id::text as document_id, channel::text as channel, " +
  "uploader_role::text as uploader_role, is_mine, state, label_code, label_comment, " +
  "rejection_reason_code, byte_size, width, height, deposited_at, available_at " +
  "from messaging.list_my_documents($1::uuid, $2::messaging.message_channel)";
const OPEN =
  "select object_key, content_type, byte_size, width, height " +
  "from messaging.open_my_document($1::uuid)";
const CONVERSATIONS =
  "select * from messaging.list_my_conversations(null::timestamptz, null::uuid)";
const FRAME = "select * from messaging.read_my_conversation($1::uuid)";
const THREAD =
  "select message_id::text as message_id, kind::text as kind, system_event_code, system_params, " +
  "created_at from messaging.read_channel_messages($1::uuid, $2::messaging.message_channel, " +
  "null::uuid, null::uuid, 50)";
const MEMBER_SEND =
  "select outcome from messaging.send_message($1::uuid, $2::messaging.message_channel, $3::text, " +
  "$4::uuid)";
const PAUSE =
  "select conversation_state::text as state from messaging.pause_conversation($1::uuid, $2, $3)";
const CLOSE =
  "select conversation_state::text as state from messaging.close_conversation($1::uuid, $2, $3)";
const BLOCK =
  "select party_block_id::text as party_block_id from messaging.block_conversation_pair" +
  "($1::uuid, $2::text, $3::text)";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | {
      outcome: "error";
      code: string;
      detail: string | undefined;
      constraint: string | undefined;
    };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, detail and constraint. */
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
    const found = error as {
      code?: string;
      detail?: string;
      constraint_name?: string;
    };
    if (found.code === undefined) throw error;
    return {
      outcome: "error",
      code: found.code,
      detail: found.detail,
      constraint: found.constraint_name,
    };
  }
}

/** « ok », or the SQLSTATE with the broken constraint or the raised code (bare for a privilege). */
function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.constraint ?? outcome.detail ?? ""}`.trim()
    : "ok";
}

/** The rows of a door, or the code of its refusal. */
function rowsOf(outcome: Outcome<Row>): Row[] | string {
  return outcome.outcome === "rows" ? outcome.rows : detailOf(outcome);
}

/** The first value a door returned, under `key`. */
function valueOf(outcome: Outcome<Row>, key: string): string {
  if (outcome.outcome !== "rows" || outcome.rows[0]?.[key] == null) {
    throw new Error(`no ${key}: ${detailOf(outcome)}`);
  }
  return String(outcome.rows[0][key]);
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

beforeAll(async () => {
  await testDataSet();
});

// the fixtures ------------------------------------------------------------------------------------

let sequence = randomInt(0, 900000);

/** A reference no other case of this run holds (another year than the other files of L4). */
function nextReference(): string {
  sequence += 1;
  return `MER-2091-${String(sequence % 1000000).padStart(6, "0")}`;
}

async function newAccount(tx: Tx, role: Side): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4i-t1-${id}@example.test`}, now(), 'FR', 'fr',
            'L4I T1 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** One statement as influx_intro_owner, the owner of the doors. */
async function asIntroOwner<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  await tx.unsafe("set local role influx_intro_owner");
  const outcome = await run<T>(tx, statement, parameters);
  await tx.unsafe("reset role");
  return outcome;
}

type Thread = {
  conversation: string;
  introduction: string;
  advertiser: string;
  creator: string;
};

/** A revealed introduction between two fresh members owned by agent A, its conversation, A joined. */
async function openThread(tx: Tx): Promise<Thread> {
  const advertiser = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${advertiser}, 'L4I T1 Maison')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, profiles.new_creator_alias(), 'FR')`;
  const [campaign] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, title)
    values (${advertiser}, 'L4I T1 Campagne')
    returning id::text`;
  const [introduction] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, origin_reason, advertiser_account_id, creator_account_id, campaign_id,
       owner_agent_id, advertiser_country_at_intro, creator_country_at_intro,
       advertiser_terms_version_id, creator_terms_version_id, advertiser_accepted_at,
       creator_accepted_at, identity_revealed_at, status)
    select ${nextReference()}, 'influx_proposal', 'A written reason of the agent', ${advertiser},
           ${creator}, ${campaign?.id ?? null}, ${agentA}, 'FR', 'FR', v.id, v.id, now(), now(),
           now(), 'approved'
      from (select id from identity.terms_versions
             where effective_to is null and effective_from <= now()
             order by effective_from desc limit 1) v
    returning id::text`;
  if (introduction === undefined) throw new Error("no terms version in force");
  const opened = await asIntroOwner<{ id: string }>(
    tx,
    "insert into messaging.conversations (kind, introduction_id) " +
      "values ('introduction', $1) returning id::text",
    [introduction.id],
  );
  if (opened.outcome !== "rows") throw new Error(detailOf(opened));
  const conversation = String(opened.rows[0]?.id);
  for (const [account, role] of [
    [advertiser, "advertiser"],
    [creator, "creator"],
    [agentA, "agent"],
  ] as const) {
    const joined = await asIntroOwner(
      tx,
      "insert into messaging.conversation_participants " +
        "(conversation_id, account_id, participant_role) values ($1, $2, $3)",
      [conversation, account, role],
    );
    if (joined.outcome !== "rows") throw new Error(detailOf(joined));
  }
  return { conversation, introduction: introduction.id, advertiser, creator };
}

/** One statement in the session of agent A, aal2. */
function asAgent<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: agentA, role: "agent", aal: "aal2" },
    () => run<T>(tx, statement, parameters),
  );
}

/** One statement in the session of a party, aal1, with a session id and a request id if given. */
function asMember<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[],
  request?: { session: string; requestId: string },
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    { accountId: account, role: side, aal: "aal1" },
    async () => {
      if (request !== undefined) {
        await bindRequestSession(tx, request.session);
        await tx`select pg_catalog.set_config('influx.request_id', ${request.requestId}, true)`;
      }
      const outcome = await run<T>(tx, statement, parameters);
      if (request !== undefined) {
        await tx`select pg_catalog.set_config('influx.request_id', '', true)`;
      }
      return outcome;
    },
  );
}

function party(t: Thread, side: Side): string {
  return side === "advertiser" ? t.advertiser : t.creator;
}

function privateOf(side: Side): string {
  return `${side}_private`;
}

type Deposit = {
  label?: string;
  comment?: string | null;
  filename?: string | null;
  bytes?: number;
};

/** A party's reservation in a channel: its outcome. */
function reserve(
  tx: Tx,
  t: Thread,
  side: Side,
  channel: string,
  {
    label = "brief",
    comment = null,
    filename = "brief.png",
    bytes = 1000,
  }: Deposit = {},
  key: string = randomUUID(),
): Promise<Outcome<Row>> {
  return asMember(tx, side, party(t, side), BEGIN, [
    t.conversation,
    channel,
    label,
    comment,
    filename,
    bytes,
    key,
  ]);
}

/** What storage.ts read on the WebP it wrote. */
function stored(upload: string): Parameter[] {
  return [
    upload,
    "image/png",
    2048,
    640,
    480,
    createHash("sha256").update(upload).digest("hex"),
  ];
}

/** A party's document, reserved then stored: its id, state and available_at. */
async function deposit(
  tx: Tx,
  t: Thread,
  side: Side,
  channel: string,
  options: Deposit = {},
): Promise<{ id: string; state: string; availableAt: unknown }> {
  const upload = valueOf(
    await reserve(tx, t, side, channel, options),
    "upload_id",
  );
  const outcome = await asMember(
    tx,
    side,
    party(t, side),
    STORE,
    stored(upload),
  );
  if (outcome.outcome !== "rows") throw new Error(detailOf(outcome));
  const [row] = outcome.rows;
  return {
    id: String(row?.document_id),
    state: String(row?.state),
    availableAt: row?.available_at ?? null,
  };
}

/** What a party reads of its thread through its doors, and the raw activity of its two channels. */
async function payloadOf(tx: Tx, t: Thread, side: Side): Promise<Row> {
  const account = party(t, side);
  const activity = await tx<Row[]>`
    select pg_catalog.to_jsonb(a) as activity from messaging.conversation_channel_activity a
     where a.conversation_id = ${t.conversation}
       and a.channel::text in ('common', ${privateOf(side)})
     order by a.channel`;
  return {
    conversations: rowsOf(await asMember(tx, side, account, CONVERSATIONS, [])),
    frame: rowsOf(await asMember(tx, side, account, FRAME, [t.conversation])),
    common: rowsOf(
      await asMember(tx, side, account, THREAD, [t.conversation, "common"]),
    ),
    own: rowsOf(
      await asMember(tx, side, account, THREAD, [
        t.conversation,
        privateOf(side),
      ]),
    ),
    documents: rowsOf(
      await asMember(tx, side, account, LIST, [t.conversation, null]),
    ),
    activity,
  };
}

/** The ids of the documents of `ids` the owner of the doors reads in the session of a party. */
async function ownerSees(
  tx: Tx,
  side: Side,
  account: string,
  ids: readonly string[],
): Promise<string[]> {
  await tx`select pg_catalog.set_config('influx.account', ${account}, true),
                  pg_catalog.set_config('influx.role', ${side}, true)`;
  const outcome = await asIntroOwner<{ id: string }>(
    tx,
    "select id::text from messaging.documents where id = any($1::uuid[]) order by id",
    [`{${ids.join(",")}}`],
  );
  await tx`select pg_catalog.set_config('influx.account', '', true),
                  pg_catalog.set_config('influx.role', '', true)`;
  if (outcome.outcome !== "rows") throw new Error(detailOf(outcome));
  return outcome.rows.map((row) => row.id);
}

/** The review of queue 11, as line 02 will write it: approved (and available) or rejected. */
async function review(
  tx: Tx,
  document: string,
  decision: "approved" | "rejected",
): Promise<void> {
  await tx`
    update messaging.documents
       set moderation_status = ${decision}::messaging.moderation_status,
           moderated_by_agent_id = ${agentA}, moderated_at = now(),
           rejection_reason_code = case when ${decision} = 'rejected' then 'hors_sujet' end,
           available_at = case when ${decision} = 'approved' then now() end
     where id = ${document}`;
}

async function messagesOf(tx: Tx, t: Thread): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::int as n from messaging.messages where conversation_id = ${t.conversation}`;
  return row?.n ?? -1;
}

// L4I-T1 the catalogue and the reservation ------------------------------------------------------------

describe("L4I-T1 the labels, the reasons and the reservation (0444; 12 RG68 to RG70; CA41)", () => {
  it("L4I-T1 CA41 holds six labels (autre alone with a comment) and six rejection reasons; contrat, devis and facture are never labels; no member reads the lists", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const labels = await asIntroOwner(
        tx,
        "select code, requires_comment from messaging.document_labels where is_active " +
          "order by sort_order",
      );
      const reasons = await asIntroOwner(
        tx,
        "select code from messaging.document_rejection_reasons where is_active order by sort_order",
      );
      return {
        labels: rowsOf(labels),
        reasons: rowsOf(reasons),
        devis: detailOf(
          await run(
            tx,
            "insert into messaging.document_labels (code, label_key, sort_order) " +
              "values ('devis', 'document.label.devis', 7)",
          ),
        ),
        contrat: detailOf(
          await reserve(tx, t, "creator", "common", { label: "contrat" }),
        ),
        facture: detailOf(
          await reserve(tx, t, "creator", "common", { label: "facture" }),
        ),
        memberReadsLabels: detailOf(
          await asMember(
            tx,
            "creator",
            t.creator,
            "select code from messaging.document_labels",
            [],
          ),
        ),
      };
    });
    expect(outcome).toEqual({
      labels: [
        { code: "brief", requires_comment: false },
        { code: "moodboard", requires_comment: false },
        { code: "exemple_de_contenu", requires_comment: false },
        { code: "charte_de_marque", requires_comment: false },
        { code: "planning", requires_comment: false },
        { code: "autre", requires_comment: true },
      ],
      reasons: [
        { code: "illisible" },
        { code: "hors_sujet" },
        { code: "coordonnees_dans_le_document" },
        { code: "format_non_conforme" },
        { code: "contenu_contractuel" },
        { code: "autre" },
      ],
      devis: "23514 document_labels_never_contractual",
      contrat: "22023 label_invalid",
      facture: "22023 label_invalid",
      memberReadsLabels: "42501",
    });
  });

  it("L4I-T1 refuses the label autre without a comment (absent or blank) and a comment above 500; keeps a trimmed comment on autre", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const refused = {
        absent: detailOf(
          await reserve(tx, t, "creator", "common", { label: "autre" }),
        ),
        blank: detailOf(
          await reserve(tx, t, "creator", "common", {
            label: "autre",
            comment: "   ",
          }),
        ),
        long: detailOf(
          await reserve(tx, t, "creator", "common", {
            label: "autre",
            comment: "x".repeat(501),
          }),
        ),
        longOnBrief: detailOf(
          await reserve(tx, t, "creator", "common", {
            label: "brief",
            comment: "x".repeat(501),
          }),
        ),
      };
      const kept = await deposit(tx, t, "creator", "creator_private", {
        label: "autre",
        comment: "  Un visuel de référence  ",
      });
      const listed = await asMember(tx, "creator", t.creator, LIST, [
        t.conversation,
        null,
      ]);
      return {
        refused,
        listed:
          listed.outcome === "rows"
            ? listed.rows.map((row) => [row.label_code, row.label_comment])
            : detailOf(listed),
        keptState: kept.state,
      };
    });
    expect(outcome).toEqual({
      refused: {
        absent: "22023 label_comment_required",
        blank: "22023 label_comment_required",
        long: "22023 label_comment_invalid",
        longOnBrief: "22023 label_comment_invalid",
      },
      listed: [["autre", "Un visuel de référence"]],
      keptState: "available",
    });
  });

  it("L4I-T1 reserves with a key computed by the base (<conversation>/<upload>.webp); a replay of the key is in progress, then replayed with its document; another channel or no key is refused; the attempt is counted once", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const key = randomUUID();
      const begun = await reserve(
        tx,
        t,
        "creator",
        "common",
        { bytes: 1500 },
        key,
      );
      if (begun.outcome !== "rows") throw new Error(detailOf(begun));
      const row = begun.rows[0] ?? {};
      const upload = String(row.upload_id);
      const inProgress = detailOf(
        await reserve(tx, t, "creator", "common", {}, key),
      );
      const otherChannel = detailOf(
        await reserve(tx, t, "creator", "creator_private", {}, key),
      );
      const noKey = detailOf(
        await asMember(tx, "creator", t.creator, BEGIN, [
          t.conversation,
          "common",
          "brief",
          null,
          null,
          1000,
          null,
        ]),
      );
      const store = rowsOf(
        await asMember(tx, "creator", t.creator, STORE, stored(upload)),
      );
      const replayed = rowsOf(
        await reserve(tx, t, "creator", "common", {}, key),
      );
      const storedAgain = rowsOf(
        await asMember(tx, "creator", t.creator, STORE, stored(upload)),
      );
      const [usage] = await tx<
        { upload_count: number; received_bytes: string }[]
      >`
        select upload_count, received_bytes::text as received_bytes
          from profiles.storage_daily_usage
         where account_id = ${t.creator} and bucket_id = 'message-documents'`;
      const [line] = await tx<{ state: string; texts: number }[]>`
        select state::text as state, num_nonnulls(label_comment, original_filename)::int as texts
          from messaging.document_uploads where id = ${upload}`;
      return {
        begun: { ...row, upload_id: "upload" },
        keyIsComputed: row.object_key === `${t.conversation}/${upload}.webp`,
        inProgress,
        otherChannel,
        noKey,
        store: Array.isArray(store)
          ? store.map((r) => ({ ...r, document_id: r.document_id === upload }))
          : store,
        replayed: Array.isArray(replayed)
          ? replayed.map((r) => ({
              outcome: r.outcome,
              same: r.upload_id === upload && r.document_id === upload,
              key: r.object_key === `${t.conversation}/${upload}.webp`,
            }))
          : replayed,
        storedAgain: Array.isArray(storedAgain)
          ? storedAgain.map((r) => [
              r.outcome,
              r.state,
              r.document_id === upload,
            ])
          : storedAgain,
        usage,
        line,
      };
    });
    expect(outcome).toEqual({
      begun: {
        outcome: "begun",
        upload_id: "upload",
        object_key: expect.stringMatching(/\.webp$/) as unknown,
        document_id: null,
      },
      keyIsComputed: true,
      inProgress: "55000 upload_in_progress",
      otherChannel: "22023 idempotency_key_conflict",
      noKey: "22023 idempotency_key_required",
      store: [
        {
          outcome: "stored",
          document_id: true,
          state: "pending",
          available_at: null,
        },
      ],
      replayed: [{ outcome: "replayed", same: true, key: true }],
      storedAgain: [["replayed", "pending", true]],
      usage: { upload_count: 1, received_bytes: "1500" },
      line: { state: "stored", texts: 0 },
    });
  });

  it("L4I-T1 checks what the confirmation carries (type, size, dimensions, SHA-256); another's upload is not found; a failed upload is never stored; refused bytes delete the line", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const upload = valueOf(
        await reserve(tx, t, "creator", "common"),
        "upload_id",
      );
      const good = stored(upload);
      const store = (values: Parameter[]) =>
        asMember(tx, "creator", t.creator, STORE, values).then(detailOf);
      const refused = {
        type: await store([upload, "image/gif", ...good.slice(2)]),
        size: await store([upload, good[1], 8388609, ...good.slice(3)]),
        width: await store([upload, good[1], good[2], 16384, 480, good[5]]),
        pixels: await store([upload, good[1], good[2], 16000, 16000, good[5]]),
        sha: await store([upload, good[1], good[2], good[3], good[4], "ABC"]),
        another: detailOf(
          await asMember(tx, "advertiser", t.advertiser, STORE, good),
        ),
      };
      const failed = valueOf(
        await reserve(tx, t, "creator", "common"),
        "upload_id",
      );
      const fail = valueOf(
        await asMember(tx, "creator", t.creator, FAIL, [failed]),
        "done",
      );
      const failedStore = await store(stored(failed));
      const discarded = valueOf(
        await reserve(tx, t, "creator", "common"),
        "upload_id",
      );
      const discard = valueOf(
        await asMember(tx, "creator", t.creator, DISCARD, [discarded]),
        "done",
      );
      const [states] = await tx<
        { failed: string; discarded: number; texts: number }[]
      >`
        select (select state::text from messaging.document_uploads where id = ${failed}) as failed,
               (select count(*)::int from messaging.document_uploads where id = ${discarded})
                 as discarded,
               (select num_nonnulls(label_comment, original_filename)::int
                  from messaging.document_uploads where id = ${failed}) as texts`;
      const storedNow = await store(good);
      const discardStored = valueOf(
        await asMember(tx, "creator", t.creator, DISCARD, [upload]),
        "done",
      );
      return {
        refused,
        fail,
        failedStore,
        discard,
        states,
        storedNow,
        discardStored,
      };
    });
    expect(outcome).toEqual({
      refused: {
        type: "22023 content_type_invalid",
        size: "22023 byte_size_invalid",
        width: "22023 dimensions_invalid",
        pixels: "22023 dimensions_invalid",
        sha: "22023 sha256_invalid",
        another: "42501 document_not_found",
      },
      fail: "true",
      failedStore: "55000 upload_failed",
      discard: "true",
      states: { failed: "purging", discarded: 0, texts: 0 },
      storedNow: "ok",
      discardStored: "false",
    });
  });
});

// L4I-T1 the review, the aparté and the other party --------------------------------------------------

describe("L4I-T1 the other party learns nothing before available_at (0444; 12 RG71 to RG74; TB1, TB2; CA37, CA82, CA83)", () => {
  it("L4I-T1 TB1 CA37 CA82 a party's document in common is pending with the deadline of queue 11 and writes no message: the other party's raw payload is identical (list, frame, threads, activity, unread, documents) and the owner's policy reads nothing in its session", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      // a message of the brand first, so the creator's unread count and the activity are not empty
      await asMember(tx, "advertiser", t.advertiser, MEMBER_SEND, [
        t.conversation,
        "common",
        "Bonjour, voici le brief.",
        randomUUID(),
      ]);
      const before = await payloadOf(tx, t, "advertiser");
      const creatorBefore = await payloadOf(tx, t, "creator");
      const messages = await messagesOf(tx, t);
      const document = await deposit(tx, t, "creator", "common");
      const after = await payloadOf(tx, t, "advertiser");
      const creatorAfter = await payloadOf(tx, t, "creator");
      const [row] = await tx<Row[]>`
        select moderation_status::text as moderation_status, available_at,
               review_due_at = backoffice.business_deadline('documents', created_at, 480) as due,
               review_due_at > created_at as later
          from messaging.documents where id = ${document.id}`;
      const own = await asMember(tx, "creator", t.creator, LIST, [
        t.conversation,
        "common",
      ]);
      return {
        document: { state: document.state, availableAt: document.availableAt },
        row,
        sameForTheBrand: JSON.stringify(after) === JSON.stringify(before),
        brandDocuments: after.documents,
        creatorUnchangedButDocuments:
          JSON.stringify({ ...creatorAfter, documents: null }) ===
          JSON.stringify({ ...creatorBefore, documents: null }),
        noMessage: (await messagesOf(tx, t)) === messages,
        ownList:
          own.outcome === "rows"
            ? own.rows.map((r) => ({
                ...r,
                document_id: r.document_id === document.id,
                deposited_at: r.deposited_at instanceof Date,
              }))
            : detailOf(own),
        ownerForTheBrand: await ownerSees(tx, "advertiser", t.advertiser, [
          document.id,
        ]),
        ownerForTheCreator: (
          await ownerSees(tx, "creator", t.creator, [document.id])
        ).length,
        brandOpens: detailOf(
          await asMember(tx, "advertiser", t.advertiser, OPEN, [document.id]),
        ),
      };
    });
    expect(outcome).toEqual({
      document: { state: "pending", availableAt: null },
      row: {
        moderation_status: "pending",
        available_at: null,
        due: true,
        later: true,
      },
      sameForTheBrand: true,
      brandDocuments: [],
      creatorUnchangedButDocuments: true,
      noMessage: true,
      ownList: [
        {
          document_id: true,
          channel: "common",
          uploader_role: "creator",
          is_mine: true,
          state: "pending",
          label_code: "brief",
          label_comment: null,
          rejection_reason_code: null,
          byte_size: 2048,
          width: 640,
          height: 480,
          deposited_at: true,
          available_at: null,
        },
      ],
      ownerForTheBrand: [],
      ownerForTheCreator: 1,
      brandOpens: "42501 document_not_found",
    });
  });

  it("L4I-T1 RG73 RG74 approved, the document is the other party's, dated by available_at alone (no deposit date, review nor reason); rejected, it stays invisible to it and its depositor reads the reason", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const approved = await deposit(tx, t, "creator", "common");
      const rejected = await deposit(tx, t, "creator", "common", {
        label: "planning",
      });
      await review(tx, approved.id, "approved");
      await review(tx, rejected.id, "rejected");
      const brand = await asMember(tx, "advertiser", t.advertiser, LIST, [
        t.conversation,
        null,
      ]);
      const creator = await asMember(tx, "creator", t.creator, LIST, [
        t.conversation,
        "common",
      ]);
      const shape = (rows: Outcome<Row>) =>
        rows.outcome === "rows"
          ? rows.rows
              .map((r) => ({
                which: r.document_id === approved.id ? "approved" : "rejected",
                is_mine: r.is_mine,
                state: r.state,
                reason: r.rejection_reason_code,
                deposited: r.deposited_at !== null,
                dated: r.available_at !== null,
              }))
              .sort((a, b) => a.which.localeCompare(b.which))
          : detailOf(rows);
      return {
        brand: shape(brand),
        creator: shape(creator),
        brandOpensRejected: detailOf(
          await asMember(tx, "advertiser", t.advertiser, OPEN, [rejected.id]),
        ),
        ownerForTheBrand: (
          await ownerSees(tx, "advertiser", t.advertiser, [
            approved.id,
            rejected.id,
          ])
        ).map((id) => (id === approved.id ? "approved" : "rejected")),
      };
    });
    expect(outcome).toEqual({
      brand: [
        {
          which: "approved",
          is_mine: false,
          state: "available",
          reason: null,
          deposited: false,
          dated: true,
        },
      ],
      creator: [
        {
          which: "approved",
          is_mine: true,
          state: "available",
          reason: null,
          deposited: true,
          dated: true,
        },
        {
          which: "rejected",
          is_mine: true,
          state: "rejected",
          reason: "hors_sujet",
          deposited: true,
          dated: false,
        },
      ],
      brandOpensRejected: "42501 document_not_found",
      ownerForTheBrand: ["approved"],
    });
  });

  it("L4I-T1 TB2 CA83 a document in the creator's aparté is available at its deposit, never queued, with document.shared {document_id, uploader_role} in that channel; the brand's payload is identical and the aparté stays closed to it", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const before = await payloadOf(tx, t, "advertiser");
      const document = await deposit(tx, t, "creator", "creator_private");
      const after = await payloadOf(tx, t, "advertiser");
      const [row] = await tx<Row[]>`
        select moderation_status, review_due_at, available_at = created_at as at_deposit
          from messaging.documents where id = ${document.id}`;
      const thread = await asMember(tx, "creator", t.creator, THREAD, [
        t.conversation,
        "creator_private",
      ]);
      const [raw] = await tx<{ system_params: Row }[]>`
        select system_params from messaging.messages
         where conversation_id = ${t.conversation} and system_event_code = 'document.shared'`;
      return {
        state: document.state,
        row,
        cards:
          thread.outcome === "rows"
            ? thread.rows.map((r) => [
                r.kind,
                r.system_event_code,
                r.system_params,
              ])
            : detailOf(thread),
        raw: raw?.system_params,
        sameForTheBrand: JSON.stringify(after) === JSON.stringify(before),
        brandOpens: detailOf(
          await asMember(tx, "advertiser", t.advertiser, OPEN, [document.id]),
        ),
        brandAparte: detailOf(
          await asMember(tx, "advertiser", t.advertiser, LIST, [
            t.conversation,
            "creator_private",
          ]),
        ),
        ownerForTheBrand: await ownerSees(tx, "advertiser", t.advertiser, [
          document.id,
        ]),
        creatorOpens: rowsOf(
          await asMember(tx, "creator", t.creator, OPEN, [document.id]),
        ),
        documentId: document.id,
        conversation: t.conversation,
      };
    });
    expect(outcome).toEqual({
      state: "available",
      row: { moderation_status: null, review_due_at: null, at_deposit: true },
      cards: [
        [
          "system",
          "document.shared",
          { document_id: outcome.documentId, uploader_role: "creator" },
        ],
      ],
      raw: { document_id: outcome.documentId, uploader_role: "creator" },
      sameForTheBrand: true,
      brandOpens: "42501 document_not_found",
      brandAparte: "42501 channel_forbidden",
      ownerForTheBrand: [],
      creatorOpens: [
        {
          object_key: `${outcome.conversation}/${outcome.documentId}.webp`,
          content_type: "image/webp",
          byte_size: 2048,
          width: 640,
          height: 480,
        },
      ],
      documentId: outcome.documentId,
      conversation: outcome.conversation,
    });
  });

  it("L4I-T1 modele §6: a member reads the document_id of a card (a UUID), never another identifier", async () => {
    const outcome = await scenario(async (tx) => {
      const id = randomUUID();
      return {
        kept: rowsOf(
          await asIntroOwner(
            tx,
            "select messaging.member_system_params($1::text::jsonb) as p",
            [
              JSON.stringify({
                document_id: id,
                uploader_role: "creator",
                account_id: randomUUID(),
                uploaded_by: randomUUID(),
              }),
            ],
          ),
        ),
        notAUuid: rowsOf(
          await asIntroOwner(
            tx,
            "select messaging.member_system_params($1::text::jsonb) as p",
            [
              JSON.stringify({
                document_id: "../other.webp",
                uploader_role: "creator",
              }),
            ],
          ),
        ),
        id,
      };
    });
    expect(outcome).toEqual({
      kept: [{ p: { document_id: outcome.id, uploader_role: "creator" } }],
      notAUuid: [{ p: { uploader_role: "creator" } }],
      id: outcome.id,
    });
  });
});

// L4I-T1 the original name, the download, the rights --------------------------------------------------

describe("L4I-T1 the original name, the download line and the rights (0444; 12 RG69, RG75; TB7)", () => {
  it("L4I-T1 TB7 no member, agent nor administrator role holds a grant on original_filename, nor the owner of the doors a read of it; no door serves a name, an account nor a date of the table; the name is kept cleaned for the agent", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const document = await deposit(tx, t, "creator", "creator_private", {
        filename: "  brief\u0007 final\u001b.png",
      });
      const [privileges] = await tx<{ granted: string[] }[]>`
        select coalesce(array_agg(r.rolname || ':' || c.tbl order by r.rolname, c.tbl)
                          filter (where pg_catalog.has_column_privilege(r.rolname, c.tbl,
                                    'original_filename', 'SELECT,INSERT,UPDATE,REFERENCES')),
                        '{}') as granted
          from pg_catalog.pg_roles r
         cross join (values ('messaging.documents'), ('messaging.document_uploads')) c (tbl)
         where r.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                             'influx_admin', 'influx_worker', 'anon', 'authenticated',
                             'service_role')`;
      const [ownerReads] = await tx<{ reads: boolean }[]>`
        select pg_catalog.has_column_privilege('influx_intro_owner', 'messaging.documents',
                                               'original_filename', 'SELECT') as reads`;
      const [columns] = await tx<{ names: string[] }[]>`
        select array_agg(distinct n.arg order by n.arg) as names
          from pg_catalog.pg_proc p
         cross join lateral rows from (pg_catalog.unnest(p.proargnames),
                                       pg_catalog.unnest(p.proargmodes)) n (arg, mode)
         where p.pronamespace = 'messaging'::regnamespace
           and p.proname in ('begin_document_upload', 'store_document', 'list_my_documents',
                             'open_my_document')
           and n.mode = 't'`;
      const [name] = await tx<{ original_filename: string }[]>`
        select original_filename from messaging.documents where id = ${document.id}`;
      return {
        granted: privileges?.granted,
        ownerReads: ownerReads?.reads,
        leaking: (columns?.names ?? []).filter((column) =>
          /filename|original|account|sender|email|phone|created|moderat|review|claim/.test(
            column,
          ),
        ),
        name: name?.original_filename,
      };
    });
    expect(outcome).toEqual({
      granted: [],
      ownerReads: false,
      leaking: [],
      name: "brief final.png",
    });
  });

  it("L4I-T1 RG75 writes the download line before the key: one line per read, the session and the request; if the line fails nothing is served", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const document = await deposit(tx, t, "creator", "creator_private");
      const session = randomUUID();
      const request = { session, requestId: "req-l4i-t1" };
      const first = rowsOf(
        await asMember(tx, "creator", t.creator, OPEN, [document.id], request),
      );
      const second = detailOf(
        await asMember(tx, "creator", t.creator, OPEN, [document.id], request),
      );
      const lines = await tx<Row[]>`
        select conversation_id::text = ${t.conversation} as conversation, channel::text as channel,
               downloaded_by_account_id::text = ${t.creator} as mine,
               downloader_role::text as role, purpose, reason_code, session_id::text as session_id,
               request_id
          from messaging.document_downloads where document_id = ${document.id}`;
      // the line cannot be written: the door raises, the key is never returned
      await tx.unsafe(
        "create function messaging.l4i_t1_refuse_download() returns trigger language plpgsql " +
          "as $$ begin raise exception 'download line refused' using errcode = 'P0001'; end $$",
      );
      await tx.unsafe(
        "create trigger l4i_t1_refuse_download before insert on messaging.document_downloads " +
          "for each row execute function messaging.l4i_t1_refuse_download()",
      );
      const refused = await asMember(
        tx,
        "creator",
        t.creator,
        OPEN,
        [document.id],
        request,
      );
      const [count] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.document_downloads
         where document_id = ${document.id}`;
      return {
        served: Array.isArray(first) ? first.length : first,
        second,
        lines,
        refused: refused.outcome === "error" ? refused.code : "served",
        count: count?.n,
        session,
      };
    });
    const line = {
      conversation: true,
      channel: "creator_private",
      mine: true,
      role: "creator",
      purpose: "member",
      reason_code: null,
      session_id: outcome.session,
      request_id: "req-l4i-t1",
    };
    expect(outcome).toEqual({
      served: 1,
      second: "ok",
      lines: [line, line],
      refused: "P0001",
      count: 2,
      session: outcome.session,
    });
  });

  it("L4I-T1 modele §4: no execution role reads or writes the five tables but through the doors; an agent neither (line 02)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const tables = [
        "messaging.document_labels",
        "messaging.document_rejection_reasons",
        "messaging.document_uploads",
        "messaging.documents",
        "messaging.document_downloads",
      ];
      const refused: Record<string, string[]> = {};
      for (const table of tables) {
        refused[table] = [
          detailOf(
            await asMember(
              tx,
              "creator",
              t.creator,
              `select 1 from ${table} limit 1`,
              [],
            ),
          ),
          detailOf(
            await asMember(
              tx,
              "advertiser",
              t.advertiser,
              `select 1 from ${table} limit 1`,
              [],
            ),
          ),
          detailOf(await asAgent(tx, `select 1 from ${table} limit 1`, [])),
        ];
      }
      return refused;
    });
    expect(Object.values(outcome)).toEqual(
      Array.from({ length: 5 }, () => ["42501", "42501", "42501"]),
    );
  });
});

// L4I-T1 the cap, the conditions, the quota, the guards ------------------------------------------------

describe("L4I-T1 the cap, the write conditions, the quota and the guards (0444; 12 RG68; TB3; CA84)", () => {
  it("L4I-T1 TB3 CA84 refuses the eleventh upload of a depositor in a conversation, every channel counted (55000 document_cap_reached); the other party still deposits; a failed or refused upload frees its place", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const uploads: string[] = [];
      for (let index = 0; index < 9; index += 1) {
        uploads.push(
          valueOf(await reserve(tx, t, "creator", "common"), "upload_id"),
        );
      }
      await deposit(tx, t, "creator", "creator_private");
      const eleventh = detailOf(
        await reserve(tx, t, "creator", "creator_private"),
      );
      const brand = detailOf(await reserve(tx, t, "advertiser", "common"));
      await asMember(tx, "creator", t.creator, FAIL, [uploads[0]]);
      const afterFail = detailOf(await reserve(tx, t, "creator", "common"));
      const again = detailOf(await reserve(tx, t, "creator", "common"));
      await asMember(tx, "creator", t.creator, DISCARD, [uploads[1]]);
      const afterDiscard = detailOf(await reserve(tx, t, "creator", "common"));
      const [count] = await tx<{ n: number }[]>`
        select count(*)::int as n from messaging.document_uploads
         where conversation_id = ${t.conversation} and uploaded_by_account_id = ${t.creator}
           and state in ('uploading', 'stored')`;
      return {
        eleventh,
        brand,
        afterFail,
        again,
        afterDiscard,
        count: count?.n,
      };
    });
    expect(outcome).toEqual({
      eleventh: "55000 document_cap_reached",
      brand: "ok",
      afterFail: "ok",
      again: "55000 document_cap_reached",
      afterDiscard: "ok",
      count: 10,
    });
  });

  it("L4I-T1 deposits under the conditions of a message: an aparté of the other side, a thread it is not in, a paused thread (common; its aparté stays open), a blocked pair (common), a closed thread (both, at the confirmation too)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const stranger = await newAccount(tx, "creator");
      const otherAparte = detailOf(
        await reserve(tx, t, "creator", "advertiser_private"),
      );
      const notIn = detailOf(
        await asMember(tx, "creator", stranger, BEGIN, [
          t.conversation,
          "common",
          "brief",
          null,
          null,
          1000,
          randomUUID(),
        ]),
      );
      await asAgent(tx, PAUSE, [
        t.conversation,
        "attente_element_marque",
        null,
      ]);
      const paused = {
        common: detailOf(await reserve(tx, t, "creator", "common")),
        aparte: detailOf(await reserve(tx, t, "creator", "creator_private")),
      };
      const blockedThread = await openThread(tx);
      await asMember(tx, "creator", blockedThread.creator, BLOCK, [
        blockedThread.conversation,
        "not_interested",
        null,
      ]);
      const blocked = {
        common: detailOf(
          await reserve(tx, blockedThread, "advertiser", "common"),
        ),
        aparte: detailOf(
          await reserve(tx, blockedThread, "advertiser", "advertiser_private"),
        ),
      };
      const closedThread = await openThread(tx);
      const reserved = valueOf(
        await reserve(tx, closedThread, "advertiser", "advertiser_private"),
        "upload_id",
      );
      await asAgent(tx, CLOSE, [
        closedThread.conversation,
        "affaire_signee",
        null,
      ]);
      const closed = {
        common: detailOf(await reserve(tx, closedThread, "creator", "common")),
        aparte: detailOf(
          await reserve(tx, closedThread, "creator", "creator_private"),
        ),
        store: detailOf(
          await asMember(
            tx,
            "advertiser",
            closedThread.advertiser,
            STORE,
            stored(reserved),
          ),
        ),
      };
      return { otherAparte, notIn, paused, blocked, closed };
    });
    expect(outcome).toEqual({
      otherAparte: "42501 channel_forbidden",
      notIn: "42501 conversation_not_found",
      paused: { common: "55000 conversation_paused", aparte: "ok" },
      blocked: { common: "55000 pair_blocked", aparte: "ok" },
      closed: {
        common: "55000 conversation_not_writable",
        aparte: "55000 conversation_not_writable",
        store: "55000 conversation_not_writable",
      },
    });
  });

  it("L4I-T1 RG103 refuses a deposit while the supervision notice in force is not acknowledged (55000 notice_required)", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      await tx`
        update identity.terms_versions
           set effective_to = greatest(effective_from + interval '1 second', now())
         where document_kind = 'supervision_notice' and effective_to is null`;
      const label = `l4i-01-${randomUUID().slice(0, 8)}`;
      const text = `# ${label}\n\nNotice d’essai L4I.\n`;
      await tx.unsafe(
        "insert into identity.terms_versions " +
          "(document_kind, locale, version_label, content_uri, content_hash, requires_acceptance, " +
          " published_at, effective_from, effective_to, content) " +
          "values ('supervision_notice', 'fr', $1, $2, sha256(convert_to($3, 'UTF8')), false, " +
          "        now() - interval '2 days', now() - interval '2 days', null, $3)",
        [label, `legal/supervision_notice/fr/${label}.md`, text],
      );
      return {
        due: detailOf(await reserve(tx, t, "creator", "creator_private")),
      };
    });
    expect(outcome).toEqual({ due: "55000 notice_required" });
  });

  it("L4I-T1 modele §2: counts 20 deposits and 80 MiB received per account and UTC day before decoding (54000 upload_quota_exceeded uploads, bytes); a size outside 1 to 8 MiB is refused", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const setUsage = (uploads: number, bytes: number) => tx`
        insert into profiles.storage_daily_usage
          (account_id, bucket_id, usage_day, upload_count, received_bytes)
        values (${t.creator}, 'message-documents', (now() at time zone 'UTC')::date, ${uploads},
                ${bytes})
        on conflict (account_id, bucket_id, usage_day)
        do update set upload_count = excluded.upload_count,
                      received_bytes = excluded.received_bytes`;
      const empty = detailOf(
        await reserve(tx, t, "creator", "common", { bytes: 0 }),
      );
      const tooLarge = detailOf(
        await reserve(tx, t, "creator", "common", { bytes: 8388609 }),
      );
      await setUsage(20, 0);
      const uploads = detailOf(await reserve(tx, t, "creator", "common"));
      await setUsage(19, 83886080 - 999);
      const bytes = detailOf(
        await reserve(tx, t, "creator", "common", { bytes: 1000 }),
      );
      const atFrontier = detailOf(
        await reserve(tx, t, "creator", "common", { bytes: 999 }),
      );
      const [usage] = await tx<
        { upload_count: number; received_bytes: string }[]
      >`
        select upload_count, received_bytes::text as received_bytes
          from profiles.storage_daily_usage
         where account_id = ${t.creator} and bucket_id = 'message-documents'`;
      return { empty, tooLarge, uploads, bytes, atFrontier, usage };
    });
    expect(outcome).toEqual({
      empty: "22023 received_bytes",
      tooLarge: "22023 received_bytes",
      uploads: "54000 uploads",
      bytes: "54000 bytes",
      atFrontier: "ok",
      usage: { upload_count: 20, received_bytes: "83886080" },
    });
  });

  it("L4I-T1 04 §5.7.2 (2): the channel and the content of a document never change, its available_at is written once, its decision once; neither a document nor a download is deleted, a download never changed; an upload moves forward", async () => {
    const outcome = await scenario(async (tx) => {
      const t = await openThread(tx);
      const aparte = await deposit(tx, t, "creator", "creator_private");
      const common = await deposit(tx, t, "creator", "common");
      await asMember(tx, "creator", t.creator, OPEN, [aparte.id]);
      const attempt = (statement: string) => run(tx, statement).then(detailOf);
      await review(tx, common.id, "rejected");
      return {
        channel: await attempt(
          `update messaging.documents set channel = 'common', moderation_status = 'pending', ` +
            `review_due_at = now() where id = '${aparte.id}'`,
        ),
        content: await attempt(
          `update messaging.documents set sha256 = repeat('b', 64) where id = '${aparte.id}'`,
        ),
        availableTwice: await attempt(
          `update messaging.documents set available_at = now() + interval '1 hour' ` +
            `where id = '${aparte.id}'`,
        ),
        decisionTwice: await attempt(
          `update messaging.documents set moderation_status = 'approved', ` +
            `rejection_reason_code = null, available_at = now() where id = '${common.id}'`,
        ),
        deleteDocument: await attempt(
          `delete from messaging.documents where id = '${aparte.id}'`,
        ),
        updateDownload: await attempt(
          `update messaging.document_downloads set purpose = 'review' ` +
            `where document_id = '${aparte.id}'`,
        ),
        deleteDownload: await attempt(
          `delete from messaging.document_downloads where document_id = '${aparte.id}'`,
        ),
        uploadBack: await attempt(
          `update messaging.document_uploads set state = 'uploading' where id = '${aparte.id}'`,
        ),
        uploadChannel: await attempt(
          `update messaging.document_uploads set channel = 'common' where id = '${aparte.id}'`,
        ),
        uploadPurging: await attempt(
          `update messaging.document_uploads set state = 'purging' where id = '${aparte.id}'`,
        ),
      };
    });
    expect(outcome).toEqual({
      channel: "42501",
      content: "42501",
      availableTwice: "55000 document_available_once",
      decisionTwice: "55000 already_decided",
      deleteDocument: "42501",
      updateDownload: "42501",
      deleteDownload: "42501",
      uploadBack: "55000 document_upload_state",
      uploadChannel: "42501",
      uploadPurging: "ok",
    });
  });
});

// L4I-T1 the race: two connections that commit --------------------------------------------------------

/** The holder of the lock the racers wait behind, and the two racers, each committing on its own connection. */
const holder = connectAsLocalSuperuser({ max: 1 });
const racers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed when the file ends (the accounts stay, as in the other committing files). */
const committed = {
  introductions: [] as string[],
  conversations: [] as string[],
  accounts: [] as string[],
};

afterAll(async () => {
  await Promise.all([holder, ...racers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.introductions.length === 0) return;
  const ids = committed.introductions;
  const threads = committed.conversations;
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    await tx`delete from messaging.document_downloads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.documents where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.document_uploads where conversation_id = any(${threads}::uuid[])`;
    await tx`
      delete from profiles.storage_daily_usage
       where account_id = any(${committed.accounts}::uuid[]) and bucket_id = 'message-documents'`;
    await tx`
      delete from leads.outbox_events
       where payload ->> 'conversation_id' = any(${threads}::text[])`;
    await tx`delete from messaging.conversation_access_log where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.messages where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_channel_activity where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_reads where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversation_participants where conversation_id = any(${threads}::uuid[])`;
    await tx`delete from messaging.conversations where id = any(${threads}::uuid[])`;
    await tx`delete from backoffice.ownership_assignments where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
  });
});

/** A thread written and COMMITTED, for the racers to read. */
async function committedThread(): Promise<Thread> {
  const thread = await localSuperuser().begin((tx) => openThread(tx));
  committed.introductions.push(thread.introduction);
  committed.conversations.push(thread.conversation);
  committed.accounts.push(thread.advertiser, thread.creator);
  return thread;
}

describe("L4I-T1 the race of the cap (0444; 12 RG68; TB3)", () => {
  it("L4I-T1 TB3 two deposits of a depositor at the ninth, at once: one is reserved, the other is refused 55000 document_cap_reached, ten at most", async () => {
    const t = await committedThread();
    await localSuperuser().begin(async (tx) => {
      for (let index = 0; index < 9; index += 1) {
        valueOf(await reserve(tx, t, "creator", "common"), "upload_id");
      }
    });
    let pending: Promise<string>[] = [];
    let waiting = 0;
    // the first racer waits behind the advisory lock of the pair, the second behind the first (the
    // row of its daily usage); the first one released counts and writes, the second counts ten
    await holder.begin(async (held) => {
      await held`
        select pg_catalog.pg_advisory_xact_lock(
          pg_catalog.hashtextextended(
            ${`messaging.document_cap:${t.conversation}:${t.creator}`}::text, 0))`;
      pending = racers.map((sql) =>
        sql.begin(async (tx) =>
          detailOf(await reserve(tx, t, "creator", "common")),
        ),
      );
      waiting = await lockWaitersBehind(
        localSuperuser(),
        await backendPid(held),
        2,
      );
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual(["55000 document_cap_reached", "ok"]);
    const [row] = await localSuperuser()<{ active: number }[]>`
      select count(*)::int as active from messaging.document_uploads
       where conversation_id = ${t.conversation} and uploaded_by_account_id = ${t.creator}
         and state in ('uploading', 'stored')`;
    expect(row).toEqual({ active: 10 });
  });
});
