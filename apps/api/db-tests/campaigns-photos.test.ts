// RUG fix-7 — the photos of a campaign, three at most, under RLS (0340; D99, founder 2026-12-08:
// « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les visuels des
// créateurs », readings (b), (c), (d); 09 RG45 amended; 04 §5.4; 03 §3.3; 18 T9.3, T9.8, T9.9, T14).
//   RUG-fix-7  campaigns.campaign_photos and the five doors of the brand: three places in the order of
//              deposit, the fourth refused, an upload in progress holding a place; the key generated
//              by the base (campaign/<id>.webp); the freeze of 0303 (draft and refused only); another
//              brand's, unknown and withdrawn campaigns as one (42501); the quotas of the bucket
//              portfolio shared (54000); discard, failure and the window of an upload; the removal
//              compacting the places; the withdrawal of the campaign; the purge of 0242 extended; the
//              export without the key; the erasure; the roles without right; what the base holds.
// Each case runs in a rolled-back transaction of the local superuser, which acts as apps/api does
// (support.ts: actAsMember); the purge runs as the worker, the export and the erasure as E-5.
import {
  accountIdOf,
  CAMPAIGN_IDS,
  CAMPAIGN_PHOTO_IDS,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { createHash, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { putCampaignInState } from "./campaign-publication-kit.ts";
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

const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_IN_PREREQUISITE_STATE = "55000";
const PROGRAM_LIMIT_EXCEEDED = "54000";
const INVALID_PARAMETER_VALUE = "22023";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

const brandA = accountIdOf("advertiser", "a");
const brandB = accountIdOf("advertiser", "b");
const creatorA = accountIdOf("creator", "a");
const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
const adminB = accountIdOf("admin", "b");
const UNKNOWN = "00000000-0000-4000-8000-0000000fffff";

const BEGIN =
  "select photo_id::text as photo_id, object_key " +
  "from campaigns.begin_campaign_photo_upload($1::uuid, $2::integer)";
const STORE =
  "select state, photo_position " +
  "from campaigns.store_campaign_photo($1::uuid, $2::integer, $3::integer, $4::integer, $5::text)";
const REMOVE = "select campaigns.remove_own_campaign_photo($1::uuid) as done";
const DISCARD =
  "select campaigns.discard_campaign_photo_upload($1::uuid) as done";
const FAIL = "select campaigns.fail_campaign_photo_upload($1::uuid) as done";
const WITHDRAW = "select * from campaigns.withdraw_own_campaign($1::uuid)";

beforeAll(async () => {
  await testDataSet();
});

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

type Refusal = {
  outcome: "error";
  code: string;
  message: string;
  detail: string | undefined;
};
type Outcome<T> = { outcome: "rows"; rows: T[] } | Refusal;

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, message and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const result = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...result] as T[] };
  } catch (error) {
    const found = error as { code?: string; message?: string; detail?: string };
    if (found.code === undefined) throw error;
    return {
      outcome: "error",
      code: found.code,
      message: found.message ?? "",
      detail: found.detail,
    };
  }
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome === "error") {
    throw new Error(
      `${outcome.code} ${outcome.message} (${outcome.detail ?? ""})`,
    );
  }
  return outcome.rows;
}

function refused(code: string, message?: string, detail?: string): unknown {
  return expect.objectContaining({
    outcome: "error",
    code,
    ...(message === undefined ? {} : { message }),
    ...(detail === undefined ? {} : { detail }),
  });
}

function asBrand<T>(tx: Tx, account: string, fn: () => Promise<T>): Promise<T> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: account, role: "advertiser", aal: "aal1" },
    fn,
  );
}

function asCreator<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  return actAsMember(
    tx,
    "influx_creator",
    { accountId: creatorA, role: "creator", aal: "aal1" },
    fn,
  );
}

function asAgent<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_agent",
    { accountId: agentA, role: "agent", aal: "aal2" },
    fn,
  );
}

function asAdmin<T>(tx: Tx, account: string, fn: () => Promise<T>): Promise<T> {
  return actAsInternal(
    tx,
    "influx_admin",
    { accountId: account, role: "admin", aal: "aal2" },
    fn,
  );
}

function checksumOf(seed: string): string {
  return createHash("sha256").update(seed).digest("hex");
}

// the fixtures and the doors ---------------------------------------------------------------------

/** A new empty draft of `account`, written as the fixture role (RG108: a draft lacks anything). */
async function draftOf(tx: Tx, account: string = brandA): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id) values (${account})
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  return row.id;
}

