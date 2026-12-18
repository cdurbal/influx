// What the record of a creator shows (E06.2; proto-bo-fiche-compte.html, state `createur`; 07 RG71, RG4, RG88; 15 RG40,
// RG42; 17b §3.6; jalons/ruk/modele-po.md E06-Q12, Q16, modele-ux.md §2, modele-secu.md §3 C62): the head (the legal
// name, the alias and the primary topic), « Profil » (its state, its completeness, the fields waiting, the rates no one
// entered, the decisions in sentences), « Réseaux et audience » (one row per network line with its exact figures, their
// date and their source, the main line starred, the line waiting for a decision said in words, the audience of the
// main line by country) and « Portfolio » (the counts and the approved visuals, by their place). Pure functions,
// outside the components. No rule is decided here: apps/api says what the lines hold, which one waits for a decision and
// how many visuals count; this module only words. A figure the creator never gave is « non renseigné », never a zero
// and never a band (10 RG71). Forms without a gender (E06-Q12). No price, no rate, no amount (D48, D78).
import type {
  AccountCreator,
  AccountCreatorDecision,
} from "@influx/contracts/backoffice-accounts";
import { messages } from "@/messages/fr";
import { columnInstant, dayOf } from "./account-record-view";
import { basisPointsWords, fieldLabel } from "./creator-review-view";
import { topicWords } from "./identified-search-view";
import { networkWords } from "./verification-queue-view";
import { countryName } from "./view-model";

const t = messages.accountCreator;
const r = messages.accountRecord;
const unset = messages.queueReview.unset;
const COUNT = new Intl.NumberFormat("fr-FR");

export type NetworkRowView = {
  id: string;
  /** The network in words. */
  network: string;
  /** Written, never by colour: « Réseau principal », « Réseau ajouté, en attente de validation. ». */
  notes: string[];
  /** The main line: the star of the cell, said in words. */
  primary: boolean;
  /** A line added since the last validation, said under the network. */
  awaiting: boolean;
  /** The handle (« @… ») or else the pseudonym of the line, under the network; null when neither is given. */
  handle: string | null;
  followers: string;
  posts: string;
  comments: string;
  engagement: string;
  measuredAt: string;
  source: string;
  /** Observed by an agent: the word takes the hue of the verified (not a colour alone: the word says it). */
  observed: boolean;
};

function figure(value: number | null): string {
  return value === null ? unset : COUNT.format(value);
}

function handleOf(line: AccountCreator["networks"][number]): string | null {
  if (line.handle !== null && line.handle.trim() !== "") {
    return `@${line.handle.replace(/^@+/, "")}`;
  }
  return line.pseudonym !== null && line.pseudonym.trim() !== ""
    ? line.pseudonym
    : null;
}

/** The rows of « Réseaux et audience », the main one first as the server sends them. */
export function networkRows(
  networks: AccountCreator["networks"],
  now: Date,
): NetworkRowView[] {
  return networks.map((line) => ({
    id: line.id,
    network: networkWords(line.networkCode),
    notes: [
      ...(line.isPrimary ? [t.primary] : []),
      ...(line.awaitingValidation ? [t.unlisted] : []),
    ],
    primary: line.isPrimary,
    awaiting: line.awaitingValidation,
    handle: handleOf(line),
    followers: figure(line.followers),
    posts: figure(line.postsLast30Days),
    comments: figure(line.avgComments),
    engagement:
      line.engagementRateBp === null
        ? unset
        : t.engagement(basisPointsWords(line.engagementRateBp)),
    measuredAt: line.measuredAt === null ? unset : dayOf(line.measuredAt, now),
    source: t.sources[line.source] ?? line.source,
    observed: line.source === "agent_observed",
  }));
}

/**
 * « Audience : Belgique 42 %, France 25 %. » (E06.2-S08): the exact shares of the countries of the main line, as
 * served (main country first); a share not yet given is left out; no sentence without one.
 */
export function audienceWords(
  networks: AccountCreator["networks"],
): string | null {
  const main = networks.find((line) => line.isPrimary) ?? networks[0];
  const parts = (main?.audienceShares ?? [])
    .filter(
      (share) => share.dimension === "country" && share.sharePercent !== null,
    )
    .map((share) =>
      t.audienceShare(countryName(share.code), String(share.sharePercent)),
    );
  return parts.length === 0 ? null : t.audience(parts.join(", "));
}

