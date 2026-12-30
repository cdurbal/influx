// What the journeys of the portfolio and of the publication of a creator (docs/mvp/07 RG4 to RG10,
// RG77 to RG84; jalons/l2g, commit 13) start from and read back, written straight into the local
// stack by the migration role as apps/api's own tests write them: a creator holding every required
// field but the portfolio, an active « Compte vérifié » granted by an agent (08 RG16, a missing
// badge keeps the profile from being submitted), the decision of an agent (a refusal, a
// publication) as the database leaves it, and what the database holds of the visuals. The decisions
// themselves belong to the backoffice screens of the next commits: here they are only their outcome.
// Nothing here is an amount, a rate or a price (D78).
import { shareLineAudience } from "@influx/test-kit/db";
import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { WEB_ORIGIN } from "./servers";
import { EVIDENCE_FIXTURE, grantAsAgent } from "./verification";
import { withSql } from "./verification-cycle";

/** What the browser adds to a same-origin call, and the API checks (03 PP-5). */
const HEADERS = {
  origin: WEB_ORIGIN,
  "sec-fetch-site": "same-origin",
} as const;
const PROFILE_URL = `${WEB_ORIGIN}/api/v1/me/creator-profile`;

export const HEADLINE = "Créatrice de tutoriels cuisine végétale du quotidien";
export const BIO = `${"Je partage des recettes simples, de saison, pensées pour les familles pressées. ".repeat(2)}Chaque semaine, une vidéo et une fiche pratique.`;
export const NEW_HEADLINE = "Cuisine végétale, recettes de saison et astuces";

/**
 * A creator holding every required field but the portfolio: blocks 1, 2 and 5 saved by the API as the
 * autosave does, the main line with its address, its dated figures and its main audience country,
 * and an active « Compte vérifié » granted by `agentId` (none when `null`: the check is still to ask). The browser
 * context carries the creator's session (`seedMember` set it).
 */
export async function seedCreatorWithoutPortfolio(
  page: Page,
  accountId: string,
  agentId: string | null,
): Promise<void> {
  const saved = await page.request.patch(PROFILE_URL, {
    headers: HEADERS,
    data: {
      headline: HEADLINE,
      bio: BIO,
      primaryTopic: "food",
      publicationLanguages: ["fr"],
      formats: ["instagram_reel", "ugc_video"],
      availability: "lt_1m",
    },
  });
  expect(saved.ok()).toBe(true);
  await withSql(async (sql) => {
    const [line] = await sql<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, figures_measured_at)
      values (${accountId}, 'instagram', true, ${`l2g_${accountId.slice(0, 8)}`},
              ${`https://www.instagram.com/l2g_${accountId.slice(0, 8)}`}, 48000, 12, 30, now())
      returning id::text`;
    await sql`
      insert into profiles.creator_audience_countries
        (social_account_id, account_id, slot, country_code, share_percent)
      values (${line?.id ?? ""}, ${accountId}, 0, 'FR', 70)`;
    // 0457: a declared audience reaches a brand only once its creator shares it.
    await shareLineAudience(sql, line?.id ?? "");
  });
  if (agentId !== null) {
    await grantAsAgent(accountId, agentId);
  }
}

/** The stored state of the profile and of its queue-2 entries, as the screens' calls left it. */
export async function profileFacts(accountId: string): Promise<{
  status: string;
  searchable: boolean;
  entries: { kind: string; state: string }[];
}> {
  return withSql(async (sql) => {
    const [profile] = await sql<{ status: string; searchable: boolean }[]>`
      select status::text as status, is_searchable as searchable
        from profiles.creator_public_profiles where account_id = ${accountId}`;
    const entries = await sql<{ kind: string; state: string }[]>`
      select kind::text, state::text from profiles.creator_review_entries
       where account_id = ${accountId} order by created_at, id`;
    return {
      status: profile?.status ?? "missing",
      searchable: profile?.searchable ?? false,
      entries: [...entries],
    };
  });
}

/** The visuals of the creator in the creator's order, with their caption and the declaration kept for it. */
export async function visualsOf(accountId: string): Promise<
  {
    id: string;
    state: string;
    order: number | null;
    caption: string | null;
    exifStripped: boolean;
    declarations: number;
  }[]
> {
  return withSql(
    (sql) => sql`
      select i.id::text, i.state::text as state, i.display_order::int as "order", i.caption,
             i.exif_stripped as "exifStripped",
             (select count(*)::int from profiles.portfolio_brand_declarations d
               where d.portfolio_item_id = i.id) as declarations
        from profiles.portfolio_items i
       where i.account_id = ${accountId}
       order by i.display_order nulls last, i.created_at, i.id`,
  );
}

/** The refusal of the open entry as an agent's decision leaves it (0244): the reason of the closed list, the profile refused. */
export async function refuseProfileAsAgent(
  accountId: string,
  agentId: string,
  reason: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_review_entries
         set state = 'rejected', decided_by_account_id = ${agentId}, decided_at = now(),
             rejection_reason_code = ${reason}, internal_comment = 'INTERNAL-NOTE-L2G-13', closed_at = now()
       where account_id = ${accountId} and state = 'open'`;
    await sql`
      update profiles.creator_public_profiles set status = 'rejected'
       where account_id = ${accountId}`;
  });
}

