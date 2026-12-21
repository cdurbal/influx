# 08 — Lot 6.1 MVP : Découpage en Jalons (`SA-1` à `SA-4`), Sous-Jalons D77 (`SAA`–`SAJ`) et Commits Atomiques

> **Date :** 2026-12-16 · **Statut :** **Validé par le fondateur le 2026-12-16 (`DG-1` à `DG-14` toutes tranchées)**.
> **Branche cible :** `gemini-social-apis` (aucun merge vers `main`, contrôle qualité Claude par fiche de remise `.agents/templates/livraison-gemini.md`).
> **Livrable couvert :** Livrable 13 (Organisation du **Lot 6.1 MVP** en 4 jalons macro `SA-1` à `SA-4`, déclinés en 10 sous-jalons exécutables D77 `SAA` à `SAJ` de 5 à 7 commits chacun, conforme à la chaîne D77 `/lot-decoupe` → `/jalon-prepare` → `/jalon-run`).
> **Identifiants anti-collision :** Lot **`6.1`** (code `SA`) · Jalons macro `SA-1` à `SA-4` · Sous-jalons D77 `SAA` à `SAJ` (distincts de `L*`, `RU*`, `R2*` sur `main`) · Familles de tests `TSA1` à `TSA8`.

---

## 1. Vue d'ensemble du Lot 6.1 MVP (code `SA`)

| Jalon macro | Titre | Objectif métier | Sous-jalons D77 | Commits | Complexité | Décisions clés (toutes tranchées) |
|---|---|---|---|---:|---|---|
| **SA-1** | **Socle Social APIs, Sécurité OAuth & Connecteur YouTube** | Construire le socle commun (schéma `social.*`, RLS, AES-256-GCM, OAuth PKCE, contrat connecteurs, doublure `social-api-double`) et valider l'architecture avec le connecteur YouTube réel (Data + Analytics + purge 30 j / 24 h). | `SAA`, `SAB`, `SAC` | **20** | **Élevée (L)** | `DG-2`, `DG-5`, `DG-6`, `DG-10`, `DG-11` |
| **SA-2** | **Confidentialité Démographique, Projection Profils & UI Créateur** | Mettre en place le consentement démographique opt-in granulaire (révocation immédiate en SQL), projeter les métriques API dans Couches A/I, brancher l'export/effacement RGPD et livrer l'UX créateur complète. | `SAD`, `SAE` | **13** | **Moyenne–Élevée (M+)** | `DG-1`, `DG-2`, `DG-3` |
| **SA-3** | **Moteur de Scoring INFLUXX (Trust & Performance) & Exposition Marques** | Implémenter le moteur pur `packages/domain/src/scoring/` (avec `weights.ts` unique), les cohortes/benchmarks + recalcul worker, et exposer Trust Score + Performance Score (avec explications & confiance) aux créateurs et marques (profil ouvert Couche A et Couche I). | `SAF`, `SAG`, `SAH` | **19** | **Élevée (L)** | `DG-1`, `DG-4`, `DG-7`, `DG-8`, `DG-9` |
| **SA-4** | **Supervision Backoffice, Exploitation & Préparation Multi-Réseaux** | Outiller commerciaux et administrateurs (santé connecteurs/quotas, alertes `AL66`–`AL72`, revue anomalies `T6`, resynchro manuelle), préparer Google OAuth App Verification et livrer les gabarits d'extension Instagram/TikTok/Facebook. | `SAI`, `SAJ` | **11** | **Moyenne (M)** | `DG-12`, `DG-14` |
| **Total Lot 6.1 MVP** | | **1 lot cohérent en 4 jalons progressifs et testables en CI** | **10 sous-jalons D77** | **63** | | **`DG-1`–`DG-14` ✅** |

---

## 2. Détail des 4 jalons macro (`SA-1` à `SA-4`), sous-jalons D77 et commits atomiques

---

### JALON SA-1 (Lot 6.1 MVP) — Socle Social APIs, Sécurité OAuth & Connecteur YouTube

