// Database access of the reads RUD-02 adds to an account record (jalons/rud/modele-archi.md §2 E06-Q01,
// E06-Q02; modele-secu.md S-10; 03 §3.7), under influx_agent or influx_admin in aal2 (03 §1.3).
// Parameterised queries only (S-1).
// - `memberAccountTargetOf`: the role of a MEMBER account and who holds it; an unknown account and an
//   internal one (the caller's own included) are one and the same null (18 T14.3, T14.4).
// - `brandCampaignsPage`: the campaigns of a brand, the columns the agent reads (0308 §5.1) and no other:
//   titles, states, dates. Never a budget, a band, an internal block nor an amount (D48, D78). The policy
//   of 0308 applies as everywhere (never the caller's own account); an erased campaign is left out.
import type { CampaignStatus } from "@influx/contracts/campaign";
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

/** The cursor keeps the microseconds: two campaigns changed in the same millisecond stay apart. */
const ISO_UTC_MICRO = 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';

export type MemberAccountTarget = {
  role: "advertiser" | "creator";
  /** The responsible salesperson (D54): the entries of the account are masked from him (15 RG36). */
  ownerAgentId: string | null;
};

/** The member account `accountId`, or null: unknown, internal and the caller's own answer the same. */
export async function memberAccountTargetOf(
  tx: Transaction,
  accountId: string,
): Promise<MemberAccountTarget | null> {
  const rows = await tx.execute<{
    role: "advertiser" | "creator";
    owner_agent_id: string | null;
  }>(sql`
    select r.role::text as role, a.owner_agent_id::text as owner_agent_id
      from identity.accounts a
      join identity.account_roles r
        on r.account_id = a.id and r.role in ('advertiser', 'creator')
     where a.id = ${accountId}::uuid
     order by r.role
     limit 1`);
  const row = rows[0];
  return row === undefined
    ? null
    : { role: row.role, ownerAgentId: row.owner_agent_id };
}

export type CampaignsCursor = { updatedAt: string; id: string };

const CURSOR_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z)\|([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/**
 * The opaque cursor of a list of campaigns: the last line's change (microseconds) and id. Shared by the
 * campaigns of a record (RUD-02) and the linkable campaigns of the identified search (RUD-04).
 */
export function encodeCampaignsCursor(cursor: CampaignsCursor): string {
  return Buffer.from(`${cursor.updatedAt}|${cursor.id}`, "utf8").toString(
    "base64url",
  );
}

/** The cursor a client sent back, or null when it is not one the server issued. */
export function decodeCampaignsCursor(cursor: string): CampaignsCursor | null {
  const match = CURSOR_PATTERN.exec(
    Buffer.from(cursor, "base64url").toString("utf8"),
  );
  if (match === null || match[1] === undefined || match[2] === undefined) {
    return null;
  }
  return { updatedAt: match[1], id: match[2] };
}

/** The `to_char` format of a cursor's instant. */
export const CAMPAIGNS_CURSOR_FORMAT = ISO_UTC_MICRO;

export type BrandCampaignRow = {
  id: string;
  title: string | null;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  firstPublishedAt: string | null;
  applicationsCloseOn: string | null;
  startsOn: string | null;
  endsOn: string | null;
  cursor: CampaignsCursor;
};

/**
 * E06-Q02: the campaigns of the brand `accountId`, the most recently changed first, `limit` lines at
 * most, after `after` when given. Index `campaigns_advertiser_status_idx` (0303).
 */
export async function brandCampaignsPage(
  tx: Transaction,
  accountId: string,
  after: CampaignsCursor | null,
  limit: number,
): Promise<BrandCampaignRow[]> {
  const resume =
    after === null
      ? sql``
      : sql`and (c.updated_at, c.id) < (${after.updatedAt}::timestamptz, ${after.id}::uuid)`;
  const rows = await tx.execute<{
    id: string;
    title: string | null;
    status: CampaignStatus;
    created_at: string;
    updated_at: string;
    submitted_at: string | null;
    first_published_at: string | null;
    applications_close_on: string | null;
    starts_on: string | null;
    ends_on: string | null;
    cursor_updated: string;
  }>(sql`
    select c.id::text as id, c.title, c.status::text as status,
           to_char(c.created_at at time zone 'UTC', ${ISO_UTC}) as created_at,
           to_char(c.updated_at at time zone 'UTC', ${ISO_UTC}) as updated_at,
           to_char(c.submitted_at at time zone 'UTC', ${ISO_UTC}) as submitted_at,
           to_char(c.first_published_at at time zone 'UTC', ${ISO_UTC}) as first_published_at,
           to_char(c.applications_close_on, 'YYYY-MM-DD') as applications_close_on,
           to_char(c.starts_on, 'YYYY-MM-DD') as starts_on,
           to_char(c.ends_on, 'YYYY-MM-DD') as ends_on,
           to_char(c.updated_at at time zone 'UTC', ${ISO_UTC_MICRO}) as cursor_updated
      from campaigns.campaigns c
     where c.advertiser_account_id = ${accountId}::uuid
       and c.erased_at is null
       ${resume}
     order by c.updated_at desc, c.id desc
     limit ${limit}`);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    submittedAt: row.submitted_at,
    firstPublishedAt: row.first_published_at,
    applicationsCloseOn: row.applications_close_on,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    cursor: { updatedAt: row.cursor_updated, id: row.id },
  }));
}
