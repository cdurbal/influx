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
*(rempli par `/jalon-run` : `SADT-n`, `SADS-n`, `SADR-n`, une ligne chacun)*