- **Objectif métier :** Prouver de bout en bout qu'un créateur peut connecter officiellement sa chaîne YouTube via OAuth 2.0 sécurisé, que ses jetons sont chiffrés au repos, que ses métriques de chaîne, de vidéos (VOD vs Shorts) et de démographie sont collectées/historisées dans le respect des quotas et de la politique YouTube 30 j / 7 j, et que toute la chaîne est testable sans appel externe réel (`16` RG148).
- **Périmètre fonctionnel :** `03-spec-auth-collecte-normalisation.md` (`RG-SA01`–`RG-SA35`), `06-etude-technique-youtube.md`.
- **Périmètre technique :** Schéma SQL `social.*` + RLS/P7/T2, `platform/token-cipher.ts` (AES-256-GCM + AAD), config Zod + `.env.example`, routes OAuth API + relais `apps/web`, `SocialProviderRegistry`, `YouTubeProvider` (Data v3 + Analytics v2), worker `E-7` (`social.sync_accounts`) & `E-9` (`social.purge_retention`), `packages/test-kit/src/social-api-double.ts`.
- **Dépendances :** Lots 0 à 3ter clos sur `main` ; arbitrages `DG-2`, `DG-5`, `DG-6`, `DG-10`, `DG-11`.
- **Hors périmètre :** Consentements démographiques et projection Couche A/I (`SA-2`), scoring (`SA-3`), UI backoffice (`SA-4`), connecteurs Instagram/TikTok/Facebook (`SA-5`+).
- **Critères d'acceptation :** `CA-SA01` à `CA-SA05`, T2 RLS vert sur toutes les tables `social.*`, T11/T13 (zéro fuite de token en log/erreur/bundle), `pnpm check` vert 3 fois de suite.
- **Risques :** Révocation 7 j des refresh tokens en mode *Testing* Google Cloud (`staging`) ; détection Brand Account / Studio Channel Permissions ; collisions de numéros de migrations SQL avec `main` (listés dans la fiche de remise).

#### Jalon `SAA` — Socle SQL `social.*`, RLS/T2, Chiffrement AES-256-GCM & Configuration (6 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAA-01` | `feat(db): add social schema, roles, providers and oauth tables with RLS` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : schéma `social`, rôle `influx_social_definer`, `social.providers` (seed YouTube), `social.oauth_states`, `social.connections` (contrainte unique anti-usurpation), `social.connection_history`, `social.oauth_tokens` (RLS `USING(false)`), fonctions `SECURITY DEFINER`, `expected-rights.ts` (T2). |
| `SAA-02` | `feat(db): add social sync jobs, quota buckets and normalized snapshot tables` | `pro` | `expert-database` | **Oui** | Migration SQL : `social.sync_jobs` (`FOR UPDATE SKIP LOCKED`), `social.quota_usage_buckets`, `social.account_snapshots`, `social.content_items`, `social.content_metric_snapshots`, `social.audience_demographics_snapshots`, opérations élevées `E-7`/`E-9` (`ELEVATED_OPERATIONS`), index justifiés, tests T2/T4/T6. |
| `SAA-03` | `feat(api): add AES-256-GCM token cipher with AAD binding and key rotation` | `pro-deep` | `dev-react-node` | Non | `apps/api/src/platform/token-cipher.ts` (`encrypt`/`decrypt`, IV 96b aléatoire, AAD compte/ligne/réseau, clés multi-`kid`), tests unitaires de falsification AAD/tag/rotation. |
| `SAA-04` | `feat(api): add social API environment config, validation and log redaction` | `standard` | `dev-react-node` | Non | `apps/api/src/config/schema.ts` (`SOCIAL_TOKEN_ENCRYPTION_KEYS`, `SOCIAL_YOUTUBE_MODE`, `YOUTUBE_OAUTH_*`, `YOUTUBE_API_BASE_URL` loopback dev seul), `.env.example`, extension `REDACTED_PATHS` dans `platform/logger.ts`, tests config D70/T11/T13. |
| `SAA-05` | `feat(contracts): add social connection, sync and provider Zod contracts` | `standard` | `dev-react-node` | Non | `packages/contracts/src/social.ts`, mise à jour `route-models.ts` et `errors.ts` (codes fermés `external_account_already_linked`, `oauth_state_mismatch`, `account_type_ineligible`, etc.), Drizzle `apps/api/src/db/schema/social.ts` + parité `drizzle-schema.test.ts`. |
| `SAA-06` | `test(test-kit): add loopback social API test double for OAuth and YouTube` | `standard` | `dev-react-node` | Non | `packages/test-kit/src/social-api-double.ts` (serveur loopback émulant OAuth token/revoke, `channels.list`, `playlistItems.list`, `videos.list`, `reports.query`, injection 429/invalid_grant/thresholding), tests unitaires de la doublure. |

