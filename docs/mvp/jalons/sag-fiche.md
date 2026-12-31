# Jalon SAG — Persistance des scores, cohortes, priors YouTube, anomalies, worker E-8, Couche A et AL69 (`SA-3`)
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAG) · `docs/social-apis/08-lots-jalons-commits.md` l. 128–137 · 2026-12-31 · Branche : `main`, base locale (`EC-SAG-0`, comme SAD et SAF) · Statut : à valider · Annexe : `sag/annexe.md`

## Objectif et périmètre
Brancher le moteur pur de SAF (`@influx/domain/scoring`) sur la base et l'exposer, sans écran :
- arbitrage fondateur `SAFS-2` (ligne 01), puis modèle écrit (`sag/modele.md`, ligne 02) ;
- migrations `0460` à `0462` (**I-4**, dernier `main` : `0459`) : quatre tables `social.*` (`score_snapshots`, `benchmark_priors`, `benchmark_cohorts`, `anomaly_signals`), file de recalcul, priors YouTube v1, portes `E-8` ; projection Couche A ; export et effacement RGPD ;
- worker `E-8` (`social.compute_scores`) et tâche hebdomadaire `benchmark_refresh` ;
- `GET /v1/me/social/scores`, scores dans le profil anonyme ouvert (`search.open_creator_profile`), fait `AL69` ;
- suite base `db-tests/social-scoring.test.ts`.

**Ne change pas :** aucun écran ni parcours Playwright (`SAH`, +0 s) ; carte `PhotoCard`, `profiles.creator_layer_a()` (la carte), liste, facettes et tri de recherche intacts (`D101`, `D122`, `RG-SC05`, `D11`) ; aucune entrée `backoffice.alert_definitions` ni porte de classement d'anomalie (`SAI`) ; aucune pondération de `weights.ts` (`D120`, `D121`) ; aucune variable d'environnement, aucune dépendance ; migrations `0413` à `0459` immuables ; `D48`, `D78` intacts.