/** A new active brand, its profile, written as the fixture role. */
async function newBrand(tx: Tx): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`rug-fix-7-${id}@example.test`}, now(), 'FR', 'fr',
            'RUG fix-7 Person', true, now(), 'business')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'advertiser')`;
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${id}, 'RUG fix-7 Brand')`;
  return id;
}

type Begun = { photo_id: string; object_key: string };

function begin(
  tx: Tx,
  campaign: string,
  account: string = brandA,
  bytes = 40000,
): Promise<Outcome<Begun>> {
  return asBrand(tx, account, () => run<Begun>(tx, BEGIN, [campaign, bytes]));
}

async function begun(
  tx: Tx,
  campaign: string,
  account: string = brandA,
): Promise<string> {
  const [row] = rowsOf(await begin(tx, campaign, account));
  if (row === undefined) throw new Error("no upload");
  return row.photo_id;
}

function store(
  tx: Tx,
  photo: string,
  account: string = brandA,
  sides: readonly [number, number] = [1080, 1350],
  checksum: string = checksumOf(photo),
): Promise<Outcome<{ state: string; photo_position: number }>> {
  return asBrand(tx, account, () =>
    run<{ state: string; photo_position: number }>(tx, STORE, [
      photo,
      20000,
      sides[0],
      sides[1],
      checksum,
    ]),
  );
}

/** A photo begun and stored by `account` on `campaign`: its id. */
async function deposited(
  tx: Tx,
  campaign: string,
  account: string = brandA,
): Promise<string> {
  const photo = await begun(tx, campaign, account);
  rowsOf(await store(tx, photo, account));
  return photo;
}

function door(
  tx: Tx,
  statement: string,
  photo: string,
  account: string = brandA,
): Promise<Outcome<{ done: boolean }>> {
  return asBrand(tx, account, () =>
    run<{ done: boolean }>(tx, statement, [photo]),
  );
}

type Photo = {
  id: string;
  state: string;
  position: number | null;
  object_key: string;
  withdrawn: boolean;
  retention_days: number | null;
  purge_requested: boolean;
  purged: boolean;
};

/** The photos of a campaign, read as the fixture role, in their place then by id. */
async function photosOf(tx: Tx, campaign: string): Promise<Photo[]> {
  return tx<Photo[]>`
    select id::text, state::text, position, object_key, withdrawn_at is not null as withdrawn,
           round(extract(epoch from retention_due_at - now()) / 86400)::int as retention_days,
           purge_requested_at is not null as purge_requested, purged_at is not null as purged
      from campaigns.campaign_photos
     where campaign_id = ${campaign}
     order by position nulls last, id`;
}

async function photoOf(tx: Tx, photo: string): Promise<Photo> {
  const [row] = await tx<Photo[]>`
    select id::text, state::text, position, object_key, withdrawn_at is not null as withdrawn,
           round(extract(epoch from retention_due_at - now()) / 86400)::int as retention_days,
           purge_requested_at is not null as purge_requested, purged_at is not null as purged
      from campaigns.campaign_photos where id = ${photo}`;
  if (row === undefined) throw new Error("no photo");
  return row;
}

type RegisterLine = {
  event_type: string;
  subject_id: string;
  actor_account_id: string | null;
  payload: Record<string, unknown>;
};

async function photoLines(
  tx: Tx,
  photos: readonly string[],
): Promise<RegisterLine[]> {
  return tx<RegisterLine[]>`
    select event_type, subject_id::text, actor_account_id::text as actor_account_id, payload
      from audit.audit_events
     where subject_type = 'campaign_photo' and subject_id = any (${photos as string[]}::uuid[])
     order by seq`;
}

/** What the brand reads of the photos of a campaign. */
async function brandCount(
  tx: Tx,
  campaign: string,
  account: string = brandA,
): Promise<number> {
  return asBrand(tx, account, async () => {
    const [row] = rowsOf(
      await run<{ n: number }>(
        tx,
        "select count(*)::int as n from campaigns.campaign_photos where campaign_id = $1::uuid",
        [campaign],
      ),
    );
    return row?.n ?? -1;
  });
}

// the export and the erasure, as E-5 runs them (the helpers of t8-privacy-execution) ---------------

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

async function inSession<T>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[],
): Promise<Outcome<T>> {
  await bindRequestSession(tx, String(parameters[0]));
  return run<T>(tx, statement, parameters);
}

/** The whole approval: the dual control requested by B, confirmed and consumed by A with R. */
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
  rowsOf(
    await asAdmin(tx, adminA, () =>
      inSession(
        tx,
        "select backoffice.confirm_dual_control($1::uuid, $2::uuid, $3) as mode",
        [sessionId, dualControl, null],
      ),
    ),
  );
  rowsOf(
    await asAdmin(tx, adminA, () =>
      inSession(
        tx,
        "select backoffice.approve_data_request_execution($1::uuid, $2::uuid, $3::uuid, " +
          "$4::backoffice.data_request_type, $5)",
        [sessionId, dualControl, dataRequest, type, "request_instructed"],
      ),
    ),
  );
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