#### Jalon `SAB` — Socle OAuth PKCE, Contrat Connecteurs & Routes API/Relais (7 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAB-01` | `feat(api): add modular social provider contracts and provider registry` | `pro` | `dev-react-node` | Non | `apps/api/src/domains/social/contracts.ts`, `errors.ts`, `registry.ts` (interfaces par capacités + classification d'erreurs + circuit breaker par provider). |
| `SAB-02` | `feat(api): add __Host-influx-social-oauth cookie and PKCE state repository` | `pro-deep` | `dev-react-node` | Non | Ajout 5e cookie fermé dans `platform/auth-cookies.ts` (`SameSite=Lax`, 10 min) + `domains/social/oauth-state.ts` (PKCE S256, consommation atomique unique, zéro open redirect). |
| `SAB-03` | `feat(api): add OAuth start and complete endpoints with anti-usurpation guards` | `pro-deep` | `dev-react-node` | Non | `POST /v1/me/social/connections/:network/oauth/start`, `POST /v1/me/social/oauth/:network/complete` (double vérification session+cookie+state, révocation immédiate si `external_account_already_linked` + audit + alerte `AL71`). |
| `SAB-04` | `feat(api): add social connection list, disconnect and on-demand sync endpoints` | `standard` | `dev-react-node` | Non | `GET /v1/me/social/connections`, `DELETE /v1/me/social/connections/:id` (effacement synchrone tokens + job `revocation_cleanup`), `POST /v1/me/social/connections/:id/sync` (rate-limit 1/6 h). |
| `SAB-05` | `feat(web): add OAuth callback route handler and internal relay helpers` | `pro` | `dev-react-node` | Non | `apps/web/src/app/api/social/oauth/[network]/callback/route.ts` (`303 See Other`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, zéro token au navigateur), tests d'intégration relais. |
| `SAB-06` | `feat(api): add social sync job queue, quota buckets and worker E-7/E-9 loops` | `pro` | `dev-react-node` | Non | `domains/social/sync-worker.ts` (claim `FOR UPDATE SKIP LOCKED`, refresh proactif, quotas 80 % réserve, backoff, collecte partielle, recovery >10 min) + `retention-worker.ts` (purge 30 j / 24 h révocation) branchés dans `worker.ts`. |
| `SAB-07` | `test(api): add database and security integration tests for OAuth and sync core` | `standard` | `testeur` | Non | `db-tests/social-oauth-and-sync.test.ts` couvrant `CA-SA01` à `CA-SA05`, anti-CSRF, anti-replay, usurpation, chiffrement AAD, isolation `influx_advertiser`, planchers `case-floors.ts`. |

#### Jalon `SAC` — Connecteur de Référence YouTube (`YouTubeProvider`) (7 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAC-01` | `feat(api): implement YouTube OAuth client and channel identity verification` | `pro` | `dev-react-node` | Non | `domains/social/providers/youtube/auth.ts` (Google OAuth 2.0 + PKCE + `revoke` + `channels.list?mine=true`, gestion Brand Account / Studio Permissions / absence de chaîne / `hiddenSubscriberCount`). |
| `SAC-02` | `feat(api): implement YouTube Data API v3 channel and recent videos fetcher` | `standard` | `dev-react-node` | Non | `domains/social/providers/youtube/data-client.ts` (`channels.list`, `playlistItems.list` sur `UU...`, `videos.list` par lots de 50, exclusion privées/non répertoriées, comptage exact des unités de quota). |
| `SAC-03` | `feat(api): implement YouTube Analytics API v2 performance and format split client` | `pro` | `dev-react-node` | Non | `domains/social/providers/youtube/analytics-client.ts` (`reports.query` : vues, likes, commentaires, partages, rétention, `subscribersGained`/`Lost`, séparation `creatorContentType` Shorts vs VOD vs Live, gestion `partial_scopes`). |
| `SAC-04` | `feat(api): implement YouTube Analytics demographics client with D15 minor filter` | `pro` | `dev-react-node` | Non | Extraction `country` + `ageGroup` + `gender` en requêtes séparées, filtrage strict `age13-17` avant persistance (`RG-SA34`), agrégation `45+`, détection `restricted_by_threshold` (jamais 0). |
| `SAC-05` | `feat(api): wire YouTubeProvider into registry, D61 projection and retention 30d` | `pro` | `dev-react-node` | Non | Normalisation vers `social.*`, calcul D61 (`followers_count`, `posts_last_30_days`, `avg_comments_last_12`), marquage `retention_expires_at = +30j` et `reach/impressions/saves = unavailable_by_api`. |
| `SAC-06` | `feat(db): extend verification badges and profiles for official_api provenance` | `pro` | `expert-database` | **Oui** | Migration SQL : ajout de `official_api` / `oauth_official` selon arbitrage `DG-2` sur `profiles.creator_social_accounts`, `creator_public_networks` (déblocage `engagement_band`), `creator_network_metrics_history` et `verification.badges` (T2). |
| `SAC-07` | `test(api): add full YouTube connector integration and quota/retention tests` | `standard` | `testeur` | Non | Tests bout-en-bout contre `social-api-double` : VOD/Shorts, thresholding, `hiddenSubscriberCount`, quota 80 % + `429`, `invalid_grant`, purge 24 h / 30 j, écart déclaré > 30 % (`AL68`). |

