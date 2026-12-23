// What the record of a member account shows in the layout of its mockup (E06.1; proto-bo-fiche-compte.html, states
// `marque` and `calme`; jalons/ruk/modele-archi.md §2, modele-po.md E06-Q10 to Q18, modele-ux.md §2, §7): the title,
// the state and its notice, the line of facts, « À traiter », the profile and its decisions, the campaigns, the
// properties of the column. Pure functions, outside the components, without a browser. No rule is decided here:
// apps/api and the database say what is served; this module only words it (D36: French alone).
import type {
  AccountCampaignRow,
  AccountDetailResponse,
} from "@influx/contracts/backoffice-accounts";
import type { AccountEntry } from "@influx/contracts/backoffice-queues";
import type { AccountBadgeRow } from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { fieldLabel } from "./queue-review-facts";
import { entryHrefOf, isRailQueue, sectionOfQueue } from "./bo-nav";
import {
  countryName,
  formatDate,
  formatShortDate,
  formatTime,
} from "./view-model";

const t = messages.accountRecord;
const a = messages.account;
const q = messages.queueReview;

type Detail = AccountDetailResponse;
type Account = Detail["account"];

const DAY_MS = 24 * 60 * 60 * 1000;

/** The badges whose expiry falls within this many days count as « à renouveler » (E06.1-S13). */
export const RENEWAL_WINDOW_DAYS = 30;

function sameYear(iso: string, now: Date): boolean {
  return new Date(iso).getFullYear() === now.getFullYear();
}

/** « 22/11 » this year, « 22/11/2025 » another year (E06-Q18: the year is added to a date of another year). */
export function dayOf(iso: string, now: Date): string {
  return sameYear(iso, now) ? formatShortDate(iso) : formatDate(iso);
}

/** The instant inside a sentence: « 22/11 à 00 h 53 » (E06-Q18, D109). */
export function sentenceInstant(iso: string, now: Date): string {
  return `${dayOf(iso, now)} à ${formatTime(iso)}`;
}

/** The instant in a column or a history: « 23/11 · 16 h 20 » (E06-Q18). */
export function columnInstant(iso: string, now: Date): string {
  return `${dayOf(iso, now)} · ${formatTime(iso)}`;
}

/** The `h1` of the record: the public name the account is listed under, else the registered name, else the title. */
export function recordTitleOf(detail: Detail): string {
  const name = detail.account.publicName ?? detail.account.companyName;
  return name === null || name.trim() === "" ? a.title : name;
}

export type AccountStateView = {
  tone: "success" | "warning" | "neutral";
  label: string;
};

/** E06-Q10: active, suspended (warning) or deleted (neutral), written beside the name. */
export function accountStateOf(account: Account): AccountStateView {
  if (account.status === "deleted") {
    return { tone: "neutral", label: t.accountState.deleted };
  }
  if (account.status === "suspended") {
    return { tone: "warning", label: t.accountState.suspended };
  }
  return { tone: "success", label: t.accountState.active };
}

/** E06-Q10: the dated notice at the head of the main column, without a reason (not served) nor a lift. */
export function accountNoticeOf(
  account: Account,
): { tone: "warning" | "info"; text: string } | null {
  if (account.status === "deleted") {
    return {
      tone: "info",
      text: t.deletedOn(
        account.deletedAt === null ? q.unset : formatDate(account.deletedAt),
      ),
    };
  }
  if (account.status === "suspended") {
    return {
      tone: "warning",
      text: t.suspendedSince(
        account.suspendedAt === null
          ? q.unset
          : formatDate(account.suspendedAt),
      ),
    };
  }
  return null;
}

/** A deleted account is read only (E06-Q10). */
export function isReadOnly(account: Account): boolean {
  return account.status === "deleted";
}

/** The responsible salesperson today: the line of the ownership still open. */
export function currentOwnerOf(
  ownership: Detail["ownership"],
): Detail["ownership"][number] | null {
  return ownership.find((entry) => entry.unassignedAt === null) ?? null;
}

/**
 * E06.1-S06: country, language of the account, sign-up, last activity, responsible (« (vous) » when the entries say
 * that the caller is it, RG36). An absent value is left out, never « null » nor an empty date.
 */
