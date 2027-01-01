# Jalon SAG — annexe

## Tests
| ID | Niveau | Fichier *(nouveau sauf mention)* | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAG-T1` | Base | `apps/api/db-tests/social-schema.test.ts` *(étendu)* | T2 des quatre tables et de la file : RLS forcée, zéro droit `influx_advertiser`, créateur limité à ses `score_snapshots`, `anomaly_signals` fermée au créateur et à la marque ; `CHECK` des priors (ancres croissantes) ; priors `yt-v1-05s4` semés (3 cellules × 4 métriques, `modele.md` §5). | +8 |
| `SAG-T2` | Base | `apps/api/db-tests/social-scoring.test.ts` | Persistance : `formula_version`, un seul `is_current`, historique gardé ; `CA-SC01`, `CA-SC02`, `CA-SC03` ; déclencheurs `RG-SC03` (synchro, badge, déconnexion, `reviewed_benign`) enfilent un recalcul idempotent. | ≥ 14 |
| `SAG-T3` | Base | `apps/api/db-tests/social-scoring.test.ts` | Couche A (T1, TM11) : le profil ouvert porte note, statut, confiance, 2 à 4 codes ; la carte, la liste et `creator_layer_a()` n'en portent aucun ; aucun chiffre brut ; règle `SAFS-2` appliquée. | ≥ 6 |
| `SAG-T4` | Base | `apps/api/db-tests/social-scoring.test.ts` | RGPD : export avec les scores, sans `anomaly_signals` ni file ; effacement : scores, signaux, file et colonnes A vidés. | ≥ 4 |
| `SAG-T5` | Base | `apps/api/db-tests/social-scoring.test.ts` | `AL69` : un fait par signal au seuil, aucun en dessous, aucun doublon au recalcul ; statut, visibilité et recherche inchangés. | ≥ 4 |
| `SAG-T6` | Unitaire | `apps/api/tests/social-score-worker.test.ts` | Mapping base → domaine (colonne absente → `null`), dédoublonnage par identifiant (`SAFT-3`), prior malformé isolé (`SAFS-9`), file drainée, cohortes filtrées `Trust ≥ 50`, `N_min` du domaine. | ≥ 12 |
| `SAG-T7` | Unitaire | `apps/api/tests/social-scores-routes.test.ts` | `GET /v1/me/social/scores` (vue créateur, session créateur seule) ; profil ouvert : mapping explicite, `layerAScoreSchema.parse` refuse un champ brut (`SAFS-5`). | ≥ 8 |
| `SAG-T8` | Unitaire | `packages/contracts/tests/elevated-operations.test.ts`, `apps/api/tests/t6-static.test.ts`, `db-tests/t3-elevated-audit.test.ts` *(étendus)* | `social.compute_scores` dans `U = P` (17 → 18 motifs), pool `worker`, audit de l'opération. | +3 |

- **Planchers :** `apps/api/db-tests/case-floors.ts`, `apps/api/tests/case-floors.ts`, `packages/contracts/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Éclats base (`L3E-DB`, `L3GT-10`) :** `social-scoring.test.ts` inscrit dans `shards.ts`, éclat le plus long ≤ 8 min.
- **E2E :** aucun ; budget du jalon **0 s**. Palier : `pnpm check:fast` à chaque commit ; `test:db` du domaine à chaque ligne base, **toute la suite base** aux lignes 03, 04 et 07 ; `pnpm check` et `pnpm test:e2e` en clôture.

## Critère de fin
- [ ] Ligne 01 tranchée (réponse du fondateur citée dans `sag/run.md`) ; `sag/modele.md` commité ; huit commits aux titres exacts — preuve : SHA.
- [ ] `pnpm check:fast` vert à chaque commit ; suite base complète verte après `0460`, `0461`, `0462` ; `pnpm check` puis `pnpm test:e2e` verts en clôture — preuve : verdicts `J run`.
- [ ] `SAG-T1` à `SAG-T8` à leur plancher — preuve : noms de cas et `check-case-floors`.
- [ ] Scores persistés et projetés en Couche A sans fuite, cohortes `Trust ≥ 50`, `AL69` prouvés — preuve : `SAG-T2`, `SAG-T3`, `SAG-T5`, `SAG-T6`.
- [ ] Revue soldée (0 bloquant, 0 jalon ouvert) ; marqueurs I-4 des lignes 03, 04, 07 listés pour l'attestation.