---

### JALON SA-2 (Lot 6.1 MVP) — Confidentialité Démographique, Projection Profils & UI Créateur

- **Objectif métier :** Donner au créateur la maîtrise complète et transparente de ses connexions sociales et de la confidentialité de sa démographie (opt-in granulaire révocable instantanément en SQL), tout en conservant intacte la séparation Couches A/I/N et la conformité RGPD (export & effacement).
- **Périmètre fonctionnel :** `04-spec-confidentialite-et-consentements.md` (`RG-CONF01`–`RG-CONF24`), évolution « Mes réseaux » (`D100`/`D107`).
- **Périmètre technique :** Tables `social.audience_sharing_consents` + `consent_events`, mise à jour `profiles.refresh_creator_public_line_audience()`, porte `social.creator_revealed_social_view()`, mise à jour `privacy.export_document` & `privacy.execute_request`, routes `/sharing-consents`, écrans KEO Emerald dans `apps/web` + parcours Playwright E2E.
- **Dépendances :** Lot `SA-1` clos ; arbitrages `DG-1`, `DG-2`, `DG-3`.
- **Hors périmètre :** Calcul et affichage des Trust & Performance Scores (`SA-3`), backoffice (`SA-4`).
- **Critères d'acceptation :** `CA-CONF01` à `CA-CONF04`, zéro exposition démographique API sans opt-in, révocation SQL < 1 transaction, export/effacement RGPD testés, budget E2E ≤ 20 s/jalon, WCAG AA FR/EN.
- **Risques :** Régression sur le carrousel d'audience existant (`D110`) ou sur la recherche par pays `F6` (tests de non-régression obligatoires sur `0350`/`0351`).

#### Jalon `SAD` — Consentements Démographiques SQL, Projection Couches A/I & RGPD (6 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAD-01` | `feat(db): add audience_sharing_consents tables, append-only log and RLS` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : `social.audience_sharing_consents` (4 dimensions, défaut `false` API), `social.audience_sharing_consent_events` (append-only, triggers), audit `social.audience_consent_changed`, `expected-rights.ts`. |
| `SAD-02` | `feat(db): filter creator public audience projection by sharing consents` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : évolution `profiles.refresh_creator_public_line_audience()` pour prioriser la source API officielle lorsqu'active **et** masquer immédiatement toute dimension à `false` dans `creator_public_networks` et `creator_public_audience`. |
| `SAD-03` | `feat(db): add revealed social view door and extend GDPR export and erasure` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : fonction SQL prête pour Lot 4 (`social.creator_revealed_social_view()`), mise à jour `privacy.export_document` (connexions + consentements, hors tokens/anomalies) et `privacy.execute_request` (purge `social.*`). |
| `SAD-04` | `feat(api): add creator demographic sharing consent endpoints and projection` | `standard` | `dev-react-node` | Non | `GET/PATCH /v1/me/social/accounts/:id/sharing-consents`, contrats `@influx/contracts`, mise à jour de l'aperçu créateur (`CreatorPreviewTabs` avant/après). |
| `SAD-05` | `feat(api): enforce provenance labels and zero-leak checks on brand Layer A` | `pro` | `dev-react-node` | Non | Mise à jour `public-projection.ts` et `creator-search-profile` : provenance `official_api` / `official_api_stale` / `agent_observed` / `declared`, test TM11/T1 anti-fuite handle/URL/exact/démographie non consentie. |
| `SAD-06` | `test(api): add DB tests for consent opt-in, instant revocation and GDPR` | `standard` | `testeur` | Non | `db-tests/social-consents-and-privacy.test.ts` couvrant `CA-CONF01`–`CA-CONF04`, non-régression `D110` et `F6`, export & effacement `D72`. |

