# Jalon SAC — annexe

## Tests
| ID | Niveau | Fichier | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAC-T1` | Unitaire | `apps/api/tests/youtube-auth.test.ts` *(nouveau)* | URL d'autorisation (paramètres et scopes exacts, scopes exclus absents), échange/refresh/révocation, identité `UC…`, `account_not_found`, `account_type_ineligible`, `hiddenSubscriberCount`, origines fermées, 0 jeton dans les erreurs. | ≥ 14 cas |
| `SAC-T2` | Unitaire | `apps/api/tests/youtube-data-client.test.ts` *(nouveau)* | `channels` → `playlistItems` (≤ 3 pages) → `videos` par 50, jamais `search`, unités exactes, privées/non répertoriées exclues, commentaires désactivés ≠ 0, abonnés arrondis. | ≥ 12 cas |
| `SAC-T3` | Unitaire | `apps/api/tests/youtube-analytics-client.test.ts` *(nouveau)* | Agrégats 90 j, `creatorContentType` et repli durée, `shares`/rétention, `subscribersGained`/`Lost` en `platformExtras`, `reach`/`impressions`/`saves` `NULL`, `insufficient_scope` → `permission_denied`. | ≥ 10 cas |
| `SAC-T4` | Unitaire | `apps/api/tests/youtube-demographics-client.test.ts` *(nouveau)* | Deux requêtes distinctes, `age13-17` jamais retournée, `45_plus` agrégé, pas de renormalisation, tableau vide → `restricted_by_threshold`, points de base entiers. | ≥ 8 cas |
| `SAC-T5` | Base (CI) | `apps/api/db-tests/social-schema.test.ts`, `t2-rls-matrix.test.ts`, `t4-roles.test.ts` | Migration `0421` (ex-`0418`) : contraintes `official_api`, badges automatiques, porte de projection `influx_social_definer`, zéro droit annonceur, codes `audit.event_types`. | `social-schema` relevé (≥ +6) |
| `SAC-T6` | Unitaire | `apps/api/tests/social-sync-worker.test.ts`, `youtube-provider.test.ts` *(nouveau)* | Registre : YouTube enregistré seulement si configuré et `live` ; appel de la porte après persistance ; rétention 30 j ; `filterAdultDemographics` conservé en défense en profondeur. | +4 / ≥ 6 cas |
| `SAC-T7` | Base (CI) | `apps/api/db-tests/social-youtube-connector.test.ts` *(nouveau)* | Synchro complète contre `social-api-double` (VOD/Shorts, seuil, abonnés masqués), projection `D61`, badges `D115`, `AL68`, quota 80 % + `429`, `invalid_grant` → `reauth_required` (`SABT-1`), purge 24 h / 30 j. | ≥ 16 cas |

- **Budget E2E :** +0 s (premiers parcours en `SAE-07`).
- **Option A :** en local `pnpm check:fast` et tests unitaires ciblés ; base (x2) et navigateur (x3) en CI `origin/gemini-social-apis`.
- **Éclats base (`SABT-2`, `L3E-DB`) :** le nouveau fichier `SAC-T7` va dans l'éclat le plus court du dernier run vert ; écart visé ≤ 60 s, chaque éclat ≤ 7 min 30.

## Critère de fin
- [x] `SAC-01` à `SAC-04`, `SAC-06` à `SAC-08` committés avec leurs titres exacts ; `sac/modele.md` committé (ligne 05) — preuve : `fbd27ed6`, `1a4fb0b0`, `587f0845`, `8c9d9989`, `e629ecb7` (modèle), `07e54bc5`, `b61a32cf`, `02ebf648`.
- [x] `pnpm check:fast` vert en local, puis `pnpm check` en fin de jalon — preuve : `pnpm check` du 2026-12-23 : statiques, typage, unitaires api (tous) et web verts ; seuls rouges 45 cas `db-tests` contre la base locale non migrée (Option A, base partagée avec `main`), verdict base pris en CI.
- [x] CI `origin/gemini-social-apis` verte sur le dernier commit (statiques, base 1/2 et 2/2, navigateur 1/3 à 3/3, relais Node 24) — preuve : run 51201095379 sur `60b9eec6` ; base 1/2 6 min 25 s, 2/2 7 min 0 s ; seule rouge attendue : l'étape de nommage des migrations sur un push de branche (verte sur la PR vers `main`).
- [x] Synchro YouTube complète, projection `D61` et badge `oauth_official` prouvés par `SAC-T7` — preuve : `db-tests/social-youtube-connector.test.ts` (21 cas, `SAC-T7-01` à `SAC-T7-21`) verts dans la base 1/2 ou 2/2 du run 51201095379.
- [x] Revue groupée `testeur` + `expert-cybersecurite` sans constat « bloquant » ni « jalon » ouvert — `SACS-1` corrigé (`856cba82`), `SACT-2`/`SACT-3`/`SACT-9`/`SACS-2`/`SACS-3`/`SACS-10` par `fix-2` à `fix-7`. **Attestation I-4 : reliquat** (exigée pour `production` seulement, D71, à rédiger par `expert-cybersecurite`) : `07e54bc5`, `856cba82`, `a1fc7abc`, `d6e88278`, `f1e9697a`, `de2c0773`.
- [x] Fiche de remise `SA-1` (`.agents/templates/livraison-gemini.md`, `SAA` + `SAB` + `SAC`) écrite et committée avec la clôture — `docs/ai/livraison-sa-1.md`.

## Écarts, décisions ouvertes, risques
- **`EC-SAC-0` (découpage)** : `08` plaçait la migration (`SAC-06`) après le câblage (`SAC-05`) ; or la projection `official_api` est refusée par les contraintes `0225` (`figures_source = 'declared'`) et les badges exigent `request_id` et `granted_by_account_id` non nuls (`0221`). Ordre retenu : arbitrage (05) → migration (06) → câblage (07). Les titres imposés de `08` sont conservés ; numéros de ligne décalés.
- **Arbitrage 05** : la modélisation d'un badge accordé sans agent ni demande n'est écrite nulle part (`D115` fixe le principe, pas le modèle). `architecte` l'écrit ; s'il faut choisir entre badge manuel et badge OAuth sur le même créneau, ou toucher au libellé public (`D34`), la ligne s'arrête pour le fondateur.
- **Migration** : `0418` provisoire (dernier `main` : `0412`), renumérotée à la remise si collision. Collision avérée (`SACS-10`) : `fix-6` renumérote la provenance `0418` en `0421` et la migration de `fix-7` `0419` en `0422` (dernier `main` : `0420`) ; `SAD` en `0423`–`0425`.
- **Reliquat `SAB`** : `SABT-1` repris en `SAC-08` ; `SABT-2` traité par l'affectation d'éclat ; `SABS-1` à `SABS-4` restent « avant production ».
- **Risques** : mode *Testing* Google (refresh révoqué au bout de 7 jours, 100 testeurs) à signaler en `staging` ; vérification OAuth Google (`D127`, 2 à 6 semaines) à soumettre par le fondateur après `SA-2` ; mentions YouTube/Google (`06` §5.3) et branding en `SAE` ; `sync-worker.ts` (1 369 lignes) partagé, modification bornée.
- **Après clôture (fondateur, hors jalon)** : provisionner le projet Google Cloud *Testing* de `staging` (décision du 2026-12-16).

## Revue
*(rempli par `/jalon-run` : `SACT-n`, `SACS-n`, une ligne chacun)*

**Verdict.** `testeur` : non prêt tant que la CI base n'est pas verte (run 51166166080 rouge, cause `SACS-1`). `expert-cybersecurite` : un bloquant (`SACS-1`, corrigé), deux « jalon » (`SACS-2`, `SACS-3`). Collision de numéro relevée à la consignation (`SACS-10`). Correctifs : `fix-2` à `fix-6`, à valider ; renumérotation en dernier (le numéro libre de `main` se fige juste avant la fusion). Après le run 51177941492 (seul `SAC-T7-16` rouge en base) : `SACT-9`, `fix-7`, placé avant `fix-6`.

**Bloquant**
- `SACS-1` · corrigé par 856cba82 : 0418 (désormais 0421) créait le trigger `connections_official_status` après le `REVOKE` de sa fonction (CI base rouge) ; preuve restante : CI verte base 1/2 et 2/2 (SA-DB-26 à 31, SAC-T7, T2, T4). Pas de ligne fix.

**Jalon** (une ligne `fix` chacun)
- `SACT-2` · `fix-4` : AL68 sans preuve nommée au seuil (règle `>` stricte, 0421 l. 490-515) ni du second événement après retour sous le seuil.
- `SACT-3` · `fix-2` (classé « avant production », inclus par le fondateur) : `sync-worker.ts` l. 1025-1041 dérive `postsLast30Days` d'un lot tronqué (150 contenus, `contracts.ts` l. 141), borne basse silencieuse.
- `SACS-2` · `fix-3` : `track_identifier_change` (0233 l. 511-514) peut viser le compte officiel (entrée de file 6 retirée à la déconnexion) ; `badges_restore_reconfirmed_audience` (0233 l. 811-815) rend active une audience manuelle à l'insertion d'un officiel ; `EC-SAC-06-4` révoqué pour la restauration.
- `SACS-3` · `fix-5` : `modele` §4 non prouvé : recherche annonceur, `refresh_creator_public_network`, `leads.read_verified_badge`, aucun `lead.updated` officiel.
- `SACS-10` · `fix-6` : `main` porte `0418_matching_brand_cap_counters_draft_purge` et `0419_matching_own_reads_and_feed` ; provenance officielle à renuméroter avant toute fusion (SAD décalé d'autant) ; fait par `fix-6` : `0421`, `0422`.
- `SACT-9` · `fix-7` : aucune révocation Google à la déconnexion volontaire : `disconnect_own_connection` (0415 l. 907-910) efface les jetons, puis `revocation_cleanup` (`sync-worker.ts` l. 552-556) n'a plus rien à révoquer ; `RG-SA15` exige les deux ; correctif : la porte rend le chiffré effacé, la route révoque au mieux après le commit (nouvelle migration, I-4).

**Avant production ou plus tard** (une ligne, sans fix)
- `SACT-4` : équilibre des éclats base (`SABT-2`) à mesurer au premier run base complet vert.
- `SACT-5` : passe manuelle en `staging` contre l'API Google réelle.
- `SACT-6` : tests de `derived-metrics.ts` à déplacer dans leur propre fichier.
- `SACT-7` : horloge figée dans `social-youtube-connector.test.ts` (l. 408, 1218, 1284, 1316).
- `SACT-8` : assertion « pas de titre » sur la liste exacte des clés.
- `SACS-4` : poignée du badge officiel (`D123`), avis conformité.
- `SACS-5` : accès à la chaîne ≠ propriété (`06` §1.3) ; libellé `D34`, `AL71`.
- Reliquat `SA1-*` : `SOCIAL_YOUTUBE_MODE` ≠ `live` en production, à surveiller.
- `SACS-6` : `SAVEPOINT` autour de la porte de projection.
- `SACS-7` : cas T2 de l'auto-exclusion 0231 à 0233.
- `SACS-8` : `fields=` sur `part=snippet`.
- `SACS-9` : échéance du badge officiel en `reauth_required`.
- `EC-SAC-06-6` : contrainte `badges_official_ref` limitée aux badges officiels détenus ; chiffres d'un badge officiel clos purgés avec les badges clos (écart avec `D123` « effacement immédiat ») ; à faire confirmer par `expert-conformite-rgpd` avant `production`.

**I-4.** SHA à couvrir par `security-reviewed:` : `07e54bc5337aab229379e22165c966c9ff58f473` (SAC-06), `856cba82` (SACS-1), puis les commits `fix(db)` de `fix-3`, `fix-7` et `fix-6` ; attestation après CI verte seulement.