async function exportOf(tx: Tx, account: string): Promise<string> {
  const dataRequest = await deposit(tx, account, "access");
  await approve(tx, dataRequest, "access");
  await execute(tx, dataRequest, NOTICE);
  const [stored] = await tx<{ content: string }[]>`
    select content from privacy.data_exports where request_id = ${dataRequest}`;
  return String(stored?.content);
}

async function eraseOf(tx: Tx, account: string): Promise<void> {
  const dataRequest = await deposit(tx, account, "erasure");
  await approve(tx, dataRequest, "erasure");
  await execute(tx, dataRequest, null);
}

/** An open storage_purge run: its id (a past period, never one the worker opens). */
async function purgeRun(tx: Tx): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values ('storage_purge', '2000-01-01T00') returning id::text as id`;
  if (row === undefined) throw new Error("no run");
  return row.id;
}

// ---------------------------------------------------------------------------------------------
// The doors of the brand (D99, 0340)
// ---------------------------------------------------------------------------------------------

describe("RUG-fix-7 the brand puts up to three photos on its campaign (D99, 09 RG45)", () => {
  it("places three photos in the order of deposit under a key of the base, one register line each; an upload in progress holds a place; the fourth is refused (55000 campaign_photos_full)", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const first = await begin(tx, campaign);
      const firstId = String(rowsOf(first)[0]?.photo_id);
      const stored = await store(tx, firstId);
      const second = await deposited(tx, campaign);
      const third = await begun(tx, campaign);
      const fourthWhileUploading = await begin(tx, campaign);
      rowsOf(await store(tx, third));
      const fourth = await begin(tx, campaign);
      const lines = await photoLines(tx, [firstId, second, third]);
      return {
        begun: rowsOf(first)[0],
        stored: rowsOf(stored),
        firstId,
        photos: await photosOf(tx, campaign),
        ids: [firstId, second, third],
        fourthWhileUploading,
        fourth,
        lines,
        reads: await brandCount(tx, campaign),
      };
    });
    // T9.3, T9.9: the key is the photo's id alone, in the bucket portfolio (D99 (d))
    expect(outcome.begun).toEqual({
      photo_id: outcome.firstId,
      object_key: `campaign/${outcome.firstId}.webp`,
    });
    expect(outcome.stored).toEqual([{ state: "stored", photo_position: 1 }]);
    expect(
      outcome.photos.map((photo) => [photo.id, photo.state, photo.position]),
    ).toEqual(outcome.ids.map((id, index) => [id, "stored", index + 1]));
    for (const photo of outcome.photos) {
      expect(photo.object_key).toBe(`campaign/${photo.id}.webp`);
    }
    expect(outcome.fourthWhileUploading).toEqual(
      refused(
        NOT_IN_PREREQUISITE_STATE,
        "campaign_photos_full",
        "campaign_photos_full",
      ),
    );
    expect(outcome.fourth).toEqual(outcome.fourthWhileUploading);
    // EC-RUG-fix-7-5: one line per photo, the brand its actor, the place only
    expect(outcome.lines).toEqual(
      outcome.ids.map((id, index) => ({
        event_type: "campaign.photo_deposited",
        subject_id: id,
        actor_account_id: brandA,
        payload: { position: index + 1 },
      })),
    );
    expect(outcome.reads).toBe(3);
  });

  it("writes on a draft and on a refused campaign only (the freeze of 0303): submitted, published, paused and closed refuse begin, store and remove (55000 campaign_not_editable); nothing written", async () => {
    const outcome = await scenario(async (tx) => {
      const rejected = await draftOf(tx);
      await putCampaignInState(tx, rejected, "rejected");
      const onRejected = await deposited(tx, rejected);
      const refusals: Record<string, unknown> = {};
      const counts: Record<string, number> = {};
      for (const state of [
        "pending_review",
        "published",
        "paused",
        "closed",
      ] as const) {
        const campaign = await draftOf(tx);
        const placed = await deposited(tx, campaign);
        const uploading = await begun(tx, campaign);
        await putCampaignInState(tx, campaign, state);
        refusals[`${state}.begin`] = await begin(tx, campaign);
        refusals[`${state}.store`] = await store(tx, uploading);
        refusals[`${state}.remove`] = await door(tx, REMOVE, placed);
        const photos = await photosOf(tx, campaign);
        counts[state] = photos.length;
        refusals[`${state}.kept`] = photos.map((photo) => photo.state);
      }
      return {
        onRejected: await photoOf(tx, onRejected),
        refusals,
        counts,
      };
    });
    expect(outcome.onRejected).toMatchObject({ state: "stored", position: 1 });
    for (const state of ["pending_review", "published", "paused", "closed"]) {
      for (const gesture of ["begin", "store", "remove"]) {
        expect(
          outcome.refusals[`${state}.${gesture}`],
          `${state} ${gesture}`,
        ).toEqual(
          refused(
            NOT_IN_PREREQUISITE_STATE,
            "campaign_not_editable",
            "campaign_not_editable",
          ),
        );
      }
      expect(outcome.counts[state], state).toBe(2);
      expect(outcome.refusals[`${state}.kept`], state).toEqual([
        "stored",
        "uploading",
      ]);
    }
  });

  it("T14: another brand's campaign or photo, an unknown one and a withdrawn campaign answer as one (42501 forbidden); a creator and an agent cannot execute the doors", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const photo = await deposited(tx, campaign);
      const uploading = await begun(tx, campaign);
      const withdrawn = await draftOf(tx);
      rowsOf(await asBrand(tx, brandA, () => run(tx, WITHDRAW, [withdrawn])));
      const answers = {
        unknown: await begin(tx, UNKNOWN),
        foreignCampaign: await begin(tx, campaign, brandB),
        withdrawnCampaign: await begin(tx, withdrawn),
        foreignStore: await store(tx, uploading, brandB),
        foreignRemove: await door(tx, REMOVE, photo, brandB),
        unknownStore: await store(tx, UNKNOWN),
        unknownRemove: await door(tx, REMOVE, UNKNOWN),
        foreignDiscard: await door(tx, DISCARD, uploading, brandB),
        foreignFail: await door(tx, FAIL, uploading, brandB),
      };
      const creator = await asCreator(tx, () =>
        run(tx, BEGIN, [campaign, 40000]),
      );
      const agent = await asAgent(tx, () => run(tx, REMOVE, [photo]));
      return {
        answers,
        creator,
        agent,
        photos: (await photosOf(tx, campaign)).map((row) => row.state),
      };
    });
    const forbidden = refused(INSUFFICIENT_PRIVILEGE, "forbidden");
    for (const key of [
      "unknown",
      "foreignCampaign",
      "withdrawnCampaign",
      "foreignStore",
      "foreignRemove",
      "unknownStore",
      "unknownRemove",
    ] as const) {
      expect(outcome.answers[key], key).toEqual(forbidden);
    }
    // the abandon of an upload is the caller's own row or nothing
    expect(outcome.answers.foreignDiscard).toEqual({
      outcome: "rows",
      rows: [{ done: false }],
    });
    expect(outcome.answers.foreignFail).toEqual(outcome.answers.foreignDiscard);
    expect(outcome.creator).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(outcome.agent).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    expect(outcome.photos).toEqual(["stored", "uploading"]);
  });

  it("counts every deposit in the daily quotas of the bucket portfolio, shared with the visuals: the 17th upload and the 64 MiB of the UTC day refused (54000 upload_quota_exceeded, DETAIL uploads or bytes); a refused upload writes nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const usage = () =>
        tx<{ upload_count: number; received_bytes: string }[]>`
          select upload_count, received_bytes::text from profiles.storage_daily_usage
           where account_id = ${brandA} and bucket_id = 'portfolio'
             and usage_day = (now() at time zone 'UTC')::date`;
      await tx`
        delete from profiles.storage_daily_usage
         where account_id = ${brandA} and bucket_id = 'portfolio'`;
      rowsOf(await begin(tx, campaign, brandA, 1000));
      const counted = await usage();
      // the day of the brand at the frontier: 15 deposits already (the photos and, for a creator,
      // the visuals of 0242 count in the same row)
      await tx`
        update profiles.storage_daily_usage set upload_count = 15, received_bytes = 1000
         where account_id = ${brandA} and bucket_id = 'portfolio'`;
      const sixteenth = await begin(tx, campaign, brandA, 1000);
      const seventeenth = await begin(tx, campaign, brandA, 1000);
      await tx`
        update profiles.storage_daily_usage set upload_count = 1, received_bytes = ${67108864 - 999}
         where account_id = ${brandA} and bucket_id = 'portfolio'`;
      const bytes = await begin(tx, campaign, brandA, 1000);
      const exact = await begin(tx, campaign, brandA, 999);
      return {
        counted,
        sixteenth: sixteenth.outcome,
        seventeenth,
        bytes,
        exact,
        after: await usage(),
        photos: (await photosOf(tx, campaign)).length,
      };
    });
    expect(outcome.counted).toEqual([
      { upload_count: 1, received_bytes: "1000" },
    ]);
    expect(outcome.sixteenth).toBe("rows");
    expect(outcome.seventeenth).toEqual(
      refused(PROGRAM_LIMIT_EXCEEDED, "upload_quota_exceeded", "uploads"),
    );
    expect(outcome.bytes).toEqual(
      refused(PROGRAM_LIMIT_EXCEEDED, "upload_quota_exceeded", "bytes"),
    );
    // the frontier itself is admitted: 64 MiB exactly
    expect(outcome.exact.outcome).toBe("rows");
    expect(outcome.after).toEqual([
      { upload_count: 2, received_bytes: "67108864" },
    ]);
    // three uploads admitted (the first, the sixteenth, the exact one); the refused ones wrote nothing
    expect(outcome.photos).toBe(3);
  });

  it("refuses the received bytes beyond the relay and a bad checksum (22023), sides out of bounds (23514); discard forgets an upload, a failure sends it to purging, and a photo no longer uploading is not stored (55000 photo_not_uploading)", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const tooLarge = await begin(tx, campaign, brandA, 8388609);
      const none = await begin(tx, campaign, brandA, 0);
      const checked = await begun(tx, campaign);
      const checksum = await store(
        tx,
        checked,
        brandA,
        [1080, 1350],
        "NOT-A-SHA",
      );
      const sides = await store(tx, checked, brandA, [100, 100]);
      const discarded = await begun(tx, campaign);
      const discard = await door(tx, DISCARD, discarded);
      const discardAgain = await door(tx, DISCARD, discarded);
      const failed = await begun(tx, campaign);
      const fail = await door(tx, FAIL, failed);
      const storeFailed = await store(tx, failed);
      const storedTwice = await store(tx, checked);
      const again = await store(tx, checked);
      const [gone] = await tx<{ n: number }[]>`
        select count(*)::int as n from campaigns.campaign_photos where id = ${discarded}`;
      return {
        tooLarge,
        none,
        checksum,
        sides,
        discard,
        discardAgain,
        fail,
        storeFailed,
        storedTwice: storedTwice.outcome,
        again,
        gone: gone?.n,
        failed: await photoOf(tx, failed),
      };
    });
    expect(outcome.tooLarge).toEqual(
      refused(INVALID_PARAMETER_VALUE, "received_bytes", "received_bytes"),
    );
    expect(outcome.none).toEqual(outcome.tooLarge);
    expect(outcome.checksum).toEqual(
      refused(INVALID_PARAMETER_VALUE, "checksum", "checksum"),
    );
    expect(outcome.sides).toEqual(refused(CHECK_VIOLATION));
    expect(outcome.discard).toEqual({
      outcome: "rows",
      rows: [{ done: true }],
    });
    expect(outcome.discardAgain).toEqual({
      outcome: "rows",
      rows: [{ done: false }],
    });
    expect(outcome.gone).toBe(0);
    expect(outcome.fail).toEqual(outcome.discard);
    expect(outcome.failed).toMatchObject({
      state: "purging",
      position: null,
      purge_requested: true,
    });
    const notUploading = refused(
      NOT_IN_PREREQUISITE_STATE,
      "photo_not_uploading",
      "photo_not_uploading",
    );
    expect(outcome.storeFailed).toEqual(notUploading);
    expect(outcome.storedTwice).toBe("rows");
    expect(outcome.again).toEqual(notUploading);
  });

  it("removes a stored photo: withdrawn, its object kept 30 days, the places after it compacted, one register line {cause removed}; a photo not stored answers false", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const [first, second, third] = [
        await deposited(tx, campaign),
        await deposited(tx, campaign),
        await deposited(tx, campaign),
      ];
      const removed = await door(tx, REMOVE, String(second));
      const compacted = await photosOf(tx, campaign);
      // an upload is not removed (its abandon is discard or fail)
      const uploading = await begun(tx, campaign);
      const notStored = await door(tx, REMOVE, uploading);
      rowsOf(await door(tx, DISCARD, uploading));
      const fourth = await deposited(tx, campaign);
      const twice = await door(tx, REMOVE, String(second));
      return {
        ids: { first, second, third, fourth },
        removed,
        compacted,
        twice,
        notStored,
        after: await photosOf(tx, campaign),
        lines: await photoLines(tx, [String(second)]),
        reads: await brandCount(tx, campaign),
      };
    });
    expect(outcome.removed).toEqual({
      outcome: "rows",
      rows: [{ done: true }],
    });
    expect(
      outcome.compacted.map((photo) => [photo.id, photo.state, photo.position]),
    ).toEqual([
      [outcome.ids.first, "stored", 1],
      [outcome.ids.third, "stored", 2],
      [outcome.ids.second, "withdrawn", null],
    ]);
    // 07 Q9, D79 (8): the retention of a visual, portfolio_retention_days = 30
    expect(outcome.compacted[2]).toMatchObject({
      withdrawn: true,
      retention_days: 30,
      purge_requested: false,
    });
    expect(outcome.twice).toEqual({ outcome: "rows", rows: [{ done: false }] });
    expect(outcome.notStored).toEqual(outcome.twice);
    expect(
      outcome.after
        .filter((photo) => photo.state === "stored")
        .map((photo) => [photo.id, photo.position]),
    ).toEqual([
      [outcome.ids.first, 1],
      [outcome.ids.third, 2],
      [outcome.ids.fourth, 3],
    ]);
    expect(
      outcome.lines.map((line) => [line.event_type, line.payload]),
    ).toEqual([
      ["campaign.photo_deposited", { position: 2 }],
      ["campaign.photo_withdrawn", { cause: "removed" }],
    ]);
    // the brand reads its stored and withdrawn photos while it reads the campaign
    expect(outcome.reads).toBe(4);
  });

  it("the withdrawal of the campaign (fix-5) takes its photos: a stored one withdrawn and kept 30 days, an upload to purging, one register line per withdrawn photo; the brand then reads none", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const stored = [
        await deposited(tx, campaign),
        await deposited(tx, campaign),
      ];
      const uploading = await begun(tx, campaign);
      const before = await brandCount(tx, campaign);
      rowsOf(await asBrand(tx, brandA, () => run(tx, WITHDRAW, [campaign])));
      const lines = await photoLines(tx, [...stored, uploading]);
      return {
        stored,
        uploading,
        before,
        after: await brandCount(tx, campaign),
        photos: await photosOf(tx, campaign),
        lines,
      };
    });
    expect(outcome.before).toBe(3);
    expect(outcome.after).toBe(0);
    const byId = Object.fromEntries(
      outcome.photos.map((photo) => [photo.id, photo]),
    );
    for (const id of outcome.stored) {
      expect(byId[id]).toMatchObject({
        state: "withdrawn",
        position: null,
        withdrawn: true,
        retention_days: 30,
      });
    }
    expect(byId[outcome.uploading]).toMatchObject({
      state: "purging",
      purge_requested: true,
    });
    expect(
      outcome.lines
        .filter((line) => line.event_type === "campaign.photo_withdrawn")
        .map((line) => [line.subject_id, line.payload, line.actor_account_id])
        .sort(),
    ).toEqual(
      [...outcome.stored]
        .sort()
        .map((id) => [id, { cause: "campaign_withdrawn" }, brandA]),
    );
  });
});

// ---------------------------------------------------------------------------------------------
// The purge of 0242, the export and the erasure (E-4, E-5)
// ---------------------------------------------------------------------------------------------

describe("RUG-fix-7 the purge, the export and the erasure of the photos (D99; 0242, 0205; E-5)", () => {
  it("the task storage_purge takes a withdrawn photo past its retention and an upload abandoned 15 minutes, in the bucket portfolio under campaign/<id>.webp; never a stored one nor one before its date; complete purges them and writes retention.purged {campaign_photo_objects}", async () => {
    const result = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const due = await deposited(tx, campaign);
      const early = await deposited(tx, campaign);
      const kept = await deposited(tx, campaign);
      rowsOf(await door(tx, REMOVE, due));
      rowsOf(await door(tx, REMOVE, early));
      const left = await begun(tx, campaign);
      await tx`
        update campaigns.campaign_photos set retention_due_at = now() - interval '1 minute'
         where id = ${due}`;
      // an upload begun 20 minutes ago (the trigger freezes created_at: replica for this write)
      await tx`set local session_replication_role = replica`;
      await tx`
        update campaigns.campaign_photos set created_at = now() - interval '20 minutes'
         where id = ${left}`;
      await tx`set local session_replication_role = origin`;

      const run = await purgeRun(tx);
      const mine = [due, early, kept, left];
      const claimed = await actAs(
        tx,
        "worker",
        () =>
          tx<{ object_id: string; bucket_id: string; object_key: string }[]>`
          select object_id::text, bucket_id, object_key
            from ops.claim_storage_purges(${run}::uuid, 1::smallint, 1000)`,
      );
      const late = await store(tx, left);
      const ours = [due, left];
      const completed = await actAs(tx, "worker", async () => {
        const [row] = await tx<{ n: number }[]>`
          select ops.complete_storage_purges(${run}::uuid, 1::smallint, ${ours}::uuid[]) as n`;
        return row?.n;
      });
      const lines = await tx<{ payload: Record<string, unknown> }[]>`
        select payload from audit.audit_events
         where event_type = 'retention.purged' and subject_id = ${run}`;
      return {
        claimed: claimed
          .filter((row) => mine.includes(row.object_id))
          .sort((x, y) => x.object_id.localeCompare(y.object_id)),
        expected: ours
          .map((id) => ({
            object_id: id,
            bucket_id: "portfolio",
            object_key: `campaign/${id}.webp`,
          }))
          .sort((x, y) => x.object_id.localeCompare(y.object_id)),
        late,
        completed,
        lines: lines.map((line) => line.payload),
        due: await photoOf(tx, due),
        left: await photoOf(tx, left),
        early: await photoOf(tx, early),
        kept: await photoOf(tx, kept),
      };
    });
    expect(result.claimed).toEqual(result.expected);
    // EC-RUG-fix-7-2: the window of an upload is closed once the purge took it
    expect(result.late).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, "photo_not_uploading"),
    );
    expect(result.completed).toBe(2);
    expect(result.lines).toEqual([
      { category: "campaign_photo_objects", count: 2 },
    ]);
    expect(result.due).toMatchObject({ state: "purged", purged: true });
    expect(result.left).toMatchObject({ state: "purged", purged: true });
    expect(result.early).toMatchObject({
      state: "withdrawn",
      purge_requested: false,
    });
    expect(result.kept).toMatchObject({ state: "stored", position: 1 });
  });

  it("the export lists the photos of each campaign without their key, checksum nor id; the erasure sends them to purging at once, their place freed, their rows kept", async () => {
    const outcome = await scenario(async (tx) => {
      // a brand of its own: the data set's brands carry requests of their own (one open at a time)
      const brand = await newBrand(tx);
      const campaign = await draftOf(tx, brand);
      await tx`update campaigns.campaigns set title = 'Photographed kit' where id = ${campaign}`;
      const first = await deposited(tx, campaign, brand);
      const removed = await deposited(tx, campaign, brand);
      const second = await deposited(tx, campaign, brand);
      rowsOf(await door(tx, REMOVE, removed, brand));
      const uploading = await begun(tx, campaign, brand);
      const content = await exportOf(tx, brand);
      await eraseOf(tx, brand);
      return {
        content,
        ids: [first, removed, second, uploading],
        photos: await photosOf(tx, campaign),
      };
    });
    const file = JSON.parse(outcome.content) as {
      data: { advertiser_profile?: { campaigns: Row[] } };
    };
    const campaign = file.data.advertiser_profile?.campaigns.find(
      (row) => row.title === "Photographed kit",
    );
    const photos = (campaign?.photos ?? []) as Row[];
    expect(
      photos
        .map((photo) => [photo.state, photo.position])
        .sort((x, y) => String(x).localeCompare(String(y))),
    ).toEqual([
      ["stored", 1],
      ["stored", 2],
      ["uploading", null],
      ["withdrawn", null],
    ]);
    expect(photos.find((photo) => photo.position === 1)).toEqual({
      position: 1,
      state: "stored",
      byte_size: 20000,
      width: 1080,
      height: 1350,
      created_at: expect.stringMatching(/Z$/),
      stored_at: expect.stringMatching(/Z$/),
      withdrawn_at: null,
      purged_at: null,
    });
    // never the key, the checksum nor the id of a photo
    for (const id of outcome.ids) {
      expect(outcome.content.includes(id)).toBe(false);
      expect(outcome.content.includes(checksumOf(id))).toBe(false);
    }
    expect(outcome.content.includes("campaign/")).toBe(false);
    // EC-RUG-fix-7-4: the erasure prevails over the retention; the rows kept
    expect(
      outcome.photos.map((photo) => [
        photo.state,
        photo.position,
        photo.purge_requested,
      ]),
    ).toEqual([
      ["purging", null, true],
      ["purging", null, true],
      ["purging", null, true],
      ["purging", null, true],
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// The rights and what the base holds (T2, 03 P8)
// ---------------------------------------------------------------------------------------------

describe("RUG-fix-7 the rights on the photos and what the base holds (T2; 03 P8)", () => {
  it("the brand reads its own photos only, never another brand's, and writes none directly (42501); the creator reads nothing, agent and admin the photos of the campaigns they read, never the key (fix-9, 0341)", async () => {
    const outcome = await scenario(async (tx) => {
      // bounded to the campaigns of the data set: photos left by interrupted e2e runs in a local base
      // belong to other campaigns, and the agent and the admin read them rightly (0341)
      const select =
        "select id::text from campaigns.campaign_photos " +
        `where campaign_id = any(array['${CAMPAIGN_IDS.a}', '${CAMPAIGN_IDS.b}']::uuid[]) order by id`;
      const own = await asBrand(tx, brandA, () =>
        run<{ id: string }>(tx, select),
      );
      const other = await asBrand(tx, brandB, () =>
        run<{ id: string }>(tx, select),
      );
      const writes = {
        insert: await asBrand(tx, brandA, () =>
          run(
            tx,
            "insert into campaigns.campaign_photos (campaign_id, advertiser_account_id, received_bytes) " +
              "values ($1::uuid, $2::uuid, 1)",
            [CAMPAIGN_IDS.a, brandA],
          ),
        ),
        update: await asBrand(tx, brandA, () =>
          run(
            tx,
            "update campaigns.campaign_photos set position = 1 where id = $1::uuid",
            [CAMPAIGN_PHOTO_IDS.a],
          ),
        ),
        delete: await asBrand(tx, brandA, () =>
          run(tx, "delete from campaigns.campaign_photos where id = $1::uuid", [
            CAMPAIGN_PHOTO_IDS.a,
          ]),
        ),
        checksum: await asBrand(tx, brandA, () =>
          run(tx, "select checksum from campaigns.campaign_photos"),
        ),
      };
      const creator = await asCreator(tx, () => run(tx, select));
      const agent = await asAgent(tx, () => run(tx, select));
      const admin = await asAdmin(tx, adminA, () => run(tx, select));
      const agentKey = await asAgent(tx, () =>
        run(tx, "select object_key from campaigns.campaign_photos"),
      );
      return { own, other, writes, creator, agent, admin, agentKey };
    });
    expect(outcome.own).toEqual({
      outcome: "rows",
      rows: [{ id: CAMPAIGN_PHOTO_IDS.a }],
    });
    expect(outcome.other).toEqual({
      outcome: "rows",
      rows: [{ id: CAMPAIGN_PHOTO_IDS.b }],
    });
    for (const [write, answer] of Object.entries(outcome.writes)) {
      expect(answer, write).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    }
    expect(outcome.creator).toEqual(refused(INSUFFICIENT_PRIVILEGE));
    // 0341 (fix-9): agent and admin read the identifier, place and state of the photos of the
    // campaigns they read (both data set drafts), never the key of Storage
    const both = {
      outcome: "rows",
      rows: [{ id: CAMPAIGN_PHOTO_IDS.a }, { id: CAMPAIGN_PHOTO_IDS.b }],
    };
    expect(outcome.agent).toEqual(both);
    expect(outcome.admin).toEqual(both);
    expect(outcome.agentKey).toEqual(refused(INSUFFICIENT_PRIVILEGE));
  });

  it("the base holds three places, one photo per place, a forward life and a whole stored output (23514, 23505, 55000 photo_state)", async () => {
    const outcome = await scenario(async (tx) => {
      const campaign = await draftOf(tx);
      const first = await deposited(tx, campaign);
      const second = await deposited(tx, campaign);
      return {
        fourthPlace: await run(
          tx,
          "update campaigns.campaign_photos set position = 4 where id = $1::uuid",
          [first],
        ),
        samePlace: await run(
          tx,
          "update campaigns.campaign_photos set position = 1 where id = $1::uuid",
          [second],
        ),
        backward: await run(
          tx,
          "update campaigns.campaign_photos set state = 'uploading', position = null where id = $1::uuid",
          [first],
        ),
        placeless: await run(
          tx,
          "update campaigns.campaign_photos set position = null where id = $1::uuid",
          [first],
        ),
        storedEmpty: await run(
          tx,
          "insert into campaigns.campaign_photos " +
            "(campaign_id, advertiser_account_id, state, position, received_bytes) " +
            "values ($1::uuid, $2::uuid, 'stored', 3, 1)",
          [campaign, brandA],
        ),
        otherBrand: await run(
          tx,
          "insert into campaigns.campaign_photos (campaign_id, advertiser_account_id, received_bytes) " +
            "values ($1::uuid, $2::uuid, 1)",
          [campaign, brandB],
        ),
      };
    });
    expect(outcome.fourthPlace).toEqual(refused(CHECK_VIOLATION));
    expect(outcome.samePlace).toEqual(refused(UNIQUE_VIOLATION));
    expect(outcome.backward).toEqual(
      refused(NOT_IN_PREREQUISITE_STATE, undefined, "photo_state"),
    );
    expect(outcome.placeless).toEqual(refused(CHECK_VIOLATION));
    expect(outcome.storedEmpty).toEqual(refused(CHECK_VIOLATION));
    // a photo belongs to a campaign of its brand (the composite key)
    expect(outcome.otherBrand).toEqual(refused("23503"));
  });
});