#### Jalon `SAE` — Interfaces Créateur `apps/web` (Connexion OAuth, Confidentialité & E2E) (7 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAE-01` | `feat(web): add FR/EN i18n keys for social OAuth, sync states and consents` | `fast` | `dev-react-node` | Non | Clés bilingues complètes FR/EN (`apps/web/src/locales/`), mentions YouTube ToS / Google Privacy, aucune chaîne en dur, parité vérifiée. |
| `SAE-02` | `feat(web): add YouTube OAuth connect, status and disconnect UI in Mes réseaux` | `standard` | `dev-react-node` | Non | Évolution `VerificationHubScreen.tsx` & `CreatorNetworksFields.tsx` (KEO Emerald, 100 % tokens) : bouton « Connecter YouTube », affichage scopes demandés, état connexion/reconnexion/permissions partielles, déconnexion confirmée, bouton actualiser (6 h). |
| `SAE-03` | `feat(web): add granular demographic sharing consent panel per network` | `standard` | `dev-react-node` | Non | Composant `AudienceSharingConsentPanel.tsx` intégré à l'étape 4 / « Mes réseaux » : 4 interrupteurs indépendants, mention « de votre audience » (`RG55`), note d'effet sur filtre `F6`, mention « sans impact sur vos scores », WCAG AA. |
| `SAE-04` | `feat(web): update creator preview (avant/après) with API provenance and consents` | `standard` | `dev-react-node` | Non | `CreatorPreviewTabs.tsx` & `ProfileBody.tsx` : distinction visuelle + textuelle `API officielle` vs `Constaté` vs `Déclaré`, masquage dynamique des dimensions non consenties. |
| `SAE-05` | `feat(web): surface API provenance and fresh dates on brand anonymous profile` | `standard` | `dev-react-node` | Non | Mise à jour `AnonymousProfileScreen.tsx` & `PhotoCard.tsx` : affichage provenance/fraîcheur (icône + libellé), respect strict `RG48` (aucun handle/URL/chiffre brut). |
| `SAE-06` | `test(web): add unit and accessibility tests for social connect and consents` | `standard` | `dev-react-node` | Non | Tests Vitest composants + contrastes/ARIA (`axe-core` / états chargement, erreur, déconnexion). |
| `SAE-07` | `test(e2e): add Playwright journeys for YouTube OAuth and demographic consent` | `standard` | `testeur` | Non | Parcours E2E Playwright contre `social-api-double` (connexion → synchro → défaut privé vérifié côté marque → opt-in pays → retrait immédiat vérifié côté marque → déconnexion) dans le budget ≤ 20 s. |

---

### JALON SA-3 (Lot 6.1 MVP) — Moteur de Scoring INFLUXX (Trust & Performance) & Exposition Marques

- **Objectif métier :** Calculer de manière explicable, équitable (micro vs méga, VOD vs Shorts) et indépendante du matching (`D11`) les deux indicateurs phares **INFLUXX Trust Score (/100)** et **INFLUXX Performance Score (/100)**, et les rendre exploitables par les créateurs et les marques.
- **Périmètre fonctionnel :** `05-spec-scoring-trust-et-performance.md` (`RG-SC01`–`RG-SC05`, `CA-SC01`–`CA-SC03`).
- **Périmètre technique :** Moteur pur `packages/domain/src/scoring/` (`trust.ts`, `performance.ts`, `benchmarks.ts`, `composite.ts`, `explanations.ts`), tables SQL `social.score_snapshots`, `benchmark_priors`, `benchmark_cohorts`, `anomaly_signals`, worker `E-8` (`social.compute_scores` + `benchmark_refresh`), exposition API & UI créateur/marque + E2E.
- **Dépendances :** Lot `SA-1` et Lot `SA-2` clos ; arbitrages `DG-1`, `DG-4`, `DG-7`, `DG-8`, `DG-9`.
- **Hors périmètre :** Algorithme d'adéquation campagne ↔ créateur (`D11`), modification du tri par défaut de recherche, interface de revue d'anomalies backoffice (`SA-4`).
- **Critères d'acceptation :** 100 % des exemples chiffrés (`05` §4) et cas limites couverts par corpus de tests déterministes ; 0 pt d'impact du consentement démographique ; aucune métrique brute exposée dans les explications Couche A.