/** The title of « Portfolio » beside its name: « 6 visuels · 1 en attente » (E06.2-S09); none when nothing was deposited. */
export function portfolioWords(
  portfolio: AccountCreator["portfolio"],
): string | null {
  return portfolio.deposited === 0 && portfolio.pending === 0
    ? null
    : t.portfolioLine(
        t.portfolioCount(portfolio.deposited),
        t.portfolioPending(portfolio.pending),
      );
}

export type CreatorVisualView = {
  id: string;
  /** « Visuel 2 »: the place of the visual, the name of its frame and of its gesture. */
  name: string;
};

/** The approved visuals, by their place: identifiers only, their bytes leave at the gesture (RU-42). */
export function visualsOf(
  portfolio: AccountCreator["portfolio"],
): CreatorVisualView[] {
  return [...portfolio.visuals]
    .sort((left, right) => left.order - right.order)
    .map((visual) => ({ id: visual.id, name: t.visualName(visual.order) }));
}

/** The `h1` of a creator: the legal name when served (C62, its mark), else the alias, else the title of a record. */
export function creatorTitleOf(creator: AccountCreator | null): {
  text: string;
  legal: boolean;
} | null {
  if (creator === null) {
    return null;
  }
  const legal = [
    creator.identity.legalFirstName,
    creator.identity.legalLastName,
  ]
    .filter((part): part is string => part !== null && part.trim() !== "")
    .join(" ");
  if (legal !== "") {
    return { text: legal, legal: true };
  }
  const alias = creator.identity.alias;
  return alias === null || alias.trim() === ""
    ? null
    : { text: alias, legal: false };
}

/** « Alias public : Profil 93JMS4 · Cuisine et gastronomie » (E06.2-S03): the alias, then the primary topic. */
export function aliasLineOf(
  creator: AccountCreator | null,
): { alias: string; topic: string | null } | null {
  const alias = creator?.identity.alias ?? null;
  if (creator === null || alias === null || alias.trim() === "") {
    return null;
  }
  const primary = creator.topics.primary;
  return { alias, topic: primary === null ? null : topicWords(primary) };
}

export type CreatorFact = {
  key: "state" | "completeness" | "changed" | "rates";
  label: string;
  value: string;
  /** « Complet »: a success badge rather than a figure (E06.2-S06). */
  complete?: boolean;
};

/** E06.2-S06: the state, the completeness, the fields waiting, the rates (none, D78). */
export function creatorFactsOf(
  profile: AccountCreator["profile"],
): CreatorFact[] {
  const statuses = messages.queueReview.statuses as Readonly<
    Record<string, string>
  >;
  const state = statuses[profile.status] ?? profile.status;
  return [
    {
      key: "state",
      label: r.profile.state,
      value:
        profile.status === "published" && profile.changedFields.length > 0
          ? r.profile.pendingChange(state)
          : state,
    },
    profile.completenessPercent === 100
      ? {
          key: "completeness",
          label: r.profile.completeness,
          value: t.complete,
          complete: true,
        }
      : {
          key: "completeness",
          label: r.profile.completeness,
          value:
            profile.completenessPercent === null
              ? r.profile.unset
              : `${String(profile.completenessPercent)} %`,
        },
    {
      key: "changed",
      label: r.profile.changed,
      value:
        profile.changedFields.length === 0
          ? r.profile.changedNone
          : [...new Set(profile.changedFields.map(fieldLabel))].join(", "),
    },
    { key: "rates", label: t.ratesTitle, value: t.rates },
  ];
}

export type CreatorDecisionItem = {
  key: string;
  time: string;
  actor: string;
  text: string;
};

/** E06.2-S16: « 13/11 · 11 h 05 — Camille D. a publié le profil. », the late mark kept (15 C8). */
export function creatorDecisionItemsOf(
  decisions: readonly AccountCreatorDecision[],
  now: Date,
): CreatorDecisionItem[] {
  const reasons = messages.creatorReview.decision.reasonLabels as Readonly<
    Record<string, string>
  >;
  return decisions.map((decision, at) => {
    const text =
      decision.outcome === "published"
        ? r.profile.published
        : r.profile.rejected(
            decision.reasonCode === null
              ? r.profile.unset
              : (reasons[decision.reasonCode] ?? decision.reasonCode),
          );
    return {
      key: `${decision.decidedAt}-${String(at)}`,
      time: columnInstant(decision.decidedAt, now),
      actor:
        decision.decidedBy?.displayName ??
        messages.accountBrand.decision.unknownAgent,
      text: decision.late ? `${text} ${r.profile.late}` : text,
    };
  });
}
