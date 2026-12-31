// Floor of executed cases per test file (docs/mvp/18 §3 rule 2, 21 Q2), the twin of the one of
// packages/contracts. Read by packages/test-kit/scripts/check-case-floors.ts after `pnpm test`.
// Raise a floor when a file gains cases. LOWERING a floor is done in a commit whose message says
// which cases disappear and why (18 §3 rule 2).
export const CASE_FLOORS: Readonly<Record<string, number>> = {
  "tests/brand-profile-completeness.test.ts": 11,
  "tests/brand-profile-contact-detection.test.ts": 9,
  "tests/brand-profile-required.test.ts": 7,
  "tests/brand-profile-website.test.ts": 7,
  "tests/campaign-dates.test.ts": 14,
  "tests/campaign-detection.test.ts": 12,
  "tests/campaign-limits.test.ts": 8,
  "tests/campaign-required.test.ts": 35,
  "tests/creator-profile-basis-points.test.ts": 6,
  "tests/creator-profile-completeness.test.ts": 14,
  "tests/creator-profile-contact-detection.test.ts": 6,
  "tests/creator-profile-limits.test.ts": 7,
  "tests/creator-profile-message.test.ts": 4,
  "tests/creator-profile-network-line.test.ts": 12,
  "tests/creator-profile-portfolio.test.ts": 13,
  "tests/creator-profile-required.test.ts": 12,
  "tests/messaging-amounts.test.ts": 79,
  "tests/messaging-contact-detection.test.ts": 18,
  "tests/scoring-anomalies.test.ts": 16,
  "tests/scoring-benchmarks.test.ts": 20,
  "tests/scoring-performance.test.ts": 34,
  "tests/scoring-trust.test.ts": 28,
  "tests/scoring-weights.test.ts": 8,
  "tests/verification-badge-display.test.ts": 8,
  "tests/verification-figures.test.ts": 7,
  "tests/verification-lifecycle.test.ts": 19,
  "tests/verification-period.test.ts": 6,
};