#### Jalon `SAF` — Moteur Pur Trust Score & Performance Score + Priors (6 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAF-01` | `feat(domain): add centralized scoring weights and Trust Score engine (T1-T6)` | `pro-deep` | `dev-react-node` | Non | **`packages/domain/src/scoring/weights.ts` (fichier unique et versionné de toutes les pondérations, barèmes et seuils, `DG-8` / `RG-SC06`)** + `trust.ts` & `anomalies.ts` : barème `trust-v1.0`, cas froid neutre (`7/10`), détection `ANOM_*`, gestion `reviewed_benign`, statuts `computed|partial|stale|unverified`. |
| `SAF-02` | `feat(domain): add peer-group percentile interpolation and cohort fallback engine` | `pro-deep` | `dev-react-node` | Non | `packages/domain/src/scoring/benchmarks.ts` : échelle de repli 3 niveaux (`N_min` lu depuis `weights.ts`), interpolation piecewise-linear sur priors versionnés, winsorisation `P99`. |
| `SAF-03` | `feat(domain): add Performance Score engine (D1-D4), dynamic weights and format split` | `pro-deep` | `dev-react-node` | Non | `packages/domain/src/scoring/performance.ts` : consomme exclusivement `weights.ts` (`35/30/25/10`, sous-poids, `α`, seuils), médianes, IQR/médiane, hit-rate 60 %, redistribution dynamique si dimension manquante (`≠ 0`), séparation stricte VOD/Shorts. |
| `SAF-04` | `feat(domain): add multi-network composite score and Layer A/I explanation generator` | `pro` | `dev-react-node` | Non | `packages/domain/src/scoring/composite.ts` & `explanations.ts` : pondération logarithmique `log10(followers) × γ_conf` et seuil disparité lus depuis `weights.ts`, fragments traduisibles sans valeur brute en Couche A. |
| `SAF-05` | `test(domain): add exhaustive scoring corpus, weight invariants and edge-case tests` | `standard` | `testeur` | Non | Suite déterministe couvrant invariants de `weights.ts` (sommes exactes = 100 / 1.0, `formula_version`), micro vs méga, Shorts vs VOD, données manquantes, `insufficient_data` (< 5 posts), cas froid, zéro pénalité confidentialité. |
| `SAF-06` | `feat(contracts): add Trust Score and Performance Score Zod response contracts` | `standard` | `dev-react-node` | Non | `packages/contracts/src/scoring.ts` : schémas stricts Couche A (aucune donnée brute), Couche I (détail par format), Vue Créateur (conseils d'amélioration) et Vue Backoffice (détail `T6`). |

#### Jalon `SAG` — Persistance SQL des Scores, Cohortes & Worker `E-8` (6 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAG-01` | `feat(db): add score_snapshots, benchmark_priors, cohorts and anomaly_signals tables` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : 4 tables dans `social.*` avec RLS forcée, seed `benchmark_priors` v1 YouTube (`long_video` + `short_video` × 5 `audience_tier`), opération `E-8` (`social.compute_scores`), `expected-rights.ts`. |
| `SAG-02` | `feat(db): project current Trust and Performance scores to Layer A storefront` | `pro-deep` | `expert-database` | **Oui** | Migration SQL : colonnes dérivées bornées sur `profiles.creator_public_networks` et `creator_public_profiles` (`trust_score`, `trust_status`, `perf_score`, `perf_status`, `score_confidence`, `score_explanation_codes` sans donnée brute), mise à jour `profiles.creator_layer_a()` (contrôle `10` RG82). |
| `SAG-03` | `feat(api): implement worker E-8 score computation and weekly cohort refresh` | `pro` | `dev-react-node` | Non | `domains/social/score-worker.ts` : déclenchement post-sync / post-badge / post-déconnexion / post-revue anomalie, tâche hebdomadaire `benchmark_refresh` filtrée `TrustScore ≥ 50`. |
| `SAG-04` | `feat(api): expose creator score breakdown and brand Layer A/I score views` | `standard` | `dev-react-node` | Non | `GET /v1/me/social/scores`, extension `creator-search-profile` (et `creator-search` selon `DG-4`), intégration `privacy.export_document` (scores utilisateur, hors signaux internes `anomaly_signals`). |
| `SAG-05` | `feat(api): add anomaly alert AL69 emission without automatic sanction` | `standard` | `dev-react-node` | Non | Création de `social.anomaly_signals` + alerte `AL69` lorsque déduction `T6 ≥ 4 pts`, jamais de suspension ou mention accusatoire. |
| `SAG-06` | `test(api): add DB integration tests for score persistence, cohorts and Layer A isolation` | `standard` | `testeur` | Non | `db-tests/social-scoring.test.ts` : `CA-SC01`–`CA-SC03`, T1 anti-fuite Couche A, recalcul sur déconnexion/badge/anomalie bénigne. |

#### Jalon `SAH` — UI Scores Créateur & Marque (`apps/web`) + E2E (7 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAH-01` | `feat(web): add FR/EN i18n keys for Trust Score, Performance Score and explanations` | `fast` | `dev-react-node` | Non | Vocabulaire pédagogique FR/EN conforme `D34` (zéro promesse « sans faux abonnés » ni « ROI garanti »), fragments explicatifs et états `insufficient_data` / `unverified` / `stale`. |
| `SAH-02` | `feat(web): build shared KEO ScoreGauge and ScoreExplanation UI components` | `standard` | `dev-react-node` | Non | Composants accessibles (100 % tokens KEO Emerald, contraste AA, jamais la couleur seule, `InfoTip` confiance + période de référence + facteurs explicatifs). |
| `SAH-03` | `feat(web): display creator Trust and Performance score breakdown in creator space` | `standard` | `dev-react-node` | Non | Vue détaillée dans « Mes réseaux » et « Mon profil » : scores par réseau + détail VOD/Shorts + leviers concrets d'amélioration (ex. « Connectez Analytics », « 3 vidéos restantes avant calcul »). |
| `SAH-04` | `feat(web): display Trust and Performance scores on brand anonymous profile` | `standard` | `dev-react-node` | Non | Intégration dans `ProfileBody.tsx` (profil ouvert uniquement, `PhotoCard` inchangée par `DG-9`/`D101`) : scores par réseau, score global si ≥ 2 réseaux + indicateur de disparité, facteurs explicatifs, état honnête « Historique en cours ». |
| `SAH-05` | `feat(web): update creator preview (avant/après) with format breakdown` | `standard` | `dev-react-node` | Non | Mise à jour `CreatorPreviewTabs.tsx` pour montrer exactement ce que la marque verra avant et après révélation. |
| `SAH-06` | `test(web): add unit and a11y tests for score display components` | `standard` | `dev-react-node` | Non | Tests Vitest sur tous les états (`computed`, `partial`, `stale`, `insufficient_data`, `unverified`, multi-réseaux contrastés). |
| `SAH-07` | `test(e2e): add Playwright journeys for creator and brand score visualization` | `standard` | `testeur` | Non | Parcours E2E complet : synchro YouTube → calcul Trust + Performance (VOD & Shorts) → vérification côté créateur et côté marque (Couche A, zéro fuite brute), budget ≤ 20 s. |

---

### JALON SA-4 (Lot 6.1 MVP) — Supervision Backoffice, Exploitation & Préparation Multi-Réseaux

- **Objectif métier :** Donner aux commerciaux et administrateurs une visibilité opérationnelle complète (santé des connecteurs, quotas API, revue des anomalies `T6`, resynchronisation manuelle, alertes `AL66`–`AL72`), verrouiller les prérequis Google OAuth App Verification, et préparer l'atterrissage sans friction d'Instagram et TikTok.
- **Périmètre fonctionnel :** `02` §4.5 (`AL66`–`AL72`), `06` §5 (Google OAuth Verification), `07-strategie-multi-reseaux.md`.
- **Périmètre technique :** Routes `/v1/bo/social/*` (`aal2`), alertes `AL66`–`AL72` dans `ops` / `backoffice.alert_definitions`, écrans `apps/backoffice` (`AccountScreen`, `HealthScreen`, `HomeAlerts`), durcissement sécurité/tests `TSA1`–`TSA8`, runbook d'exploitation + gabarits Instagram/TikTok.
- **Dépendances :** Lots `SA-1` à `SA-3` clos ; arbitrages `DG-12`, `DG-14`.
- **Critères d'acceptation :** Un agent peut classer une anomalie `T6` et déclencher une resynchro journalisée ; un admin voit les quotas/erreurs YouTube sur `/sante-technique` ; toutes les alertes `AL66`–`AL72` sont évaluées ; `pnpm check` + `pnpm test:e2e` verts ; revue parallèle `testeur` + `expert-cybersecurite` sans constat bloquant.

#### Jalon `SAI` — Backoffice : Fiche Créateur Enrichie, Anomalies, Quotas & Alertes `AL66`–`AL72` (6 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAI-01` | `feat(db): register AL66-AL72 alert definitions and backoffice social doors` | `pro` | `expert-database` | **Oui** | Migration SQL : définitions `AL66`–`AL72` dans `backoffice.alert_definitions`, fonctions `SECURITY DEFINER` de lecture nominative journalisée et de classement d'anomalie `social.review_anomaly_signal()` (`aal2`), `expected-rights.ts`. |
| `SAI-02` | `feat(api): evaluate AL66-AL72 in worker monitor and expose /v1/bo/social routes` | `standard` | `dev-react-node` | Non | Intégration `AL66`–`AL72` dans `domains/ops/worker-monitor.ts` (respect D108), routes `/v1/bo/social/health`, `/v1/bo/accounts/:id/social`, `POST /v1/bo/social/connections/:id/sync`, `POST /v1/bo/social/anomalies/:id/review`. |
| `SAI-03` | `feat(backoffice): display OAuth state, sync history, scores and anomalies on creator sheet` | `standard` | `dev-react-node` | Non | Enrichissement `AccountCreatorBlocks.tsx` (`apps/backoffice`) : statut OAuth, dernière synchro, écarts déclaré/API, détail Trust/Performance, actions « Resynchroniser » et « Classer l'anomalie » (motifs typés). |
| `SAI-04` | `feat(backoffice): add social connectors health and API quotas panel in HealthScreen` | `standard` | `dev-react-node` | Non | Ajout bloc « Connecteurs sociaux & quotas » dans `/sante-technique` (`admin` seul) + libellés `AL66`–`AL72` dans `HomeAlerts.tsx` / `alert-words.ts`. |
| `SAI-05` | `feat(backoffice): display Trust and Performance scores in identified creator search` | `standard` | `dev-react-node` | Non | Enrichissement `IdentifiedResults.tsx` : affichage exact des scores et provenance API pour aider le commercial à constituer ses propositions INFLUXX. |
| `SAI-06` | `test(api): add backoffice social routes, aal2 enforcement and AL66-AL72 tests` | `standard` | `testeur` | Non | `db-tests/backoffice-social.test.ts` : contrôle `aal2`, journalisation des lectures/actions, zéro accès `agent` sur `/sante-technique`, déclenchement et clôture `AL66`–`AL72`. |

#### Jalon `SAJ` — Durcissement Sécurité, Conformité Google OAuth & Préparation Multi-Réseaux (5 commits)

| # | Titre imposé (Conventional Commits) | Profil | Agent | I-4 | Contenu vérifiable |
|---|---|---|---|---|---|
| `SAJ-01` | `test(api): add security regression suite TSA1-TSA8 for tokens, OAuth and leaks` | `pro-deep` | `testeur` | Non | Suite dédiée vérifiant T1 (zéro fuite Couche A), T2 (RLS `social.*`), T11 (secrets), T13 (logs sans token/PII), anti-SSRF, anti-CSRF/replay OAuth, purge 24 h / 30 j. |
| `SAJ-02` | `feat(api): add staging:check rules for social API keys and YouTube mode guard` | `standard` | `dev-react-node` | Non | Extension `apps/api/scripts/staging-check.ts` & `staging-check-rules.ts` : vérifie la cohérence `SOCIAL_TOKEN_ENCRYPTION_KEYS` / `SOCIAL_YOUTUBE_MODE` / `YOUTUBE_OAUTH_*` sans jamais imprimer de secret. |
| `SAJ-03` | `docs(social-apis): add Google OAuth App Verification checklist and staging runbook` | `fast` | `integrateur` | Non | Runbook opérateur (création projet Google Cloud `staging` vs `production`, script de screencast OAuth, textes Politique de confidentialité Limited Use, rotation `SOCIAL_TOKEN_ENCRYPTION_KEYS`). |
| `SAJ-04` | `feat(api): prepare multi-network extension hooks for Instagram and TikTok providers` | `standard` | `dev-react-node` | Non | Finalisation des hooks d'extension dans `SocialAuthProvider` (`selection_required` pour Facebook Pages, contrat `meta-data-deletion`, config `social.providers` désactivée `is_enabled=false` pour `instagram`/`tiktok`/`facebook`). |
| `SAJ-05` | `test(e2e): add end-to-end backoffice social supervision and anomaly review suite` | `standard` | `testeur` | Non | Parcours E2E backoffice complet + préparation de la fiche de remise Claude (`.agents/templates/livraison-gemini.md`) listant toutes les migrations, `DG-*`, deltas `case-floors.ts` et marqueurs I-4. |

---

## 3. Matrice de réconciliation prévue avec `main` (Protocole anti-collision)

À la clôture de chaque lot sur `origin/gemini-social-apis`, la fiche de remise (`.agents/templates/livraison-gemini.md`) fournira aux agents Claude :
1. **Numérotation des migrations SQL :** toutes les migrations `social.*` créées dans `SA-1`–`SA-4` seront listées pour réalignement séquentiel après le dernier `NNNN` de `main` (`check-migrations.ts`).
2. **Décisions `DG-1` à `DG-14` :** promues en `D*` définitifs dans `docs/mvp/decisions.md` et `CLAUDE.md` §9, et deltas reportés dans `docs/mvp/{00,03,04,07,08,10,15}` selon `docs/social-apis/README.md` §3.
3. **Marqueurs I-4 (`security-reviewed:`) :** contre-revue `expert-cybersecurite` obligatoire sur les 9 commits marqués **Oui** dans la colonne `I-4` (`SAA-01`, `SAA-02`, `SAC-06`, `SAD-01`, `SAD-02`, `SAD-03`, `SAG-01`, `SAG-02`, `SAI-01`) avant toute promotion en `production` (`D71`).
4. **Raccordement Lot 4 :** `social.creator_revealed_social_view()` livrée dès `SAD-03` s'intègre directement dans `matching.reveal_identity()` dès la livraison du Lot 4 sur `main`.
