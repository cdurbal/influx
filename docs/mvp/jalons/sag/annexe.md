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
