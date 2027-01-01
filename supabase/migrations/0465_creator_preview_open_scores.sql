-- =============================================================================
-- 0465_creator_preview_open_scores
-- -----------------------------------------------------------------------------
-- SAH 03 (jalons/sah/donnees.md §1; D114, D117, D122; SAFS-2; RG104): the preview of the creator
-- (GET /v1/me/creator-profile/preview) serves the layer A scores of his own storefront, read by THE
-- read of the opened profile, profiles.creator_open_scores(uuid) (0461 §3), executed by the creator
-- himself. No second read, no SQL in the code, no SECURITY DEFINER surface.
-- Signalled I-4 (one GRANT; security-reviewed: marker at the grouped review of SAH).
--
-- influx_creator already reads the 15 score columns of his public lines and the 9 composite columns of
-- his storefront through his table SELECT of 0216 and 0218 and the policies *_member_select_own (0461
-- RIGHTS). profiles.creator_open_scores() is SECURITY INVOKER: run by the creator, the rights and
-- policies of the caller bound it to his own account; another identifier answers
-- {networks: [], composite: null}. Precedents: profiles.creator_layer_a(uuid) and
-- profiles.creator_line_audiences(uuid), SECURITY INVOKER, executed by the creator and the door.
--
-- I-4 rights summary: + influx_creator | function | profiles.creator_open_scores(uuid) | EXECUTE.
-- Nothing else granted nor revoked; influx_advertiser still holds nothing on the function (the door
-- alone serves the scores of an opened profile, P5, D45).
--
-- ROLLBACK: revoke execute on function profiles.creator_open_scores(uuid) from influx_creator; restore
-- the comment of 0461 §3.
-- =============================================================================

grant execute on function profiles.creator_open_scores(uuid) to influx_creator;

comment on function profiles.creator_open_scores(uuid) is
  'SAG 04 (0461; sag/modele.md §4; D114, D117, D122): the layer A scores of the storefront of '
  'p_account_id, in the shape of layerAScoreSchema: {networks: [{network, trust, performance}], '
  'composite}. One entry per network (the primary listed line, else the connected one, else the oldest, '
  'EC-SAG-04-3), served when its line holds both scores; the composite beside at least one network only '
  '(EC-SAG-04-4), else null; {networks: [], composite: null} without anything the caller may read. '
  'Scores, statuses, confidences, periods and closed codes only, never a figure nor a key. SECURITY '
  'INVOKER (the rights and policies of the caller decide what it reads), STABLE, empty search_path, '
  'owned by the migration role; EXECUTE for influx_creator_search_definer (the opened profile) and, '
  'from 0465 (SAH 03, sah/donnees.md §1), influx_creator (the preview of his own storefront, bounded '
  'to his account by his policies).';
