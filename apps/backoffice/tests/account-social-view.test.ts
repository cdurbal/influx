// SAI-T5: the block « Réseaux sociaux connectés » of the record of a creator in words (docs/mvp/jalons/sai/ecrans.md §1,
// modele.md §2, §4; 15 RG63 to RG70; D34, D120; SAFS-2): pure functions of src/components/account-social-view.ts, without
// a browser. The server serves the connections, jobs, snapshots, scores and signals; these only word them: a score
// without a value is never a zero, the declared and the official figures stand side by side with no gap computed, the
// classification offers four closed reasons and says what each does to the note before the gesture.
import type { AccountCreator } from "@influx/contracts/backoffice-accounts";
import {
  ANOMALY_REVIEW_REASON_CODES,
  accountSocialResponseSchema,
  type AccountSocialResponse,
} from "@influx/contracts/backoffice-social";
import { SCORE_EXPLANATION_CODES } from "@influx/contracts/scoring";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AccountSocialBlock } from "../src/components/AccountSocialBlock";
import { ReviewPanel } from "../src/components/AccountSocialSignals";
import {
  canResync,
  causeWords,
  connectionStateOf,
  figuresOf,
  jobsOf,
  lastSyncWords,
  reasonOf,
  resyncDoneWords,
  resyncRefusal,
  reviewOffer,
  reviewReasons,
  reviewRefusal,
  scoresOf,
  signalsOf,
  socialArrivalOf,
} from "../src/components/account-social-view";
import { formatDate, formatDateTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {}, push: () => {}, refresh: () => {} }),
}));

const t = messages.accountSocial;

const CONNECTION_ID = "6f1d6c1e-0000-4000-8000-0000000000a1";
const OTHER_ID = "6f1d6c1e-0000-4000-8000-0000000000a2";

function social(changes: Partial<AccountSocialResponse> = {}) {
  return accountSocialResponseSchema.parse({
    accountId: "6f1d6c1e-0000-4000-8000-0000000000ff",
    asOf: "2026-11-20T10:00:00.000Z",
    connections: [
      {
        connectionId: CONNECTION_ID,
        networkCode: "instagram",
        status: "connected",
        accountType: "business",
        connectedAt: "2026-10-01T09:00:00.000Z",
        lastVerifiedAt: "2026-11-19T09:00:00.000Z",
        lastSyncedAt: "2026-11-19T09:00:00.000Z",
        nextSyncAt: null,
        disconnectedAt: null,
        consecutiveFailures: 0,
        lastErrorCode: null,
      },
    ],
    jobs: [
      {
        jobId: "12",
        connectionId: CONNECTION_ID,
        networkCode: "instagram",
        jobKind: "periodic_sync",
        status: "succeeded",
        attempts: 1,
        createdAt: "2026-11-19T08:59:00.000Z",
        finishedAt: "2026-11-19T09:00:00.000Z",
        errorCode: null,
      },
      {
        jobId: "11",
        connectionId: OTHER_ID,
        networkCode: "tiktok",
        jobKind: "initial_sync",
        status: "failed",
        attempts: 3,
        createdAt: "2026-11-18T08:59:00.000Z",
        finishedAt: "2026-11-18T09:00:00.000Z",
        errorCode: "token_expired",
      },
    ],
    snapshots: [
      {
        connectionId: CONNECTION_ID,
        networkCode: "instagram",
        provenance: "official_api_data",
        collectedAt: "2026-11-19T09:00:00.000Z",
        followersCount: 91234,
        postsLast30Days: 12,
        avgCommentsLast12: 140.25,
      },
    ],
    scores: {
      networks: [
        {
          network: "instagram",
          trust: {
            status: "computed",
            value: 72,
            confidence: "high",
            formulaVersion: "trust-v1.0",
            periodStart: "2026-10-20",
            periodEnd: "2026-11-19",
            asOf: "2026-11-19",
            codes: ["trust.ownership.official", "trust.data.api_full"],
          },
          performance: {
            status: "insufficient_data",
            value: null,
            confidence: "none",
            formulaVersion: "perf-v1.0",
            periodStart: "2026-10-20",
            periodEnd: "2026-11-19",
            asOf: "2026-11-19",
            codes: [
              "perf.data.insufficient_history",
              "perf.data.more_publications_needed",
            ],
          },
        },
      ],
      composite: null,
    },
    signals: [],
    ...changes,
  });
}

const DECLARED = [
  {
    id: "6f1d6c1e-0000-4000-8000-000000000001",
    networkCode: "instagram",
    isPrimary: true,
    awaitingValidation: false,
    followers: 84210,
    postsLast30Days: 14,
    avgComments: null,
    engagementRateBp: null,
    measuredAt: "2026-08-21T09:00:00.000Z",
    source: "declared",
    handle: null,
    pseudonym: null,
    audienceShares: [],
  },
] as unknown as AccountCreator["networks"];

