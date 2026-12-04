// What "Mes vérifications" shows, decided outside the components (docs/mvp/17 §5.3; E14.1; 08 RG11 to
// RG13, RG70, RG73, RG77; jalons/rui, line 02). Pure functions, unit-tested
// (tests/verification-hub-view.test.ts): one section per network, a row per level, the one gesture of
// each row (the rules of verification-view.ts, never rewritten here) and the actions that are due. No
// badge is global (RG13); nothing here grants, counts a delay or computes a date: the dates are the
// API's.
import type {
  ContestableDecision,
  CreatorVerificationLevel,
  CreatorVerificationLine,
  OwnBadge,
  OwnDispute,
  OwnDisputesResponse,
} from "@influx/contracts/verification";
import { contestablesOfRow, latestDisputeOfRow } from "./dispute-view";
import {
  audienceActionOf,
  badgeKeysOf,
  hostLineIdsOf,
  isOwnershipEstablished,
  levelRowOf,
  lineOfNetwork,
  missingIdentifierOf,
  ownershipActionOf,
  type AudienceAction,
  type LevelRow,
  type RowAction,
  type RowRequest,
} from "./verification-view";

/** What the page reads of a network line of the creator: never an identifier of the account in an address. */
export type HubNetworkLine = {
  id: string;
  networkCode: string;
  isPrimary: boolean;
  handle: string | null;
  profileUrl: string | null;
};

/**
 * The one gesture of a row. `open` (the account) and `openAudience`: a button, the request is opened at the
 * click and the journey follows (E14-Q2: never at a visit); `ownership` and `audience`: a link to a journey
 * where a request already stands, nothing written; `identify`: the handle and the link are filled in first,
 * on the profile.
 */
export type HubAction =
  | { kind: "open"; label: RowAction }
  | { kind: "openAudience"; label: AudienceAction }
  | { kind: "ownership"; label: RowAction }
  | { kind: "audience"; label: AudienceAction }
  | { kind: "identify" };

/** What the latest request of a row says: `codeExpired` covers a draft whose code ran out. */
export type HubRequest =
  | { kind: "started" | "requested"; since: string }
  | { kind: "codeExpired" }
  | { kind: "refused"; state: Extract<RowRequest, { kind: "refused" }> };

/** Where the link of each decision that may be contested is written: one link per decision (RG77). */
export type HubContestLinks = {
  /** Directly under the removal, when the refusal of the row holds the place among the actions. */
  underRevocation: Extract<ContestableDecision, { kind: "revocation" }> | null;
  /** Beside the gesture of the row: the one decision to contest, or the refusal of the two. */
  withActions: ContestableDecision | null;
};

export type HubRow = {
  level: CreatorVerificationLevel;
  /** A badge that is shown (current, to refresh or to reconfirm), never a removed one. */
  badge: OwnBadge | null;
  request: HubRequest | null;
  /** The sentence of a level with nothing to say yet; `audienceNeedsAccount`: the condition (RG12). */
  absent: "account" | "audience" | "audienceNeedsAccount" | null;
  /** The refusal written above, while it may be contested. */
  refusalContest: Extract<ContestableDecision, { kind: "refusal" }> | null;
  /** A badge removed whose decision may be contested: told wherever the badge was (RG73). */
  revocation: Extract<ContestableDecision, { kind: "revocation" }> | null;
  contestLinks: HubContestLinks;
  /** The latest contest filed on this row, followed up. */
  dispute: OwnDispute | null;
  action: HubAction | null;
  /** The one green action of the page: the first badge to refresh or to reconfirm that offers one. */
  primary: boolean;
};

export type HubSection = {
  networkCode: string;
  handle: string | null;
  /** The line as the API answers it; empty for a network on which nothing was ever asked. */
  line: CreatorVerificationLine;
  rows: HubRow[];
};

