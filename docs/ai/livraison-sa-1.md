# Fiche de remise Gemini → Contrôle qualité Claude (`main`) — SA-1

> **Date :** 2026-12-23 · **Branche Gemini :** `gemini-social-apis` · **Plage de commits :** `0c091ec3..60b9eec6` (`main` fusionnée dans la branche au `60b9eec6`, migrations sociales renumérotées `0422`/`0423` après la fusion de `main` du 2026-12-23)
> **Statut :** Prêt pour contrôle par les agents Claude (`architecte`, `testeur`, `expert-cybersecurite`) avant intégration dans `main`
> **Rappel :** Gemini ne réalise jamais de merge dans `main`.

## 1. Objet de la livraison
- **Chantier / Lot :** Lot 6.1 API sociales, jalon macro `SA-1` (socle OAuth + connecteur de référence YouTube)
- **Jalons clos inclus :** `SAA` (2026-12-16), `SAB` (2026-12-17), `SAC` (2026-12-23) — `docs/mvp/archives/jalons/{saa,sab,sac}/`, fiche SAC : `docs/mvp/archives/jalons/sac-fiche.md`
- **Résumé fonctionnel :** schéma `social` (11 tables, rôle `influx_social_definer`, jetons AES-256-GCM, rétention 30 j / purge 24 h), routes OAuth créateur (démarrage, callback, déconnexion, synchro) et worker de synchronisation, puis `YouTubeProvider` natif (Data v3, Analytics v2, démographie adulte `D15`) et provenance `official_api` : badges automatiques `D115`, projection `D61`, fait `AL68`. Aucun écran (`SAE`), aucun consentement démographique (`SAD`), aucun score (`SAF`).

