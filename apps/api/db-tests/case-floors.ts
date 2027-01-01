// Floor of executed cases per database test file (docs/mvp/18 §3 rule 2, 21 Q2). Read by
// scripts/check-case-floors.ts after `pnpm test:db`: a file that runs fewer cases than its floor,
// a case that did not run (skipped, todo), a file without a floor or a floor without a file fails
// the run. Raise a floor when a file gains cases. LOWERING a floor is done in a commit whose
// message says which cases disappear and why (18 §3 rule 2).
export const DB_CASE_FLOORS: Readonly<Record<string, number>> = {
  // L3G-05 (L3G-T5): the prefill of « Compatible creators », its journal, the link of a search, D78
  "db-tests/campaign-brief-prefill.test.ts": 11,
  // D129 (3): +4, the feed under its filters (POST /v1/open-campaigns/search)
  "db-tests/campaign-feed-route.test.ts": 22,
  "db-tests/campaign-parity.test.ts": 116,
  "db-tests/campaigns-core.test.ts": 68,
  "db-tests/campaigns-creator-feed.test.ts": 35,
  // D129 (11 RG32): the filters, the product-sent criterion, the journal and the rights of the feed door
  "db-tests/campaigns-creator-feed-filters.test.ts": 16,
  "db-tests/campaigns-creator-view-route.test.ts": 9,
  "db-tests/campaigns-lifecycle.test.ts": 28,
  "db-tests/campaigns-publication.test.ts": 33,
  "db-tests/campaign-review-route.test.ts": 21,
  "db-tests/campaigns-review-queue.test.ts": 30,
  "db-tests/campaigns-route.test.ts": 26,
  "db-tests/campaigns-submission.test.ts": 33,
  // RUG fix-5 (D99): the withdrawal of a campaign never published, its door, its reads, its route (T14)
  "db-tests/campaigns-withdrawal.test.ts": 14,
  // RUG fix-7 (D99): the photos of a campaign, their doors, quotas, purge, export, erasure, rights
  "db-tests/campaigns-photos.test.ts": 11,
  // RUG fix-8 (D99): the photos of a campaign through apps/api: deposit, refusals, freeze, quotas, slots,
  // failures, removal, read, T14, D60
  "db-tests/campaigns-photos-route.test.ts": 17,
  // RUG fix-9 (D99): the photos read beyond their brand: the snapshot, the creator's door and route, the
  // agent's journaled door and route, the states, the bucket, T14, the rights
  "db-tests/campaigns-photos-reads.test.ts": 12,
  // L3G-01 (L3G-T1): one path for the unknown and the excluded, a lock waited 1 s at most
  "db-tests/creator-profile-door.test.ts": 23,
  // L3G-04 (L3G-T4): the agents' identified door, TM12.5, T1-R by couple, T14, the journal
  // L4E-02 (L4E-T4): the proposal facets G4, G5, G6, RG64, RG16
  "db-tests/creator-identified-search-door.test.ts": 30,
  // L3G-09 (L3G-T9): the identified search and the prefill routes of the agents, T14, TM12.3, TM12.5, T15
  "db-tests/creator-identified-search-route.test.ts": 18,
  "db-tests/campaign-prefill-route.test.ts": 7,
  "db-tests/creator-profile-parity.test.ts": 24,
  // L3F-07 (L3F-T7): the profile a brand opens and its visuals, T14, T15.2 to T15.5
  "db-tests/creator-profile-route.test.ts": 17,
  "db-tests/creator-search-door.test.ts": 44,
  "db-tests/creator-search-order.test.ts": 19,
  "db-tests/creator-search-route.test.ts": 15,
  "db-tests/leads-campaign-reads.test.ts": 8,
  "db-tests/matching-party-blocks.test.ts": 10,
  // L4A-01 (L4A-T1): introductions, their reasons and their transitions, 0401
  "db-tests/introductions-core.test.ts": 27,
  // L4A-02 (L4A-T2): submissions, drafts and the caps of the applications, 0402
  "db-tests/introductions-caps.test.ts": 16,
  // L4A-03 (L4A-T3): deals, born open and empty, 0403
  "db-tests/billing-deals.test.ts": 19,
  "db-tests/messaging-conversations.test.ts": 22,
  // L4A-05 (L4A-T5): messages by channel, private channels sealed, 0405
  // L4G-01 (L4G-T1): +2, TA5 (one channel per agent read) and T19 a) (no default channel or reason)
  "db-tests/t19-private-channels.test.ts": 25,
  // L4A-06 (L4A-T6): introduction e-mails, journal and queueing, 0406
  "db-tests/introductions-emails.test.ts": 12,
  // L4D-04: what the worker reads to write an introduction e-mail, 0429
  "db-tests/introductions-email-context.test.ts": 10,
  // L4A-07 (L4A-T7): the door that opens an introduction, and the withdrawal, 0407
  "db-tests/matching-intro-open.test.ts": 21,
  // L4A-08 (L4A-T8): acceptance, refusal B and the identity reveal, all or nothing, 0408
  "db-tests/matching-intro-reveal.test.ts": 23,
  // L4A-09 (L4A-T9): the claim of an introduction in queue 8, its race, its six functions, 0409
  "db-tests/matching-intro-claims.test.ts": 13,
  // L4A-10 (L4A-T10): approve (RG43 reveal branch), reject, reassign an introduction, 0410
  // L4C-fix-7 (L4CS-1): +1, the owner or an admin alone reassigns and lists the candidates, 0424
  "db-tests/matching-intro-decisions.test.ts": 20,
  // L4A-11 (L4A-T11): introductions and messages in the export and the erasure, 0411
  "db-tests/introductions-privacy.test.ts": 13,
  // L4A-12 (L4A-T12): the script that replays the whole cycle, as a process, in a transaction rolled back
  "db-tests/introduction-cycle-script.test.ts": 16,
  // L4B-01 (L4B-T1 10 and its race, L4B-T2 6, L4B-T3 6): the brand's cap, the counters, the drafts, 0418
  "db-tests/introductions-brand-cap-counters-drafts.test.ts": 25,
  // L4B-03 (TM3.3 2, signals 1, refusals 4, T14.1 to T14.5 5, CA48 2): the members' introduction routes
  "db-tests/introductions-member-routes.test.ts": 16,
  "db-tests/introductions-member-reads.test.ts": 25,
  // L4D-06 (T18 d to g, L4D-C1, L4D-D1 2, invitation 1, 409 1, T16 rate 1): acceptance, decline, revealed
  "db-tests/introductions-member-routes-invitation.test.ts": 10,
  // L4B-02 (L4B-T4 8, L4B-T5 6, the pair's state 4): the member's cards, RG65 and RG8, RG53, 0419
  "db-tests/introductions-own-reads-feed.test.ts": 18,
  // L4C-01 (list 5 with TM3.1 and TM3.2, counters 2 with TM3.5, L4C-M1 1, L4C-M2 1, context 1,
  // candidates 1, rate 1, refusals and T4 2, fix-6 TM3.2 to the second 1): queue 8 for the agents, 0421
  "db-tests/matching-intro-queue.test.ts": 16,
  // L4D-01 (keys 1, RG61 and the campaign 3, deadline 1, erased 1, RG73 1, RG68 1, T18 d) 1, L4D-C1 1,
  // T18 e) 1, T4 1): the invitation and the one door of an acceptance, 0426
  "db-tests/matching-intro-invitation.test.ts": 13,
  // L4D-02 (T1.3 before 1, T1.3 after 1, T1.6 after 1, another account 1, erased party 1, T4 1): the
  // revealed party of both sides, 0427
  // SAD-04: +4, 0458 the revealed audience (Couche I: refusals, exact shares, RG-CONF13 and erased, T4)
  "db-tests/matching-intro-revealed-reads.test.ts": 10,
  // L4D-03 (X1 reminders 6, X1 closure 3, doors 2, X2 AL6 1, AL10 1, inactive 1, drain 1, outcome door 1): the
  // reminders, the closure at the deadline, AL6 and AL10, 0428
  "db-tests/matching-intro-expiry.test.ts": 16,
  // L4E-01 (L4E-T1 1, L4E-T2 1, L4E-T3 2, TM3.4 1, T4 1, TM11 1): the withdrawal and the renewal of a
  // proposal, a creator's own reason, the panel, 0431
  "db-tests/matching-intro-proposal.test.ts": 7,
  // L4F-01 (L4F-T1 4, L4F-T2 5, L4F-T3 2, catalogue and T16 1): a member reads and writes a
  // conversation by visible channel, 0433
  // L4F-fix-1 (L4FS-1, L4FT-3): +2, L4F-T2 7, the send under two committed connections
  "db-tests/l4f-member-conversations.test.ts": 14,
  // L4F-02 (L4F-T4 4 with TA8, L4F-T5 1, catalogue and T16 1): the message notifications by channel
  // and the supervision notice, 0434
  "db-tests/l4f-message-notifications.test.ts": 6,
  // L4F-03 (L4F-R1, 11 cases): the member conversation routes, by channel
  // L4F-04 (L4F-R2): +2, the supervision notice routes and the e-mail of a sent message through the chain
  "db-tests/conversation-routes.test.ts": 13,
  // L4F-09 (L4F-R3): T19 d) in both directions and T19 e) at the member routes
  "db-tests/t19-member-routes.test.ts": 5,
  // L4G-01 (L4G-T1: T5.1 3, T5.2 2, T5.3 4, T5.4 3, T5.6 2): an agent reads a conversation only
  // through the logged door, 0435
  "db-tests/l4g-agent-read.test.ts": 14,
  // L4G-02 (L4G-T2: list 6, frame and activity 3, send 4, refusals and rights 2): the agent's
  // list, frame, activity and send, 0436
  "db-tests/l4g-agent-conversations.test.ts": 15,
  // L4G fix-3: +1 CA67 (an agent added reads the earlier message of the private channel)
  "db-tests/l4g-thread-gestures.test.ts": 11,
  // L4G-04 (L4G-T4: log 2, X4 1, AL13 2, X3 2, archive 3 with fix-3 inclusive 90 days): the reading log, X4, AL13, X3, 0438
  "db-tests/l4g-supervision.test.ts": 10,
  // L4H-02 (L4H-T2: party send 1, refusals 1, agent send 1, CA25 1, review 1, CA23 1, append-only 1,
  // alert list 1, closure 1, send outcomes 1): the detections and the event alerts, 0439
  // L4H fix-1 (AL9 of an aside named by its thread 1, AL36 null 1): the thread of an alert, 0443
  "db-tests/l4h-contact-detections.test.ts": 12,
  // L4H-03 (L4H-T3: reasons 1, report 1, refusals 1, cap 1, queue 1, T19 f) 1, AL76 1, block 1,
  // lift 1, blocage_impose 1): the reports, queue 10 and the blocks from a thread, 0440
  // L4H fix-1 (AL75 of the owner and of the most recent introduction, AL11 1): the thread of an alert, 0443
  // L4H fix-10 (L4HT-11: two reports at the fourth, at once 1, two blocks of a pair, at once 1): the races of 0440
  "db-tests/l4h-reports-blocks.test.ts": 13,
  // L4H-04 (L4H-T4: one check per period 1, replay 1, e-mail 1, broken and AL36 1, no recipient 1):
  // the nightly verification and the audit head, 0441
  "db-tests/l4h-audit-head.test.ts": 5,
  // L4H-05 (L4H-R1: CA20 1, CA21 1, CA22 2, N3 1, CA23 1, CA24 1, N2 1, CA25 2): the pre-send check and the detections at sending
  // L4H fix-10 (L4HT-7: the 409 of CA20 and of CA22 write no row in any table of messaging, audit, backoffice, leads
  // and matching: cases unchanged, the count of the base's tables replaces the four counts of the thread)
  "db-tests/l4h-contact-check-routes.test.ts": 14,
  // L4H-06 (L4H-R2: CA42 1, CA43 1, CA44 1, refusals 1, CA45 1, reasons 1, logs and 401 1): the reports and the blocks of a party
  // L4H fix-10 (L4HT-13, CA46: after the block of a creator the brand's search and her feed no longer hold her nor the
  // campaign, back with the lift 1)
  "db-tests/l4h-report-block-routes.test.ts": 8,
  // L4H-07 (L4H-R3: queue 10 claim and decision 3, C(27) 1, detections 3, event alerts 2): the reports queue, the detections to classify and the event alerts
  // L4H fix-1 (the thread of AL9, AL11 and AL75 in the answer 1)
  "db-tests/l4h-backoffice-routes.test.ts": 10,
  // L4I-02 (L4I-T2: agent deposit 1, aparte and refusals 1, CA39 1, CA40 1, edge case 4 1, deposited
  // then closed 1, exclusive claim 1, counters AL1-AL3 1, participant downloads 1, non-participant read
  // 1, RG75 1, rights 1; fix-2: the race of two agents on two connections 1): the review of queue 11 and
  // the logged downloads, 0445
  "db-tests/l4i-document-review.test.ts": 13,
  // L4J-02 (L4J-T1: member opening 1, member refusals 1, RG148 return and rebirth 1, RG149 owner 1, agent
  // opening 1, agent refusals 1, owner bounds 1, queue 16 and AL1 1, exclusive take 1, owner departure 1,
  // AL77 1, two openings at once 1, two takes at once 1): the direct exchange and queue 16, 0447
  "db-tests/l4j-direct-exchange.test.ts": 13,
  "db-tests/l4j-direct-doors.test.ts": 17,
  // L4J-06 (L4J-T5: the member opens and reads his exchange, the subject judged, 5 an hour, T14, the agent opens, the queue, the take)
  "db-tests/l4j-direct-routes.test.ts": 12,
  // L4J-04 (L4J-T3: corpus in base 1, pattern and rights 1, 800 generated texts 1, CA90 source 1, RG162
  // channels 1, said in common 1, own aparté only 1, direct exchange 1, refusals 1, members and no
  // footprint 1, CA90 override 1, nothing recorded 1, catalogue 1): the amount confided in private, 0450
  "db-tests/l4j-private-amount.test.ts": 13,
  // L4J-05 (L4J-T4: proposal and card 1, CA88 1, text bounds 1, proposal refusals 1, CA89 1, TB5 1, RG159 1,
  // agreement refusals 1, no agent agreement 1, append-only 1, reads 1, prefill 1, rights 1, two agreements at
  // once 1): the agreement recap, 0451
  "db-tests/l4j-recaps.test.ts": 14,
  // L4J-07 (L4J-T6: CA90 warning 1, override and AL78 1, token binding 1, no warning 1, members byte for byte 1,
  // no member route 1, proposal and reads 1, CA88 amount 1, contact 1, CA89 1, T14 1, colleague 1, prefill 1,
  // logs 1): the recap routes and the agent's amount warning
  "db-tests/l4j-recap-amount-routes.test.ts": 14,
  // L4K-01 (L4K-T1: every field classified 1, CA6 1, revision sent 1, revision_pending 1, revision published 1,
  // revision refused 1, cas 940 1, CA7 immediate 1, CA7 refusals 1, paused 1, T14 1, RG94 revalidation 1,
  // RG94 immediate and closed 1, Q12 candidates 1, Q12 nobody 1, closure withdraws 1, snapshot guard and
  // rights 1): the correction of a published campaign, 0452
  "db-tests/l4k-campaign-correction.test.ts": 18,
  // L4K-02 (L4K-T2: RG7 revalidation 1, immediate 1, refusals 1, checks 1, submission 1, agent revalidation 1,
  // agent immediate and refusals 1, Q12 words 1, Q12 code 1, contract regimes 1, T14 1, T15 1, T16 1): the
  // routes of the correction of a published campaign
  "db-tests/l4k-campaign-correction-routes.test.ts": 13,
  "db-tests/l4k-awaiting-routes.test.ts": 11,
  // L4K-06 (L4K-T6: the most recent own served search and its filters 1, never another brand's and NULL 1, no
  // client value 1, no attachment 1, written once 1, never served and the owner's rights 1): RG54, 0453
  "db-tests/l4k-source-search-query.test.ts": 6,
  // L4K fix-1 (C8 the day served to the candidate 1, null without a revision and another creator 1, never to the
  // brand 1, the door's rights 1, unknown id 1): campaignRevisedOn, 0454
  "db-tests/l4k-revised-on.test.ts": 5,
  // L4I-01 (L4I-T1: CA41 labels 1, autre 1, reservation and replay 1, confirmation 1, TB1 CA37 CA82 1,
  // review 1, TB2 CA83 1, card params 1, TB7 1, download line 1, no rights 1, TB3 CA84 cap 1, write
  // conditions 1, notice 1, quota 1, guards 1, the race of the cap 1): the documents of a conversation, 0444
  "db-tests/l4i-documents.test.ts": 17,
  // L4I-03 (L4I-T3: CA36 common pending 1, aparte available 1, T9.5 1, T9.4 1, 413 1, T9.8 cap 1, T9.8
  // quota 1, replay 1, autre 1, CA38 download line 1, T14 one 404 1, block and failed write 1, T15 1, T9.2
  // 1): a member deposits and downloads the documents of its channels
  "db-tests/l4i-document-routes.test.ts": 14,
  "db-tests/l4i-agent-document-routes.test.ts": 9,
  // L4G-05 (L4G-R1: list, frame, logged read, reasons, 404, send, 409, 429, logs): the agent's routes
  "db-tests/agent-conversation-routes.test.ts": 12,
  "db-tests/conversation-supervision-routes.test.ts": 12,
  "db-tests/ops-schema.test.ts": 12,
  "db-tests/profiles-brand-logo-route.test.ts": 20,
  "db-tests/profiles-brand-decision.test.ts": 64,
  "db-tests/profiles-brand-logo.test.ts": 88,
  "db-tests/profiles-brand-review.test.ts": 154,
  "db-tests/profiles-brand-route.test.ts": 31,
  "db-tests/profiles-brand-submission.test.ts": 65,
  "db-tests/profiles-brand.test.ts": 179,
  "db-tests/profiles-creator-bands.test.ts": 61,
  // L4D-02: the guarded couple of the reveal and its mutation (2)
  "db-tests/profiles-creator-identity.test.ts": 93,
  "db-tests/profiles-creator-networks.test.ts": 25,
  // SAH-03 (SAH-T1): +4, the layer A scores of his own storefront, 0465
  "db-tests/profiles-creator-preview-route.test.ts": 15,
  "db-tests/profiles-creator-privacy.test.ts": 13,
  "db-tests/profiles-creator-route.test.ts": 28,
  // RUH-11 (RUH-S11): +4, the requests sent with the profile through the route, their refusals, T14
  "db-tests/profiles-creator-submission-route.test.ts": 24,
  "db-tests/profiles-portfolio.test.ts": 18,
  "db-tests/profiles-portfolio-privacy.test.ts": 11,
  "db-tests/profiles-portfolio-route.test.ts": 22,
  "db-tests/profiles-creator-submission.test.ts": 16,
  "db-tests/profiles-creator-decisions.test.ts": 24,
  "db-tests/profiles-creator-public.test.ts": 54,
  "db-tests/reference-labels.test.ts": 37,
  "db-tests/reference-taxonomies.test.ts": 180,
  // R2B fix-1 (R2B-T7): --reupload-images against the real triggers, its seed bounds
  "db-tests/seed-reupload-images.test.ts": 4,
  // Seed --fill-missing-images: the accounts not seeded, only a missing object, idempotence, dry run
  "db-tests/seed-fill-missing-images.test.ts": 4,
  // RUD-01 (RUD-T01 to T03): the overview and attention of the queues, me, the public names, AL21
  "db-tests/rud-queue-overview-route.test.ts": 10,
  // RUD-02 (RUD-T04, T05): the entries and campaigns of an account record, actor name, sector, badge author
  "db-tests/rud-account-record-route.test.ts": 10,
  // RUD-03 (RUD-T06, RUD-T03): the creator's identity in the record, the visual at the gesture, door 0335
  "db-tests/rud-creator-record-route.test.ts": 11,
  // RUD-04 (RUD-T07, RUD-T04): the cover, headline and topics of a card, the linkable campaigns, the team
  "db-tests/rud-identified-search-reads.test.ts": 8,
  // RUD-05 (RUD-T08, RUD-T14): missingCount, the cycle and reviews of the brand, the entry lock, the brand logo
  "db-tests/rud-campaign-reads.test.ts": 13,
  // RUD-06 (RUD-T06.2 to T06.5, 0336): the last addition and the thumbnails of a list, S-5, T9
  "db-tests/rud-shortlist-summaries.test.ts": 6,
  // RUD-07 (RUD-T07.1 to T07.6, 0337): the door of the brand page, its refusals, its bucket, its constraints;
  // RUI-05 (RUDT-6): the order of two campaigns of the same deadline
  "db-tests/rud-brand-page-door.test.ts": 12,
  // RUD-07 (RUD-T11, T12, T14, T07.7 to T07.9): the brand page, the compared facts, the previews of the backoffice
  "db-tests/rud-brand-page-route.test.ts": 12,
  // RUD-08 (RUD-T08.1 to T08.7, T08.9, T08.10, 0338): the joined shortlist, queue 9, the failures by line
  "db-tests/rud-joined-selection-route.test.ts": 12,
  // RUH-11 (RUH-T8, 0344): the profile and its verifications sent at once, all or nothing, the way out of
  // an ownership, no examination nor publication before it
  "db-tests/ruh-grouped-submission.test.ts": 13,
  // L3F-06 (L3F-T6): CA45, CA46 and the openings in AL21, 0326
  "db-tests/search-abuse-alerts.test.ts": 12,
  // L3G-02 (L3G-T2): the caps held by an advisory lock, under two committed connections
  // RUD-08 (RUD-T08.9): +1, the last request of the day with a shortlist joined
  "db-tests/search-caps-concurrency.test.ts": 6,
  "db-tests/search-journal-settings.test.ts": 16,
  // L3G-08 (L3G-T8): the two writers of the settings under a peer's 2V, D38 Q2 (a peer only)
  "db-tests/search-settings-dual-control.test.ts": 9,
  // L3G-08b (L3G-T9): the reader of the settings of the admins, (key, value), 0333
  "db-tests/search-settings-reader.test.ts": 7,
  // L3F-08 (L3F-T8): the brand's shortlists and its request for a selection, routes over 0324, 0325
  "db-tests/search-shortlists-route.test.ts": 23,
  "db-tests/search-shortlists.test.ts": 19,
  // L3G-07 (L3G-T7): the daily counters, AL65 and AL22, the readers of the admins
  "db-tests/search-supply-counters.test.ts": 16,
  // RUD-08 (RUD-T08.8): +2, the export and the erasure of the frozen creators
  "db-tests/search-selection-requests.test.ts": 16,
  "db-tests/selection-request-route.test.ts": 10,
  "db-tests/search-volume-alert.test.ts": 13,
  // SAA-02: 0413 + 0414 social core schema, vault, queue, snapshots, E-7/E-9 and RLS
  // SAB-01: +8, 0415 13 SECURITY DEFINER OAuth/worker doors and 7 audit event types
  // SAC-06: +6 official provenance cases (0423, SAC-T5)
  // SAC fix-3: +3, the identifier change and the audience restore keep the official badges out
  // SAC fix-4: +2, AL68 strict at exactly 30 percent and on a second exit (SACT-2)
  // SAD-03: +4, 0457 the public audience follows the sharing consents (SAD-T2)
  // SAD-04: +2, 0458 the erasure's rights on social, gated on a deleted account (SAD-T3)
  "db-tests/social-schema.test.ts": 57, // SAG-03: +8, 0460 scores, priors, queue, doors, triggers
  // SAG-04 (SAG-T3): 0461 layer A, the opened profile alone carries the scores, SAFS-2, CHECKs, I-4
  // SAG fix-1 (SAGS-1): +2, 0463 the cohorts exclude suspended accounts, storefronts and connections
  "db-tests/social-backoffice-doors.test.ts": 13, // SAI-03: new, SAI-T1 doors, SA1-JOURNAL, opener; SAI fix-3: +1, SAI-T1-13 rate per agent (SAIS-1)
  "db-tests/backoffice-social.test.ts": 21, // SAI-09: +10, SAI-T4 aal2, member roles, register and journal failure, AL66-AL72 end to end; SAI fix-3: +1, SAI-T4.20 429 per agent; SAI fix-4: +1, SAI-T4.21 no automatic sanction
  "db-tests/social-scoring.test.ts": 36,
  // SAB-08 (SAB-T7): CA-SA01..CA-SA05, CSRF/replay/AL71/refresh/stale/purge, T14, C-1/C-2
  // SAD-05: +1, the sharing consent routes on the doors of 0456
  "db-tests/social-oauth-and-sync.test.ts": 20,
  // SAC-08 (SAC-T7): real YouTube connector, OAuth to purge, D61, D115, AL66, AL68, SABT-1, C-2
  "db-tests/social-youtube-connector.test.ts": 21,
  // SAD-07 (SAD-T6): consent opt-in, instant revocation, zero leak, export and erasure
  // SAD fix-1: +1, the withdrawal and the sync behind the lock of the line (SADS-3, 0459)
  "db-tests/social-consents-and-privacy.test.ts": 19,
  // L3G-06 (L3G-T6): queue 9, the claim, the closure with a reason, AL23, RG36, D45
  // L4E-02 (L4E-T5): the closure by a proposal batch of the caller, A4
  "db-tests/team-selection-queue.test.ts": 18,
  // L3G-10 (L3G-T10): the routes of queue 9, T14, TM12.5, AL23, D45; the settings read, the 2V of a key and of a facet, AL65
  "db-tests/team-selection-queue-route.test.ts": 13,
  "db-tests/introduction-queue-route.test.ts": 15,
  // L4C-03 (L4C-R1, L4C-R2, TM3.6, RG109.4, RG35, T16): approve, reject, reassign, candidates, reasons
  // L4C-fix-7 (L4CS-1): +1, a colleague neither owner nor masked gets the 404 on both routes, 0424
  "db-tests/introduction-queue-decision-route.test.ts": 11,
  // L4E-03 (L4E-R1, CA30 to CA33, T1, T16): proposal panel and batch routes, causes, cap, reasons
  "db-tests/proposal-routes.test.ts": 17,
  "db-tests/search-settings-route.test.ts": 9,
  // L3G-11 (L3G-T11): T1 +4, the identified view, queue 9 and the settings in the sweeps (inventory, members, no session, counter-test)
  // RUD-06 (RUD-T06.1): T1 +1, the summaries of a list, their thumbnails and the relay of their bytes
  // RUD-07 (RUD-T11): T1 +1, the brand page, the compared facts and the brand's own preview
  // L4D-02: T1.3 and the "after" of T1.6 at the door of the revealed party (2)
  // L4I-03: +1, the document routes of a member join the sweeps
  "db-tests/t1-anonymisation.test.ts": 54,
  "db-tests/t13-ops-recording.test.ts": 10,
  "db-tests/t14-backoffice-accounts-route.test.ts": 27,
  "db-tests/t14-backoffice-actions-route.test.ts": 37,
  "db-tests/t14-backoffice-invitations-route.test.ts": 15,
  "db-tests/t14-backoffice-ops-route.test.ts": 10,
  "db-tests/t14-backoffice-queue-route.test.ts": 55,
  // RUD fix-1 (RUDT-2, RUD-T06): +1, the label of the next visual of queue 3
  "db-tests/t14-creator-queue-route.test.ts": 29,
  "db-tests/t14-backoffice-route-inventory.test.ts": 6,
  "db-tests/t14-campaign-feed-route.test.ts": 7,
  "db-tests/t14-campaign-review-route.test.ts": 10,
  "db-tests/t14-campaigns-route.test.ts": 13,
  "db-tests/t14-creator-profile-route.test.ts": 4,
  "db-tests/t14-creator-search-route.test.ts": 4,
  "db-tests/t14-verification-badges-route.test.ts": 10,
  "db-tests/t14-verification-opening-route.test.ts": 12,
  // RUD fix-1 (RUDT-2, RUD-T06): +2, the label of the next entry of queues 5 and 6
  // RUH fix-5 (RUHT-5, RUH-T8.5b): +1, the routes of queue 4 and an audience awaiting its ownership
  "db-tests/t14-verification-queue-route.test.ts": 40,
  "db-tests/t15-campaign-feed-rate.test.ts": 5,
  "db-tests/t15-creator-profile-rate.test.ts": 4,
  "db-tests/t15-creator-search-rate.test.ts": 6,
  "db-tests/t16-commission.test.ts": 37,
  "db-tests/t2-rls-matrix.test.ts": 29,
  "db-tests/t3-audit-chain.test.ts": 46,
  "db-tests/t3-elevated-audit.test.ts": 42, // SAG-03: +1, E-8 on the worker
  "db-tests/t4-roles.test.ts": 37,
  "db-tests/t8-account-actions.test.ts": 21,
  "db-tests/t8-auth-settings.test.ts": 26,
  "db-tests/t8-backoffice-screen-reads.test.ts": 7,
  "db-tests/t8-backoffice-sign-in.test.ts": 18,
  "db-tests/t8-data-requests-and-reports.test.ts": 15,
  "db-tests/t8-demo-accounts.test.ts": 4,
  "db-tests/t8-dual-control-service.test.ts": 5,
  "db-tests/t8-dual-control.test.ts": 54,
  "db-tests/t8-gotrue-findings.test.ts": 26,
  "db-tests/t8-internal-bootstrap.test.ts": 3,
  "db-tests/t8-invitations.test.ts": 27,
  "db-tests/t8-mfa-throttle-journal.test.ts": 30,
  "db-tests/t8-new-browser-signal.test.ts": 8,
  // SAD-04: +4, 0458 the social data in the export and the erasure (SAD-T3)
  // SAD fix-1: +1, the official badge findings erased with the account (SADS-1, 0459)
  "db-tests/t8-privacy-execution.test.ts": 133,
  "db-tests/t8-reauth-email-change.test.ts": 33,
  "db-tests/t8-request-code.test.ts": 12,
  "db-tests/t8-session-writes.test.ts": 43,
  "db-tests/t8-verify-code.test.ts": 19,
  "db-tests/t9-evidence-unreachable.test.ts": 19,
  "db-tests/tm1-apollo-connector.test.ts": 30,
  "db-tests/tm1-apollo-settings-parity.test.ts": 49,
  "db-tests/tm1-brevo-connector.test.ts": 65,
  "db-tests/tm1-brevo-ids-from-environment.test.ts": 14,
  "db-tests/tm1-brevo-inbound.test.ts": 35,
  "db-tests/tm1-brevo-inbound-worker.test.ts": 15,
  "db-tests/tm1-brevo-webhook-route.test.ts": 5,
  "db-tests/tm1-configuration-failures.test.ts": 14,
  "db-tests/tm1-data-requests-route.test.ts": 11,
  "db-tests/tm1-email-change-route.test.ts": 22,
  "db-tests/tm1-member-account-route.test.ts": 19,
  "db-tests/tm1-member-consent.test.ts": 9,
  "db-tests/tm1-outbox-claim.test.ts": 74,
  "db-tests/tm1-periodic-runs.test.ts": 33,
  "db-tests/tm1-periodic-tasks.test.ts": 18,
  "db-tests/tm1-privacy-execution.test.ts": 6,
  "db-tests/tm1-storage-purge.test.ts": 10,
  "db-tests/tm1-sync-settings-guard-journal.test.ts": 41,
  "db-tests/tm1-worker-loop.test.ts": 6,
  "db-tests/tm10-signup-provisioning.test.ts": 48,
  "db-tests/tm10-signup-route.test.ts": 19,
  "db-tests/tm10-terms-in-force.test.ts": 41,
  "db-tests/tm10-terms-publication.test.ts": 2,
  "db-tests/tm10-terms-route.test.ts": 7,
  // SAA-05: +2 Drizzle parity checks across the 11 tables of schema social (0413, 0414)
  "db-tests/tm11-drizzle-parity.test.ts": 8,
  // L3G-11 (L3G-T11): TM12.5 in base and on the routes, TM12.3, T14 around the identified view
  "db-tests/tm12-identified-view.test.ts": 5,
  "db-tests/tm3-backoffice-catalogue.test.ts": 44, // SAI-03: +7, AL66-AL72
  "db-tests/tm9-monitoring-loop.test.ts": 5,
  "db-tests/tm9-ops-health-reads.test.ts": 14,
  "db-tests/tm9-ops-monitoring.test.ts": 66,
  "db-tests/verification-agent-opening.test.ts": 6,
  "db-tests/verification-bands.test.ts": 12,
  "db-tests/verification-brand-route.test.ts": 24,
  "db-tests/verification-core.test.ts": 28,
  "db-tests/verification-decisions.test.ts": 20,
  "db-tests/verification-disputes.test.ts": 11,
  "db-tests/verification-domain-parity.test.ts": 17,
  "db-tests/verification-evidence-route.test.ts": 20,
  "db-tests/verification-evidence.test.ts": 14,
  "db-tests/verification-identifier-changes.test.ts": 6,
  "db-tests/verification-lifecycle.test.ts": 10,
  "db-tests/verification-privacy.test.ts": 15,
  "db-tests/verification-registry-sources.test.ts": 5,
  "db-tests/verification-requests.test.ts": 14,
  "db-tests/verification-revocation.test.ts": 7,
  "db-tests/verification-route.test.ts": 25,
};
