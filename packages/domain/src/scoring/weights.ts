// THE ONLY FILE OF THE SCORING ENGINE THAT HOLDS A WEIGHT, A SCALE, A COEFFICIENT, A THRESHOLD OR A
// FORMULA VERSION (docs/social-apis/05 RG-SC06, D121; archives/jalons/saf/modele.md; D120, D122).
// Every other file of `scoring/` reads from here and carries no numeric literal other than 0, 1, 2
// and 100 (a median takes the middle of two, a percentage is out of 100). Changing a value here is a
// change of formula: bump `FORMULA_VERSION` in the same commit so that a stored score stays
// auditable and replayable (RG-SC02). A test holds every weight sum exactly equal to 100 or 1.0.
// Vocabulary stays neutral (D34): nothing here names a fraud, a fake follower or a certification.

const freezeDeep = <T extends object>(value: T): T => {
  for (const member of Object.values(value)) {
    if (typeof member === "object" && member !== null) freezeDeep(member);
  }
  return Object.freeze(value);
};

/** The two stored versions of the formulas (RG-SC02). */
export const FORMULA_VERSION = freezeDeep({
  trust: "trust-v1.0",
  performance: "perf-v1.0",
} as const);

export const SCORING_WEIGHTS = freezeDeep({
  time: {
    millisecondsPerDay: 86_400_000,
    /** Length of "YYYY-MM-DD". */
    isoDayLength: 10,
  },
  statistics: {
    /** Linear personal quantiles: position h = (M - 1) p. */
    medianProbability: 0.5,
    /** The inter-quartile range IQR = P75 - P25 of the personal distributions (05 §3.4). */
    lowerQuartileProbability: 0.25,
    upperQuartileProbability: 0.75,
  },

  /** `trust-v1.0` (05 §2.2, modele §2): six sub-indicators, 100 points. */
  trust: {
    t1: {
      max: 30,
      connected: 30,
      reauthRecent: 20,
      manualBadge: 18,
      lapsedWithOfficialHistory: 12,
      none: 0,
      /** A `reauth_required` connection keeps `reauthRecent` under this many days. */
      reauthGraceDays: 14,
      /** The last official statement of a lapsed connection must be this recent. */
      lapsedHistoryMaxDays: 90,
    },
    t2: {
      max: 20,
      officialFull: 20,
      officialPartial: 15,
      agentObserved: 12,
      declaredOnly: 0,
    },
    t3: {
      max: 15,
      /** First tier whose `maxAgeDays` holds the age in days of the last verified statement. */
      tiers: [
        { maxAgeDays: 7, points: 15 },
        { maxAgeDays: 30, points: 12 },
        { maxAgeDays: 60, points: 7 },
        { maxAgeDays: 90, points: 3 },
      ],
      beyond: 0,
    },
    t4: {
      max: 15,
      /** First tier whose `maxGap` holds the largest relative gap declared / observed. */
      tiers: [
        { maxGap: 0.1, points: 15 },
        { maxGap: 0.2, points: 11 },
        { maxGap: 0.3, points: 6 },
      ],
      beyondGap: 0,
      noDeclaration: 15,
      noObservation: 0,
      /** The steps a penalty climbs back by, one per step of fading (EC-SAF-2). */
      ladder: [0, 6, 11, 15],
      /** On an active connection the penalty fades one step at this age of the check, then... */
      fadeStartDays: 90,
      /** ...one more step per this many days. */
      fadeStepDays: 30,
    },
    t5: {
      max: 10,
      deep: {
        minHistoryDays: 90,
        minSnapshots: 4,
        minSpacingDays: 14,
        points: 10,
      },
      established: {
        minHistoryDays: 30,
        minSnapshots: 2,
        minSpacingDays: 7,
        points: 6,
      },
      initial: 3,
      none: 0,
    },
    t6: {
      max: 10,
      /** Neutral value of a history still being built: never 0, never an artificial 10. */
      coldPoints: 7,
      coldHistoryDays: 30,
      coldMinContents: 5,
      contentWindowDays: 180,
      maxDeduction: 10,
      /** Only a window that closed this recently counts (EC-SAF-9). */
      closedWindowMaxDays: 90,
      /** An open signal worth at least this many points is flagged « à revoir ». */
      reviewFlagMinPoints: 4,
    },
    /** Status rules (modele §2, last paragraph). */
    status: {
      staleAgeDays: 90,
      freshHistoryDays: 30,
      highMinT3: 12,
      highT1: 30,
      highT5: 10,
      manualAudienceT2: 12,
    },
  },

  /** `ANOM_*` signals of `T6` (05 §2.2, modele §2). */
  anomalies: {
    subSpike: {
      deduction: 4,
      /** `d0` is the first statement of [d1 - baselineMaxDays, d1 - baselineMinDays]. */
      baselineMinDays: 1,
      baselineMaxDays: 7,
      minRise: 0.5,
      /** A content of [d1 - viralWindowDays, d1] above `viralMultiple` x the reference median excuses it. */
      viralWindowDays: 14,
      viralMultiple: 5,
      referenceDays: 90,
    },
    subDrop: {
      deduction: 3,
      baselineMinDays: 1,
      baselineMaxDays: 30,
      minFall: 0.3,
    },
    engagementOutlier: {
      deduction: 3,
      lowerProbability: 0.005,
      upperProbability: 0.995,
      minConsecutive: 5,
    },
    identityDrift: {
      deduction: 5,
    },
  },

  /** `perf-v1.0` (05 §3, modele §4): four dimensions, sub-weights, interaction coefficients. */
  performance: {
    dimensions: { d1: 0.35, d2: 0.3, d3: 0.25, d4: 0.1 },
    d1: { v1: 0.6, v2: 0.4 },
    d2: { e1: 0.75, e2: 0.25 },
    d3: { r1: 0.45, r2: 0.3, r3: 0.25 },
    d4: {
      visibility: 0.5,
      engagement: 0.3,
      subscribers: 0.2,
      /** The sigmoid g(delta) = 100 / (1 + exp(-steepness (clamp(delta) + offset))). */
      steepness: 4,
      offset: 0.05,
      clampDelta: 1,
      engagementFloor: 0.0001,
      minHistoryDays: 60,
      minContentsPerHalf: 3,
      firstHalf: { startDaysAgo: 90, endDaysAgo: 46 },
      secondHalf: { startDaysAgo: 45, endDaysAgo: 2 },
      subscribersBaselineDays: 90,
      subscribersFallbackMinDays: 60,
    },
    /** Interaction intensity coefficients (D61). */
    alpha: { like: 1, comment: 3, share: 4, save: 4 },
    r1: { decay: 0.65 },
    r2: { hitRatio: 0.6 },
    r3: {
      /** EC-SAF-4. */
      decay: 0.3,
      gapMultiple: 3,
      gapMinDays: 30,
      gapFactor: 0.5,
    },
    window: {
      standardDays: 90,
      extendedDays: 180,
      /** Views and Analytics need 48 h to settle. */
      latencyDays: 2,
      extensionMinLongVideos: 3,
      extensionMaxLongVideos: 4,
    },
    /** `M_min` and the exposure under which a content has no stable rate. */
    minContents: 5,
    minExposure: 100,
    /** Confidence of a format (05 l.93-95). */
    confidence: {
      highDimensions: 4,
      highMinContents: 10,
      highMaxStatementAgeDays: 14,
      lowMinStatementAgeDays: 31,
      /** Past this age of the last verified statement the score is `stale` (modele §4). */
      staleStatementAgeDays: 90,
      lowExtendedMaxContents: 7,
    },
    /** Format split inside a network: bounds of the share of one format (EC-SAF-6). */
    formatShare: { min: 0.3, max: 0.7 },
  },

  /** Peer groups (05 §3.3, modele §3). */
  cohorts: {
    /** `N_min`. */
    minSampleSize: 30,
    /** A line feeds the peer groups only with a current Trust Score of at least this (05 §3.3, EC-SAG-06-1). */
    minTrustScore: 50,
    anchorProbabilities: [10, 25, 50, 75, 90, 95],
    /** Activation ratio is capped at this percentile of its cohort. */
    winsorProbability: 0.99,
    beyondLastAnchorBase: 95,
    beyondLastAnchorSpan: 5,
  },

  /** Multi-network composite (05 §3.5, D122, modele §5). */
  composite: {
    minNetworks: 2,
    followersFloor: 100,
    noFollowersWeight: 100,
    confidenceFactor: { high: 1, medium: 0.85, low: 0.65 },
    /** Spread between the best and the worst network that is flagged. */
    disparityPoints: 20,
  },

  /** Thresholds of the explanation codes (EC-SAF-10, modele §6). */
  explanations: {
    /** Ranks of D1 and D2: `strong_vs_peers` from `strong`, `in_line_with_peers` from `inLine`. */
    peers: { strong: 70, inLine: 40 },
    regularity: { consistent: 70, variable: 40 },
    progression: { growing: 60, stable: 40 },
    /** Points of T3: `trust.freshness.current` from `currentMin`; `advice.refresh_data` up to `refreshMax`. */
    freshness: { currentMin: 12, refreshMax: 7 },
    minCodes: 2,
    maxCodes: 4,
    maxAdvice: 3,
  },
} as const);

export type ScoringWeights = typeof SCORING_WEIGHTS;
