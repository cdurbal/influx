# Exécution du jalon SAD
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | arbitrage | opus | xhigh | architecte | fait | Clé = ligne ; API servie si partagée et includes_official_api ; manuel après SA-2 = false ; seul droit marque nouveau : EXECUTE read_revealed_audience |
| 02 | 02.md | commit | opus | high | expert-database | fait | 0456 : consentements opt-in false, journal append-only, audit sans valeur, reprise D116 rejouable, zéro droit annonceur |
| 03 | 03.md | commit | opus | xhigh | expert-database | fait | 0457 I-4: projection filtree par consentement, regle et chiffres officiels a influx_audience_definer, T9.6-O vert, aucun droit annonceur nouveau |
| 04 | 04.md | commit | opus | xhigh | expert-database | fait | Couche I door for the revealed brand only; erasure enqueues revocation_cleanup (no network call); export and erasure unchanged outside the social delta |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | GET/PATCH sharing-consents sur les portes 0456, sans regle de consentement en TS; apercu after limite aux dimensions servies |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | official_api et _stale dans les seuls schemas Couche A et projection; saisie, backoffice, Couche I inchanges; date exigee; TM11 +3 |
| 07 | 07.md | commit | sonnet | high | testeur | fait | Opt-in strict and revocation same transaction: nothing of a withdrawn or unshared demographic in Layer A or I; export without token, erasure purges (SAD-T6, 18) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite + expert-conformite-rgpd | fait | 0 bloquant, 2 jalon (SADS-1/SADR-1 en fix-1, SADT-1 en fix-2) ; SADS-2, SADS-3 joints à fix-1 ; détail : annexe § Revue |
| fix-1 | fix-1.md | fix | opus | high | expert-database | fait | 0459: erasure empties every official badge's findings (manual kept); no derivation for a deleted account; line audience locked before read |
| fix-2 | fix-2.md | fix | sonnet | high | testeur | fait | SADT-1: seed shares each typed audience dimension (migration_d116, includes_official_api=false), none for an empty one |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | SAD closed: check/e2e green, review 0 blocking 0 jalon, reserves in 21 s8 |