## 2. Vérifications automatiques et CI (sur `origin/gemini-social-apis`)
- **Run CI :** `#51201095379` sur `60b9eec6` — verts : base 1/2 (6 min 25 s), base 2/2 (7 min 0 s, écart 35 s, chaque éclat ≤ 7 min 30), base fusionnée, navigateur 1/3 à 3/3 (après un rejeu d'infrastructure), relais Node 24. **Seule rouge, attendue :** l'étape « Migration file names, order and immutability » sur un push de branche (compare `github.event.before` : suppression des anciens `0418`/`0419` sociaux, ajout des migrations de `main`) ; elle passe sur la PR vers `main` (base = `main`, seuls `0421`/`0422` ajoutés après `0420`).
- **`pnpm check` local :** voir la ligne de clôture du run SAC (verdict `J run` du jour) ; les unitaires web `guards` et `motion-acceptance` ont dépassé 5 s sous charge parallèle puis sont verts seuls.
- **`pnpm test:e2e` local :** non rejoué (Option A, base locale partagée avec `main`) ; verdict pris sur le run CI ci-dessus (navigateur 1/3 à 3/3 verts). Budget E2E de SA-1 : +0 s.
- **Non-régression Claude :** `git diff origin/main..HEAD -- .claude CLAUDE.md` à confirmer par l'orchestrateur avant la PR.

## 3. Revue groupée interne Gemini
- **Revue `testeur` (`SAAT-*`, `SABT-*`, `SACT-*`) :** SAA 3 *plus tard* ; SAB 2 *avant production*, 2 *plus tard* ; SAC `SACT-2`, `SACT-3`, `SACT-9` (jalon) soldés par `fix-4`, `fix-2`, `fix-7`, `SACT-4` à `SACT-8` *avant production ou plus tard*. 0 bloquant, 0 jalon ouvert.
- **Revue `expert-cybersecurite` (`SAAS-*`, `SABS-*`, `SACS-*`) :** `SACS-1` (bloquant) corrigé par `856cba82` ; `SACS-2` (`fix-3`), `SACS-3` (`fix-5`), `SACS-10` (`fix-6`) soldés ; `SACS-4` à `SACS-9` et `SABS-1` à `SABS-4` *avant production*. Aucun veto ouvert (le veto ne porte que sur `production`, D71).
- **Écarts techniques mineurs (`EC-*`) :** `EC-SAB-0` à `EC-SAB-3`, `EC-SAC-0` (ordre arbitrage, migration, câblage), `EC-SAC-06-4` (révoqué pour la restauration d'audience par `fix-3`), `EC-SAC-06-6` (à faire confirmer par `expert-conformite-rgpd` avant `production`).

## 4. Points de réconciliation obligatoires lors de l'intégration dans `main`

| Point | État sur `gemini-social-apis` | Action attendue côté Claude avant merge |
|---|---|---|
| **Migrations SQL ajoutées** | `0413_social_core_schema_and_oauth`, `0414_social_sync_and_snapshots`, `0415_social_oauth_and_worker_doors`, `0416_social_complete_oauth_lock_fix`, `0417_social_worker_greatest_fix`, `0422_social_disconnect_returns_wiped_tokens` (I-4), `0423_social_official_provenance` (I-4). `main` porte `0418` à `0421` ; `SAD` partira de `0424` | Ordre déjà strict après la fusion de `main` ; `check-migrations.ts` à rejouer sur la PR (l'étape CI de nommage passe là) ; renuméroter si `main` avance avant la fusion |
| **Marqueurs I-4 (`security-reviewed:`)** | Attestation **non rédigée** (exigée pour `production` seulement, D71). SHA à couvrir : `07e54bc5` (`SAC-06`), `856cba82`, `a1fc7abc`, `d6e88278`, `f1e9697a`, `de2c0773` (renumérotation, SHA d'origine réécrit par la fusion : à retrouver par `git log --follow`), plus pour SAA/SAB déjà attestés : `0c091ec3 cccf5059 c3af62fe` (2026-12-16) et `cc40df8d 893a2112 54dacf1f 4c469b90 85ae330b` (2026-12-17) | Attestation `security-reviewed: <date> covers <sha>…` par `expert-cybersecurite` sur un commit dédié, jamais en réécrivant `main` |
| **Décisions proposées (`DG-*`)** | Aucune ouverte : `DG-1` à `DG-14` sont devenues `D114` à `D127` dans `docs/mvp/decisions.md` | Rien à numéroter ; `CLAUDE.md` §9 cite déjà `D114` à `D127` |
| **Planchers de tests (`case-floors.ts`)** | SAA : `social-schema` 17, `tm11-drizzle-parity` +2, `config` +41, `logger` +4, `token-cipher` 15, `contracts` `social` 11 et `errors` +1, `social-api-double` 15. SAB : `social-schema` 25, `social-oauth-and-sync` 19, `social-registry` 16, `auth-cookies` +2, `auth-tokens` +5, `db-unit` +2, `public-rate` +5, web `social-oauth-callback` 37, `elevated-operations` +1, `guards` +2. SAC : `social-schema` 25 → 37, `social-youtube-connector` 21 (nouveau), `social-sync-worker` 20 → 30, `social-connections-routes` 13 → 16, `youtube-auth` 20, `youtube-data-client` 21, `youtube-analytics-client` 19, `youtube-demographics-client` 12, `youtube-provider` 9 | Fusionner les planchers sans jamais les baisser ; `public-rate` et `periodic-scheduler` sont aussi relevés par L4B (valeurs de `main` à conserver si plus hautes) |
| **Plan & index (`21` §8, `INDEX.md`)** | Ligne de clôture SAC écrite dans `21` §8 ; SAA/SAB déjà archivés | Reporter la ligne ; `INDEX.md` régénéré par le hook pré-commit |
| **Variables d'environnement** | Aucune nouvelle (`YOUTUBE_*` et `SOCIAL_YOUTUBE_MODE` posées en `SAA`) | Poser les valeurs `staging` (projet Google Cloud en mode *Testing*, refresh révoqué au bout de 7 jours, 100 testeurs) après intégration (D70, D127) |

**Fichiers partagés touchés (collisions possibles) :** `packages/test-kit/src/rights/expected-rights.ts`, `packages/test-kit/src/db/dataset.ts`, `packages/test-kit/src/guards.ts`, `packages/contracts/src/{elevated-operations,route-models,errors,backoffice-ops,open-campaigns}.ts`, `apps/api/src/{server,worker}.ts`, `apps/api/src/db/schema/{index,introspection,verification}.ts`, `apps/api/src/domains/maintenance/{periodic,repository}.ts`, `apps/api/src/platform/{auth-cookies,auth-tokens,member-rate,logger}.ts`, `apps/api/src/config/schema.ts`, `apps/api/.env.example`, `apps/api/db-tests/shards.ts` et les quatre `case-floors.ts`. Les 4 fichiers épinglés `PP-12` et `WRITE_ORIGIN_EXCEPTIONS` sont intacts.

**Reliquat avant `production` (hors fusion) :** `SABS-1` à `SABS-4`, `SABT-1` repris par `SAC-08`, `SABT-2` (éclats), `SACT-4` à `SACT-8`, `SACS-4` à `SACS-9`, `SA1-*` du plan Lot 6.1, passe manuelle `staging` contre Google réel (`SACT-5`), vérification OAuth Google (`D127`, juriste).

## 5. Checklist de remise
- [x] Branche préfixée `gemini-*`, aucun commit sur `main` ; la fusion de `main` dans la branche est un commit de fusion (jamais rebase ni squash)
- [ ] Aucune modification dans `.claude/` ni `CLAUDE.md` (à vérifier par l'orchestrateur sur `origin/main..HEAD`)
- [x] Tests exigés par SAA, SAB, SAC verts (local ciblé + CI `51201095379`, hors l'étape de nommage attendue sur push de branche)
- [x] Constats `bloquant` et `jalon` de la revue interne soldés
- [x] Aucun secret dans les commits, logs ou documents
- [ ] Recette fondateur : passe `staging` Google *Testing* à faire après la PR
