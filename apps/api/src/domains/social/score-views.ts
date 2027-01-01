// The views of the Trust and Performance scores apps/api serves (docs/social-apis/05 RG-SC04; sag/modele.md
// §4, §8; D114, D117, D120, D122; SAFS-2, SAFS-5). Nothing is computed here: every score was computed by
// @influx/domain/scoring (worker E-8) and stored by social.persist_scores; this module only CHOOSES the
// fields a view may carry, one by one, then checks the whole view against its strict contract:
// - layer A (the profile a brand opens): the answer of profiles.creator_open_scores() through the door
//   search.open_creator_profile(), checked strict (an unexpected key fails the answer, SAFS-5), mapped
//   field by field, then `layerAScoreSchema.parse`; never a follower, view, rate, handle nor key (D114);
// - the creator's own view (GET /v1/me/social/scores): his current rows of social.score_snapshots (RLS),
//   `trust_provisional` (passage P, SAFS-2: an open signal shows its deduction to him alone) and
//   `performance` per network, the composite, mapped field by field, then `creatorScoreViewSchema.parse`.
// A stored value of another shape fails here (a 500), rather than reach anyone.
import type { IdentifiedNetworkScores } from "@influx/contracts/identified-creator-search";
import {
  creatorScoreViewSchema,
  layerAScoreSchema,
  SCORE_NETWORKS,
  type CreatorScoreView,
  type LayerAScore,
} from "@influx/contracts/scoring";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import {
  readOwnScoreSnapshots,
  type OwnScoreSnapshotRow,
} from "./repository.ts";

// Layer A ------------------------------------------------------------------------------------------------

/** One score as profiles.creator_open_scores() builds it (0461 §3): these keys, no other. */
const doorScoreShape = {
  status: z.string(),
  value: z.number().nullable(),
  confidence: z.string(),
  formulaVersion: z.string(),
  periodStart: z.string(),
  periodEnd: z.string(),
  asOf: z.string(),
  codes: z.array(z.string()),
};
const doorScoreSchema = z.strictObject(doorScoreShape);
type DoorScore = z.infer<typeof doorScoreSchema>;

/** The `scores` key of search.open_creator_profile(): strict, an unexpected key fails (SAFS-5). */
const doorLayerAScoresSchema = z.strictObject({
  networks: z.array(
    z.strictObject({
      network: z.string(),
      trust: doorScoreSchema,
      performance: doorScoreSchema,
    }),
  ),
  composite: z
    .strictObject({ ...doorScoreShape, disparity: z.boolean() })
    .nullable(),
});

/** The fields of a score layer A serves, named one by one. */
function servedScoreOf(score: DoorScore) {
  return {
    status: score.status,
    value: score.value,
    confidence: score.confidence,
    formulaVersion: score.formulaVersion,
    periodStart: score.periodStart,
    periodEnd: score.periodEnd,
    asOf: score.asOf,
    codes: [...score.codes],
  };
}

/** The layer A scores of an opened profile, from the door's answer (modele §4, §8; SAFS-5). */
export function layerAScoresOf(value: unknown): LayerAScore {
  const door = doorLayerAScoresSchema.parse(value);
  return layerAScoreSchema.parse({
    networks: door.networks.map((entry) => ({
      network: entry.network,
      trust: servedScoreOf(entry.trust),
      performance: servedScoreOf(entry.performance),
    })),
    composite:
      door.composite === null
        ? null
        : {
            ...servedScoreOf(door.composite),
            disparity: door.composite.disparity,
          },
  });
}

// The identified view of the backoffice ----------------------------------------------------------------

/** One current score as the doors of 0466 build it (read_account_social `scores`): these keys, no other. */
export const identifiedRowSchema = z.strictObject({
  networkCode: z.string().nullable(),
  scoreType: z.string(),
  formulaVersion: z.string(),
  status: z.string(),
  value: z.number().nullable(),
  confidence: z.string(),
  periodStart: z.string(),
  periodEnd: z.string(),
  asOf: z.string(),
  explanationCodes: z.array(z.string()),
  disparity: z.boolean().nullable(),
});
export type IdentifiedScoreRow = z.infer<typeof identifiedRowSchema>;

