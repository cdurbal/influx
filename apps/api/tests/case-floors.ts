// Floor of executed cases per unit test file (docs/mvp/18 §3 rule 2, 21 Q2; J7T-3), the twin of
// db-tests/case-floors.ts. Read by scripts/check-case-floors.ts after `pnpm test:unit`: a file that
// runs fewer cases than its floor, a case that did not run (skipped, todo), a file without a floor
// or a floor without a file fails the run. Raise a floor when a file gains cases. LOWERING a floor
// is done in a commit whose message says which cases disappear and why (18 §3 rule 2).
export const UNIT_CASE_FLOORS: Readonly<Record<string, number>> = {
  "tests/account-consent-view.test.ts": 4,
  "tests/apollo-connector.test.ts": 39,
  "tests/apollo-guard.test.ts": 2,
  // SAB-03 (SAB-T3): 5th cookie __Host-influx-social-oauth (SameSite=Lax) + signed social_oauth token
  // L4H-fix-9 (L4HT-5): the failure paths of the two nightly audit tasks
  "tests/audit-head.test.ts": 5,
  "tests/auth-cookies.test.ts": 23,
  "tests/auth-tokens.test.ts": 22,
  // L4G-06: +3, AL13 and AL74 raised from the base's reports, counts and dates only
  "tests/backoffice-alerts.test.ts": 15,
  "tests/backoffice-auth.test.ts": 27,
  "tests/backoffice-queue-view.test.ts": 8,
  // RUD-08: +1, the codes of a cause of failure for the filter of the failures by line
  "tests/backoffice-sync-causes.test.ts": 6,
  "tests/badge-grace.test.ts": 4,
  "tests/badge-notice-email.test.ts": 12,
  "tests/brand-decision-email.test.ts": 23,
  "tests/brevo-connector.test.ts": 143,
  "tests/brevo-guard.test.ts": 4,
  "tests/brevo-transactional.test.ts": 18,
  "tests/brevo-webhook.test.ts": 53,
  "tests/campaign-decision-email.test.ts": 61,
  "tests/campaign-leads.test.ts": 15,
  "tests/client-address.test.ts": 38,
  // RUD-07 (RUD-T12): the pure function of the compared facts of RU-25
  "tests/compared-facts.test.ts": 16,
  // SAA-04 (SAA-T4): +41 social APIs env config, D70 deployed & secret-distinctness cases
  // L4H-05: +4 MESSAGE_WARNING_KEY (absent, short, equal to the token secret, equal to the web secret)
  "tests/config.test.ts": 297,
  // L4H-05: the tokens of the contact warning (issue, 30 minutes, skew, binding, key, malformed);
  // L4HT-4: the trimmed body (a megabyte of blanks, the member's ranges, the 10 000 bound)
  "tests/contact-check.test.ts": 9,
  "tests/creator-decision-email.test.ts": 74,
  "tests/creator-queue-refusals.test.ts": 15,
  "tests/critical-alert-email.test.ts": 3,
  "tests/critical-alert.test.ts": 2,
  "tests/data-request-received-email.test.ts": 6,
  "tests/database-variables.test.ts": 10,
  "tests/db-tests-never-skipped.test.ts": 1,
  // SAB-07: +2 T6.2 checks refusing E-7 social.sync_accounts & E-9 social.purge_retention on ApiDatabase
  // SAG-05: +1 T6.2 check refusing E-8 social.compute_scores on ApiDatabase
  "tests/db-unit.test.ts": 31,
  // SAF-07 (SAF-T11): +1 scoring code lists of @influx/contracts/scoring equal to the domain
  "tests/domain-guards.test.ts": 21,
  "tests/dual-control.test.ts": 7,
  "tests/email-change-email.test.ts": 6,
  "tests/email-switch.test.ts": 5,
  "tests/env-local-guard.test.ts": 4,
  // L4C-03: the sentence of a refusal, word for word the member's, generic otherwise, never a figure
  // L4C-fix-5: the alerts of a case file, edge by edge
  "tests/introduction-case-alerts.test.ts": 8,
  "tests/introduction-reason-messages.test.ts": 5,
  // L4D-04: the seven introduction e-mails, RG78, the connector (L4D-W1, TM2.2)
  "tests/introduction-emails.test.ts": 28,
  "tests/erasure-completed-email.test.ts": 5,
  // L4I-03: +5, a document of a conversation (three fixtures without metadata, every pixel, the refusals)
  // L4I fix-2 (L4IT-2): +3, the polyglots of a document (JPEG and a payload, PNG then JPEG, RIFF/WEBP then PNG)
  "tests/images.test.ts": 37,
  "tests/inbound-recording.test.ts": 31,
  "tests/invitation-links.test.ts": 3,
  "tests/journey-route.test.ts": 17,
  "tests/leads-drain.test.ts": 36,
  "tests/leads-start-check.test.ts": 8,
  "tests/legal-manifest.test.ts": 9,
  "tests/log-lines.test.ts": 3,
  // SAA-04 (SAA-T4): +4 social OAuth/PKCE redaction T13 cases
  "tests/logger.test.ts": 52,
  "tests/login-code-email.test.ts": 8,
  "tests/matching-phrase.test.ts": 9,
  // L4F-04 (L4F-R2): the render of the two message e-mails and their Brevo connector
  "tests/message-email.test.ts": 15,
  // L4G-05 (L4G-X2): only the declared repository reads messaging.messages
  "tests/message-read-path.test.ts": 7,
  "tests/new-device-email.test.ts": 6,
  "tests/ops-health.test.ts": 14,
  "tests/ops-scrub.test.ts": 40,
  // L3G-07 (L3G-T7): supply_counters, its period, its claim, its failure and its stop
  // L4B-01 (L4B-T3): +2, application_draft_purge, its period and its batches
  // L4D-05 (L4D-W2): +6, introduction_acceptance_deadlines, its hour, idempotence, bounds, failure, stop
  // L4F-04 (L4F-R2): +4, message_reminders, its hour, batches, idempotence, bounds, stop
  // L4G-06 (L4G-R2): +7, read_crosscheck (report, outcomes, stop, failure) and conversation_archive (batches, replay, bounds)
  "tests/periodic-scheduler.test.ts": 67,
  "tests/postgres-unsafe.test.ts": 12,
  "tests/privacy-export-texts.test.ts": 8,
  "tests/probe.test.ts": 9,
  "tests/provider-recording.test.ts": 17,
  // RUD-08: +1, the failures of the synchronisation by line in the inventory; RUG fix-5 +1 (the
  // withdrawal) and fix-8 +3 (the photos of a campaign); SAB-04: +2 OAuth start & complete routes;
  // SAB-05: +3 creator social connection list, disconnect & sync routes; L4B-03: +5 introduction routes
  // D129 (3): +1, POST /v1/open-campaigns/search; L4I-03: +3, the documents of a thread; SAG-08: +1,
  // GET /v1/me/social/scores
  "tests/public-rate.test.ts": 331,
  "tests/route-models.test.ts": 2,
  "tests/queue-emails-written-by-influx.test.ts": 10,
  "tests/reconciliation-reads.test.ts": 2,
  "tests/request-guards.test.ts": 35,
  "tests/response-filter.test.ts": 46,
  "tests/schema-compilers.test.ts": 14,
  "tests/server.test.ts": 29,
  "tests/signup-route.test.ts": 11,
  // SAB-02 (SAB-T2): modular social provider contracts, boundedFetch, error taxonomy & registry
  // SAI-04 (SAI-T3): conditions, dedup and rising/falling of AL66, AL67, AL72
  "tests/social-alerts.test.ts": 14,
  "tests/social-registry.test.ts": 16,
  // SAB-03 (SAB-T3): PKCE S256, opaque OAuth state, closed redirect URI & AES-256-GCM AAD state repo
  "tests/social-oauth-state.test.ts": 14,
  // SAB-04 (SAB-T4): /v1/me/social/* OAuth start & complete 3-step orchestration, anti-usurpation & circuit breaker
  "tests/social-oauth-routes.test.ts": 14,
  // SAB-05 (SAB-T5): /v1/me/social/connections list, bodiless 204 disconnect & 6h cooldown 202/429 on-demand sync
  "tests/social-connections-routes.test.ts": 16,
  // SAD-05 (SAD-T4): the sharing consent routes and the preview that follows them
  "tests/social-sharing-consents.test.ts": 13,
  // SAG-08 (SAG-T7): GET /v1/me/social/scores (creator view, brand refused) and layer A of the opened profile
  "tests/social-scores-routes.test.ts": 10,
  // SAG-05 (SAG-T6): E-8 score worker, explicit mapping, two Trust passages, payload, SAFS-9 isolation
  "tests/social-score-worker.test.ts": 30,
  // SAB-07: E-7 social sync queue/quotas/refresh/partial/backoff & E-9 retention/oauth_states purge loops
  "tests/social-sync-worker.test.ts": 30,
  "tests/staging-check.test.ts": 32,
  "tests/staging-dataset-guards.test.ts": 23,
  // RUG fix-8: +1, a photo of a campaign under campaign/<uuid>.webp in portfolio alone
  // L4I-03: +1, a document under <conversation>/<document>.webp in message-documents alone
  "tests/storage-r2.test.ts": 18,
  "tests/supabase-adapter.test.ts": 38,
  "tests/supabase-guards.test.ts": 11,
  "tests/t11-runtime-files.test.ts": 1,
  "tests/t13-error-responses.test.ts": 17,
  "tests/t6-static.test.ts": 19, // SAG-03: +1, E-8 signed on the worker pool before its caller
  // SAH-03 (SAH-T2): +1, the preview's scores are layerAScoreSchema, strict
  "tests/tm11-identifying-fields.test.ts": 28,
  "tests/technical-alert-email.test.ts": 31,
  // L3G-10: the refusals of queue 9, the plain text of a message, AL23, the closure; the counters and AL65, the 2V of the search settings
  "tests/team-selection-queue.test.ts": 12,
  "tests/search-settings-reads.test.ts": 8,
  "tests/technical-alerts.test.ts": 34,
  "tests/terms-publication.test.ts": 13,
  "tests/terms-route.test.ts": 21,
  // SAA-03 (SAA-T3): AES-256-GCM token cipher with canonical AAD binding and kid rotation
  "tests/token-cipher.test.ts": 15,
  "tests/trial-record-guards.test.ts": 4,
  "tests/user-agent.test.ts": 56,
  "tests/verification-dispute-refusals.test.ts": 7,
  "tests/verification-email.test.ts": 73,
  "tests/verification-opening-refusals.test.ts": 6,
  "tests/worker-monitor.test.ts": 2,
  // SAC-01 (SAC-T1): YouTube OAuth endpoints, read-only scopes, token lifecycle & channel identity
  "tests/youtube-auth.test.ts": 20,
  // SAC-02 (SAC-T2): YouTube Data API v3 channel counters and recent uploads fetcher
  "tests/youtube-data-client.test.ts": 21,
  // SAC-03 (SAC-T3): YouTube Analytics API v2 performance, format split and Data merge
  "tests/youtube-analytics-client.test.ts": 19,
  // SAC-04 (SAC-T4): YouTube Analytics demographics, D15 minor filter, thresholds
  "tests/youtube-demographics-client.test.ts": 12,
  // SAC-07 (SAC-T6): assembled YouTube provider, registry wiring, kill-switch, closed errors
  "tests/youtube-provider.test.ts": 9,
};
