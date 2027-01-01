// The two shards of the database tests in CI (L3A-04, L2GT-1): the one place that says which test
// file runs in which shard. Read by `scripts/run-tests.ts db --shard=<n>` (what each CI job runs) and
// by `scripts/check-db-shards.ts` (the control job that checks the union of the shard reports
// against the floors of `case-floors.ts`). The shards exist in CI only: locally,
// `pnpm --filter @influx/api test:db` runs every file, as before.
//
// Every file of the Vitest project `db` (`db-tests/**/*.test.ts`) appears in exactly one shard: a
// new test file is added here, in the shorter shard, and in `case-floors.ts`; otherwise the control
// job fails (a file in no shard, in two shards, or that no longer exists).
//
// Balance: the by-file split below dates from a full local run of 2026-11-19 (129 files, 761.5 s of
// file time in all, L3F-01: shard 1 380.7 s, shard 2 380.8 s); the files added since (L3F-03 to
// L3G-11) were each dealt to the shorter shard in CI, not re-measured as a whole. Last CI measure
// (run 44955936546 on a747548, end of L3G): job 1/2 5:14, job 2/2 6:24 (stack start-up included),
// a 70 s gap and 6:24 against the 7:30 limit; the L3F close had 6:34 and 5:34. The slowest files,
// verification-privacy (114.0 s), t1-anonymisation (98.7 s), t9-evidence-unreachable (51.5 s),
// t8-backoffice-sign-in (42.0 s), profiles-portfolio-privacy (40.4 s) and t2-rls-matrix (32.6 s),
// were dealt out largest first to the lighter shard, as were all the others.
// L4A-12: a new full local run (2026-12-20, 178 files, 742.3 s of file time) gave 319.8 s and 422.5 s;
// four files were moved (44.7 s with the new one of the line): shard 1 about 364.5 s, shard 2 about
// 377.8 s, both far from 7:00. Slowest now: t1-anonymisation (134.9 s), t9-evidence-unreachable
// (57.6 s), verification-privacy (34.4 s), t2-rls-matrix and t8-backoffice-sign-in (33.8 s).
// L4H fix-7: the six l4h-* files were in no shard (job db-merge red). A full local run of 2026-12-27 (212
// files, the two shards one after the other, same host) took 504 s (133 files) and 446 s (79 files): a 58 s
// gap, the 1.3 s of start-up per file weighing on the longer list. The six files were dealt three and three
// (about 4.4 s of file time each side) and t8-backoffice-sign-in (31 to 36 s) went to shard 2: 495 s
// (132 files, 311.8 s of file time) and 524 s (80 files, 405.6 s), a 29 s gap. Local durations are noisy
// (shard 2 alone varied by 70 s between two runs) and longer than the CI jobs (5:14 and 6:24 at the last CI
// measure), which run on a stack that is up; the 7:30 limit is read in CI, the next CI measure re-checks the gap.
// Rule (EC-L3F-3): re-balance, from a new full local run, when one shard nears 7 min 30 s in CI
// (L3A invariant 3) or when the CI durations of the two shards differ by more than 30 s (L3GT-10:
// the second condition holds at the end of L3G, the re-balance is listed in the 21 section 8 backlog).
export const DB_SHARDS: Readonly<Record<string, readonly string[]>> = {
  "1": [
    "db-tests/campaign-feed-route.test.ts",
    "db-tests/campaign-parity.test.ts",
    "db-tests/campaign-review-route.test.ts",
    "db-tests/campaigns-core.test.ts",
    "db-tests/campaigns-review-queue.test.ts",
    // RUG fix-5: a new file (rolled-back transactions and committed fixtures, 14 cases, about 3 s
    // locally), in shard 1
    "db-tests/campaigns-withdrawal.test.ts",
    // RUG fix-7: a new file (rolled-back transactions, 11 cases, a few seconds locally), in shard 1
    "db-tests/campaigns-photos.test.ts",
    // RUG fix-9: a new file (committed fixtures and a Storage double, 12 cases), in shard 1, fix-8
    // having gone to shard 2
    "db-tests/campaigns-photos-reads.test.ts",
    // L3F-03: a new file, in the shorter shard in CI (4:07 against 4:57 at 6ae8c94)
    "db-tests/creator-profile-door.test.ts",
    // L3G-04: a new file (about 3 s locally), in the shorter shard in CI (5:08 against 5:54 at ada8c8d)
    "db-tests/creator-identified-search-door.test.ts",
    // L3G-05: a new file (a few seconds locally), in shard 1, the shorter one at the last measure
    "db-tests/campaign-brief-prefill.test.ts",
    "db-tests/creator-search-order.test.ts",
    "db-tests/creator-search-route.test.ts",
    "db-tests/matching-party-blocks.test.ts",
    // L4A-01: a new file (rolled-back transactions, 27 cases, about 2 s locally), in shard 1
    "db-tests/introductions-core.test.ts",
    // L4A-02: a new file (rolled-back transactions and two committed races, 16 cases, about 2 s
    // locally), in shard 1 with L4A-01
    "db-tests/introductions-caps.test.ts",
    // L4A-03: a new file (rolled-back transactions, 19 cases), in shard 1 with L4A-01 and L4A-02
    "db-tests/billing-deals.test.ts",
    // L4A-04: a new file (rolled-back transactions, 22 cases, about 2 s locally), in shard 1 with
    // L4A-01 to L4A-03
    "db-tests/messaging-conversations.test.ts",
    // L4A-05: a new file (rolled-back transactions, 23 cases, about 2 s locally), in shard 1 with
    // L4A-01 to L4A-04
    "db-tests/t19-private-channels.test.ts",
    // L4A-06: a new file (rolled-back transactions, 12 cases), in shard 1 with L4A-01 to L4A-05
    "db-tests/introductions-emails.test.ts",
    // L4D-04: a new file (rolled-back transactions, 4 cases, about 0.5 s locally)
    "db-tests/introductions-email-context.test.ts",
    // L4A-07: a new file (rolled-back transactions and committed races, 21 cases), in shard 1 with
    // L4A-01 to L4A-06
    "db-tests/matching-intro-open.test.ts",
    // L4A-08: a new file (rolled-back transactions and one committed race, 22 cases), in shard 1 with
    // L4A-01 to L4A-07
    "db-tests/matching-intro-reveal.test.ts",
    // L4A-09: a new file (rolled-back transactions and one committed race, 13 cases), in shard 1 with
    // L4A-01 to L4A-08
    "db-tests/matching-intro-claims.test.ts",
    // L4A-10: a new file (rolled-back transactions, 17 cases), in shard 1 with L4A-01 to L4A-09
    "db-tests/matching-intro-decisions.test.ts",
    // L4A-11: a new file (rolled-back transactions, 12 cases), in shard 1 with L4A-01 to L4A-10
    "db-tests/introductions-privacy.test.ts",
    // L4B-01: a new file (rolled-back transactions and one committed race, 22 cases, about 3 s
    // locally), in shard 1 with the L4A files
    "db-tests/introductions-brand-cap-counters-drafts.test.ts",
    // L4B-02: a new file (rolled-back transactions, 18 cases, about 2 s locally), in shard 1 with the
    // L4A and L4B files
    "db-tests/introductions-own-reads-feed.test.ts",
    // L4B-03: a new file (the member routes, 14 cases), in shard 1, the shorter one at the last
    // measure, with the other L4B files
    "db-tests/introductions-member-routes.test.ts",
    // L4D-06: a new file (acceptance, decline and revealed reads, 10 cases), in shard 1 with its sibling file
    "db-tests/introductions-member-routes-invitation.test.ts",
    // L4B-04: a new file (the draft, the counters, the eligibility and the pair, 25 cases, about 7 s
    // locally), in shard 1 with the other L4B files
    "db-tests/introductions-member-reads.test.ts",
    // L4C-01: a new file (queue 8 listed, counted, measured; rolled-back transactions, 14 cases,
    // about 4 s locally), in shard 1 with the other L4 files
    "db-tests/matching-intro-queue.test.ts",
    // L4D-01: a new file (the invitation and the acceptance door; rolled-back transactions, 12 cases,
    // about 2 s locally), in shard 1 with the other L4 files
    "db-tests/matching-intro-invitation.test.ts",
    // L4D-02: a new file (the revealed party of both sides; rolled-back transactions, 6 cases, about
    // 1 s locally), in shard 1 with the other L4 files
    "db-tests/matching-intro-revealed-reads.test.ts",
    // L4D-03: a new file (the reminders, the closure at the deadline, AL6 and AL10; rolled-back
    // transactions, 16 cases, about 1 s locally), in shard 1 with the other L4 files
    "db-tests/matching-intro-expiry.test.ts",
    // L4E-01: a new file (the withdrawal and the renewal of a proposal, the panel; rolled-back
    // transactions, 7 cases, about 1 s locally), in shard 1 with the other L4 files
    "db-tests/matching-intro-proposal.test.ts",
    // L4E-03, L4E-04: a new file (the proposal routes, the batch, the withdrawal and the renewal; 17 cases),
    // in shard 1 with the other L4 files
    "db-tests/proposal-routes.test.ts",
    // L4F-01, L4F-02: the member conversations (12 cases) and the message notifications with the
    // supervision notice (rolled-back transactions, about 2 s locally each), in shard 1 with the
    // other L4 files (L4F-01 had left its file out, EC-L4F-02-7)
    "db-tests/l4f-member-conversations.test.ts",
    "db-tests/l4f-message-notifications.test.ts",
    // L4F-03: the member conversation routes (committed fixtures, 11 cases), in shard 1 with the other L4 files
    "db-tests/conversation-routes.test.ts",
    // L4F-09: T19 d) and e) at the member routes (committed fixtures, 3 cases), in shard 1 with the other L4 files
    "db-tests/t19-member-routes.test.ts",
    // L4G-01: the logged agent read of a conversation (rolled-back transactions, 14 cases), in shard 1
    // with the other L4 files
    "db-tests/l4g-agent-read.test.ts",
    // L4G-02: the agent's list, frame, activity and send (rolled-back transactions, 15 cases), in
    // shard 1 with the other L4 files
    "db-tests/l4g-agent-conversations.test.ts",
    // L4G-03: the gestures of an agent on a thread and the addition of an agent (rolled-back
    // transactions, 10 cases, about 1 s locally), in shard 1 with the other L4 files
    "db-tests/l4g-thread-gestures.test.ts",
    // L4G-04: the reading log, X4, AL13, X3 and the archive (rolled-back transactions, 9 cases,
    // about 1 s locally; X3 resets pg_stat_statements, files run one after the other)
    "db-tests/l4g-supervision.test.ts",
    // L4G-05: the agent's conversation routes (committed fixtures, 12 cases), in shard 1 with the
    // other L4 files
    "db-tests/agent-conversation-routes.test.ts",
    // L4H fix-7: three of the six files of the line (rolled-back transactions and committed fixtures), each in
    // one shard only, from the local run of 2026-12-27 (shard 1 and 2): l4h-audit-head (5 cases, 0.2 s),
    // l4h-backoffice-routes (10 cases, 2.7 s), l4h-contact-check-routes (10 cases, 1.5 s)
    "db-tests/l4h-audit-head.test.ts",
    "db-tests/l4h-backoffice-routes.test.ts",
    "db-tests/l4h-contact-check-routes.test.ts",
    // L4I 03 (EC-L4I-03-4): the two files of lines 01 and 02 were in no shard; with the routes of line 03, dealt
    // two and one, not re-measured (the documents of 0444 and the review of 0445 here)
    "db-tests/l4i-documents.test.ts",
    "db-tests/l4i-document-review.test.ts",
    // L4J 02: a new file (rolled-back transactions and two committed races, 13 cases, about 2 s locally),
    // in shard 1, the two route files of L4I having gone to shard 2
    "db-tests/l4j-direct-exchange.test.ts",
    // L4J 03: a new file (rolled-back transactions, 17 cases, about 1 s locally), beside line 02's
    "db-tests/l4j-direct-doors.test.ts",
    // L4J 06: a new file (the routes through the server, committed accounts, 12 cases, about 3 s locally)
    "db-tests/l4j-direct-routes.test.ts",
    // L4J 04: a new file (rolled-back transactions, 13 cases, about 1 s locally), beside line 03's
    "db-tests/l4j-private-amount.test.ts",
    // L4J 05: a new file (rolled-back transactions and one committed race, 14 cases, about 1.5 s locally)
    "db-tests/l4j-recaps.test.ts",
    // L4J 07: a new file (the routes through the server, committed accounts, 14 cases, about 3.5 s locally)
    "db-tests/l4j-recap-amount-routes.test.ts",
    // L4K 01: a new file (rolled-back transactions, 17 cases, about 1.5 s locally)
    "db-tests/l4k-campaign-correction.test.ts",
    // L4K 02: a new file (the routes through the server, committed accounts, 11 cases, about 4 s locally)
    "db-tests/l4k-campaign-correction-routes.test.ts",
    // L4K 04: a new file (the route through the server, committed accounts, 11 cases, about 4 s locally)
    "db-tests/l4k-awaiting-routes.test.ts",
    // L4K 06: a new file (rolled-back transactions, 6 cases, about 0.7 s locally)
    "db-tests/l4k-source-search-query.test.ts",
    // L4K fix-1: a new file (the routes through the server, committed accounts, 5 cases, about 1 s locally)
    "db-tests/l4k-revised-on.test.ts",
    "db-tests/conversation-supervision-routes.test.ts",
    "db-tests/ops-schema.test.ts",
    // RUD-01: a new file (committed fixtures, about 10 cases), in shard 1, the shorter one at the last measure
    "db-tests/rud-queue-overview-route.test.ts",
    // RUD-02: a new file (committed fixtures, 10 cases, about 2 s locally), in shard 1 with RUD-01
    "db-tests/rud-account-record-route.test.ts",
    // RUD-06: a new file (rolled-back transactions, 6 cases, about 2 s locally), in shard 1, RUD-03 to
    // 05 and the growth of T1 having gone to shard 2
    "db-tests/rud-shortlist-summaries.test.ts",
    // RUD-07: the door of the brand page (rolled-back transactions, 8 cases, about 1 s locally), in shard 1
    "db-tests/rud-brand-page-door.test.ts",
    // RUD-08: the joined shortlist and the failures by line (committed fixtures, 11 cases, about 4 s
    // locally), in shard 1, the route file of RUD-07 having gone to shard 2
    "db-tests/rud-joined-selection-route.test.ts",
    // L3F-05: a new file (about 3 s locally), in the shorter shard in CI (4:48 against 5:11 at b0bf605)
    "db-tests/search-selection-requests.test.ts",
    // R2B fix-1: a new file (about 2 s locally), in shard 1
    "db-tests/seed-reupload-images.test.ts",
    // Seed --fill-missing-images: a new file (rolled-back fixtures, 4 cases), in shard 1, the shorter one at the last measure
    "db-tests/seed-fill-missing-images.test.ts",
    // L3F-06: a new file (about 3 s locally), in the shorter shard in CI (4:32 against 5:07 at 65d99b7)
    "db-tests/search-abuse-alerts.test.ts",
    // L3G-07: a new file (about 7 s locally), in shard 1, still the shorter one at the last measure
    "db-tests/search-supply-counters.test.ts",
    // L3G-08: a new file (a few seconds locally), in shard 1, still the shorter one at the last measure
    "db-tests/search-settings-dual-control.test.ts",
    // L3G-08b: a new file (about 2 s locally), in shard 1, still the shorter one at the last measure
    "db-tests/search-settings-reader.test.ts",
    // L3G-10: two new files (about 4 s locally each), in shard 1, 09 having put its two files in shard 2
    "db-tests/team-selection-queue-route.test.ts",
    "db-tests/introduction-queue-route.test.ts",
    // L4C-03: the decisions of queue 8, next to its routes (about 5 s locally)
    "db-tests/introduction-queue-decision-route.test.ts",
    "db-tests/search-settings-route.test.ts",
    // L3F-07: three new files (about 14, 8 and 10 s locally), in the shorter shard in CI (4:32 + 3 s
    // against 5:07 at 65d99b7)
    "db-tests/creator-profile-route.test.ts",
    "db-tests/t14-creator-profile-route.test.ts",
    "db-tests/t15-creator-profile-rate.test.ts",
    // L3F-08: a new file (about 6 s locally), in shard 1, the shorter one at the last measure
    "db-tests/search-shortlists-route.test.ts",
    "db-tests/profiles-brand-review.test.ts",
    "db-tests/profiles-brand-submission.test.ts",
    "db-tests/profiles-creator-bands.test.ts",
    "db-tests/profiles-creator-preview-route.test.ts",
    "db-tests/profiles-creator-public.test.ts",
    "db-tests/profiles-creator-route.test.ts",
    "db-tests/profiles-creator-submission-route.test.ts",
    "db-tests/profiles-creator-submission.test.ts",
    "db-tests/profiles-portfolio-route.test.ts",
    "db-tests/profiles-portfolio.test.ts",
    "db-tests/reference-labels.test.ts",
    "db-tests/search-volume-alert.test.ts",
    "db-tests/t14-backoffice-queue-route.test.ts",
    "db-tests/t14-campaign-review-route.test.ts",
    "db-tests/t14-verification-badges-route.test.ts",
    "db-tests/t14-verification-opening-route.test.ts",
    "db-tests/t14-verification-queue-route.test.ts",
    "db-tests/t15-creator-search-rate.test.ts",
    "db-tests/t16-commission.test.ts",
    "db-tests/t2-rls-matrix.test.ts",
    "db-tests/t3-audit-chain.test.ts",
    "db-tests/t8-account-actions.test.ts",
    "db-tests/t8-demo-accounts.test.ts",
    "db-tests/t8-dual-control-service.test.ts",
    "db-tests/t8-gotrue-findings.test.ts",
    "db-tests/t8-internal-bootstrap.test.ts",
    "db-tests/t8-invitations.test.ts",
    "db-tests/t8-mfa-throttle-journal.test.ts",
    "db-tests/t8-request-code.test.ts",
    "db-tests/t8-session-writes.test.ts",
    "db-tests/t8-verify-code.test.ts",
    "db-tests/tm1-apollo-settings-parity.test.ts",
    "db-tests/tm1-brevo-inbound-worker.test.ts",
    "db-tests/tm1-brevo-inbound.test.ts",
    "db-tests/tm1-configuration-failures.test.ts",
    "db-tests/tm1-data-requests-route.test.ts",
    "db-tests/tm1-email-change-route.test.ts",
    "db-tests/tm1-member-account-route.test.ts",
    "db-tests/tm1-member-consent.test.ts",
    "db-tests/tm1-outbox-claim.test.ts",
    "db-tests/tm1-periodic-tasks.test.ts",
    "db-tests/tm1-privacy-execution.test.ts",
    "db-tests/tm1-storage-purge.test.ts",
    "db-tests/tm10-signup-route.test.ts",
    "db-tests/tm10-terms-in-force.test.ts",
    "db-tests/tm11-drizzle-parity.test.ts",
    // L3G-11: a new file (about 11 s locally with its kit), in shard 1, T1 growing in shard 2
    "db-tests/tm12-identified-view.test.ts",
    "db-tests/tm3-backoffice-catalogue.test.ts",
    "db-tests/tm9-ops-health-reads.test.ts",
    "db-tests/social-schema.test.ts",
    // SAI-03: the social backoffice doors (about 10 s locally)
    "db-tests/social-backoffice-doors.test.ts",
    // SAI-05, SAI-09: the routes over the doors, 19 cases (committed fixtures restored after the file, about 3 s locally)
    "db-tests/backoffice-social.test.ts",
    "db-tests/verification-agent-opening.test.ts",
    "db-tests/verification-bands.test.ts",
    "db-tests/verification-core.test.ts",
    "db-tests/verification-domain-parity.test.ts",
    "db-tests/verification-privacy.test.ts",
    "db-tests/verification-revocation.test.ts",
    "db-tests/verification-route.test.ts",
    // L4A-12: re-balanced from the full local run of 2026-12-20 (178 files, 742.3 s of file time: shard 1
    // 319.8 s, shard 2 422.5 s before). These three files went from shard 2 to shard 1 (42.4 s), with the
    // new file (introduction-cycle-script, 2.3 s: a real process, rolled-back transactions, 4 cases).
    "db-tests/introduction-cycle-script.test.ts",
    // SAG-04: a new file (rolled-back transactions, 8 cases, about 1 s locally), in shard 1, enriched by
    // line 10 of SAG
    "db-tests/social-scoring.test.ts",
    "db-tests/profiles-portfolio-privacy.test.ts",
    "db-tests/t4-roles.test.ts",
    "db-tests/tm1-brevo-connector.test.ts",
  ],
  "2": [
    // RUD-03: a new file (committed fixtures, 11 cases, about 2 s locally), in shard 2 (RUD-01 and 02 in 1)
    "db-tests/rud-creator-record-route.test.ts",
    // RUD-04: a new file (committed fixtures, 11 cases), in shard 2, the one with fewer files
    "db-tests/rud-identified-search-reads.test.ts",
    // RUD-05: a new file (committed fixtures, 13 cases), in shard 2
    "db-tests/rud-campaign-reads.test.ts",
    // RUD-07: the brand page, the compared facts and the previews (committed fixtures, 11 cases, about 11 s
    // locally), in shard 2, the door file of RUD-07 having gone to shard 1
    "db-tests/rud-brand-page-route.test.ts",
    // RUG fix-8: a new file (committed fixtures and s3-double, 17 cases, about 5 s locally), in shard 2,
    // fix-5 and fix-7 having gone to shard 1
    "db-tests/campaigns-photos-route.test.ts",
    // RUH-11: a new file (rolled-back transactions, 13 cases, about 2 s locally), in shard 2, the one
    // with fewer files
    "db-tests/ruh-grouped-submission.test.ts",
    // D129 (11 RG32): the filters and the journal of the creator campaign feed door (rolled-back
    // transactions, 16 cases, about 2 s locally), in shard 2 with its sibling file
    "db-tests/campaigns-creator-feed-filters.test.ts",
    "db-tests/campaigns-creator-feed.test.ts",
    "db-tests/campaigns-creator-view-route.test.ts",
    "db-tests/campaigns-lifecycle.test.ts",
    "db-tests/campaigns-publication.test.ts",
    "db-tests/campaigns-route.test.ts",
    "db-tests/campaigns-submission.test.ts",
    "db-tests/creator-profile-parity.test.ts",
    "db-tests/creator-search-door.test.ts",
    "db-tests/leads-campaign-reads.test.ts",
    "db-tests/profiles-brand-decision.test.ts",
    "db-tests/profiles-brand-logo-route.test.ts",
    "db-tests/profiles-brand-logo.test.ts",
    "db-tests/profiles-brand-route.test.ts",
    "db-tests/profiles-brand.test.ts",
    "db-tests/profiles-creator-decisions.test.ts",
    "db-tests/profiles-creator-identity.test.ts",
    "db-tests/profiles-creator-networks.test.ts",
    "db-tests/profiles-creator-privacy.test.ts",
    "db-tests/reference-taxonomies.test.ts",
    "db-tests/search-journal-settings.test.ts",
    // L3G-02: a new file (about 3 s of cases, committed fixtures), in shard 2, the shorter one in CI
    // (5:34 against 6:34 at d3940fb)
    "db-tests/search-caps-concurrency.test.ts",
    // L3F-04: a new file (about 4 s locally), in shard 2 since L3F-03 went to shard 1
    "db-tests/search-shortlists.test.ts",
    // L3G-09: two new files (about 3 s locally each), in shard 2, the shorter one at the last measure
    "db-tests/creator-identified-search-route.test.ts",
    "db-tests/campaign-prefill-route.test.ts",
    // L3G-06: a new file (about 2 s locally), in shard 2 since L3G-04 and L3G-05 went to shard 1
    "db-tests/team-selection-queue.test.ts",
    // L3F-08: a new file (about 3 s locally), in shard 2 so that the two new files share the load
    "db-tests/selection-request-route.test.ts",
    "db-tests/t1-anonymisation.test.ts",
    // SAB-08 (SAB-T7, SAAT-1): OAuth PKCE S256, routes and E-7/E-9 worker integration (19 cases)
    "db-tests/social-oauth-and-sync.test.ts",
    // SAC-08 (SAC-T7, SABT-2): real YouTube connector end to end (19 cases); shard 2 was the shorter at the last green run (4:59 against 6:37, run 50925893365)
    "db-tests/social-youtube-connector.test.ts",
    // SAD-07 (SAD-T6): the consents from the creator to the brand, export and erasure (18 cases, about
    // 5 s locally); shard 2 was the shorter at the last green run (7:57 against 8:08, run 52609074082)
    "db-tests/social-consents-and-privacy.test.ts",
    "db-tests/t13-ops-recording.test.ts",
    "db-tests/t14-backoffice-accounts-route.test.ts",
    "db-tests/t14-backoffice-actions-route.test.ts",
    "db-tests/t14-backoffice-invitations-route.test.ts",
    "db-tests/t14-backoffice-ops-route.test.ts",
    "db-tests/t14-backoffice-route-inventory.test.ts",
    "db-tests/t14-campaign-feed-route.test.ts",
    "db-tests/t14-campaigns-route.test.ts",
    "db-tests/t14-creator-queue-route.test.ts",
    "db-tests/t14-creator-search-route.test.ts",
    "db-tests/t15-campaign-feed-rate.test.ts",
    "db-tests/t3-elevated-audit.test.ts",
    "db-tests/t8-auth-settings.test.ts",
    "db-tests/t8-backoffice-screen-reads.test.ts",
    "db-tests/t8-data-requests-and-reports.test.ts",
    "db-tests/t8-dual-control.test.ts",
    "db-tests/t8-new-browser-signal.test.ts",
    "db-tests/t8-privacy-execution.test.ts",
    "db-tests/t8-reauth-email-change.test.ts",
    "db-tests/t9-evidence-unreachable.test.ts",
    // L4H fix-7: the three other files of the line, from the same run: l4h-contact-detections (12 cases, 1.3 s),
    // l4h-report-block-routes (7 cases, 2.1 s), l4h-reports-blocks (11 cases, 0.9 s); t8-backoffice-sign-in
    // (35.5 s) came here from shard 1 to even the two out
    "db-tests/t8-backoffice-sign-in.test.ts",
    "db-tests/l4h-contact-detections.test.ts",
    "db-tests/l4h-report-block-routes.test.ts",
    "db-tests/l4h-reports-blocks.test.ts",
    // L4I 03: the routes of the documents of a member
    "db-tests/l4i-document-routes.test.ts",
    // L4I 04: the routes of the documents of an agent and queue 11
    "db-tests/l4i-agent-document-routes.test.ts",
    "db-tests/tm1-apollo-connector.test.ts",
    "db-tests/tm1-brevo-ids-from-environment.test.ts",
    "db-tests/tm1-brevo-webhook-route.test.ts",
    "db-tests/tm1-periodic-runs.test.ts",
    "db-tests/tm1-sync-settings-guard-journal.test.ts",
    "db-tests/tm1-worker-loop.test.ts",
    "db-tests/tm10-signup-provisioning.test.ts",
    "db-tests/tm10-terms-publication.test.ts",
    "db-tests/tm10-terms-route.test.ts",
    "db-tests/tm9-monitoring-loop.test.ts",
    "db-tests/tm9-ops-monitoring.test.ts",
    "db-tests/verification-brand-route.test.ts",
    "db-tests/verification-decisions.test.ts",
    "db-tests/verification-disputes.test.ts",
    "db-tests/verification-evidence-route.test.ts",
    "db-tests/verification-evidence.test.ts",
    "db-tests/verification-identifier-changes.test.ts",
    "db-tests/verification-lifecycle.test.ts",
    "db-tests/verification-registry-sources.test.ts",
    "db-tests/verification-requests.test.ts",
  ],
};
