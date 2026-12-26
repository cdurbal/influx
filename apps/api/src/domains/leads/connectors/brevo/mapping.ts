// The mapping of an INFLUXX account to a Brevo contact (docs/mvp/16 §M4, RG141 to RG143, with the
// acquisition attributes of EC-11) and the output check of every body sent to Brevo (16 RG137):
// a name outside the closed lists below REFUSES the call; nothing is ever cleaned silently.
// RG142: a field absent from INFLUXX is sent empty (""), never filled with an invented value; the
// defaults are those of the §M4 table itself.
import type {
  BrandProfileAttributes,
  BrevoSubject,
  CampaignAttributes,
  CreatorProfileAttributes,
  SubjectAccount,
  VerifiedBadge,
} from "../../repository.ts";

export type { BrevoSubject } from "../../repository.ts";

/** 16 §M4 + EC-11: the closed list of contact attributes. Documented there, and nowhere else. */
export const BREVO_CONTACT_ATTRIBUTES = [
  "INFLUX_ACCOUNT_ID",
  "PROFILE_TYPE",
  "DECLARED_STATUS",
  "LANGUAGE",
  "COUNTRY",
  "COMPANY",
  "SIGNED_UP_AT",
  "SIGNUP_SOURCE",
  "FUNNEL_STAGE",
  "PROFILE_COMPLETENESS",
  "MAIN_TOPIC",
  "NETWORKS",
  "MAIN_AUDIENCE_BAND",
  "MAIN_AUDIENCE_COUNTRY",
  "SECTOR",
  "COMPANY_SIZE",
  "TARGET_MARKETS",
  "PROFILE_STATUS",
  "VERIFIED_LEVEL",
  "VERIFIED_AT",
  "MARKETING_CONSENT",
  "CONSENT_AT",
  "CONSENT_SOURCE",
  "LAST_MARKETING_SENT_AT",
  "MARKETING_SENDS_30D",
  "UTM_SOURCE",
  "UTM_MEDIUM",
  "UTM_CAMPAIGN",
  "REFERRER_DOMAIN",
  "HEARD_FROM",
] as const;

export type BrevoContactAttribute = (typeof BREVO_CONTACT_ATTRIBUTES)[number];

/**
 * 16 §M4, L3C commit 06 (09 RG104): the attributes of the campaigns of a brand, codes, a counter and
 * dates only (RG106, D78: no band, no budget, no text). They are sent when the base serves the
 * campaign attributes of the account (an advertiser with a brand profile) and for no one else, so the
 * contact of a creator is rewritten exactly as before; the output check accepts them with the list
 * above, and nothing else.
 */
export const BREVO_CAMPAIGN_ATTRIBUTES = [
  "CAMPAIGNS_PUBLISHED",
  "LAST_CAMPAIGN_AT",
  "LAST_CAMPAIGN_SECTOR",
  "LAST_CAMPAIGN_CURRENCY",
  "LAST_CAMPAIGN_COUNTRIES",
  "LAST_CAMPAIGN_NETWORKS",
] as const;

export type BrevoCampaignAttribute = (typeof BREVO_CAMPAIGN_ATTRIBUTES)[number];

/**
 * The fields of the body of operation 1 (`POST /contacts`); `emailBlacklisted` only ever false,
 * on a consent given again (J6T-3).
 */
const CONTACT_BODY_FIELDS = new Set([
  "email",
  "attributes",
  "listIds",
  "updateEnabled",
  "emailBlacklisted",
]);
/** The fields of the body of operation 2 (`PUT /contacts/{email}`): the unsubscription only. */
export const UNSUBSCRIBE_BODY_FIELDS = new Set(["emailBlacklisted"]);
/** The fields of the body of the address change (decision 5 of J7), and its only attribute. */
const EMAIL_CHANGE_BODY_FIELDS = new Set(["attributes"]);
const EMAIL_CHANGE_ATTRIBUTES: ReadonlySet<string> = new Set(["EMAIL"]);
/** The fields of the body of operation 6 (`POST /smtp/email`), and its parameters. */
const TRANSACTIONAL_BODY_FIELDS = new Set([
  "sender",
  "to",
  "templateId",
  "params",
  "tags",
]);
export const TRANSACTIONAL_PARAMS = ["LANGUAGE"] as const;
/** Operation 6 of an e-mail written by INFLUXX itself (16 RG67): its text, no template. */
const RENDERED_TRANSACTIONAL_BODY_FIELDS = new Set([
  "sender",
  "to",
  "subject",
  "htmlContent",
  "textContent",
  "tags",
]);
/**
 * 16 RG158, RG160 point 5: anything that could be a link, whatever its form, an e-mail address
 * (`@`) or a domain name (a dot between a letter or digit and two letters: `influxx-app.com`).
 */
const LINK_PATTERN =
  /<a[\s>]|href\s*=|[a-z][a-z0-9+.-]*:\/\/|mailto:|www\.|@|[a-z0-9-]\.[a-z]{2,}/i;
