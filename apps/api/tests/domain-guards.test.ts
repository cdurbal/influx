// Guards of packages/domain and of the brand profile contract (docs/mvp/jalons/l2b/stockage.md §9;
// 06 RG57): the completeness score is computed at ONE place, packages/domain/src, and nowhere else
// (a second copy would drift from the first, CLAUDE.md §2 spirit applied to the score); the domain
// has one importer at L2B, the profile domain of apps/api; the code lists the contract repeats
// (it carries no dependency on the domain) are held equal to the domain's.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRAND_PROFILE_REQUIRED_FIELD_CODES,
  COMPLETENESS_BLOCK_IDS,
  COMPLETENESS_CRITERION_CODES,
} from "@influx/contracts/brand-profile";
import {
  PORTFOLIO_CAPTION_MAX_LENGTH as CONTRACT_PORTFOLIO_CAPTION_MAX_LENGTH,
  PORTFOLIO_MAX_ITEMS as CONTRACT_PORTFOLIO_MAX_ITEMS,
  PORTFOLIO_MEMBER_ITEM_STATES,
  PORTFOLIO_MIN_ITEMS as CONTRACT_PORTFOLIO_MIN_ITEMS,
  portfolioCaptionBodySchema,
} from "@influx/contracts/creator-portfolio";
import {
  CREATOR_BIO_MAX_LENGTH,
  CREATOR_COMPLETENESS_BLOCK_IDS,
  CREATOR_COMPLETENESS_CRITERION_CODES,
  CREATOR_HEADLINE_MAX_LENGTH,
  CREATOR_PROFILE_REQUIRED_FIELD_CODES,
} from "@influx/contracts/creator-profile";
import {
  BRAND_PROFILE_REQUIRED_FIELDS,
  BRAND_PROFILE_WEIGHTS,
} from "@influx/domain/brand-profile";
import { CAMPAIGN_ALERT_FIELDS } from "@influx/contracts/campaign-review";
import {
  CAMPAIGN_LIST_LIMITS,
  CAMPAIGN_REQUIRED_FIELD_CODES,
} from "@influx/contracts/campaign";
import {
  CAMPAIGN_AUDIENCE_COUNTRIES_MAX,
  CAMPAIGN_DELIVERABLES_MAX,
  CAMPAIGN_FREE_TEXT_FIELDS,
  CAMPAIGN_KEY_MESSAGES_MAX,
  CAMPAIGN_REQUESTED_ITEMS_MAX,
  CAMPAIGN_REQUIRED_FIELDS,
  CAMPAIGN_TOPICS_MAX,
  CAMPAIGN_USAGE_TERRITORIES_MAX,
} from "@influx/domain/campaign";
import {
  BIO_MAX_LENGTH,
  CREATOR_PROFILE_REQUIRED_FIELDS,
  CREATOR_PROFILE_WEIGHTS,
  HEADLINE_MAX_LENGTH,
  PORTFOLIO_CAPTION_MAX_LENGTH,
  PORTFOLIO_ITEM_STATES,
  PORTFOLIO_MAX_ITEMS,
  PORTFOLIO_MIN_ITEMS,
  checkPortfolioCaption,
} from "@influx/domain/creator-profile";
import {
  CREATOR_VERIFICATION_LEVELS as CONTRACT_CREATOR_LEVELS,
  DISPUTE_OUTCOME_REASON_CODES as CONTRACT_DISPUTE_OUTCOME_REASON_CODES,
  DISPUTE_REASON_CODES as CONTRACT_DISPUTE_REASON_CODES,
  DISPUTE_STATES as CONTRACT_DISPUTE_STATES,
  OPENING_REASON_CODES as CONTRACT_OPENING_REASON_CODES,
  REVOCATION_REASON_CODES as CONTRACT_REVOCATION_REASON_CODES,
  VERIFICATION_DISPUTE_TEXT_MAX_LENGTH,
  VERIFICATION_OPENERS as CONTRACT_OPENERS,
  BRAND_CONSTAT_CHANNELS as CONTRACT_CONSTAT_CHANNELS,
  VERIFICATION_BADGE_STATES as CONTRACT_BADGE_STATES,
  VERIFICATION_ENGAGEMENT_BP_MAX,
  VERIFICATION_EVIDENCE_SOURCES as CONTRACT_EVIDENCE_SOURCES,
  VERIFICATION_EVIDENCE_STATES as CONTRACT_EVIDENCE_STATES,
  VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH,
  VERIFICATION_LEGAL_NAME_MAX_LENGTH,
  VERIFICATION_LEVELS as CONTRACT_LEVELS,
  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
  VERIFICATION_OBSERVED_HANDLE_MAX_LENGTH,
  VERIFICATION_POSTS_LAST_30_DAYS_MAX,
  VERIFICATION_REGISTRATION_NUMBER_MAX_LENGTH,
  VERIFICATION_REQUEST_STATUSES as CONTRACT_REQUEST_STATUSES,
} from "@influx/contracts/verification";
import {
  CREATOR_VERIFICATION_LEVELS,
  DISPUTE_OUTCOME_REASONS,
  DISPUTE_REASONS,
  DISPUTE_STATES,
  DISPUTE_TEXT_MAX_LENGTH,
  INTERNAL_COMMENT_MAX_LENGTH,
  OBSERVED_CHANNELS,
  OPENING_REASONS,
  REVOCATION_REASON_CODES,
  VERIFICATION_OPENERS,
  LEGAL_NAME_MAX_LENGTH,
  MEMBER_MESSAGE_MAX_LENGTH,
  MEMBER_MESSAGE_MIN_LENGTH,
  OBSERVED_ENGAGEMENT_BP_MAX,
  OBSERVED_HANDLE_MAX_LENGTH,
  POSTS_LAST_30_DAYS_MAX,
  REGISTRATION_NUMBER_MAX_LENGTH,
  VERIFICATION_BADGE_STATES,
  VERIFICATION_EVIDENCE_SOURCES,
  VERIFICATION_EVIDENCE_STATES,
  VERIFICATION_LEVELS,
  VERIFICATION_REQUEST_STATUSES,
} from "@influx/domain/verification";
import {
  ANOMALY_CODES as CONTRACT_ANOMALY_CODES,
  ANOMALY_REVIEW_STATES as CONTRACT_ANOMALY_REVIEW_STATES,
  PERFORMANCE_DIMENSIONS as CONTRACT_PERFORMANCE_DIMENSIONS,
  SCORE_ADVICE_CODES as CONTRACT_SCORE_ADVICE_CODES,
  SCORE_ADVICE_MAX,
  SCORE_CODES_MAX,
  SCORE_CODES_MIN,
  SCORE_COHORT_LEVELS,
  SCORE_CONFIDENCE_LEVELS,
  SCORE_EXPLANATION_CODES as CONTRACT_SCORE_EXPLANATION_CODES,
  SCORE_FORMULA_VERSIONS,
  SCORE_NETWORKS,
  SCORE_STATUSES as CONTRACT_SCORE_STATUSES,
  SCORED_FORMATS as CONTRACT_SCORED_FORMATS,
  TRUST_COMPONENT_MAXIMA,
} from "@influx/contracts/scoring";
import {
  ANOMALY_CODES,
  ANOMALY_REVIEW_STATES,
  CONFIDENCE_LEVELS,
  FORMULA_VERSION,
  PERFORMANCE_DIMENSIONS,
  SCORE_ADVICE_CODES,
  SCORE_EXPLANATION_CODES,
  SCORE_STATUSES,
  SCORED_FORMATS,
  SCORING_NETWORKS,
  SCORING_WEIGHTS,
  type CohortSource,
} from "@influx/domain/scoring";
import { importSpecifiers } from "@influx/test-kit/guards";
import { listSourceFiles, SCRIPT_EXTENSIONS } from "@influx/test-kit/static";
import { describe, expect, expectTypeOf, it } from "vitest";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