function connection(changes: Record<string, unknown> = {}) {
  return {
    ...social().connections[0]!,
    ...changes,
  } as AccountSocialResponse["connections"][number];
}

describe("SAI-T5 the state of a connection, in words", () => {
  it("says connected, partial rights and never connected, each with its tone", () => {
    expect(connectionStateOf(connection(), []).label).toBe(t.state.connected);
    expect(
      connectionStateOf(connection({ status: "partial_scopes" }), []),
    ).toMatchObject({ label: t.state.partial, tone: "warning" });
    expect(connectionStateOf(connection({ connectedAt: null }), []).label).toBe(
      t.state.never,
    );
  });

  it("dates the revocation and words the cause of the failures in a row", () => {
    const disconnectedAt = "2026-11-02T09:00:00.000Z";
    expect(
      connectionStateOf(connection({ status: "revoked", disconnectedAt }), [])
        .label,
    ).toBe(`Révoqué le ${formatDate(disconnectedAt)}`);
    expect(
      connectionStateOf(
        connection({ consecutiveFailures: 3, lastErrorCode: "token_expired" }),
        [],
      ),
    ).toMatchObject({
      label: "Échec (3 de suite) : accès expiré",
      tone: "warning",
    });
    expect(causeWords("a_code_nobody_worded")).toBe(
      "code « a_code_nobody_worded »",
    );
  });

  it("adds « Synchro en cours » only for a job of this connection waiting or running", () => {
    const jobs = social().jobs;
    expect(connectionStateOf(connection(), jobs).running).toBeNull();
    const running = jobs.map((job) => ({
      ...job,
      status: "processing" as const,
    }));
    expect(connectionStateOf(connection(), running).running).toBe(
      t.state.running,
    );
    expect(
      connectionStateOf(
        connection({ connectionId: "6f1d6c1e-0000-4000-8000-0000000000b9" }),
        running,
      ).running,
    ).toBeNull();
  });

  it("writes the last synchronisation as a date or « jamais », and keeps the jobs of the connection", () => {
    expect(lastSyncWords(connection())).toBe(
      formatDateTime("2026-11-19T09:00:00.000Z"),
    );
    expect(lastSyncWords(connection({ lastSyncedAt: null }))).toBe("jamais");
    const jobs = jobsOf(connection(), social().jobs);
    expect(jobs.map((job) => job.key)).toEqual(["12"]);
    expect(jobs[0]!.line).toContain("Synchro périodique · terminée");
    const failed = jobsOf(
      connection({ connectionId: OTHER_ID, networkCode: "tiktok" }),
      social().jobs,
    );
    expect(failed[0]!.cause).toBe("cause : accès expiré");
  });
});