export function recordMetaOf(
  detail: Detail,
  callerIsOwner: boolean,
  now: Date,
): string[] {
  const { account } = detail;
  const owner = currentOwnerOf(detail.ownership);
  const ownerName = owner?.agentDisplayName ?? null;
  return [
    countryName(account.countryCode),
    t.meta.language(messages.languages[account.preferredLanguage]),
    t.meta.signedUp(formatDate(account.createdAt)),
    ...(account.lastSeenAt === null
      ? []
      : [t.meta.lastSeen(sentenceInstant(account.lastSeenAt, now))]),
    ...(ownerName === null
      ? []
      : [t.meta.owner(callerIsOwner ? t.meta.you(ownerName) : ownerName)]),
  ];
}

export type TodoRow = {
  id: string;
  href: string;
  title: string;
  facts: { key: string; text: string; late?: boolean }[];
};

/** E06.1-S12: one row per open entry, its queue, since when, its deadline or « Hors délai », who holds it. */
export function todoRowsOf(
  entries: readonly AccountEntry[],
  now: Date,
): TodoRow[] {
  return entries.flatMap((entry) => {
    // queue 8 has no screen of the rail before L4C 04
    const queue = entry.queue;
    if (!isRailQueue(queue)) return [];
    const holder =
      entry.holder === null
        ? t.todo.free
        : t.todo.heldBy(
            entry.heldByCaller
              ? t.meta.you(entry.holder.displayName ?? t.todo.unnamed)
              : (entry.holder.displayName ?? t.todo.unnamed),
          );
    return {
      id: `${entry.queue}:${entry.entryId}`,
      href: entryHrefOf(queue, entry.entryId),
      title: messages.nav[sectionOfQueue(queue)],
      facts: [
        {
          key: "since",
          text: t.todo.since(sentenceInstant(entry.createdAt, now)),
        },
        entry.overdue
          ? { key: "late", text: t.todo.late, late: true }
          : {
              key: "due",
              text: t.todo.due(sentenceInstant(entry.slaDueAt, now)),
            },
        { key: "holder", text: holder },
      ],
    };
  });
}

const HELD_BADGE_STATES: ReadonlySet<string> = new Set([
  "active",
  "to_refresh",
  "to_reconfirm",
]);

/** The badges that stand and expire within 30 days (E06.1-S13): « Rien à traiter » is said only without them. */
export function badgesToRenew(
  badges: readonly AccountBadgeRow[],
  now: Date,
): number {
  const limit = now.getTime() + RENEWAL_WINDOW_DAYS * DAY_MS;
  return badges.filter(
    (badge) =>
      HELD_BADGE_STATES.has(badge.state) &&
      badge.expiresAt !== null &&
      Date.parse(badge.expiresAt) <= limit,
  ).length;
}

type BrandProfile = NonNullable<Detail["brand"]>["profile"];

/** E06.1-S15: the state on one line, the completeness, the fields modified since the validation. */
export function profileFactsOf(
  profile: BrandProfile,
): { key: string; label: string; value: string }[] {
  const statuses = q.statuses as Readonly<Record<string, string>>;
  const state = statuses[profile.status] ?? profile.status;
  return [
    {
      key: "state",
      label: t.profile.state,
      value:
        profile.status === "published" && profile.changedFields.length > 0
          ? t.profile.pendingChange(state)
          : state,
    },
    {
      key: "completeness",
      label: t.profile.completeness,
      value:
        profile.completenessPercent === null
          ? t.profile.unset
          : `${String(profile.completenessPercent)} %`,
    },
    {
      key: "changed",
      label: t.profile.changed,
      value:
        profile.changedFields.length === 0
          ? t.profile.changedNone
          : profile.changedFields.map(fieldLabel).join(", "),
    },
  ];
}

export type DecisionItem = {
  key: string;
  time: string;
  actor: string;
  text: string;
};

/** E06.1-S16: « 19/11 · 10 h 12 — Julien a publié le profil. », the late mark kept (15 C8). */
export function decisionItemsOf(
  decisions: BrandProfile["decisions"],
  now: Date,
): DecisionItem[] {
  return decisions.map((decision, at) => {
    const text =
      decision.outcome === "published"
        ? t.profile.published
        : t.profile.rejected(
            decision.reasonCode === null
              ? t.profile.unset
              : q.decision.reasonLabels[decision.reasonCode],
          );
    return {
      key: `${decision.decidedAt}-${String(at)}`,
      time: columnInstant(decision.decidedAt, now),
      actor:
        decision.decidedBy?.displayName ??
        messages.accountBrand.decision.unknownAgent,
      text: decision.late ? `${text} ${t.profile.late}` : text,
    };
  });
}