export type HubDue = {
  networkCode: string;
  level: "account" | "audience";
  key:
    | "resume"
    | "renew"
    | "reconfirm"
    | "refresh"
    | "restart"
    | "refused"
    | "revoked";
  /** The date the sentence names, as the API served it; null for a sentence without one. */
  date: string | null;
};

export type Hub = { sections: HubSection[]; due: HubDue[] };

/**
 * Whether the handle and the link of a network are filled in, as the line that speaks for it holds them
 * (L2EU-3); a network the profile does not list blocks nothing, the API decides.
 */
export function isIdentified(
  networkLines: readonly HubNetworkLine[],
  networkCode: string,
): boolean {
  const hosts = hostLineIdsOf(networkLines);
  const host = networkLines.find(
    (line) => line.networkCode === networkCode && hosts.has(line.id),
  );
  return host === undefined || missingIdentifierOf(host) === null;
}

function handleOf(line: HubNetworkLine): string | null {
  const handle = (line.handle ?? "").trim();
  return handle === "" ? null : handle;
}

function requestOf(row: LevelRow): HubRequest | null {
  const request = row.request;
  switch (request?.kind) {
    case undefined:
      return null;
    case "started":
      return row.level === "account_verified" && request.request.code === null
        ? { kind: "codeExpired" }
        : { kind: "started", since: request.since };
    case "requested":
      return { kind: "requested", since: request.since };
    case "expired":
      return { kind: "codeExpired" };
    case "refused":
      return { kind: "refused", state: request };
  }
}

/**
 * The refusal a row writes, while it may still be contested (RG77): never the refusal of an older request. The
 * audience journey reads the same (RUI-03); null while the decisions are unread.
 */
export function refusalContestOf(
  disputes: OwnDisputesResponse | null,
  networkCode: string,
  row: LevelRow,
): Extract<ContestableDecision, { kind: "refusal" }> | null {
  return (
    contestablesOfRow(disputes, networkCode, row.level).find(
      (
        decision,
      ): decision is Extract<ContestableDecision, { kind: "refusal" }> =>
        decision.kind === "refusal" &&
        row.request?.kind === "refused" &&
        decision.requestId === row.request.request.id,
    ) ?? null
  );
}

/** The decisions of a row that may still be contested: the refusal it writes, and any removal of its badge. */
function contestsOf(
  disputes: OwnDisputesResponse | null,
  networkCode: string,
  row: LevelRow,
): Pick<HubRow, "refusalContest" | "revocation"> {
  const decisions = contestablesOfRow(disputes, networkCode, row.level);
  return {
    refusalContest: refusalContestOf(disputes, networkCode, row),
    revocation:
      decisions.find(
        (
          decision,
        ): decision is Extract<ContestableDecision, { kind: "revocation" }> =>
          decision.kind === "revocation",
      ) ?? null,
  };
}

function contestLinksOf({
  refusalContest,
  revocation,
}: Pick<HubRow, "refusalContest" | "revocation">): HubContestLinks {
  return {
    underRevocation: refusalContest === null ? null : revocation,
    withActions: refusalContest ?? revocation,
  };
}

function ownershipHubAction(
  row: LevelRow,
  identified: boolean,
): HubAction | null {
  const action = ownershipActionOf(row);
  if (action === null) {
    return null;
  }
  // nothing to look for without the handle and the link (L2EU-3); a badge already says where to look
  if (!identified && row.badge === null) {
    return { kind: "identify" };
  }
  return action === "start" || action === "restart" || action === "reconfirm"
    ? { kind: "open", label: action }
    : { kind: "ownership", label: action };
}