describe("SAI-T5 the figures and the scores, exact and dated", () => {
  it("puts the declared and the official figures side by side, each with its date and its source", () => {
    const view = figuresOf(connection(), social(), DECLARED);
    expect(view.declared.heading).toBe(
      `Déclaré · ${formatDate("2026-08-21T09:00:00.000Z")}`,
    );
    expect(view.declared.lines).toEqual([
      "84\u202f210 abonnés",
      "14 publ. sur 30 j",
      "non renseigné comm. moy.",
    ]);
    expect(view.official.heading).toBe(
      `API officielle · ${formatDate("2026-11-19T09:00:00.000Z")}`,
    );
    expect(view.official.lines[0]).toBe("91\u202f234 abonnés");
    expect(view.official.lines[2]).toBe("140,3 comm. moy.");
  });

  it("computes no gap: « Écart à vérifier » comes only from the trust code served", () => {
    expect(figuresOf(connection(), social(), DECLARED).gap).toBe(false);
    const withGap = social();
    withGap.scores.networks[0]!.trust.codes = [
      "trust.ownership.official",
      "trust.consistency.gap",
    ];
    expect(figuresOf(connection(), withGap, DECLARED).gap).toBe(true);
  });

  it("says when nothing official or declared exists, never a figure", () => {
    const none = figuresOf(connection(), social({ snapshots: [] }), []);
    expect(none.official.empty).toBe(t.figures.noSnapshot);
    expect(none.official.lines).toEqual([]);
    expect(none.declared.empty).toBe(t.figures.none);
  });

  it("writes a computed score with its confidence and its period, and a valueless one in words, never 0 (D120)", () => {
    const scores = scoresOf(connection(), social());
    expect(scores.trust).toMatchObject({
      value: "72 sur 100",
      status: null,
      confidence: "Fiabilité élevée",
      period: "du 20/10/2026 au 19/11/2026",
    });
    expect(scores.trust.reasons).toEqual([
      "Propriété établie par l’API officielle",
      "API officielle : statistiques et audience",
    ]);
    expect(scores.performance).toMatchObject({
      value: null,
      status: "Pas encore calculable",
      confidence: null,
      period: null,
    });
    const unverified = social();
    unverified.scores.networks[0]!.trust = {
      ...unverified.scores.networks[0]!.trust,
      status: "unverified",
      value: null,
      confidence: "none",
    };
    expect(scoresOf(connection(), unverified).trust).toMatchObject({
      value: null,
      status: "Non vérifié",
    });
  });

  it("writes « Non vérifié » and « Pas encore calculable » for a network without any score", () => {
    const scores = scoresOf(
      connection(),
      social({ scores: { networks: [], composite: null } }),
    );
    expect(scores.trust).toMatchObject({ value: null, status: "Non vérifié" });
    expect(scores.performance).toMatchObject({
      value: null,
      status: "Pas encore calculable",
    });
  });

  it("holds the labels of the codes equal to those of the scores of apps/web", () => {
    const web = JSON.parse(
      readFileSync(
        new URL(
          "../../web/src/locales/fr/creator-search.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as {
      scores: { code: Record<string, Record<string, Record<string, string>>> };
    };
    const flat = (code: string): string => {
      const [family, group, key] = code.split(".") as [string, string, string];
      return web.scores.code[family]![group]![key]!.replaceAll("'", "’");
    };
    for (const code of SCORE_EXPLANATION_CODES) {
      expect(t.scores.codes[code], code).toBe(flat(code));
    }
  });
});

describe("SAI-T5 the signals and their classification", () => {
  const signal = (id: string, changes: Record<string, unknown>) => ({
    signalId: id,
    networkCode: "instagram",
    signalCode: "ANOM_SUB_SPIKE",
    windowStart: "2026-11-01",
    windowEnd: "2026-11-07",
    requiresReview: true,
    status: "open",
    detectedAt: "2026-11-08T10:00:00.000Z",
    lastDetectedAt: "2026-11-08T10:00:00.000Z",
    reviewedByAccountId: null,
    reviewedAt: null,
    ...changes,
  });

  it("lists the open signals first, the classified ones after with their word and their date", () => {
    const list = signalsOf(
      accountSocialResponseSchema.parse({
        ...social(),
        signals: [
          signal("1", {
            status: "reviewed_actioned",
            reviewedAt: "2026-11-09T10:00:00.000Z",
            reviewedByAccountId: CONNECTION_ID,
          }),
          signal("2", { signalCode: "ANOM_IDENTITY_DRIFT" }),
          signal("3", {
            status: "reviewed_benign",
            reviewedAt: "2026-11-10T10:00:00.000Z",
            reviewedByAccountId: CONNECTION_ID,
          }),
        ],
      }).signals,
    );
    expect(list.map((view) => view.id)).toEqual(["2", "3", "1"]);
    expect(list[0]).toMatchObject({
      label: "Identifiant ou rattachement à confirmer",
      state: "À examiner",
      open: true,
    });
    expect(list[1]!.state).toBe(
      `Sans suite · ${formatDate("2026-11-10T10:00:00.000Z")}`,
    );
    expect(list[2]!.state).toBe(
      `Traité · ${formatDate("2026-11-09T10:00:00.000Z")}`,
    );
    expect(list[0]!.window).toBe("Instagram · du 01/11/2026 au 07/11/2026");
  });

  it("offers the classification to an administrator and to the commercial who holds the creator only", () => {
    expect(reviewOffer("admin", false)).toBe("offered");
    expect(reviewOffer("agent", true)).toBe("offered");
    expect(reviewOffer("agent", false)).toBe("owner_only");
    expect(t.signals.ownerOnly).toBe("Réservé au commercial responsable");
  });

  it("offers four closed reasons and says what each does to the note before the gesture (SAFS-2)", () => {
    const reasons = reviewReasons();
    expect(reasons.map((reason) => reason.code)).toEqual([
      ...ANOMALY_REVIEW_REASON_CODES,
    ]);
    expect(reasons.map((reason) => reason.label)).toEqual([
      "Traité",
      "Faux positif",
      "Sans suite",
      "Doublon",
    ]);
    expect(reasons[0]!.effect).toBe(
      "Traité : les points de déduction entrent dans la note.",
    );
    for (const reason of reasons.slice(1)) {
      expect(reason.effect).toContain("aucun point retiré");
    }
    expect(reasonOf("other")).toBeNull();
    expect(reasonOf(null)).toBeNull();
    expect(reasonOf("doublon")).toBe("doublon");
  });

  it("reads a second classification as « Déjà classé », and leaves other refusals to the general words", () => {
    expect(reviewRefusal("conflict", ["already_reviewed"])).toBe(
      "Déjà classé : rechargez la fiche.",
    );
    expect(reviewRefusal("forbidden", [])).toBeNull();
  });
});

describe("SAI-T5 « Resynchroniser »", () => {
  it("is offered on a live connection only", () => {
    expect(canResync(connection())).toBe(true);
    expect(canResync(connection({ status: "partial_scopes" }))).toBe(true);
    expect(canResync(connection({ status: "revoked" }))).toBe(false);
    expect(canResync(connection({ status: "external_unavailable" }))).toBe(
      false,
    );
  });

  it("reads 202, 429 and 409 in words", () => {
    expect(resyncDoneWords("2026-11-20T14:02:00.000Z")).toBe(
      `Resynchronisation demandée, prochaine possible le ${formatDateTime("2026-11-20T14:02:00.000Z")}.`,
    );
    expect(resyncRefusal("rate_limited", 42)).toBe("Réessayez dans 42 s.");
    expect(resyncRefusal("rate_limited", undefined)).toBe(
      "Réessayez dans quelques instants.",
    );
    expect(resyncRefusal("conflict", undefined)).toBe(
      "Resynchronisation indisponible : déjà demandée ou quota du réseau réservé.",
    );
    expect(resyncRefusal("forbidden", undefined)).toBeNull();
  });
});

describe("SAI-fix-1 the arrival from an alert link (SAIU-1)", () => {
  it("brings #social to the block and #social-signaux to the signals, or to the block when they are not drawn", () => {
    expect(socialArrivalOf("#social", "ok", true)).toBe("block");
    expect(socialArrivalOf("#social", "ok", false)).toBe("block");
    expect(socialArrivalOf("#social", "error", false)).toBe("block");
    expect(socialArrivalOf("#social-signaux", "ok", true)).toBe("signals");
    expect(socialArrivalOf("#social-signaux", "ok", false)).toBe("block");
    expect(socialArrivalOf("#social-signaux", "error", false)).toBe("block");
  });

  it("waits while the block is read, and ignores any other hash", () => {
    expect(socialArrivalOf("#social", "loading", false)).toBeNull();
    expect(socialArrivalOf("#social-signaux", "loading", false)).toBeNull();
    expect(socialArrivalOf("", "ok", true)).toBeNull();
    expect(socialArrivalOf("#networks", "ok", true)).toBeNull();
    expect(socialArrivalOf("#social-autre", "ok", true)).toBeNull();
  });

  it("draws the anchor of the block, with the scroll margin of the head band, even while it is read", () => {
    const html = renderToStaticMarkup(
      createElement(AccountSocialBlock, {
        social: { kind: "loading" },
        declared: [],
        holdsCreator: false,
        readOnly: false,
        onReload: () => undefined,
      }),
    );
    expect(html).toMatch(/<section[^>]* id="social"/);
    expect(html).toContain("max-lg:scroll-mt-(--size-bo-band-h)");
    expect(html).toMatch(/<h2[^>]*tabindex="-1"/);
  });

  it("draws the anchor of the signals on their container, its heading focusable by script, under the same token", () => {
    const source = readFileSync(
      new URL("../src/components/AccountSocialSignals.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("id={SOCIAL_SIGNALS_ANCHOR.slice(1)}");
    expect(source).toContain("ANCHOR_TARGET_CLASSES");
    expect(source).toContain(
      "tabIndex={headingRef === undefined ? undefined : -1}",
    );
    const tokens = readFileSync(
      new URL("../src/styles/tokens-backoffice.css", import.meta.url),
      "utf8",
    );
    expect(tokens).toMatch(/--size-bo-band-h:/);
  });
  it("announces the effect of the chosen reason: a permanent empty status region, its id on the confirmation", () => {
    const html = renderToStaticMarkup(
      createElement(ReviewPanel, {
        signal: { id: "sig-1", label: "Hausse d'abonnés inhabituelle" },
        onCancel: () => undefined,
        onDone: () => undefined,
      } as never),
    );
    const region = html.match(/<div role="status" id="([^"]+)"[^>]*><\/div>/);
    expect(region).not.toBeNull();
    expect(html).not.toContain("data-review-effect");
    const confirm = html
      .match(/<button[^>]*>.*?<\/button>/g)
      ?.find((button) => button.includes("Confirmer le classement"))
      ?.match(/aria-describedby="([^"]+)"/);
    expect(confirm?.[1]).toBe(region?.[1]);
  });
});