export type CampaignLine = {
  id: string;
  title: string;
  status: string;
  tone: "neutral" | "info" | "warning" | "success" | "error";
  language: string;
  updated: string;
};

const CAMPAIGN_TONES: Readonly<Record<string, CampaignLine["tone"]>> = {
  draft: "neutral",
  pending_review: "warning",
  published: "success",
  paused: "info",
  closed: "neutral",
  rejected: "error",
};

/** E06.1-S20: title, state (« Publiée », F0 2), the account's language (the campaign's is not served), last change. */
export function campaignLinesOf(
  items: readonly AccountCampaignRow[],
  account: Account,
  now: Date,
): CampaignLine[] {
  return items.map((item) => ({
    id: item.id,
    title:
      item.title === null || item.title.trim() === ""
        ? t.campaigns.untitled
        : item.title,
    status: t.campaigns.statuses[item.status] ?? item.status,
    tone: CAMPAIGN_TONES[item.status] ?? "neutral",
    language: messages.languages[account.preferredLanguage],
    updated: columnInstant(item.updatedAt, now),
  }));
}

export type PropertyLine = {
  key: string;
  label: string;
  value: string;
  subs: string[];
};

/**
 * E06.1-S24, E06-Q11: the properties of the account, each with its tertiary lines; an absent datum has no line.
 * RUK-03 (E06.2-S13): the invitation the account came from names its inviter and its date when served, and the
 * responsible salesperson is « (vous) » when the entries say that the caller is it (RG36).
 */
export function accountPropertiesOf(
  detail: Detail,
  callerIsOwner = false,
): PropertyLine[] {
  const { account } = detail;
  const owner = currentOwnerOf(detail.ownership);
  const lines: (PropertyLine | null)[] = [
    {
      key: "email",
      label: a.email,
      value: account.email,
      subs: [a.emailStatus[account.emailStatus]],
    },
    account.companyName === null
      ? null
      : {
          key: "company",
          label: a.companyName,
          value: account.companyName,
          subs: [],
        },
    {
      key: "declared",
      label: a.declaredStatus,
      value: messages.declaredStatus[account.declaredStatus],
      subs: [],
    },
    {
      key: "consent",
      label: a.consent,
      value:
        account.consent === null
          ? a.noConsent
          : a.consentValue(
              account.consent.granted,
              formatDate(account.consent.occurredAt),
              messages.consentSource[account.consent.source],
            ),
      subs: [],
    },
    {
      key: "source",
      label: a.source,
      value: account.source.viaInvitation ? a.sourceInvitation : a.sourceDirect,
      subs: [
        ...(account.source.viaInvitation && detail.invitation !== null
          ? [
              t.invitedBy(
                detail.invitation.invitedBy?.displayName ?? null,
                formatDate(detail.invitation.invitedAt),
              ),
            ]
          : []),
        ...(account.source.utmSource === null
          ? []
          : [
              a.utm(
                account.source.utmSource,
                account.source.utmMedium ?? messages.common.none,
                account.source.utmCampaign ?? messages.common.none,
              ),
            ]),
        ...(account.source.referrerDomain === null
          ? []
          : [a.referrer(account.source.referrerDomain)]),
        ...(account.source.heardFrom === null
          ? []
          : [a.heardFrom(messages.heardFrom[account.source.heardFrom])]),
      ],
    },
    {
      key: "owner",
      label: a.owner,
      value:
        owner === null
          ? messages.accounts.unowned
          : callerIsOwner
            ? t.meta.you(owner.agentDisplayName ?? a.unnamed)
            : (owner.agentDisplayName ?? a.unnamed),
      subs: owner === null ? [] : [t.ownerSince(formatDate(owner.assignedAt))],
    },
  ];
  return lines.filter((line): line is PropertyLine => line !== null);
}

/** E06-Q11: every responsible salesperson, never overwritten (15 RG49), in the words of the current list. */
export function ownershipLinesOf(ownership: Detail["ownership"]): string[] {
  return ownership.map((entry) =>
    a.ownerSince(
      entry.agentDisplayName ?? a.unnamed,
      formatDate(entry.assignedAt),
      entry.unassignedAt === null ? null : formatDate(entry.unassignedAt),
    ),
  );
}
