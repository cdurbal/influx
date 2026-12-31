// Floor of executed cases per test file (docs/mvp/18 §3 rule 2, 21 Q2; J8T-6, J9 commit 10), the
// twin of apps/api's. Read by packages/test-kit/scripts/check-case-floors.ts after `pnpm test`: a
// file that runs fewer cases than its floor, a case that did not run (skipped, todo), a file without
// a floor or a floor without a file fails the run. Raise a floor when a file gains cases. LOWERING a
// floor is done in a commit whose message says which cases disappear and why (18 §3 rule 2).
export const CASE_FLOORS: Readonly<Record<string, number>> = {
  "tests/account.test.ts": 13,
  "tests/backoffice-accounts.test.ts": 6,
  "tests/backoffice-queues.test.ts": 9,
  "tests/backoffice-actions.test.ts": 13,
  "tests/backoffice-invitations.test.ts": 5,
  "tests/backoffice-ops.test.ts": 5,
  "tests/brand-profile.test.ts": 11,
  "tests/creator-portfolio.test.ts": 14,
  "tests/creator-queues.test.ts": 6,
  // SAB-07: +1 verifying E-7/E-9 promotion in ELEVATED_OPERATIONS (U = P, 17 motifs)
  "tests/elevated-operations.test.ts": 6, // SAG-03: +1, E-8 in P before U
  // SAA-05: +1 closed social API error codes envelope verification
  "tests/errors.test.ts": 6,
  // D129 (3): the filters of the creator's campaign search and the page count of its answer
  "tests/open-campaigns.test.ts": 6,
  "tests/ops.test.ts": 27,
  // SAF-07 (SAF-T10): strict Layer A/I, creator and back office score views, raw fields refused
  "tests/scoring.test.ts": 32,
  "tests/signup.test.ts": 34,
  // SAA-05: closed social enums, strict OAuth/connection/sync schemas, 0 token fields
  "tests/social.test.ts": 12,
  "tests/terms.test.ts": 5,
  "tests/user-agent.test.ts": 4,
  "tests/verification.test.ts": 16,
  "tests/verification-lifecycle.test.ts": 17,
  "tests/zod.test.ts": 2,
};