/**
 * The scores an agent or an administrator reads (jalon SAI, invariant 7): the current rows of an account served
 * by a logged door, mapped to the SAME schema as layer A, so that there is one mapping and one shape. The served
 * Trust (`trust`) and the Performance (`performance`) of each network, the composite (`performance_global`)
 * beside at least one network (D122); a network holding one of the two alone is left out, as the creator's view
 * does; the provisional Trust is the creator's own and never read here. Nothing is computed. Several lines of one
 * network: the first row of each type (EC-SAI-05-2).
 */
export function layerAScoresFromRows(
  rows: readonly IdentifiedScoreRow[],
): LayerAScore {
  const trust = new Map<string, IdentifiedScoreRow>();
  const performance = new Map<string, IdentifiedScoreRow>();
  let composite: IdentifiedScoreRow | undefined;
  for (const row of rows) {
    if (row.scoreType === "performance_global") {
      composite ??= row;
      continue;
    }
    if (row.networkCode === null || !isScoreNetwork(row.networkCode)) {
      continue;
    }
    const kept =
      row.scoreType === "trust"
        ? trust
        : row.scoreType === "performance"
          ? performance
          : null;
    if (kept !== null && !kept.has(row.networkCode)) {
      kept.set(row.networkCode, row);
    }
  }
  const asServed = (row: IdentifiedScoreRow) => ({
    status: row.status,
    value: row.value,
    confidence: row.confidence,
    formulaVersion: row.formulaVersion,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    asOf: row.asOf,
    codes: [...row.explanationCodes],
  });
  const networks = SCORE_NETWORKS.flatMap((network) => {
    const served = trust.get(network);
    const measured = performance.get(network);
    return served === undefined || measured === undefined
      ? []
      : [
          {
            network,
            trust: asServed(served),
            performance: asServed(measured),
          },
        ];
  });
  return layerAScoreSchema.parse({
    networks,
    composite:
      composite === undefined ||
      networks.length === 0 ||
      composite.status !== "computed"
        ? null
        : { ...asServed(composite), disparity: composite.disparity === true },
  });
}

/** A current score line of social.read_accounts_scores(), with the provenance of the last snapshot behind it. */
export const identifiedSearchRowSchema = identifiedRowSchema.extend({
  provenance: z.string().nullable(),
});
export type IdentifiedSearchScoreRow = z.infer<
  typeof identifiedSearchRowSchema
>;

/** The word of the provenance a card shows: the two official-API provenances are one (SAI-08); another is none. */
function provenanceWordOf(
  provenance: string | null,
): IdentifiedNetworkScores["provenance"] {
  switch (provenance) {
    case "official_api_data":
    case "official_api_analytics":
      return "official_api";
    case "agent_observed":
    case "declared":
      return provenance;
    default:
      return null;
  }
}

/**
 * The scores of ONE creator for a search card (SAI-08; sai/modele.md §6): the layer A mapping of his current rows, each
 * network with the provenance of its Trust line (else of its Performance line). Nothing is computed; the composite
 * is not served here.
 */
export function identifiedNetworkScoresOf(
  rows: readonly IdentifiedSearchScoreRow[],
): IdentifiedNetworkScores[] {
  const provenanceOf = (network: string): string | null => {
    const line =
      rows.find(
        (row) => row.networkCode === network && row.scoreType === "trust",
      ) ??
      rows.find(
        (row) => row.networkCode === network && row.scoreType === "performance",
      );
    return line?.provenance ?? null;
  };
  return layerAScoresFromRows(rows).networks.map((entry) => ({
    network: entry.network,
    provenance: provenanceWordOf(provenanceOf(entry.network)),
    trust: entry.trust,
    performance: entry.performance,
  }));
}

/** The `scores` key of social.read_account_social(), checked strict, then mapped by layerAScoresFromRows. */
export function identifiedScoresOf(value: unknown): LayerAScore {
  return layerAScoresFromRows(z.array(identifiedRowSchema).parse(value));
}

// The creator's own view ---------------------------------------------------------------------------------

/** The points T1 to T6 of a stored trust row (score-worker.ts trustPayload); other keys unread. */
const storedTrustPointsSchema = z.object({
  t1: z.number(),
  t2: z.number(),
  t3: z.number(),
  t4: z.number(),
  t5: z.number(),
  t6: z.number(),
});

