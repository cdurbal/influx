// Floor of executed cases per test file (docs/mvp/18 §3 rule 2, 21 Q2; J8T-6, J9 commit 10), the
// twin of apps/api's. Read by packages/test-kit/scripts/check-case-floors.ts after `pnpm test`: a
// file that runs fewer cases than its floor, a case that did not run (skipped, todo), a file without
// a floor or a floor without a file fails the run. Raise a floor when a file gains cases. LOWERING a
// floor is done in a commit whose message says which cases disappear and why (18 §3 rule 2).
export const CASE_FLOORS: Readonly<Record<string, number>> = {
  "tests/account-badges-view.test.ts": 13,
  "tests/account-opening-view.test.ts": 8,
  "tests/account-brand-view.test.ts": 9,
  "tests/account-creator-view.test.ts": 11,
  "tests/account-record-forms.test.ts": 14,
  "tests/bo-forms.test.ts": 12,
  "tests/bo-nav-ui.test.ts": 11,
  "tests/bo-nav.test.ts": 42,
  "tests/bo-ui.test.ts": 33,
  "tests/campaign-record-view.test.ts": 25,
  "tests/campaign-review-view.test.ts": 26,
  "tests/claimed-entry-view.test.ts": 15,
  "tests/creator-review-view.test.ts": 25,
  "tests/dispute-decision-view.test.ts": 5,
  "tests/error-notice.test.ts": 3,
  "tests/guards.test.ts": 62,
  "tests/identified-search-view.test.ts": 20,
  "tests/health-errors-ui.test.ts": 8,
  "tests/ops-view-model.test.ts": 17,
  "tests/portfolio-review-view.test.ts": 22,
  "tests/queue-review-view.test.ts": 27,
  "tests/queue-view-model.test.ts": 24,
  "tests/registry-sources-view.test.ts": 17,
  "tests/search-settings-view.test.ts": 8,
  "tests/team-selection-view.test.ts": 14,
  "tests/relay.test.ts": 5,
  "tests/route-models.test.ts": 1,
  "tests/verification-brand-view.test.ts": 11,
  "tests/verification-decision-view.test.ts": 26,
  "tests/verification-opening-view.test.ts": 5,
  "tests/verification-queue-view.test.ts": 11,
  "tests/view-model.test.ts": 12,
};
