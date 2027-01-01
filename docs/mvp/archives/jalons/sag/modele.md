# SAG — persistance et exposition des scores (ligne 02, `architecte`)

Sources : `02s`, `05s` = `docs/social-apis/02`, `05` ; `W` = `scoring/weights.ts` ; `C` = `contracts/src/scoring.ts` ;
`L01` = ligne 01 (`SAFS-2`, option A) ; `ann` = `sag/annexe.md`. Aucune constante de `W` en SQL : le worker la passe.

## 1. Tables (`0460`, `social`, RLS `FORCE`, motif `0456`, `02s` l. 218-253)

- **`score_snapshots`** : `account_id`, `social_account_id` nul pour le composite (FK composite vers `creator_social_accounts`, cascade), `network_code` (nul ssi composite), `score_type` ∈ `trust` (servi), `trust_provisional` (`L01`), `performance`, `performance_global` ; `formula_version` `^(trust|perf)-v\d+\.\d+$` ; valeur `0..100`, nulle ⇔ `unverified` ou `insufficient_data` (`C`) ; `trust*` jamais `insufficient_data` (`C`) ; confiance ; période ordonnée ; `as_of date` (`SAFS-8`) ; `computed_at` ; `sub_scores` (`t1..t6`, `integrityCold`, aucun signal) ; `format_breakdown` ; `explanation_codes` (bornes : `W`) ; `advice_codes` (`trust_provisional`) ; `disparity` (composite) ; `is_current` sous deux index uniques partiels. Aucune `UPDATE` sauf `is_current` vrai → faux : historique gardé (`SAG-T2`).
- **`anomaly_signals`** : ligne (FK cascade), `signal_code` ∈ les 4 `ANOM_*` de `anomalies.ts`, `signal_key` du domaine (`CODE:jour`) unique par ligne, fenêtre, `deduction ≥ 0`, `requires_review` (remplace `severity` : le domaine n'a pas de gravité), `status` ∈ `open`, `reviewed_benign`, `reviewed_actioned`, `detected_at`, `last_detected_at`, `reviewed_by_account_id`, `reviewed_at` (nul ⇔ `open`). Pas de `metric_context` (donnée API, `D123`). Statut écrit par la porte `SAI` (`SAFS-6`) ; SAG teste en propriétaire (`ann`).
- **`benchmark_priors`** : clé `(network, format, tier, metric, signature, prior_version)`, 6 ancres finies, positives, non décroissantes (`CHECK`, comme `assertAnchors`), `source not null` ; malformé : capture par compte (`SAFS-9`).
- **`benchmark_cohort_samples`** : une valeur par ligne × format × métrique × signature, tranche, sujet ; jamais lue avec son identifiant ; remplacée à chaque rafraîchissement (≤ 7 j, `D123`), effacée à la déconnexion (§3).
- **`score_jobs`** (file par ligne réseau) : PK ligne, `reasons[]`, `generation`, `available_at`, `attempts`, `locked_by/at`, `last_error_code`. *Upsert* idempotent (génération + 1) ; soldée seulement si la génération est inchangée.
- **Droits** : créateur, ses `score_snapshots` ; agent et admin en `has_aal2()`, `score_snapshots` et `anomaly_signals`, jamais leur compte ; `influx_advertiser` rien (`D118`) ; le reste au définisseur.

## 2. Exécution de `E-8`

- Boucle du worker **toujours démarrée**, hors condition `tokenEncryptionKeys` (`worker.ts` l. 500-576) : un badge manuel seul a un Trust (`ann`), aucun jeton lu (`D119`) ; `SKIP LOCKED`, verrous périmés repris (`0417`).
- Domaine seul, mapping explicite (absent → `null`, `SAFS-5`), contenus dédoublonnés (`SAFT-3`), réseaux hors `SCORING_NETWORKS` ignorés.
- **Deux passages Trust (`L01`)** : P, `benignKeys` = `reviewed_benign` → `trust_provisional` (créateur, backoffice) ; A, toutes les clés sauf `reviewed_actioned` → `trust` (Couches A, I).
- **`benchmark_refresh`** hebdomadaire (`05s` l. 108) : ajouté à `PERIODIC_TASKS` et `ops.periodic_task`, semaine ISO dans `periodKeyOf` ; run sous `E-4`, travail sous `E-8` ; échantillons par une fonction pure (ligne 06), comptes `trust_provisional ≥ 50` (`05s` l. 108, `cohorts.minTrustScore` ajoutée à `W`, `EC-SAG-02-2`), `N_min` de `W`.

## 3. Portes `E-8` et déclencheurs (`0460`)

`influx_social_definer`, `EXECUTE` à `influx_worker`, garde `session_user` (`0423` l. 631-740) ; motif `social.compute_scores` ajouté à P et U (17 → 18, `SAG-T8`, `D118`).

- `claim_score_jobs` ; `read_scoring_inputs` : connexion, badges et `observed_*`, contenus ≤ 30 j, contrôles déclaré/observé, alertes d'identifiant, signaux, tranche, sujet (absent : cohorte exacte sautée), lignes sœurs ; `read_benchmarks(réseau, N_min)` : priors actifs, groupes `n ≥ N_min` sans identifiant.
- `persist_scores(ligne, génération, charge)`, **une transaction** : `is_current`, composite, signaux (statut gardé), `AL69`, projection A (§4), file soldée, audit sans valeur (`D60`). `fail_score_job`, `replace_cohort_samples`, `enqueue_all_score_jobs`.
- Déclencheurs (`RG-SC03`) : `sync_jobs` `succeeded`/`partial` ; `verification.badges` ; statut de `social.connections` (déconnexion : échantillons effacés, < 24 h) ; `anomaly_signals` vers `reviewed_*` (`actioned` : `L01`) ; `INSERT` dans `creator_public_networks` ; reprise en `0460`.

## 4. Couche A (`0461`, `D117`, `D122`, `D101`, `L01`, `EC-SAG-1`)

- `creator_public_networks` + `trust_*`, `performance_*` (valeur, statut, confiance, codes, version, période), `scores_as_of` ; `creator_public_profiles` + `composite_*` (tout nul ou tout renseigné). Aucun chiffre brut (`D114`). Conservées par `refresh_creator_public_network` (`0457` l. 524-640).
- Projeté : `trust` (passage A) et `performance` ; un signal ouvert ne change ni note ni codes (`L01`).
- Écriture : `profiles.apply_line_scores`, `apply_account_composite` (`influx_identity_definer`). Lecture : `profiles.creator_open_scores`, appelée par `search.open_creator_profile` seul (clé `scores`) ; carte, liste, `creator_layer_a()` intactes.
- Une entrée par réseau (`C`) : ligne primaire, sinon connectée, sinon la plus ancienne (`EC-SAG-02-1`).

## 5. Priors v1 YouTube (option A, fondateur, 2026-12-31)

Faute de source publique (`saf/annexe.md` l. 33), les courbes de SAF calibrées sur `05s` §4 (`saf/modele.md` §8, `domain/fixtures/scoring-corpus`). `prior_version` `yt-v1-05s4`, **provisoire** ; `source` `05s §4 (SAF corpus)` ; `is_active` unique par clé hors version. 12 lignes (`SAG-T1`) ; signature `exposure` pour `views`, `activation`, `comments` pour `comment_ratio`.

| Cellule | `views` | `activation` | `engagement` | `comment_ratio` |
|---|---|---|---|---|
| `long_video` `micro` (P1) | `5000,7000,9000,11800,14200,16000` | `.15,.25,.4,.55,.7,.8` | `.02,.03,.035,.042,.057,.07` (`likes+comments+shares`) | `.0008,.0015,.0025,.0037,.0052,.007` |
| `long_video` `macro` (P2) | `15000,28000,60000,120000,250000,400000` | `.01,.02,.03,.052,.09,.12` | `.008,.0125,.0225,.035,.05,.06` (`likes+comments+shares`) | `.0003,.0006,.0016,.003,.005,.006` |
| `short_video` `nano` (P3) | `2000,4000,6500,9500,14000,18000` | `.2,.4,.8,1.3,2,2.6` | `.015,.022,.032,.042,.055,.065` (`likes+comments`) | `.0004,.0008,.0015,.0023,.0035,.0045` |

- Autre cellule ou signature : aucune courbe voisine ; sans groupe `n ≥ N_min`, `insufficient_data`, `null` (`saf/modele.md` §3-4, `D120`).
- `EC-SAG-02-4` : P2 (650 k) est `macro` (`0201` l. 480), `mega` au corpus SAF (« Méga », `05s` §4) : `macro` semée, `mega` sans prior.
- Révision : nouvelle version activée, l'ancienne gardée (`RG-SC02`).

## 6. `AL69` (`02s` l. 300-320)

Signal du passage P avec `requiresReview` (seuil `trust.t6.reviewFlagMinPoints`, `W`) : `audit.append('social.integrity_review_requested', …, 'AL69')` (motif `AL70`, `0417`), à la première insertion seulement (conflit : aucun fait). Classe `excluded_security` (`0302`). Statut, visibilité, recherche intacts (`SAG-T5`).

## 7. RGPD (`0462`)

Export (`0458`) : `score_snapshots`, sans signaux, échantillons ni file (`ann`). Effacement : `social.erase_account_scores` (`EXECUTE` à `influx_privacy_definer`, qui ne lit jamais les anomalies, `02s`) vide tout, colonnes A comprises. Durée de l'historique : RGPD, Lot 6 (`EC-SAG-02-3`).

## 8. Routes et objets

`GET /v1/me/social/scores` : session créateur, RLS, `trust_provisional` et performances, `creatorScoreViewSchema.parse`. Profil ouvert : mapping explicite, `layerAScoreSchema.parse` (`SAFS-5`). Couche I : SAH ; backoffice : SAI. `0460` : §1 à §3, §5, §6 ; `0461` : §4 ; `0462` : §7.