## Écarts, décisions ouvertes, risques
- **`EC-SAG-0`** : `main` et base locale, comme SAD et SAF (`test:db` local permis, `CLAUDE.local.md`).
- **`EC-SAG-1` (plan contre `D122`)** : `08` l. 133 dit « mise à jour de `profiles.creator_layer_a()` » ; cette fonction sert la carte de recherche (`0351` l. 13, 180). `D122` et `D101` (fondateur) font foi : scores servis par `search.open_creator_profile` seul, `creator_layer_a()` intacte. De même « `creator-search` selon `DG-4` » est écarté.
- **`EC-SAG-2` (numéros)** : le plan cite `0422`, `0423` (provisoires, pris par SAC) ; SAG prend `0460` à `0462`.
- **`EC-SAG-3` (découpage)** : le plan compte 6 commits ; `SAG-03` est scindé (calcul, cohortes) et l'export/effacement RGPD de `SAG-04` devient une migration propre (`0462`, l'export fait 1 200 lignes) : 8 commits.
- **`SAFS-2` (ligne 01)** : décision fondateur avant `SAG-02` (`saf/annexe.md` § Revue) ; avis `product-owner` et `expert-conformite-rgpd` attendus avant `production`.
- **Priors v1 YouTube** : aucune source n'est tranchée (`saf/annexe.md`) ; la ligne 02 propose des valeurs sourcées (données publiques citées), marquées provisoires et versionnées ; sans source défendable, arrêt fondateur.
- **Classement d'anomalie** : la porte agent (`aal2`, journalisée) est livrée par `SAI` ; SAG livre l'état `reviewed_benign`, son déclencheur de recalcul et le prouve par une écriture de test en propriétaire.
- **Exécution du worker** : la boucle sociale ne tourne que si `SOCIAL_TOKEN_ENCRYPTION_KEYS` est posé ; un compte à badge manuel seul a aussi un Trust Score : la ligne 02 décide où tourne `E-8`.
- **Export sans `anomaly_signals`** (`02` §3.1) : droit d'accès (art. 15) à confirmer par `expert-conformite-rgpd` au Lot 6.
- **`D34`** : codes et libellés rattachés à la porte juriste (`SAF-D34`, `21` §8).
- **`SAFS-2` tranché (2026-12-31, fondateur, option A)** : un signal `ANOM_*` ouvert ne change ni la note ni les codes servis en Couches A et I ; la déduction `T6` n'y entre qu'après `reviewed_actioned` (porte `SAI`), `reviewed_benign` n'ôte rien ; créateur et backoffice voient la déduction provisoire. Amendement de `D117` à proposer à la clôture.

## Revue
Revue groupée (2027-01-01, plage `8d4f7582..310f7bcb`) :
- **`testeur`** : oui sous réserve ; 0 bloquant, 3 jalon (`fix-1` à `fix-3`), 3 avant production, 3 plus tard ; suites base (5 210 cas) et unitaire (2 664) vertes ; planchers `SAG-T1` à `SAG-T8` atteints.
- **`expert-cybersecurite`** : 0 bloquant, 1 jalon (`SAGS-1` = `SAGT-2`), 3 avant production, 4 plus tard ; I-4 (`0460` à `0462`), `D117`, `SAFS-2` option A, invariant 8, `AL69` (`D34`), effacement (`D72`) confirmés.

| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAGT-2` = `SAGS-1` | jalon | Les cohortes ignorent la suspension (`identity.accounts.status = 'suspended'`, `creator_public_profiles.status = 'suspended'`) : `read_benchmarks` (`0460` l. 895-913) compte ces comptes, `replace_cohort_samples` (l. 1194-1199) les alimente, le déclencheur de connexion (l. 1367) n'efface que `disconnected` et `revoked`, pas `suspended_by_admin` ; `cohortSamplesOf` (`score-worker.ts` l. 587-603) et `feedsCohorts` (`benchmarks.ts` l. 275) ne voient que la connexion (`EC-SAG-06-3`). Scénario : un compte suspendu continue de peser sur les repères de ses pairs | `fix-1` : migration `0463` (I-4, marqueur propre ; migration neuve bien que `0460`-`0462` ne soient pas poussées) : `read_benchmarks` ne compte que comptes actifs et profils non suspendus, `replace_cohort_samples` refuse ces comptes, le déclencheur efface aussi sur `suspended_by_admin` ; 2 cas base ; `expected-rights.ts` ; aucune constante de `weights.ts` en SQL ; suite base complète |
| `SAGT-1` | jalon | `social.persist_scores` (`0460` l. 1015-1035 ; version courante `0462` l. 203-427) retire et réinsère 3 à 4 lignes à chaque recalcul, même identique (`social-scoring.test.ts` l. 1722 attend 3 puis 6). Scénario : chaque déclencheur `RG-SC03` et chaque rafraîchissement hebdomadaire allongent l'historique, sans borne (`EC-SAG-02-3`) | `fix-2` : ligne courante aux mêmes `formula_version`, `as_of`, statut, valeur, confiance, codes et `sub_scores` : rien inséré ni retiré (cas l. 1722 : 3 après deux calculs) ; sinon acceptation consignée avec rétention |
| `SAGT-3` | jalon | Les `EC-SAG-*` ne sont pas cités dans les cas qui les appliquent. Couverts sans citation : `02-1`, `04-3`, `03-5`, `04-4` (`db-tests/social-scoring.test.ts:524`), `03-4` (`:1923`), `07-3` (`:1058`) ; `05-1` (`tests/social-score-worker.test.ts:446`), `05-3` (`:744`), `06-1` (`:917`), `06-2` (`:973`). Non localisés : `04-1`, `07-1`, `07-2`, `08-1` | `fix-3` : identifiant au titre des cas ; cas désigné ou écrit pour chaque non localisé ; tests seuls |
| `SAGT-4` | avant production | Verrou hebdomadaire de `benchmark_refresh` en mémoire (`EC-SAG-06-2`) : un redémarrage le rejoue | Valeur durable `ops.periodic_task` (migration) |
| `SAGT-5` | avant production | Le composite relit et recalcule les lignes sœurs (`EC-SAG-05-2`) | Coût à mesurer |
| `SAGT-9` | avant production | Éclat base le plus long ≤ 8 min non mesuré (`L3E-DB`) | Mesurer sur la CI |
| `SAGS-2` | avant production | Le composite servi peut mêler une ligne non listée (`read_scoring_inputs` : sœurs sans filtre `listed_at` ; `creator_open_scores`) | Composite des seules lignes listées, ou servi seulement si tous ses réseaux sont servis et ≥ 2 |
| `SAGS-3` | avant production | Politique YouTube : métriques dérivées et agrégation inter-chaînes | `D127`, `expert-integrations-api`, `expert-conformite-rgpd` |
| `SAGS-4` | avant production | Juriste `D34` et `D117` ; avis `product-owner` et `expert-conformite-rgpd` sur `SAFS-2` ; amendement de `D117` ; rétention de `score_snapshots` (`EC-SAG-02-3`) | Porte `production` |
| `SAGT-6` | plus tard | Aucun cas agent ni admin pour `GET /v1/me/social/scores` | Un cas de refus par rôle |
| `SAGT-7` | plus tard | `NOW` des tests fixé au chargement, contre l'horloge de la base | Une seule horloge |
| `SAGT-8` | plus tard | Planchers relevables : `public-rate` 331 → 344, `t1-anonymisation` 54 → 55 | Relever, jamais baisser |
| `SAGS-5` | plus tard | La route backoffice de `SAI` devra journaliser chaque lecture de `anomaly_signals` et `sub_scores` | `SAI` (`CLAUDE.md` §5, règle 5) |
| `SAGS-6` | plus tard | Un changement de `formula_version` fait échouer (500) l'ouverture des profils tant qu'ils ne sont pas recalculés | Repli, ou recalcul avant bascule |
| `SAGS-7` | plus tard | `signal_key` `CODE:jour` : un `AL69` par jour sur un pic durable | Clé par épisode |
| `SAGS-8` | plus tard | Les priors restent internes (`D117`) | Aucune exposition des ancres |

- **Attestation**, à poser à la clôture : `security-reviewed: 2027-01-01 covers 26f36525 59845f62 53d18def 470e58fb aa96cbe8 c7861990 b6401ecd 310f7bcb` et le SHA de `fix-1` (I-4 : `26f36525` `0460`, `59845f62` `0461`, `53d18def` `0462`, `fix-1` `0463`). `fix-2` (`0464`) redéfinit une porte `SECURITY DEFINER` hors de la revue : à couvrir après contrôle `expert-cybersecurite`, sinon reliquat en `21` §8. `fix-3` : tests seuls.
- **Outillage à faire valider** : `EC-SAG-08-4` (`apps/api/package.json`, `tsc` avec `--max-old-space-size=4096`, `c7861990`).