## Invariants
1. **Calcul en domaine seul (`RG-SC01`, `RG-SC06`)** : tout score vient de `@influx/domain/scoring` ; le SQL stocke et projette, ne calcule aucun score et ne recopie aucune constante de `weights.ts` (seuil `AL69`, `N_min`, `Trust ≥ 50` compris).
2. **Schéma `social` (`D118`, `03` P1–P7)** : `ENABLE` + `FORCE ROW LEVEL SECURITY`, `REVOKE ALL FROM public`, zéro droit `influx_advertiser`, zéro `BYPASSRLS` ; écritures par portes `SECURITY DEFINER` (`search_path=''`, aucun SQL dynamique, `GRANT EXECUTE` ciblé) ; `expected-rights.ts` et le schéma Drizzle à jour à chaque migration.
3. **`E-8`** : `social.compute_scores` ajouté à `ELEVATED_OPERATIONS`, pool `worker`, une ligne d'audit par recalcul écrit.
4. **Historique (`RG-SC02`)** : chaque ligne porte `formula_version` ; une seule ligne `is_current` par compte, ligne réseau et `score_type` ; l'historique n'est jamais réécrit.
5. **Déclencheurs (`RG-SC03`)** : fin de synchronisation (`initial`, `periodic`, `on_demand`), décision de badge, déconnexion et classement `reviewed_benign` enfilent un recalcul idempotent ; aucun recalcul synchrone dans une route.
6. **Couche A (`D114`, `D117`, `D122`, `RG-SC04`)** : le profil anonyme ouvert seul porte note `/100` (ou `null`), statut, confiance et 2 à 4 codes fermés ; jamais abonnés, vues, taux, identifiant ni date à la milliseconde ; réponse construite par un mapping explicite puis `layerAScoreSchema.parse` (`SAFS-5`).
7. **`SAFS-2`** : un signal d'anomalie agit sur la Couche A et la Couche I comme la ligne 01 l'a tranché, mot pour mot.
8. **Anomalies internes** : `social.anomaly_signals` jamais lue par une marque ni par le créateur, absente de l'export ; `benignKeys`, `excluded` et `checks.declared` ne s'écrivent que par une porte privilégiée journalisée (`SAFS-6`).
9. **`AL69` (`02` §4.5)** : déduction `T6` ≥ seuil de `weights.ts` → un fait journalisé par signal, idempotent ; jamais de sanction (statut, visibilité, recherche inchangés), vocabulaire neutre (`D34`).
10. **Cohortes (`05` §3.3)** : `benchmark_refresh` hebdomadaire, comptes actifs non suspendus de `Trust ≥ 50` seuls ; priors versionnés, ancres croissantes garanties par `CHECK` ; un prior malformé n'arrête que son compte (`SAFS-9`).
11. **Jamais 0 inventé (`D120`)** : `unverified` et `insufficient_data` → `null` ; une colonne absente en base devient une donnée manquante, jamais `0` ; contenus dédoublonnés par identifiant (`SAFT-3`).
12. **RGPD (`D72`)** : export = scores de la personne (valeur, statut, confiance, codes, dates) ; effacement = scores et signaux supprimés, file vidée, projection Couche A retirée.
13. **Base locale (`D76`)** : `test:db` local depuis le dossier principal ; toute la suite base à chaque migration ; jamais de remise à zéro depuis une copie.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sag <n>`).
- **01 (fondateur)** : `saf/annexe.md` § Revue (`SAFS-2`) ; `D117`, `D34`.
- **02 (arbitrage)** : `02` social l. 218–253, 307–320 ; `05` social l. 47–58, 82–108, 158–218 ; `saf/modele.md` ; `scoring/types.ts:114-212` ; `0423` l. 631–740 ; `0351` l. 47–220.
- **03, 04, 07 (migrations)** : `sag/modele.md` ; `0414`, `0415`/`0417` (portes worker), `0423`, `0456` (patron de table et porte), `0216`/`0218` (tables A), `0351`, `0458`/`0459` (export, effacement) ; `expected-rights.ts` ; `db/schema/social.ts` ; `contracts/src/elevated-operations.ts`.
- **05, 06, 09 (worker)** : `sag/modele.md` ; `domains/social/{sync-worker,retention-worker}.ts`, `worker/repository.ts` ; `worker.ts` l. 520–575 ; `scoring/*`.
- **08 (routes)** : `domains/social/routes.ts` ; `domains/search/creator-search-profile/` ; `contracts/src/{scoring,creator-search-profile}.ts`.
- **10 (preuves)** : `05` social l. 188–218 ; `db-tests/{social-schema,social-youtube-connector,social-consents-and-privacy}.test.ts` ; `shards.ts`, `case-floors.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | — *(décision fondateur)* | `SAFS-2` : effet d'un signal `T6` ouvert, non revu, sur la note et les codes servis aux marques. |
| 02 | — *(arbitrage `architecte`)* | `sag/modele.md` : tables, file de recalcul, portes `E-8`, colonnes A, source des priors v1, `AL69`, RGPD, routes, écarts `EC-SAG-*`. |
| 03 | `feat(db): add score_snapshots, benchmark_priors, cohorts and anomaly_signals tables` | Migration `0460` : quatre tables, file, priors YouTube v1 (`long_video`, `short_video` × 5 tranches), portes et déclencheurs `E-8`, `ELEVATED_OPERATIONS`, droits (**I-4**). |
| 04 | `feat(db): project current Trust and Performance scores to Layer A storefront` | Migration `0461` : colonnes dérivées bornées sur `creator_public_networks` et `creator_public_profiles`, servies par `search.open_creator_profile` seul (**I-4**). |
| 05 | `feat(api): implement worker E-8 score computation` | `score-worker.ts` : file drainée, entrées lues et dédoublonnées, calcul du domaine, persistance et projection, branché dans `worker.ts`. |
| 06 | `feat(api): add weekly benchmark cohort refresh filtered on Trust Score` | `benchmark_refresh` hebdomadaire dans `E-8` : cohortes empiriques des comptes `Trust ≥ 50`, `N_min` lu du domaine. |
| 07 | `feat(db): extend GDPR export and erasure to scores and anomaly signals` | Migration `0462` : `privacy.export_document` et `privacy.execute_request` étendus aux scores (**I-4**). |
| 08 | `feat(api): expose creator score breakdown and brand Layer A score view` | `GET /v1/me/social/scores` (vue créateur) et scores du profil anonyme ouvert, mapping explicite et `parse` strict. |
| 09 | `feat(api): add anomaly alert AL69 emission without automatic sanction` | Fait `AL69` journalisé dès la déduction `T6` du seuil, idempotent, sans sanction. |
| 10 | `test(api): add DB integration tests for score persistence, cohorts and Layer A isolation` | `social-scoring.test.ts` : `CA-SC01`–`03`, déclencheurs, T1/TM11 anti-fuite, T2, RGPD, `AL69`. |