/**
 * The refusal of a change of a PUBLISHED profile as an agent's decision leaves it (07 RG9, CA48): the entry of the
 * change refused with its reason, the change closed, the profile still published with its validated version.
 */
export async function refuseRevisionAsAgent(
  accountId: string,
  agentId: string,
  reason: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_review_entries
         set state = 'rejected', decided_by_account_id = ${agentId}, decided_at = now(),
             rejection_reason_code = ${reason}, internal_comment = 'INTERNAL-NOTE-L2G-13', closed_at = now()
       where account_id = ${accountId} and state = 'open'`;
    await sql`
      update profiles.creator_field_revisions
         set status = 'rejected', closed_at = now()
       where account_id = ${accountId} and status = 'pending_review'`;
  });
}

/**
 * The publication as an agent's decision leaves it: published for the first time (now, or at `publishedAt`, an instant
 * a case seeds alone of its day, RUH-T2), the main line listed.
 */
export async function publishProfileAsAgent(
  accountId: string,
  agentId: string,
  publishedAt?: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_review_entries
         set state = 'published', decided_by_account_id = ${agentId}, decided_at = now(),
             internal_comment = 'INTERNAL-NOTE-L2G-13', closed_at = now()
       where account_id = ${accountId} and state = 'open'`;
    await sql`
      update profiles.creator_public_profiles
         set status = 'published',
             published_at = coalesce(${publishedAt ?? null}::timestamptz, now())
       where account_id = ${accountId}`;
    await sql`
      update profiles.creator_public_networks set listed_at = now()
       where account_id = ${accountId}`;
  });
}

/** A change of the headline of a published profile, sent as the autosave sends it: it waits for a decision (RG9, CA48). */
export async function changeHeadline(page: Page): Promise<void> {
  const changed = await page.request.patch(PROFILE_URL, {
    headers: HEADERS,
    data: { headline: NEW_HEADLINE },
  });
  expect(changed.ok()).toBe(true);
}

/** The headline a published profile holds for review, as the database keeps it (the preview shows the one in force). */
export async function pendingHeadlineOf(
  accountId: string,
): Promise<string | null> {
  return withSql(async (sql) => {
    const [row] = await sql<{ value: string }[]>`
      select proposed_value #>> '{}' as value
        from profiles.creator_field_revisions
       where account_id = ${accountId} and field_code = 'creator.headline'
         and status = 'pending_review'`;
    return row?.value ?? null;
  });
}

/** An internal value of the identity, sent as the autosave sends it: the review marks it (RUF-S). */
export async function declareCity(page: Page, city: string): Promise<void> {
  const changed = await page.request.patch(PROFILE_URL, {
    headers: HEADERS,
    data: { identity: { city } },
  });
  expect(changed.ok()).toBe(true);
}

/** The values only INFLUXX reads on a creator (RUBS-4): written by `seedInternalValues`, absent from every card (RUFS-5). */
export const INTERNAL_VALUES = [
  "Prenomsecret",
  "Nomsecret",
  "secret.creator@exemple.com",
  "33198765432",
] as const;
/** The code of the sector refused that `seedInternalValues` writes (`refusedSectors`, internal). */
export const REFUSED_SECTOR = "gambling";

/** The legal name, e-mail, phone and a refused sector of the creator, by the API as the autosave sends them (RUFS-5). */
export async function seedInternalValues(page: Page): Promise<void> {
  const changed = await page.request.patch(PROFILE_URL, {
    headers: HEADERS,
    data: {
      identity: {
        legalFirstName: INTERNAL_VALUES[0],
        legalLastName: INTERNAL_VALUES[1],
        contactEmail: INTERNAL_VALUES[2],
        contactPhone: `+${INTERNAL_VALUES[3]}`,
      },
      refusedSectors: [REFUSED_SECTOR],
    },
  });
  expect(changed.ok(), await changed.text()).toBe(true);
}

/** The suspension of a profile as an administrator's decision leaves it. */
export async function suspendProfileAsAgent(accountId: string): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_public_profiles set status = 'suspended'
       where account_id = ${accountId}`;
  });
}

/** Visuals deposited through the API's own door, as the screen's deposit does: the state a case needs BEFORE the gesture it tests. */
export async function depositVisuals(page: Page, count: number): Promise<void> {
  const bytes = readFileSync(EVIDENCE_FIXTURE);
  for (let deposited = 0; deposited < count; deposited += 1) {
    const sent = await page.request.put(`${PROFILE_URL}/portfolio`, {
      headers: { ...HEADERS, "content-type": "application/octet-stream" },
      data: bytes,
    });
    expect(sent.ok()).toBe(true);
  }
}

/**
 * The approval of every visual the creator holds as an agent's decision leaves it (0244): approved by
 * `agentId`, the first one with its caption. Written straight into the base, like the publication above.
 */
export async function approveVisualsAsAgent(
  accountId: string,
  agentId: string,
  firstCaption: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.portfolio_items
         set state = 'approved', decided_by_account_id = ${agentId}, decided_at = now()
       where account_id = ${accountId} and state = 'pending'`;
    await sql`
      update profiles.portfolio_items
         set caption = ${firstCaption}
       where id = (select id from profiles.portfolio_items
                    where account_id = ${accountId} and state = 'approved'
                    order by display_order, created_at, id limit 1)`;
  });
}