/**
 * D130: the only link an e-mail may carry, the detail page of an introduction on the public site, or (L4F
 * line 04, modele §4) the thread of a conversation and, for an aparté, its own tab (`/prive`, `/private`):
 * an http(s) origin, a language and a path of letters, hyphens, slashes and a uuid, then that one optional
 * tab; nothing that needs escaping, no query, no fragment, no credentials.
 */
const ALLOWED_LINK_PATTERN =
  /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?\/(fr|en)\/[a-z/-]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\/(prive|private))?$/;

export type BrevoContactBody = {
  email: string;
  attributes: Record<string, string | number | boolean>;
  listIds: number[];
  updateEnabled: true;
};

/** 16 §M4: fr or en, en by default. */
export function languageOf(account: SubjectAccount): "fr" | "en" {
  return account.preferredLanguage === "fr" ? "fr" : "en";
}

/**
 * Operation 1: the body of the contact, by the closed mapping of 16 §M4 and EC-11. A list id null
 * is a missing setting (05 RG164): the body is described, never sent. `profile`: the live profile
 * of a brand (0212; 06 RG79), null for a creator or a brand without one: its attributes are then
 * sent empty (RG81, 16 RG142), the funnel stage and the completeness at their defaults. `badge`: the
 * level the account holds and its date (0227; 16 §M4, 08 RG92: a level and a date, nothing else);
 * none, and an empty date, without one. `creator`: the live storefront of a creator (0245; 07
 * RG107 to RG110), null for a brand or a creator without one: its attributes are then sent empty
 * (RG110). `campaigns`: the campaigns of a brand (0310; 09 RG104), null for an account the base serves
 * none of: no campaign attribute is then sent. A brand that never published sends the counter at 0 (a
 * true count, never invented) and every other campaign attribute empty (RG107); one that did moves its
 * funnel stage to campaign_published. The state, the score, the first topic and the funnel stage take the creator's values
 * where a brand's would sit (an account is one or the other); the networks, the band and the
 * country of the main audience are the creator's only, codes and a band, never a figure (RG108).
 */
export function mapContact(
  account: SubjectAccount,
  subject: BrevoSubject,
  listId: number | null,
  profile: BrandProfileAttributes | null = null,
  badge: VerifiedBadge | null = null,
  creator: CreatorProfileAttributes | null = null,
  campaigns: CampaignAttributes | null = null,
): BrevoContactBody {
  const attributes: Record<BrevoContactAttribute, string | number | boolean> = {
    INFLUX_ACCOUNT_ID: account.id,
    PROFILE_TYPE: account.role ?? "",
    DECLARED_STATUS: account.declaredStatus,
    LANGUAGE: languageOf(account),
    COUNTRY: account.countryCode,
    // 16 RG142, 05 RG88: never a creator's name in "company"
    COMPANY: account.role === "advertiser" ? (subject.company ?? "") : "",
    SIGNED_UP_AT: subject.signedUpAt,
    // 05 RG120, RG122: "direct" by default (§M4), "invitation" through a member invitation (D54)
    SIGNUP_SOURCE: subject.viaInvitation ? "invitation" : "direct",
    // 06 RG78, 07 RG106: a brand or a creator is "profile_completed" from its first publication,
    // "registered" before
    // 09 RG104, modele §8: a brand with a published campaign is campaign_published
    FUNNEL_STAGE:
      campaigns?.hasPublished === true
        ? "campaign_published"
        : profile?.everPublished === true || creator?.everPublished === true
          ? "profile_completed"
          : "registered",
    PROFILE_COMPLETENESS:
      profile?.completenessPercent ?? creator?.completenessPercent ?? 0,
    MAIN_TOPIC: profile?.mainTopic ?? creator?.mainTopic ?? "",
    // 07 RG107: codes of the listed networks, comma-separated in code order; a band; a country
    NETWORKS: creator?.networks.join(",") ?? "",
    MAIN_AUDIENCE_BAND: creator?.mainAudienceBand ?? "",
    MAIN_AUDIENCE_COUNTRY: creator?.mainAudienceCountry ?? "",
    SECTOR: profile?.primarySector ?? "",
    COMPANY_SIZE: profile?.companySizeBand ?? "",
    // ISO 3166-1 codes in the order of the brand's slots, comma-separated (16 §M4)
    TARGET_MARKETS: profile?.targetMarkets.join(",") ?? "",
    PROFILE_STATUS: profile?.status ?? creator?.status ?? "",
    VERIFIED_LEVEL: badge?.level ?? "none",
    VERIFIED_AT: badge?.at ?? "",
    MARKETING_CONSENT: account.marketingEmailConsent,
    CONSENT_AT: subject.consentAt ?? "",
    CONSENT_SOURCE: subject.consentSource ?? "",
    LAST_MARKETING_SENT_AT: "",
    MARKETING_SENDS_30D: 0,
    UTM_SOURCE: subject.utmSource ?? "",
    UTM_MEDIUM: subject.utmMedium ?? "",
    UTM_CAMPAIGN: subject.utmCampaign ?? "",
    REFERRER_DOMAIN: subject.referrerDomain ?? "",
    HEARD_FROM: subject.heardFrom ?? "",
  };
  const campaignAttributes: Record<
    BrevoCampaignAttribute,
    string | number
  > | null =
    campaigns === null
      ? null
      : {
          CAMPAIGNS_PUBLISHED: campaigns.campaignsPublished ?? 0,
          LAST_CAMPAIGN_AT: campaigns.lastPublishedAt ?? "",
          LAST_CAMPAIGN_SECTOR: campaigns.lastSector ?? "",
          LAST_CAMPAIGN_CURRENCY: campaigns.lastCurrency ?? "",
          // ISO 3166-1 codes in the order of the audience slots, comma-separated
          LAST_CAMPAIGN_COUNTRIES: campaigns.lastCountries?.join(",") ?? "",
          // codes of reference.networks, comma-separated
          LAST_CAMPAIGN_NETWORKS: campaigns.lastNetworks?.join(",") ?? "",
        };
  return {
    email: subject.email,
    attributes:
      campaignAttributes === null
        ? attributes
        : { ...attributes, ...campaignAttributes },
    listIds: listId === null ? [] : [listId],
    updateEnabled: true,
  };
}