function hubRowOf(
  line: CreatorVerificationLine,
  level: CreatorVerificationLevel,
  identified: boolean,
  disputes: OwnDisputesResponse | null,
): HubRow {
  const row = levelRowOf(line, level);
  const established = isOwnershipEstablished(line);
  const badge =
    row.badge !== null && badgeKeysOf(row.badge) !== null ? row.badge : null;
  const request = requestOf(row);
  const contests = contestsOf(disputes, line.networkCode, row);
  const silent =
    badge === null && request === null && contests.revocation === null;
  let action: HubAction | null;
  if (level === "account_verified") {
    action = ownershipHubAction(row, identified);
  } else {
    const audience = audienceActionOf(row, established);
    // a draft is taken back by a link; anything else opens a new request at the click (RUI-03)
    action =
      audience === null
        ? null
        : audience === "resume"
          ? { kind: "audience", label: audience }
          : { kind: "openAudience", label: audience };
  }
  return {
    level,
    badge,
    request,
    absent: !silent
      ? null
      : level === "account_verified"
        ? action?.kind === "identify"
          ? null
          : "account"
        : established
          ? "audience"
          : "audienceNeedsAccount",
    ...contests,
    contestLinks: contestLinksOf(contests),
    dispute: latestDisputeOfRow(disputes, line.networkCode, level),
    action,
    primary: false,
  };
}

/** What a row asks of the creator now, or null: starting something new and reading a request are not due. */
function dueOf(
  networkCode: string,
  line: CreatorVerificationLine,
  row: HubRow,
) {
  const level = row.level === "account_verified" ? "account" : "audience";
  const due = (key: HubDue["key"], date: string | null = null): HubDue => ({
    networkCode,
    level,
    key,
    date,
  });
  // a decision with a window to contest it speaks first: it is the one that closes
  if (row.revocation !== null) {
    return due("revoked", row.revocation.closesAt);
  }
  if (row.refusalContest !== null) {
    return due("refused", row.refusalContest.closesAt);
  }
  const levelRow = levelRowOf(line, row.level);
  if (row.level === "account_verified") {
    const action = ownershipActionOf(levelRow);
    return action === "resume" ||
      action === "renew" ||
      action === "reconfirm" ||
      action === "restart"
      ? due(action)
      : null;
  }
  const action = audienceActionOf(levelRow, isOwnershipEstablished(line));
  if (action === "resume" || action === "restart") {
    return due(action);
  }
  if (action !== "refresh" || levelRow.badge === null) {
    return null;
  }
  const date =
    levelRow.badge.state === "to_refresh"
      ? levelRow.badge.graceEndsAt
      : levelRow.badge.expiresAt;
  return date === null ? null : due("refresh", date);
}

/**
 * The page from what the API says: the networks of the profile, one section each (the line that speaks
 * for a network held twice, hostLineIdsOf), their verification and the contests, null while unread.
 */
export function hubOf(
  networkLines: readonly HubNetworkLine[],
  verificationLines: readonly CreatorVerificationLine[],
  disputes: OwnDisputesResponse | null,
): Hub {
  const hosts = hostLineIdsOf(networkLines);
  const sections: HubSection[] = [];
  const due: HubDue[] = [];
  let primaryTaken = false;
  for (const network of networkLines.filter((line) => hosts.has(line.id))) {
    const networkCode = network.networkCode;
    const line = lineOfNetwork(verificationLines, networkCode) ?? {
      networkCode,
      badges: [],
      requests: [],
    };
    const identified = isIdentified(networkLines, networkCode);
    const account = hubRowOf(line, "account_verified", identified, disputes);
    const audience = hubRowOf(line, "audience_verified", identified, disputes);
    // while the account is to be identified, an audience with nothing to say is not announced (E14.1-S08)
    const rows =
      account.action?.kind === "identify" &&
      audience.absent === "audienceNeedsAccount"
        ? [account]
        : [account, audience];
    sections.push({ networkCode, handle: handleOf(network), line, rows });
    for (const row of rows) {
      const state = row.badge?.state;
      if (
        !primaryTaken &&
        row.action !== null &&
        (state === "to_refresh" || state === "to_reconfirm")
      ) {
        row.primary = true;
        primaryTaken = true;
      }
      const asked = dueOf(networkCode, line, row);
      if (asked !== null) {
        due.push(asked);
      }
    }
  }
  return { sections, due };
}
