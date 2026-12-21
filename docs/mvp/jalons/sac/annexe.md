# Jalon SAC — annexe

## Tests
| ID | Niveau | Fichier | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAC-T1` | Unitaire | `apps/api/tests/youtube-auth.test.ts` *(nouveau)* | URL d'autorisation (paramètres et scopes exacts, scopes exclus absents), échange/refresh/révocation, identité `UC…`, `account_not_found`, `account_type_ineligible`, `hiddenSubscriberCount`, origines fermées, 0 jeton dans les erreurs. | ≥ 14 cas |
| `SAC-T2` | Unitaire | `apps/api/tests/youtube-data-client.test.ts` *(nouveau)* | `channels` → `playlistItems` (≤ 3 pages) → `videos` par 50, jamais `search`, unités exactes, privées/non répertoriées exclues, commentaires désactivés ≠ 0, abonnés arrondis. | ≥ 12 cas |
| `SAC-T3` | Unitaire | `apps/api/tests/youtube-analytics-client.test.ts` *(nouveau)* | Agrégats 90 j, `creatorContentType` et repli durée, `shares`/rétention, `subscribersGained`/`Lost` en `platformExtras`, `reach`/`impressions`/`saves` `NULL`, `insufficient_scope` → `permission_denied`. | ≥ 10 cas |
| `SAC-T4` | Unitaire | `apps/api/tests/youtube-demographics-client.test.ts` *(nouveau)* | Deux requêtes distinctes, `age13-17` jamais retournée, `45_plus` agrégé, pas de renormalisation, tableau vide → `restricted_by_threshold`, points de base entiers. | ≥ 8 cas |
| `SAC-T5` | Base (CI) | `apps/api/db-tests/social-schema.test.ts`, `t2-rls-matrix.test.ts`, `t4-roles.test.ts` | Migration `0418` : contraintes `official_api`, badges automatiques, porte de projection `influx_social_definer`, zéro droit annonceur, codes `audit.event_types`. | `social-schema` relevé (≥ +6) |
| `SAC-T6` | Unitaire | `apps/api/tests/social-sync-worker.test.ts`, `youtube-provider.test.ts` *(nouveau)* | Registre : YouTube enregistré seulement si configuré et `live` ; appel de la porte après persistance ; rétention 30 j ; `filterAdultDemographics` conservé en défense en profondeur. | +4 / ≥ 6 cas |
| `SAC-T7` | Base (CI) | `apps/api/db-tests/social-youtube-connector.test.ts` *(nouveau)* | Synchro complète contre `social-api-double` (VOD/Shorts, seuil, abonnés masqués), projection `D61`, badges `D115`, `AL68`, quota 80 % + `429`, `invalid_grant` → `reauth_required` (`SABT-1`), purge 24 h / 30 j. | ≥ 16 cas |

- **Budget E2E :** +0 s (premiers parcours en `SAE-07`).
- **Option A :** en local `pnpm check:fast` et tests unitaires ciblés ; base (x2) et navigateur (x3) en CI `origin/gemini-social-apis`.
- **Éclats base (`SABT-2`, `L3E-DB`) :** le nouveau fichier `SAC-T7` va dans l'éclat le plus court du dernier run vert ; écart visé ≤ 60 s, chaque éclat ≤ 7 min 30.

## Critère de fin
- [ ] `SAC-01` à `SAC-04`, `SAC-06` à `SAC-08` committés avec leurs titres exacts ; `sac/modele.md` committé (ligne 05) — preuve : `git log --oneline`.
- [ ] `pnpm check:fast` vert en local, puis `pnpm check` en fin de jalon — preuve : verdict `J run`.
- [ ] CI `origin/gemini-social-apis` verte sur le dernier commit (statiques, base 1/2 et 2/2, navigateur 1/3 à 3/3, relais Node 24) — preuve : numéro de run et durées des éclats base.
- [ ] Synchro YouTube complète, projection `D61` et badge `oauth_official` prouvés par `SAC-T7` — preuve : noms des cas verts dans le run.
- [ ] Revue groupée `testeur` + `expert-cybersecurite` sans constat « bloquant » ni « jalon » ouvert ; attestation I-4 sur le commit `SAC-06` (et ses éventuels `fix(db)`).
- [ ] Fiche de remise `SA-1` (`.agents/templates/livraison-gemini.md`, `SAA` + `SAB` + `SAC`) écrite et committée avec la clôture.

## Écarts, décisions ouvertes, risques
- **`EC-SAC-0` (découpage)** : `08` plaçait la migration (`SAC-06`) après le câblage (`SAC-05`) ; or la projection `official_api` est refusée par les contraintes `0225` (`figures_source = 'declared'`) et les badges exigent `request_id` et `granted_by_account_id` non nuls (`0221`). Ordre retenu : arbitrage (05) → migration (06) → câblage (07). Les titres imposés de `08` sont conservés ; numéros de ligne décalés.
- **Arbitrage 05** : la modélisation d'un badge accordé sans agent ni demande n'est écrite nulle part (`D115` fixe le principe, pas le modèle). `architecte` l'écrit ; s'il faut choisir entre badge manuel et badge OAuth sur le même créneau, ou toucher au libellé public (`D34`), la ligne s'arrête pour le fondateur.
- **Migration** : `0418` provisoire (dernier `main` : `0412`), renumérotée à la remise si collision.
- **Reliquat `SAB`** : `SABT-1` repris en `SAC-08` ; `SABT-2` traité par l'affectation d'éclat ; `SABS-1` à `SABS-4` restent « avant production ».
- **Risques** : mode *Testing* Google (refresh révoqué au bout de 7 jours, 100 testeurs) à signaler en `staging` ; vérification OAuth Google (`D127`, 2 à 6 semaines) à soumettre par le fondateur après `SA-2` ; mentions YouTube/Google (`06` §5.3) et branding en `SAE` ; `sync-worker.ts` (1 369 lignes) partagé, modification bornée.
- **Après clôture (fondateur, hors jalon)** : provisionner le projet Google Cloud *Testing* de `staging` (décision du 2026-12-16).

## Revue
*(rempli par `/jalon-run` : `SACT-n`, `SACS-n`, une ligne chacun)*