/** Every `src` directory of the repository's apps and packages. */
const SOURCE_ROOTS = [
  "apps/api/src",
  "apps/backoffice/src",
  "apps/web/src",
  "packages/contracts/src",
  "packages/domain/src",
  "packages/test-kit/src",
  "packages/ui/src",
  "packages/web-platform/src",
];

function relative(file: string): string {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

function sourcesOf(roots: readonly string[]): string[] {
  return roots.flatMap((root) =>
    listSourceFiles(path.join(ROOT, root), SCRIPT_EXTENSIONS),
  );
}

const FUNCTION_DECLARATION =
  /\bfunction\s*\*?\s+([A-Za-z0-9_$]*[Cc]ompleteness[A-Za-z0-9_$]*)\s*[(<]/g;
const FUNCTION_VALUE =
  /\b(?:const|let|var)\s+([A-Za-z0-9_$]*[Cc]ompleteness[A-Za-z0-9_$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\b|(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*(?::[^=>]+)?=>)/g;

/** Names of the functions a source defines whose name holds "completeness" (either case). */
export function completenessFunctionsIn(source: string): string[] {
  return [
    ...[...source.matchAll(FUNCTION_DECLARATION)].map(
      (match) => match[1] ?? "",
    ),
    ...[...source.matchAll(FUNCTION_VALUE)].map((match) => match[1] ?? ""),
  ];
}

describe("the completeness is computed in packages/domain only (stockage.md §9)", () => {
  it("finds a declared, an arrow and a function-expression definition, and nothing else", () => {
    expect(
      completenessFunctionsIn(
        [
          "export function brandProfileCompleteness(input) {}",
          "export const scoreCompleteness = (input: X): number => 1;",
          "const profileCompleteness = async (a, b) => 1;",
          "let completenessOf = function (input) {};",
          "export const completenessOf2 = input => 1;",
        ].join("\n"),
      ),
    ).toEqual([
      "brandProfileCompleteness",
      "scoreCompleteness",
      "profileCompleteness",
      "completenessOf",
      "completenessOf2",
    ]);
    expect(
      completenessFunctionsIn(
        [
          'import { brandProfileCompleteness } from "@influx/domain/brand-profile";',
          "export const brandProfileCompletenessSchema = z.strictObject({});",
          "export type BrandProfileCompletenessView = X;",
          "const score = brandProfileCompleteness(input);",
          "const completeness = scoreOf(stored);",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("has no such function in any source outside packages/domain/src", () => {
    const outside = sourcesOf(
      SOURCE_ROOTS.filter((root) => root !== "packages/domain/src"),
    );
    expect(outside.length).toBeGreaterThan(100);
    const found = outside.flatMap((file) =>
      completenessFunctionsIn(readFileSync(file, "utf8")).map(
        (name) => `${relative(file)}: ${name}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("has the function in packages/domain/src, where it belongs", () => {
    const inside = sourcesOf(["packages/domain/src"]).flatMap((file) =>
      completenessFunctionsIn(readFileSync(file, "utf8")),
    );
    expect(inside).toEqual([
      "brandProfileCompleteness",
      "creatorProfileCompleteness",
    ]);
  });
});

const SCORE_FUNCTION_NAME =
  "[A-Za-z0-9_$]*(?:[Tt]rust|[Pp]erformance)[Ss]core[A-Za-z0-9_$]*";
const SCORE_FUNCTION_DECLARATION = new RegExp(
  String.raw`\bfunction\s*\*?\s+(${SCORE_FUNCTION_NAME})\s*[(<]`,
  "g",
);
const SCORE_FUNCTION_VALUE = new RegExp(
  String.raw`\b(?:const|let|var)\s+(${SCORE_FUNCTION_NAME})\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\b|(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*(?::[^=>]+)?=>)`,
  "g",
);

/** Names of the functions a source defines whose name holds "TrustScore" or "PerformanceScore" (RG-SC01). */
export function scoreFunctionsIn(source: string): string[] {
  return [
    ...[...source.matchAll(SCORE_FUNCTION_DECLARATION)].map(
      (match) => match[1] ?? "",
    ),
    ...[...source.matchAll(SCORE_FUNCTION_VALUE)].map(
      (match) => match[1] ?? "",
    ),
  ];
}

/** A source without its comments, strings and template literals (their length kept as blanks). */
export function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (match) => " ".repeat(match.length))
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, (match) =>
      " ".repeat(match.length),
    );
}

/** The numeric literals of a source (comments and strings excluded), `-` signs dropped. */
export function numericLiterals(source: string): string[] {
  return [
    ...codeOnly(source).matchAll(
      /(?<![\w$.])\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\w$])/g,
    ),
  ].map((match) => match[0]);
}

/** The literals jalons/saf/modele.md §9 allows outside weights.ts: 0, 1, 2, 100 (and their opposites). */
export const ALLOWED_SCORING_LITERALS: readonly string[] = [
  "0",
  "1",
  "2",
  "100",
];

/** The impure calls RG-SC01 forbids in the scoring engine: the clock and the random source. */
export function impureCallsIn(source: string): string[] {
  const code = codeOnly(source);
  return [
    ...(/\bDate\s*\.\s*now\b/.test(code) ? ["Date.now"] : []),
    ...(/\bnew\s+Date\s*\(\s*\)/.test(code) ? ["new Date()"] : []),
    ...(/\bMath\s*\.\s*random\b/.test(code) ? ["Math.random"] : []),
    ...(/\b(?:performance\s*\.\s*now|crypto\s*\.\s*(?:randomUUID|getRandomValues))\b/.test(
      code,
    )
      ? ["clock or random source"]
      : []),
  ];
}

/** The module specifiers of a scoring source that are not a sibling file of scoring/. */
export function importsOutsideScoring(source: string): string[] {
  return importSpecifiers(source).filter(
    (specifier) => !/^\.\/[a-z0-9-]+\.ts$/.test(specifier),
  );
}

const SCORING_DIRECTORY = "packages/domain/src/scoring";
const scoringFiles = (): string[] =>
  listSourceFiles(path.join(ROOT, SCORING_DIRECTORY), SCRIPT_EXTENSIONS);

describe("the scoring engine is pure and holds its numbers in weights.ts (SAF-T9; RG-SC01, RG-SC06)", () => {
  it("has no numeric literal outside weights.ts but 0, 1, 2 and 100 (modele §9)", () => {
    expect(numericLiterals("const a = 0.35 * x + 100; // 7 days")).toEqual([
      "0.35",
      "100",
    ]);
    expect(
      numericLiterals('const t = [30, 15]; const s = "12 days"; log10(x) / t1'),
    ).toEqual(["30", "15"]);
    expect(
      numericLiterals("/* 0.5 */ return values[index - 1] ?? 86_400_000;"),
    ).toEqual(["1", "86_400_000"]);
    const files = scoringFiles();
    expect(files.map(relative)).toContain(`${SCORING_DIRECTORY}/weights.ts`);
    expect(files.length).toBeGreaterThanOrEqual(12);
    const found = files
      .filter((file) => path.basename(file) !== "weights.ts")
      .flatMap((file) =>
        numericLiterals(readFileSync(file, "utf8"))
          .filter((literal) => !ALLOWED_SCORING_LITERALS.includes(literal))
          .map((literal) => `${relative(file)}: ${literal}`),
      );
    expect(found).toEqual([]);
    // the file the numbers live in does hold them, so the scan is not blind
    expect(
      numericLiterals(
        readFileSync(path.join(ROOT, SCORING_DIRECTORY, "weights.ts"), "utf8"),
      ).length,
    ).toBeGreaterThan(100);
  });

  it("reads no clock and no random source, and imports nothing but its own files", () => {
    expect(impureCallsIn("const now = Date.now();")).toEqual(["Date.now"]);
    expect(impureCallsIn("const d = new Date();")).toEqual(["new Date()"]);
    expect(impureCallsIn("const r = Math.random();")).toEqual(["Math.random"]);
    expect(
      impureCallsIn(
        'const d = new Date(Date.parse(asOf)); // Date.now() is forbidden\nconst t = "Math.random";',
      ),
    ).toEqual([]);
    expect(
      importsOutsideScoring(
        [
          'import { a } from "./weights.ts";',
          'import type { B } from "./types.ts";',
          'import { c } from "../campaign/index.ts";',
          'import { d } from "node:crypto";',
          'export * from "@influx/contracts/social";',
        ].join("\n"),
      ),
    ).toEqual([
      "../campaign/index.ts",
      "node:crypto",
      "@influx/contracts/social",
    ]);
    const files = scoringFiles();
    expect(files.length).toBeGreaterThanOrEqual(12);
    expect(
      files.flatMap((file) =>
        impureCallsIn(readFileSync(file, "utf8")).map(
          (call) => `${relative(file)}: ${call}`,
        ),
      ),
    ).toEqual([]);
    expect(
      files.flatMap((file) =>
        importsOutsideScoring(readFileSync(file, "utf8")).map(
          (specifier) => `${relative(file)}: ${specifier}`,
        ),
      ),
    ).toEqual([]);
  });

  it("defines no Trust Score or Performance Score function outside packages/domain/src (RG-SC01)", () => {
    expect(
      scoreFunctionsIn(
        [
          "export function computeTrustScore(account) {}",
          "export const computePerformanceScore = (account: A): number => 1;",
          "const trustScoreOf = async (a) => 1;",
          "let recomputePerformanceScoreFor = function (a) {};",
        ].join("\n"),
      ),
    ).toEqual([
      "computeTrustScore",
      "computePerformanceScore",
      "trustScoreOf",
      "recomputePerformanceScoreFor",
    ]);
    expect(
      scoreFunctionsIn(
        [
          'import { computeTrustScore } from "@influx/domain/scoring";',
          "export const trustScoreSchema = z.strictObject({});",
          "export type PerformanceScoreView = X;",
          "const trustScore = computeTrustScore(input);",
        ].join("\n"),
      ),
    ).toEqual([]);
    const outside = sourcesOf(
      SOURCE_ROOTS.filter((root) => root !== "packages/domain/src"),
    );
    expect(outside.length).toBeGreaterThan(100);
    expect(
      outside.flatMap((file) =>
        scoreFunctionsIn(readFileSync(file, "utf8")).map(
          (name) => `${relative(file)}: ${name}`,
        ),
      ),
    ).toEqual([]);
    const inside = scoringFiles().flatMap((file) =>
      scoreFunctionsIn(readFileSync(file, "utf8")),
    );
    expect(inside).toEqual(
      expect.arrayContaining(["computeTrustScore", "computePerformanceScore"]),
    );
  });
});

describe("@influx/domain at L2B", () => {
  it("is imported by the profile domain of apps/api, the campaigns a brand writes (L3B 07), the alerts of queue 1 (L2C 11) the gap of the typing of queue 4 (L2E 14), the reasons of a withdrawal (L2F 13), the end of a grace period (L2F 13) and the text of a contest (L2F 14), the count of the portfolio (L2G 07), the alerts of queues 2 and 3 (L2G 11), the alerts of queue 7 (L3C 07), the contact check of the send routes (L4H 05), the amount check of an agent's send and recap (L4J 07), the E-8 score worker (SAG-05), the ONE door of the campaign form (L3B 09: apps/web/src/components/campaign/campaign-domain.ts), and nobody else", () => {
    const importers = sourcesOf(
      SOURCE_ROOTS.filter((root) => root !== "packages/domain/src"),
    )
      .filter((file) =>
        importSpecifiers(readFileSync(file, "utf8")).some((specifier) =>
          /^@influx\/domain(?:\/|$)/.test(specifier),
        ),
      )
      .map(relative);
    expect(importers).toEqual([
      "apps/api/src/domains/backoffice/campaign-queue/alerts.ts",
      "apps/api/src/domains/backoffice/conversations/amount-check.ts",
      "apps/api/src/domains/backoffice/creator-queues/alerts.ts",
      "apps/api/src/domains/backoffice/queues/entry-alerts.ts",
      "apps/api/src/domains/backoffice/verification-badges-routes.ts",
      "apps/api/src/domains/backoffice/verification-queues-decision-routes.ts",
      "apps/api/src/domains/campaigns/campaign.ts",
      "apps/api/src/domains/conversations/contact-check.ts",
      "apps/api/src/domains/profiles/brand-profile.ts",
      "apps/api/src/domains/profiles/creator/networks.ts",
      "apps/api/src/domains/profiles/creator/portfolio.ts",
      "apps/api/src/domains/profiles/creator/profile.ts",
      "apps/api/src/domains/social/score-worker.ts",
      "apps/api/src/domains/verification/badge-grace.ts",
      "apps/api/src/domains/verification/disputes.ts",
      "apps/web/src/components/campaign/campaign-domain.ts",
    ]);
  });

  it("is the ONE call site of brandProfileCompleteness in the repository's sources", () => {
    const callers = sourcesOf(
      SOURCE_ROOTS.filter((root) => root !== "packages/domain/src"),
    )
      .filter((file) =>
        /\bbrandProfileCompleteness\s*\(/.test(readFileSync(file, "utf8")),
      )
      .map(relative);
    expect(callers).toEqual(["apps/api/src/domains/profiles/brand-profile.ts"]);
  });

  it("is the ONE call site of creatorProfileCompleteness in the repository's sources (L2D 08)", () => {
    const callers = sourcesOf(
      SOURCE_ROOTS.filter((root) => root !== "packages/domain/src"),
    )
      .filter((file) =>
        /\bcreatorProfileCompleteness\s*\(/.test(readFileSync(file, "utf8")),
      )
      .map(relative);
    expect(callers).toEqual([
      "apps/api/src/domains/profiles/creator/profile.ts",
    ]);
  });
});

describe("the contract repeats the code lists of the domain, equal (it has no dependency on it)", () => {
  it("lists the required fields in the same order", () => {
    expect([...BRAND_PROFILE_REQUIRED_FIELD_CODES]).toEqual([
      ...BRAND_PROFILE_REQUIRED_FIELDS,
    ]);
  });

  it("lists the required fields of a campaign in the same order, and its list ceilings (L3B 07)", () => {
    expect([...CAMPAIGN_REQUIRED_FIELD_CODES]).toEqual([
      ...CAMPAIGN_REQUIRED_FIELDS,
    ]);
    expect({
      keyMessages: CAMPAIGN_LIST_LIMITS.keyMessages,
      deliverables: CAMPAIGN_LIST_LIMITS.deliverables,
      usageRightsTerritories: CAMPAIGN_LIST_LIMITS.usageRightsTerritories,
      audienceCountries: CAMPAIGN_LIST_LIMITS.audienceCountries,
      audienceTopics: CAMPAIGN_LIST_LIMITS.audienceTopics,
      requestedItems: CAMPAIGN_LIST_LIMITS.requestedItems,
    }).toEqual({
      keyMessages: CAMPAIGN_KEY_MESSAGES_MAX,
      deliverables: CAMPAIGN_DELIVERABLES_MAX,
      usageRightsTerritories: CAMPAIGN_USAGE_TERRITORIES_MAX,
      audienceCountries: CAMPAIGN_AUDIENCE_COUNTRIES_MAX,
      audienceTopics: CAMPAIGN_TOPICS_MAX,
      requestedItems: CAMPAIGN_REQUESTED_ITEMS_MAX,
    });
  });

  it("lists the texts the detection reads in the alerts of queue 7 as the domain does (L3C 07)", () => {
    expect([...CAMPAIGN_ALERT_FIELDS]).toEqual([...CAMPAIGN_FREE_TEXT_FIELDS]);
  });

  it("lists the criteria and the blocks of the score in the same order", () => {
    expect([...COMPLETENESS_CRITERION_CODES]).toEqual(
      BRAND_PROFILE_WEIGHTS.map((weight) => weight.code),
    );
    expect([...COMPLETENESS_BLOCK_IDS]).toEqual([
      ...new Set(BRAND_PROFILE_WEIGHTS.map((weight) => weight.block)),
    ]);
  });

  it("lists the required fields of the creator profile in the same order (L2D 08)", () => {
    expect([...CREATOR_PROFILE_REQUIRED_FIELD_CODES]).toEqual([
      ...CREATOR_PROFILE_REQUIRED_FIELDS,
    ]);
  });

  it("lists the criteria and the blocks of the creator score in the same order (L2D 08)", () => {
    expect([...CREATOR_COMPLETENESS_CRITERION_CODES]).toEqual(
      CREATOR_PROFILE_WEIGHTS.map((weight) => weight.code),
    );
    expect([...CREATOR_COMPLETENESS_BLOCK_IDS]).toEqual([
      ...new Set(CREATOR_PROFILE_WEIGHTS.map((weight) => weight.block)),
    ]);
  });

  it("repeats the ceilings of the short title and the bio, equal (L2D 08)", () => {
    expect(CREATOR_HEADLINE_MAX_LENGTH).toBe(HEADLINE_MAX_LENGTH);
    expect(CREATOR_BIO_MAX_LENGTH).toBe(BIO_MAX_LENGTH);
  });

  it("repeats the bounds, the states and the caption rule of the portfolio, equal (L2G 06)", () => {
    expect(CONTRACT_PORTFOLIO_MIN_ITEMS).toBe(PORTFOLIO_MIN_ITEMS);
    expect(CONTRACT_PORTFOLIO_MAX_ITEMS).toBe(PORTFOLIO_MAX_ITEMS);
    expect(CONTRACT_PORTFOLIO_CAPTION_MAX_LENGTH).toBe(
      PORTFOLIO_CAPTION_MAX_LENGTH,
    );
    // a creator reads every state of the base but the line before the object and the purged one
    expect([...PORTFOLIO_MEMBER_ITEM_STATES]).toEqual(
      PORTFOLIO_ITEM_STATES.filter(
        (state) => state !== "uploading" && state !== "purged",
      ),
    );
    for (const [caption, declared] of [
      [null, false],
      [null, true],
      ["", false],
      ["  ", false],
      ["deux\nlignes", false],
      ["a".repeat(200), true],
      ["a".repeat(201), false],
      ["🌿".repeat(200), false],
      ["🌿".repeat(201), false],
    ] as const) {
      expect(
        portfolioCaptionBodySchema.safeParse({
          caption,
          brandDeclared: declared,
        }).success,
        JSON.stringify([caption?.length, declared]),
      ).toBe(checkPortfolioCaption(caption, declared).ok);
    }
  });

  it("lists the levels, states and sources of the verification in the same order (L2E 11)", () => {
    expect([...CONTRACT_LEVELS]).toEqual([...VERIFICATION_LEVELS]);
    expect([...CONTRACT_CREATOR_LEVELS]).toEqual([
      ...CREATOR_VERIFICATION_LEVELS,
    ]);
    expect([...CONTRACT_REQUEST_STATUSES]).toEqual([
      ...VERIFICATION_REQUEST_STATUSES,
    ]);
    expect([...CONTRACT_BADGE_STATES]).toEqual([...VERIFICATION_BADGE_STATES]);
    expect([...CONTRACT_EVIDENCE_STATES]).toEqual([
      ...VERIFICATION_EVIDENCE_STATES,
    ]);
    expect([...CONTRACT_EVIDENCE_SOURCES]).toEqual([
      ...VERIFICATION_EVIDENCE_SOURCES,
    ]);
  });

  it("repeats the lists of the cycle of the badge, equal and in the same order (L2F 11)", () => {
    expect([...CONTRACT_REVOCATION_REASON_CODES]).toEqual([
      ...REVOCATION_REASON_CODES,
    ]);
    expect([...CONTRACT_DISPUTE_REASON_CODES]).toEqual(
      DISPUTE_REASONS.map((reason) => reason.code),
    );
    expect([...CONTRACT_DISPUTE_OUTCOME_REASON_CODES]).toEqual(
      DISPUTE_OUTCOME_REASONS.map((reason) => reason.code),
    );
    expect([...CONTRACT_DISPUTE_STATES]).toEqual([...DISPUTE_STATES]);
    expect([...CONTRACT_OPENING_REASON_CODES]).toEqual(
      OPENING_REASONS.map((reason) => reason.code),
    );
    expect([...CONTRACT_OPENERS]).toEqual([...VERIFICATION_OPENERS]);
    expect([...CONTRACT_CONSTAT_CHANNELS]).toEqual([...OBSERVED_CHANNELS]);
    expect(VERIFICATION_DISPUTE_TEXT_MAX_LENGTH).toBe(DISPUTE_TEXT_MAX_LENGTH);
  });

  it("repeats the lists and bounds of the scores, equal and in the same order (SAF-T11)", () => {
    expect([...CONTRACT_SCORE_STATUSES]).toEqual([...SCORE_STATUSES]);
    expect([...SCORE_CONFIDENCE_LEVELS]).toEqual([...CONFIDENCE_LEVELS]);
    expect([...CONTRACT_SCORE_EXPLANATION_CODES]).toEqual([
      ...SCORE_EXPLANATION_CODES,
    ]);
    expect([...CONTRACT_SCORE_ADVICE_CODES]).toEqual([...SCORE_ADVICE_CODES]);
    expect([...CONTRACT_ANOMALY_CODES]).toEqual([...ANOMALY_CODES]);
    expect([...CONTRACT_ANOMALY_REVIEW_STATES]).toEqual([
      ...ANOMALY_REVIEW_STATES,
    ]);
    expect({ ...SCORE_FORMULA_VERSIONS }).toEqual({ ...FORMULA_VERSION });
    expect([...SCORE_NETWORKS]).toEqual([...SCORING_NETWORKS]);
    expect([...CONTRACT_SCORED_FORMATS]).toEqual([...SCORED_FORMATS]);
    expect([...CONTRACT_PERFORMANCE_DIMENSIONS]).toEqual([
      ...PERFORMANCE_DIMENSIONS,
    ]);
    const { trust, explanations } = SCORING_WEIGHTS;
    expect({ ...TRUST_COMPONENT_MAXIMA }).toEqual({
      t1: trust.t1.max,
      t2: trust.t2.max,
      t3: trust.t3.max,
      t4: trust.t4.max,
      t5: trust.t5.max,
      t6: trust.t6.max,
    });
    expect([SCORE_CODES_MIN, SCORE_CODES_MAX, SCORE_ADVICE_MAX]).toEqual([
      explanations.minCodes,
      explanations.maxCodes,
      explanations.maxAdvice,
    ]);
    // The domain holds the levels of a peer group as a type only: held equal at type check.
    expectTypeOf<
      (typeof SCORE_COHORT_LEVELS)[number]
    >().toEqualTypeOf<CohortSource>();
    expect(new Set(SCORE_COHORT_LEVELS).size).toBe(SCORE_COHORT_LEVELS.length);
  });

  it("repeats the bounds of what an agent types, equal (L2E 11)", () => {
    expect(VERIFICATION_OBSERVED_HANDLE_MAX_LENGTH).toBe(
      OBSERVED_HANDLE_MAX_LENGTH,
    );
    expect(VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH).toBe(
      INTERNAL_COMMENT_MAX_LENGTH,
    );
    expect(VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH).toBe(
      MEMBER_MESSAGE_MIN_LENGTH,
    );
    expect(VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH).toBe(
      MEMBER_MESSAGE_MAX_LENGTH,
    );
    expect(VERIFICATION_LEGAL_NAME_MAX_LENGTH).toBe(LEGAL_NAME_MAX_LENGTH);
    expect(VERIFICATION_REGISTRATION_NUMBER_MAX_LENGTH).toBe(
      REGISTRATION_NUMBER_MAX_LENGTH,
    );
    expect(VERIFICATION_POSTS_LAST_30_DAYS_MAX).toBe(POSTS_LAST_30_DAYS_MAX);
    expect(VERIFICATION_ENGAGEMENT_BP_MAX).toBe(OBSERVED_ENGAGEMENT_BP_MAX);
  });
});