const storedDimensionSchema = z.number().nullable();

/** The formats of a stored performance row (score-worker.ts performancePayload); provenance unread. */
const storedPerformanceSubScoresSchema = z.object({
  formats: z.array(
    z.object({
      format: z.string(),
      status: z.string(),
      value: z.number().nullable(),
      dimensions: z.object({
        d1: storedDimensionSchema,
        d2: storedDimensionSchema,
        d3: storedDimensionSchema,
        d4: storedDimensionSchema,
      }),
    }),
  ),
});

/** The fields of a stored row a view serves, named one by one. */
function rowScoreOf(row: OwnScoreSnapshotRow) {
  return {
    status: row.status,
    value: row.value,
    confidence: row.confidence,
    formulaVersion: row.formulaVersion,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    asOf: row.asOf,
    codes: [...row.explanationCodes],
  };
}

/**
 * The formats of a network as the creator reads them (layer I detail): a format `unverified` has no
 * detail of its own to show (its contract excludes the status, EC-SAG-08-3), the network says it.
 */
function formatsOf(performance: OwnScoreSnapshotRow) {
  const stored = storedPerformanceSubScoresSchema.parse(performance.subScores);
  return stored.formats
    .filter((format) => format.status !== "unverified")
    .map((format) => ({
      format: format.format,
      status: format.status,
      value: format.value,
      dimensions: {
        d1: format.dimensions.d1,
        d2: format.dimensions.d2,
        d3: format.dimensions.d3,
        d4: format.dimensions.d4,
      },
    }));
}

function trustPointsOf(provisional: OwnScoreSnapshotRow) {
  const points = storedTrustPointsSchema.parse(provisional.subScores);
  return {
    t1: points.t1,
    t2: points.t2,
    t3: points.t3,
    t4: points.t4,
    t5: points.t5,
    t6: points.t6,
  };
}

const isScoreNetwork = (network: string): boolean =>
  SCORE_NETWORKS.some((scored) => scored === network);

type LineRows = {
  network: string;
  provisional?: OwnScoreSnapshotRow;
  performance?: OwnScoreSnapshotRow;
};

/**
 * The creator's view from his current rows, in the order the read gives them (primary line first, then
 * the oldest): one entry per network, the first line holding both a provisional Trust and a Performance
 * (EC-SAG-08-2); the composite beside at least one network only (D122), as layer A serves it.
 */
export function creatorScoreViewOf(
  rows: readonly OwnScoreSnapshotRow[],
): CreatorScoreView {
  const lines = new Map<string, LineRows>();
  let composite: OwnScoreSnapshotRow | undefined;
  for (const row of rows) {
    if (row.scoreType === "performance_global") {
      composite = row;
      continue;
    }
    if (row.socialAccountId === null || row.networkCode === null) {
      continue;
    }
    const line = lines.get(row.socialAccountId) ?? {
      network: row.networkCode,
    };
    if (row.scoreType === "trust_provisional") {
      line.provisional = row;
    } else if (row.scoreType === "performance") {
      line.performance = row;
    }
    lines.set(row.socialAccountId, line);
  }

  const served = new Set<string>();
  const networks = [];
  for (const line of lines.values()) {
    const { provisional, performance } = line;
    if (
      provisional === undefined ||
      performance === undefined ||
      served.has(line.network) ||
      !isScoreNetwork(line.network)
    ) {
      continue;
    }
    served.add(line.network);
    networks.push({
      network: line.network,
      trust: rowScoreOf(provisional),
      performance: rowScoreOf(performance),
      formats: formatsOf(performance),
      trustPoints: trustPointsOf(provisional),
      advice: [...provisional.adviceCodes],
    });
  }

  return creatorScoreViewSchema.parse({
    networks,
    composite:
      composite === undefined || networks.length === 0
        ? null
        : { ...rowScoreOf(composite), disparity: composite.disparity },
  });
}

/** GET /v1/me/social/scores: the signed-in creator's own scores (RLS: his rows alone). */
export async function readCreatorScoreView(
  tx: Transaction,
): Promise<CreatorScoreView> {
  return creatorScoreViewOf(await readOwnScoreSnapshots(tx));
}
