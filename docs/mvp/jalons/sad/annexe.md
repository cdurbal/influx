# Jalon SAD — annexe

## Tests
| ID | Niveau | Fichier | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAD-T1` | Base | `apps/api/db-tests/social-schema.test.ts` | `0456` : tables, contrainte des quatre dimensions, défaut `false`, journal en ajout seul (UPDATE/DELETE refusés), porte d'écriture (`search_path=''`, EXECUTE ciblé), code d'audit, reprise `D116`. | +6 (37 → ≥ 43) |
| `SAD-T2` | Base | `apps/api/db-tests/social-schema.test.ts`, `profiles-creator-bands.test.ts` | `0457` : dimension refusée absente de `creator_public_networks` et `creator_public_audience`, source API prioritaire si partagée, rien si `restricted_by_threshold`, `D110` inchangé sur une ligne manuelle. | +4 / bands inchangé |
| `SAD-T3` | Base | `apps/api/db-tests/t8-privacy-execution.test.ts`, `social-schema.test.ts` | `0458` : export (connexions, consentements, historique, relevés agrégés ; zéro jeton, zéro anomalie), effacement (`social.*` purgé, révocation enfilée, index libéré, consentements `false`), Couche I consentie. | +4 / +2 |
| `SAD-T4` | Unitaire | `apps/api/tests/social-sharing-consents.test.ts` *(nouveau)* | Routes `GET`/`PATCH` : session créateur seule, ligne d'autrui refusée, corps strict, une transaction, réponse sans donnée démographique. | ≥ 8 cas |
| `SAD-T5` | Unitaire | `apps/api/tests/tm11-identifying-fields.test.ts`, tests de `public-projection` | Provenance `official_api` / `official_api_stale` / `agent_observed` / `declared` ; aucun champ identifiant ni dimension refusée dans les schémas Couche A. | +3 |
| `SAD-T6` | Base | `apps/api/db-tests/social-consents-and-privacy.test.ts` *(nouveau)* | `CA-CONF01` à `CA-CONF04`, `CL-C1` à `CL-C4`, révocation dans la même transaction, `F6` (pays retiré sur la ligne principale), `D110` carrousel, export et effacement `D72`, scores non touchés (aucun objet score encore). | ≥ 16 cas |

- **Budget E2E :** +0 s (premiers parcours en `SAE`).
- **Base :** `pnpm --filter @influx/api test:db -- <fichiers> --reporter=dot` pendant la ligne ; **toute la suite base** à chaque migration (D76) ; la CI rejoue tout sur `main`.
- **Éclats base (`L3E-DB`, `SABT-2`) :** `SAD-T6` dans l'éclat le plus court du dernier run vert ; écart visé ≤ 60 s.

## Critère de fin
- [ ] `sad/modele.md` committé (ligne 01) ; `SAD-01` à `SAD-06` committés avec leurs titres exacts — preuve : SHA.
- [ ] `pnpm check:fast` vert à chaque commit ; `pnpm check` puis `pnpm test:e2e` en clôture — preuve : verdict `J run`.
- [ ] Toute la suite base verte en local après `0458`, puis CI `main` verte sur le dernier commit — preuve : run.
- [ ] `CA-CONF01` à `CA-CONF04` prouvés par `SAD-T6` (noms de cas).
- [ ] Réserve `SA1-RGPD` soldée par `0458` et `SAD-T3`/`SAD-T6`, relue par `expert-conformite-rgpd` — preuve : ligne de revue, réserve déplacée de `21` §8.
- [ ] Revue groupée sans « bloquant » ni « jalon » ouvert ; SHA I-4 listés (`0456`–`0458` et tout `fix(db)`).

## Écarts, décisions ouvertes, risques
- **`EC-SAD-0` (branche et base locale, validé par le fondateur le 2026-12-29 avec la revue `expert-conformite-rgpd` sur `0458`)** : le plan et la fiche SAC disaient « branche `gemini-social-apis`, Option A (zéro `test:db` local) » ; or `0413` à `0423` et `domains/social` sont sur `main`. Retenu par défaut : SAD sur `main`, base locale permise (D76, `CLAUDE.local.md`). Le fondateur confirme en validant cette fiche.
- **`EC-SAD-1` (numéros)** : plan `0424`–`0426`, note `fix-6` de SAC `0423`–`0425` ; `0423` et `0425` sont pris, `main` va jusqu'à `0455`. Retenu : `0456`–`0458`, provisoires, renumérotés au commit si `main` a avancé.
- **`EC-SAD-2` (Lot 4 clos)** : `08` prévoyait une porte « prête pour le Lot 4 » ; `matching.read_revealed_party` (`0427`, L4D) sert déjà la Couche I sans l'audience exacte. La ligne 01 tranche : étendre `0427` ou créer `social.creator_revealed_social_view()` ; s'il faut revenir sur un choix de `l4d/modele.md`, arrêt fondateur.
- **`EC-SAD-3` (route)** : `04` RG-CONF08 nomme `/v1/me/social/accounts/:socialAccountId/sharing-consents`, les routes existantes vont par `/connections/:connectionId` ; la ligne 01 fixe la clé (ligne réseau, puisque `D116` vise aussi des lignes sans connexion) et la route.
- **`EC-SAD-4` (écran)** : `08` cite `CreatorPreviewTabs` en `SAD-04` ; renvoyé à `SAE`, SAD ne livre que la projection servie à l'aperçu.
- **`EC-SAD-5` (contrats)** : `CREATOR_FIGURES_SOURCES` (`packages/contracts/src/creator-profile.ts:578`) ne connaît que `declared` et `agent_observed`, alors que `0423` écrit `official_api` ; la ligne 06 l'élargit (risque de rejet Zod côté marque dès la première synchro réelle).
- **Revue `expert-conformite-rgpd`** : exigée par `SA1-RGPD` pour le seul `0458` (export, effacement), avant tout passage en `live` ; ajoutée à la revue R.
- **Risques** : `refresh_creator_public_line_audience` réécrit la vitrine de la ligne principale (`F6`, raisons) : non-régression `D110`/`F6` obligatoire ; `0425` `export_document` long (l. 462–1559) : recréation fidèle, seule la section `social` ajoutée ; `sync-worker.ts` partagé, modification bornée ; `SA1-LIGNE` (suppression de ligne sans révocation) reste hors jalon.

## Revue
Plage `b2c94bc2..67a591cd`, 2026-12-30. Les trois sections sont rendues.

**`testeur`** : 0 bloquant, 1 jalon, 3 avant production, 1 plus tard. Planchers atteints, invariants et `CA-CONF01` à `04` prouvés par cas nommé, aucun attendu modifié, écart des éclats 42 s, aucun `skip`. Verdict : `main` non bloqué, clôture après `SADT-1`.
- `SADT-1` (**jalon**, `fix-2`) : `seed-staging-fake-profiles.ts` l. 431-446 sème des audiences sans consentement ; tout profil semé après `0456` est sans audience côté marque et absent du filtre `F6`.
- `SADT-2` (avant production, `SAE`) : aucune audience saisie après `0456` n'est visible des marques tant que l'écran de partage n'existe pas ; `0456` à `0458` ne vont pas en `production` sans `SAE`.
- `SADT-3` (avant production, `SAE`) : `0456` l. 475, renvoyer `true` sur une dimension déjà partagée pendant une connexion vivante publie les chiffres API ; n'envoyer que l'interrupteur actionné, avec un cas.
- `SADT-4` (avant production) : sans cas dédié : relevé expiré (`0457` l. 280), connexion `revoked` ou `suspended_by_admin`, reconnexion qui laisse l'API privée.
- `SADT-5` (plus tard) : `e2e/support/creator-search.ts` force `main_audience_country` ; retirer ce forçage pour exercer la dérivation.

**`expert-cybersecurite`** : 0 bloquant, 1 jalon, 4 avant production, 1 plus tard. Verdict : `main` et `staging` non bloqués ; clôture après `SADS-1` ; veto sur `production` tant que `SADS-1` à `SADS-5` sont ouverts. Attestation, après relecture du correctif : `009426aa 445a987c f86a4279` et le SHA de `fix-1`.
- `SADS-1` (**jalon**, `fix-1`) : `0458` l. 1948 révoque le badge officiel sans vider ses chiffres ; le trigger de `0423` ne vise que les badges détenus : nombre exact d'abonnés, publications et commentaires gardés 1 095 jours après l'effacement.
- `SADS-2` (avant production, `fix-1`) : `0457` l. 781, le trigger des badges officiels recrée après l'effacement la ligne `creator_public_networks` supprimée (ni chiffre ni `listed_at`) ; `SAD-T6-17` ne la compte pas.
- `SADS-3` (avant production, `fix-1`) : `0457` l. 430, consentements lus sans verrou ; une synchro simultanée à un retrait peut réécrire la dimension retirée jusqu'au recalcul suivant.
- `SADS-4` (avant production, `SA1-RGPD`) : `sync-worker.ts` l. 552, aucune révocation chez le fournisseur ; après 5 échecs le jeton chiffré reste, sans balayage ni alerte.
- `SADS-5` (avant production, `SAE`) : `labelVersion` libre côté client (`contracts/src/social.ts` l. 327) ; liste fermée côté serveur.
- `SADS-6` (plus tard) : `PATCH` borné par adresse seulement ; plafond quotidien par compte.

**`expert-conformite-rgpd`** (`0458`) : 0 bloquant, 1 jalon, 4 avant production, 2 plus tard. **`SA1-RGPD` ne sort pas de `21` §8** : export, purge `social.*` et index soldés ; reste `SADR-1` (sauf si `fix-1` livré) et `SADR-2` à `SADR-5`, avant tout passage en `live`.
- `SADR-1` (**jalon**, `fix-1`) : même défaut que `SADS-1` ; `EC-SAC-06-6` n'est pas confirmé.
- `SADR-2` (avant production) : même défaut que `SADS-4` ; porte worker qui rend le chiffré une fois, puis `revokeToken` hors transaction.
- `SADR-3` (avant production) : `content_items` et `content_metric_snapshots` absents de l'export, motif d'`EC-SAD-01-1` jamais écrit ; les exporter (recommandé) ou écrire le motif et l'annoncer.
- `SADR-4` (avant production) : aucune durée de conservation pour `connection_history`, le journal des consentements, les connexions pseudonymisées et `sync_jobs`.
- `SADR-5` (avant production, juriste) : `data-export.json` FR et EN ne cite ni Google/YouTube, ni les données d'API, ni leurs 30 jours.
- `SADR-6` (plus tard) : exclusions techniques de l'export sans raison écrite (`sync_jobs`, trois colonnes de `connections`).
- `SADR-7` (plus tard) : jeton d'une connexion close depuis plus de 24 h à balayer (voir `SADS-4`).

**CI** : run 52739893803 rouge sur deux e2e, semis d'audience sans consentement (`0457`) ; corrigé par `11c9b530` (28 e2e verts en local), run 52809367463 vert, `0456` à `0458` appliquées sur `staging`.