function outside(
  names: Iterable<string>,
  allowed: ReadonlySet<string>,
): string[] {
  return [...names].filter((name) => !allowed.has(name));
}

const CONTACT_ATTRIBUTE_SET: ReadonlySet<string> = new Set([
  ...BREVO_CONTACT_ATTRIBUTES,
  ...BREVO_CAMPAIGN_ATTRIBUTES,
]);
const TRANSACTIONAL_PARAM_SET: ReadonlySet<string> = new Set(
  TRANSACTIONAL_PARAMS,
);

/** 16 RG137 on operation 1: the names refused, sorted; empty when the body may leave. */
export function checkContactOutput(body: Record<string, unknown>): string[] {
  const attributes =
    typeof body.attributes === "object" && body.attributes !== null
      ? Object.keys(body.attributes)
      : [];
  return [
    ...outside(Object.keys(body), CONTACT_BODY_FIELDS),
    ...outside(attributes, CONTACT_ATTRIBUTE_SET),
    // operation 1 never blacklists: that is operation 2
    ...("emailBlacklisted" in body && body.emailBlacklisted !== false
      ? ["emailBlacklisted"]
      : []),
  ].sort();
}

/** 16 RG137 on the address change: the names refused, sorted; only the new address may leave. */
export function checkEmailChangeOutput(
  body: Record<string, unknown>,
): string[] {
  const attributes =
    typeof body.attributes === "object" && body.attributes !== null
      ? Object.keys(body.attributes)
      : [];
  return [
    ...outside(Object.keys(body), EMAIL_CHANGE_BODY_FIELDS),
    ...outside(attributes, EMAIL_CHANGE_ATTRIBUTES),
  ].sort();
}

/** 16 RG137 on operation 6: the names refused, sorted. */
export function checkTransactionalOutput(
  body: Record<string, unknown>,
): string[] {
  const params =
    typeof body.params === "object" && body.params !== null
      ? Object.keys(body.params)
      : [];
  return [
    ...outside(Object.keys(body), TRANSACTIONAL_BODY_FIELDS),
    ...outside(params, TRANSACTIONAL_PARAM_SET),
  ].sort();
}

/**
 * 16 RG137 on operation 6 of an e-mail written by INFLUXX (auth.new_device, privacy.request_received):
 * the names refused, sorted; a text that holds anything like a link is refused by its name too
 * (RG158, RG160).
 */
export function checkRenderedTransactionalOutput(
  body: Record<string, unknown>,
  allowedLink: string | null = null,
): string[] {
  // D130 (amending D69 point 2): an introduction e-mail may carry ONE link, the detail page on the
  // public site, exactly as its renderer writes it (the anchor in the html, the address in the text);
  // only those exact forms are set aside, never in the subject, and anything else is still refused.
  const allowed =
    allowedLink !== null && ALLOWED_LINK_PATTERN.test(allowedLink)
      ? allowedLink
      : null;
  const stripped = (name: string, value: string): string =>
    allowed === null || name === "subject"
      ? value
      : value
          .replaceAll(`<a href="${allowed}">${allowed}</a>`, "")
          .replaceAll(allowed, "");
  const linked = ["subject", "htmlContent", "textContent"].filter((name) => {
    const value = body[name];
    return (
      typeof value === "string" && LINK_PATTERN.test(stripped(name, value))
    );
  });
  return [
    ...outside(Object.keys(body), RENDERED_TRANSACTIONAL_BODY_FIELDS),
    ...linked,
  ].sort();
}