/** The handle the seed gives the main line: what the tab "before" must never show. */
export function seededHandle(accountId: string): string {
  return `l2g_${accountId.slice(0, 8)}`;
}

/**
 * The creator hands the profile in (07 RG4), as the button "Publier mon profil" does: the API's own door, so
 * that the entry of queue 2 is the one the database opens, with its deadlines. The journey of the backoffice
 * starts from it, never from the screens of the member.
 */
export async function submitProfile(page: Page): Promise<void> {
  const sent = await page.request.post(`${PROFILE_URL}/submit`, {
    headers: HEADERS,
  });
  expect(sent.ok()).toBe(true);
  expect(await sent.json()).toMatchObject({ status: "pending_review" });
}

/**
 * What a journey of the backoffice needs of the account it reads, written by the migration role: the
 * colleague who owns it (15 RG36: a journey reads its own entries alone, by `?owner=`), and a bio that raises
 * the alert of a direct contact (07 RG93), which no member's save would let through.
 */
export async function ownCreatorWithContactInBio(
  accountId: string,
  ownerAgentId: string,
  contact: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`update identity.accounts set owner_agent_id = ${ownerAgentId} where id = ${accountId}`;
    await sql`
      update profiles.creator_public_profiles set bio = ${`${BIO} ${contact}`}
       where account_id = ${accountId}`;
  });
}

/** The open entry of queue 2 of the account, and what the decisions left on the entries as the database holds them. */
export async function reviewEntriesOf(accountId: string): Promise<
  {
    id: string;
    state: string;
    decidedBy: string | null;
    reasonCode: string | null;
    internalComment: string | null;
  }[]
> {
  return withSql(
    (sql) => sql`
      select id::text, state::text as state, decided_by_account_id::text as "decidedBy",
             rejection_reason_code as "reasonCode", internal_comment as "internalComment"
        from profiles.creator_review_entries
       where account_id = ${accountId} order by created_at, id`,
  );
}

/**
 * The colleague who owns the account (15 RG36: a journey of the backoffice reads its own entries alone, by
 * `?owner=`), written by the migration role: queue 3 moderates visuals, the account needs no profile text.
 */
export async function ownCreator(
  accountId: string,
  ownerAgentId: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`update identity.accounts set owner_agent_id = ${ownerAgentId} where id = ${accountId}`;
  });
}

/** The visuals of the creator as queue 3 and its decisions left them: the state, the reason of the grid, the comment. */
export async function portfolioEntriesOf(accountId: string): Promise<
  {
    id: string;
    state: string;
    decidedBy: string | null;
    reasonCode: string | null;
    internalComment: string | null;
  }[]
> {
  return withSql(
    (sql) => sql`
      select id::text, state::text as state, decided_by_account_id::text as "decidedBy",
             rejection_reason_code as "reasonCode", internal_comment as "internalComment"
        from profiles.portfolio_items
       where account_id = ${accountId} order by created_at, id`,
  );
}

/**
 * What the record of a creator account reads (L2G-17), written by the migration role: a published profile whose
 * main line is listed, with the exact figures the creator declared and their date, a second line added since
 * that no decision listed and that holds no figure but its followers, and two visuals (one approved, one waiting
 * for queue 3), as an agent's decision leaves them. The visuals are rows, not uploads: the record counts them.
 */
export async function seedRecordOfCreator(
  accountId: string,
  agentId: string,
): Promise<void> {
  await withSql(async (sql) => {
    const [main] = await sql<{ id: string }[]>`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
         avg_comments_per_post, engagement_rate_bp, figures_measured_at)
      values (${accountId}, 'instagram', true, ${seededHandle(accountId)}, 48210, 12, 30, 350,
              '2026-08-21T09:00:00Z')
      returning id::text`;
    await sql`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${main?.id ?? ""}`;
    await sql`
      update profiles.creator_public_profiles set status = 'published', published_at = now()
       where account_id = ${accountId}`;
    await sql`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, followers_count)
      values (${accountId}, 'tiktok', false, ${`${seededHandle(accountId)}_t`}, 3200)`;
    for (const state of ["approved", "pending"] as const) {
      const [visual] = await sql<{ id: string }[]>`
        insert into profiles.portfolio_items
          (account_id, state, received_bytes, byte_size, width, height, checksum, exif_stripped,
           stored_at)
        values (${accountId}, 'pending', 1000, 900, 1080, 1350,
                encode(sha256(gen_random_uuid()::text::bytea), 'hex'), true, now())
        returning id::text`;
      if (state === "approved") {
        await sql`
          update profiles.portfolio_items
             set state = 'approved', decided_by_account_id = ${agentId}, decided_at = now()
           where id = ${visual?.id ?? ""}`;
      }
    }
  });
}
