# 02 — Architecture Fonctionnelle et Technique Cible du Socle Social, Contrats Connecteurs & Sécurité

> **Date :** 2026-12-16 · **Auteur :** Architecture & Sécurité (`architecte`, `expert-database`, `expert-integrations-api`, `expert-cybersecurite`)
> **Livrables couverts :** Livrables 4 (Architecture du socle commun), 5 (Contrats et responsabilités des connecteurs) et exigences transverses §9 (Sécurité, conformité et exploitation).
> **Contraintes héritées :** `CLAUDE.md` §5, `02-architecture-3-espaces.md`, `03-matrice-des-droits-et-rls.md` (P1–P10), `04-modele-de-donnees-mvp.md`, `env-secrets`, `D60`, `D64`, `D70`, `D71`, `D90`.

---

## 1. Principe directeur : séparation stricte en trois couches

Pour intégrer progressivement YouTube, Instagram, TikTok, Facebook et d'autres plateformes sans réécrire la plateforme à chaque réseau — **tout en évitant une abstraction artificielle qui masquerait leurs différences réelles** — l'architecture sépare rigoureusement :

1. **Le Socle Commun INFLUXX (`apps/api/src/domains/social/` + schéma SQL `social` + `platform/token-cipher.ts`)** : gestion des providers, machine à états OAuth, coffre chiffré des jetons, file de synchronisation et budgets de quotas, stockage normalisé & historisation, consentements démographiques, politiques de rétention, supervision et audit.
2. **Les Connecteurs Indépendants par Réseau (`apps/api/src/domains/social/providers/<network>/`)** : adaptateurs modulaires par **capacités** (`Auth`, `AccountMetrics`, `ContentMetrics`, `Demographics`) traduisant les appels API spécifiques et leurs erreurs vers les contrats communs, sans logique métier de scoring, de confidentialité ni d'UI.
3. **Les Services Métier Consommateurs (`packages/domain/src/scoring/`, `domains/profiles/`, `domains/search/`, `domains/verification/`, `domains/backoffice/`)** : calcul des Trust & Performance Scores sur les données normalisées, projection Couche A/I filtrée par consentement, liaison aux badges, affichage et supervision commerciale.

```mermaid
flowchart TB
  subgraph Fronts["Fronts Next.js (zéro clé API / zéro token)"]
    Web["apps/web<br/>(Espace Créateur · Recherche Marque)"]
    BO["apps/backoffice<br/>(Fiche Créateur · Santé Connecteurs · Alertes)"]
  end

  subgraph Relay["packages/web-platform"]
    R["Relais HTTP interne (x-influx-internal)<br/>+ OAuth callback relay (SameSite=Lax)"]
  end

  subgraph API["apps/api (Fastify 5 · Node ≥ 24.12 · sans build)"]
    SocialRoutes["domains/social/routes.ts<br/>(OAuth init/callback · Disconnect · Consents · On-demand sync)"]
    Cipher["platform/token-cipher.ts<br/>(AES-256-GCM · AAD · kid rotation)"]
    Registry["domains/social/registry.ts<br/>(SocialProviderRegistry)"]
    ScoringDomain["packages/domain/src/scoring/<br/>(Trust Score & Performance Score purs)"]
  end

  subgraph Worker["apps/api/src/worker.ts (Service Railway distinct)"]
    SyncRunner["domains/social/sync-worker.ts<br/>(E-7 social.sync_accounts · FOR UPDATE SKIP LOCKED)"]
    ScoreRunner["domains/social/score-worker.ts<br/>(E-8 social.compute_scores)"]
    RetentionRunner["domains/social/retention-worker.ts<br/>(E-9 social.purge_retention · 30j/7j)"]
  end

  subgraph Providers["Adaptateurs Indépendants (node:crypto + boundedFetch)"]
    YT["providers/youtube/<br/>(Data v3 + Analytics v2)"]
    IG["providers/instagram/<br/>(Phase 2 — IG Login / Graph)"]
    TT["providers/tiktok/<br/>(Phase 3 — Display v2)"]
    FB["providers/facebook/<br/>(Phase 4 — Pages Insights)"]
    DBL["@influx/test-kit<br/>social-api-double (CI / E2E)"]
  end

  subgraph PG["PostgreSQL / Supabase (RLS forcée · zéro BYPASSRLS)"]
    SocDB["Schéma social.*<br/>(connections · tokens · sync_jobs · snapshots · consents · scores)"]
    ProfDB["Schéma profiles.*<br/>(creator_social_accounts · creator_public_networks)"]
    VerDB["Schéma verification.*<br/>(badges)"]
    OpsDB["Schémas ops.* & audit.*<br/>(periodic_runs · AL66–AL72 · registre chaîné)"]
  end

  Web --> R --> SocialRoutes
  BO --> R --> SocialRoutes
  SocialRoutes --> Cipher --> SocDB
  SocialRoutes --> Registry
  SyncRunner --> Cipher
  SyncRunner --> Registry
  Registry --> YT & IG & TT & FB
  Registry -. "development / CI uniquement" .-> DBL
  SyncRunner --> SocDB --> ScoreRunner --> ScoringDomain --> SocDB
  SocDB -->|"Projection SQL (consentement + bandes)"| ProfDB
  SocDB --> VerDB
  SyncRunner & ScoreRunner & RetentionRunner --> OpsDB
```

---

## 2. Contrats modulaires des connecteurs (zéro abstraction artificielle)

### 2.1 Pourquoi un contrat découpé par capacités plutôt qu'une interface unique ?

Les API sociales sont fondamentalement hétérogènes :
- **YouTube** expose OAuth 2.0 + Data API v3 + Analytics API v2 (démographie, partages, `creatorContentType` Shorts/VOD, quotas en unités/jour, rétention max 30 j).
- **TikTok Display API v2** expose OAuth 2.0 avec **permissions partiellement refusables par l'utilisateur**, accès 24 h / refresh 365 j, stats publiques basiques et liste de vidéos, mais **zéro démographie et zéro portée**.
- **Instagram API** n'accepte que les comptes Business/Creator, bloque la démographie sous 100 abonnés, et requiert une App Review Meta.
- **Facebook** ne supporte plus les profils personnels (Pages uniquement, Page Access Token).

En conséquence, un connecteur s'enregistre avec un **descripteur de capacités déclaratif** et n'implémente **que les interfaces qu'il supporte réellement**. Aucun connecteur ne lève de `NotImplementedError` à l'exécution.

### 2.2 Interfaces TypeScript cibles (`apps/api/src/domains/social/contracts.ts`)

```ts
export type SocialNetworkCode = "youtube" | "instagram" | "tiktok" | "facebook";

export type MetricAvailability =
  | "available"
  | "unavailable_by_api"      // API ne fournit pas cette métrique (ex. TikTok Display -> démographie)
  | "restricted_by_threshold" // Seuil plateforme non atteint (ex. YouTube/IG < seuil confidentialité)
  | "permission_denied"       // Scope refusé ou révoqué par le créateur (ex. TikTok partial grant)
  | "account_type_ineligible" // Ex. compte Instagram personnel, chaîne Brand sans propriétaire
  | "hidden_by_owner";        // Ex. YouTube hiddenSubscriberCount = true

export type NormalizedContentFormat =
  | "long_video"
  | "short_video"
  | "image"
  | "carousel"
  | "live"
  | "text"
  | "unknown";

export type SocialProviderCapabilities = {
  readonly ownershipVerification: boolean;
  readonly accountMetrics: boolean;
  readonly contentMetrics: boolean;
  readonly contentFormatSplit: boolean;
  readonly demographics: {
    readonly country: boolean;
    readonly age: boolean;
    readonly gender: boolean;
  };
  readonly supportsPartialScopeGrant: boolean;
  readonly supportsTokenRefresh: boolean;
  readonly supportsRemoteRevocation: boolean;
  /** Durée max de rétention autorisée des données brutes sans rafraîchissement (ex. 30 pour YouTube). */
  readonly maxRetentionDaysWithoutRefresh: number | null;
  /** Délai max de purge après révocation utilisateur (ex. 24 h en interne pour contrainte YouTube ≤ 7 j). */
  readonly revocationPurgeSlaHours: number;
};

/** 1. Contrat obligatoire de tout connecteur OAuth. */
export interface SocialAuthProvider {
  readonly networkCode: SocialNetworkCode;
  readonly apiVersion: string;
  readonly capabilities: SocialProviderCapabilities;
  readonly isConfigured: boolean;

  buildAuthorizationUrl(input: {
    readonly state: string;
    readonly codeChallenge: string;
    readonly redirectUri: string;
    readonly locale: "fr" | "en";
    readonly requestedScopes: readonly string[];
  }): URL;

  exchangeAuthorizationCode(input: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }): Promise<ProviderResult<OAuthTokenSet>>;

  refreshAccessToken?(input: {
    readonly refreshToken: string;
  }): Promise<ProviderResult<OAuthTokenSet>>;

  revokeToken?(input: {
    readonly token: string;
    readonly tokenTypeHint: "access_token" | "refresh_token";
  }): Promise<ProviderResult<null>>;

  fetchConnectedIdentity(input: {
    readonly accessToken: string;
    readonly grantedScopes: readonly string[];
  }): Promise<ProviderResult<ConnectedExternalIdentity>>;
}

/** 2. Contrat optionnel — Statistiques de compte (instantané + agrégat fenêtre). */
export interface SocialAccountMetricsProvider {
  fetchAccountMetrics(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly windowStartUtc: string; // YYYY-MM-DD
    readonly windowEndUtc: string;   // YYYY-MM-DD
  }): Promise<ProviderResult<NormalizedAccountMetricsSnapshot>>;
}

/** 3. Contrat optionnel — Contenus récents et métriques par contenu. */
export interface SocialContentMetricsProvider {
  fetchRecentContents(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly publishedSinceUtc: string;
    readonly maxItems: number;
  }): Promise<ProviderResult<NormalizedContentBatch>>;
}

/** 4. Contrat optionnel — Démographie agrégée d'audience (YouTube, IG, FB ; absent sur TikTok Display). */
export interface SocialDemographicsProvider {
  fetchAudienceDemographics(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly windowStartUtc: string;
    readonly windowEndUtc: string;
  }): Promise<ProviderResult<NormalizedDemographicsSnapshot>>;
}

export type SocialProvider = SocialAuthProvider & {
  readonly accountMetrics?: SocialAccountMetricsProvider;
  readonly contentMetrics?: SocialContentMetricsProvider;
  readonly demographics?: SocialDemographicsProvider;
};
```

### 2.3 Taxonomie fermée des erreurs connecteurs (`ProviderError`)

Toute erreur HTTP, réseau ou métier retournée par un fournisseur est normalisée **dans l'adaptateur** avant d'atteindre le socle commun :

| Code `ProviderErrorCode` | Nature | Effet sur le socle commun |
|---|---|---|
| `oauth_access_denied` | Utilisateur a refusé l'écran de consentement | Clôture propre du flux OAuth sans erreur serveur, message utilisateur clair. |
| `oauth_invalid_grant` / `token_revoked` | Token révoqué ou expiré définitivement | Passage connexion à `revoked` ou `reauth_required`, arrêt des retries, alerte créateur + déclenchement du compte à rebours de purge (ex. 24 h / 7 j). |
| `insufficient_scope` | Permission partielle ou manquante | Collecte dégradée pour les seuls scopes actifs ; métriques manquantes marquées `permission_denied` (jamais `0`) ; statut connexion `partial_scopes`. |
| `account_not_found` / `account_suspended` | Chaîne/compte supprimé ou suspendu chez le tiers | Passage connexion à `external_unavailable`, gel de la synchro, alerte backoffice `AL70`, jamais de suppression brutale du profil INFLUXX. |
| `account_type_ineligible` | Ex. Brand Account délégué YouTube Studio, compte IG personnel | Refus explicite au branchement avec guide de remédiation FR/EN. |
| `quota_exceeded` / `rate_limited` | 429 ou quota journalier atteint (`quotaExceeded`) | Pause de la catégorie provider jusqu'à `retryAfterSeconds` (ou reset minuit PT pour YouTube), remise en file sans incrémenter l'échec fatal, alerte `AL66`. |
| `provider_unavailable` / `timeout` | 5xx, timeout `boundedFetch` (10 s), erreur réseau | Retry exponentiel avec jitter + circuit breaker par provider (`5` échecs consécutifs → ouverture `60 s`, half-open). |
| `invalid_payload` | Réponse JSON hors schéma Zod strict du connecteur | Échec non-retryable de la tentative, journalisation sanitizée (jamais de payload brut en log, D60), alerte `AL67`. |

---

## 3. Architecture des données — Schéma PostgreSQL `social`

Conformément à `03` P1–P7 et `04` §1 : **un schéma dédié `social`**, rien dans `public`, `ENABLE` + `FORCE ROW LEVEL SECURITY` sur **toutes** les tables, `REVOKE ALL FROM public`, **aucun `GRANT` au rôle `influx_advertiser`**, zéro `BYPASSRLS`, et déclaration obligatoire de chaque table dans `expected-rights.ts` (CI T2).

### 3.1 Rôles et opérations élevées (`03` §P7)

| Rôle Postgres | Usage | Accès sur `social.*` |
|---|---|---|
| `influx_advertiser` | Marque (session web) | **AUCUN DROIT** (pas même `USAGE` sur le schéma `social`). Lit uniquement les projections dérivées en Couche A via les portes `search.*` existantes (`profiles.creator_public_networks`) et, après révélation Lot 4, via la porte de révélation dédiée. |
| `influx_creator` | Créateur (session web) | `SELECT` uniquement sur ses propres lignes non sensibles (`connections` sans tokens, `audience_sharing_consents`, `score_snapshots`, `account_snapshots` synthétiques). Écritures via fonctions `SECURITY DEFINER` dédiées (`influx_social_definer`) ; **jamais d'accès à `oauth_tokens` ni `oauth_states`**. |
| `influx_agent` / `influx_admin` | Backoffice (`aal2` obligatoire) | `SELECT` sur `connections`, `sync_jobs`, `account_snapshots`, `score_snapshots`, `anomaly_signals`, `quota_buckets` (journalisé sur lecture nominative). **Jamais d'accès à `oauth_tokens` ni `oauth_states`.** Action admin/agent (resynchro manuelle, classement anomalie) via fonctions `SECURITY DEFINER` journalisées. |
| `influx_worker` | Worker Railway (`WORKER_DATABASE_URL`) | Exécute les nouvelles opérations élevées nommées ajoutées à la liste fermée `ELEVATED_OPERATIONS` (`03` §P7) : **`E-7` (`social.sync_accounts`)**, **`E-8` (`social.compute_scores`)**, **`E-9` (`social.purge_retention`)**. Seul `influx_social_definer` (appelé par API OAuth et worker E-7/E-9) accède à `social.oauth_tokens`. |
| `influx_privacy_definer` | Exécuteur RGPD (`PRIVACY_DATABASE_URL`) | `SELECT` sur les tables exportables pour `privacy.export_document` (jamais les tokens chiffrés ni les scores d'anomalie interne), et purge complète lors de `privacy.execute_request`. |

### 3.2 Inventaire des tables du schéma `social`

| Table | Couche | Rôle et colonnes structurantes |
|---|---|---|
| **`social.providers`** | Réf. | Configuration par réseau : `network_code` PK (FK `reference.networks`), `is_enabled` (`boolean`), `api_version`, `capabilities` (`jsonb`), `daily_quota_budget` (`integer`), `sync_interval_hours` (`smallint`), `retention_max_days` (`smallint`), `updated_at`. |
| **`social.oauth_states`** | Interne (N) | État anti-CSRF & PKCE à usage unique : `state_hash` (`bytea` 32B SHA-256 PK), `account_id` (FK `identity.accounts`), `social_account_id` (nullable si création de ligne à la volée), `network_code`, `pkce_verifier_ciphertext` (`bytea`), `nonce_hash` (`bytea`), `requested_scopes` (`text[]`), `return_context` (`text` liste fermée, zéro open redirect), `expires_at` (`created_at + 10 min`), `consumed_at`. Purgé toutes les heures. |
| **`social.connections`** | Couche I / N | Pivot d'une connexion officielle : `id` UUID PK, `account_id` FK, `social_account_id` FK unique vers `profiles.creator_social_accounts` (`ON DELETE CASCADE`), `network_code`, **`external_account_id` (`text NOT NULL`)**, `external_handle`, `external_display_name`, `external_profile_url`, `external_account_type` (`standard|brand_account|business|creator|page`), `status` (`connected|partial_scopes|reauth_required|revoked|disconnected|external_unavailable|suspended_by_admin`), `granted_scopes` (`text[]`), `connected_at`, `last_verified_at`, `last_synced_at`, `next_sync_at`, `disconnected_at`, `disconnect_reason`, `consecutive_failures`, `last_error_code`. **Contrainte anti-fraude critique :** `UNIQUE (network_code, external_account_id) WHERE status IN ('connected','partial_scopes','reauth_required')` — empêche deux comptes INFLUXX de revendiquer la même chaîne YouTube ! |
| **`social.connection_history`** | Interne (N) | Historique append-only des événements de connexion (`connected`, `reconnected`, `scopes_changed`, `token_refreshed`, `reauth_required`, `revoked_by_user`, `revoked_by_provider`, `disconnected`, `external_unavailable`, `data_purged`) avec `occurred_at`, `actor_type` (`creator|system|provider|admin`), `reason_code`, sans jamais stocker de secret. |
| **`social.oauth_tokens`** | Ultra-sensible (N) | Coffre isolé (1 ligne par `connection_id` actif) : `connection_id` UUID PK FK `ON DELETE CASCADE`, `key_version` (`smallint` — `kid`), `access_token_iv` (`bytea` 12B), `access_token_ciphertext` (`bytea`), `access_token_tag` (`bytea` 16B), `access_token_expires_at` (`timestamptz`), `refresh_token_iv` (`bytea` 12B nullable), `refresh_token_ciphertext` (`bytea` nullable), `refresh_token_tag` (`bytea` 16B nullable), `refresh_token_expires_at` (`timestamptz` nullable), `token_scopes` (`text[]`), `updated_at`. **Politique RLS : `USING (false)` pour tous les rôles d'exécution** ; accès exclusif par fonctions `SECURITY DEFINER` de `influx_social_definer` (`read_for_sync`, `upsert_tokens`, `wipe_tokens`). |
| **`social.sync_jobs`** | Interne (N) | File de jobs asynchrone (`FOR UPDATE SKIP LOCKED`) : `id` bigint identity, `connection_id` FK, `network_code`, `job_kind` (`initial_sync|periodic_sync|on_demand_sync|token_refresh|revocation_cleanup`), `priority` (`smallint`), `status` (`pending|processing|succeeded|partial|failed|cancelled`), `idempotency_key` (unique actif), `attempts` (`smallint`), `max_attempts`, `available_at`, `locked_by`, `locked_at`, `started_at`, `finished_at`, `quota_units_spent`, `error_code`, `counts` (`jsonb`). |
| **`social.quota_usage_buckets`** | Interne (N) | Suivi des quotas API par fenêtre provider : `(network_code, bucket_key)` PK (ex. `2026-12-16-PT` pour YouTube minuit Pacific Time, ou `YYYY-MM-DDTHH:MM` pour TikTok), `units_used`, `units_budget`, `paused_until`, `updated_at`. |
| **`social.account_snapshots`** | Couche I / N | Instantanés normalisés de compte (séries temporelles) : `id` bigint identity, `connection_id` FK, `social_account_id`, `network_code`, `collected_at`, `period_start_date`, `period_end_date`, `is_instantaneous` (`boolean`), `followers_count` (`bigint`), `followers_availability` (`MetricAvailability`), `followers_is_rounded` (`boolean`), `total_views` (`bigint`), `total_content_count` (`integer`), `posts_last_30_days` (`integer`), `avg_comments_last_12` (`integer`), `period_views` (`bigint`), `period_reach` (`bigint`), `period_impressions` (`bigint`), `period_likes` (`bigint`), `period_comments` (`bigint`), `period_shares` (`bigint`), `period_saves` (`bigint`), `avg_view_duration_sec` (`integer`), `avg_view_percentage_bp` (`integer`), `metric_availability` (`jsonb` carte `{metric: MetricAvailability}`), `platform_extras` (`jsonb` attributs spécifiques validés Zod), `retention_expires_at` (`timestamptz` — pour purge 30 j YouTube si non rafraîchi). |
| **`social.content_items`** | Couche N | Catalogue normalisé des publications analysées (fenêtre 90–180 j) : `id` UUID PK, `connection_id` FK, `network_code`, `external_content_id` (`text`), `content_format` (`NormalizedContentFormat`), `format_detection_method` (`api_native|duration_heuristic|unknown`), `published_at`, `duration_seconds`, `is_live_origin` (`boolean`), `is_public` (`boolean`), `is_excluded_from_scoring` (`boolean` ex. privé/supprimé), `first_seen_at`, `last_seen_at`, `retention_expires_at`. `UNIQUE (connection_id, external_content_id)`. *(Aucun titre/description libre exposé en Couche A ; métadonnées minimisées pour RGPD.)* |
| **`social.content_metric_snapshots`** | Couche N | Mesures historisées par contenu : `id` bigint identity, `content_item_id` FK `ON DELETE CASCADE`, `collected_at`, `views`, `reach`, `impressions`, `likes`, `comments`, `shares`, `saves`, `avg_view_duration_sec`, `avg_view_percentage_bp`, `metric_availability` (`jsonb`), `platform_extras` (`jsonb`), `retention_expires_at`. |
| **`social.audience_demographics_snapshots`** | Couche I / N | Démographie agrégée collectée par API (jamais individuelle) : `id` bigint identity, `connection_id` FK, `social_account_id`, `collected_at`, `window_start_date`, `window_end_date`, `dimension` (`country|age|gender|other`), `availability` (`MetricAvailability`), `distribution` (`jsonb` — codes ISO/fermés + parts en points de base `bp`, ex. `[{"code":"FR","shareBp":6420}]`, filtré `age >= 18` conformément à `D15`), `retention_expires_at`. |
| **`social.audience_sharing_consents`** | Couche I / N | État courant du consentement d'affichage marque par créateur & ligne : `(social_account_id, dimension)` PK (`audience_country|audience_age|audience_gender|audience_other`), `account_id`, `is_shared_with_brands` (`boolean NOT NULL DEFAULT false`), `updated_at`, `last_event_id`. |
| **`social.audience_sharing_consent_events`** | Audit (N) | Journal append-only des consentements démographiques (`id`, `account_id`, `social_account_id`, `dimension`, `granted`, `source` (`creator_ui|api_connect_default|erasure|admin`), `ui_text_version`, `recorded_at`, `request_id`). |
| **`social.benchmark_priors`** & **`social.benchmark_cohorts`** | Interne (N) | Tables versionnées des percentiles de référence (`p10`, `p25`, `p50`, `p75`, `p90`, `p95`, `sample_size`) par `(network_code, content_format, audience_tier, primary_topic_code)` pour le Performance Score (priors de démarrage + cohortes empiriques recalculées). |
| **`social.score_snapshots`** | Dérivé (A/I/N) | Scores calculés & historisés : `id` bigint identity, `account_id`, `social_account_id` (nullable pour le score global multi-réseaux), `network_code` (nullable si global), `score_type` (`trust|performance|performance_global`), `formula_version` (`text`, ex. `trust-v1.0`), `score_value` (`smallint` 0..100, nullable si `insufficient_data`), `score_status` (`computed|partial|stale|insufficient_data|unverified`), `confidence_level` (`high|medium|low|none`), `window_start_date`, `window_end_date`, `sample_content_count`, `sub_scores` (`jsonb` décomposition exacte), `format_breakdown` (`jsonb`), `explanation_codes` (`jsonb` 2–4 fragments localisables sans donnée brute), `computed_at`, `is_current` (`boolean`). |
| **`social.anomaly_signals`** | Interne (N) | Signaux d'anomalie statistique détectés pour le Trust Score (`signal_code`, `severity`, `detected_at`, `metric_context` sans PII, `status` `open|reviewed_benign|reviewed_actioned`, `reviewed_by_account_id`). **Jamais exposé directement aux marques comme accusation de fraude.** |

---

## 4. Sécurité, chiffrement, conformité et exploitation (§9)

### 4.1 Chiffrement des tokens OAuth (`apps/api/src/platform/token-cipher.ts`)

1. **Algorithme :** **AES-256-GCM** via `node:crypto` (`createCipheriv` / `createDecipheriv`), zéro dépendance externe.
   - Clé 256 bits (32 octets) par version (`kid`), IV cryptographiquement aléatoire de 96 bits (`randomBytes(12)`) régénéré à **chaque** écriture (y compris chaque refresh), tag d'authentification 128 bits (`16` octets).
2. **Authentification de contexte (AAD — Additional Authenticated Data) :**
   - `AAD = utf8("influx:social-token:v1:" + accountId + ":" + socialAccountId + ":" + networkCode + ":" + tokenKind)`
   - Garantit qu'un texte chiffré copié d'une ligne de `social.oauth_tokens` vers un autre compte ou un autre réseau échoue immédiatement au déchiffrement (`GCM auth tag mismatch`).
3. **Gestion et rotation des clés (`env-secrets`, Procédure B) :**
   - Variable serveur **exclusivement sur `api` et `worker`** (jamais `web` ni `backoffice`) : `SOCIAL_TOKEN_ENCRYPTION_KEYS` au format `v2:<base64_32B>,v1:<base64_32B>` (la première clé est la clé active de chiffrement ; les suivantes servent au déchiffrement lors d'une rotation à chaud sans coupure).
   - Clés **strictement distinctes** entre `development`, `staging` et `production` (`D70`), validées au démarrage par Zod (refus de démarrage si clé < 32 octets, doublon de `kid`, ou motif `CHANGE_ME`).
   - Script/tâche de rechiffrement progressif (`reencrypt_tokens`) permettant de retirer l'ancienne clé `v1` après migration de toutes les lignes vers `v2`.

### 4.2 Protection du flux OAuth 2.0 contre les attaques courantes

| Menace | Parade technique imposée |
|---|---|
| **CSRF / Login CSRF / Session Fixation** | Double liaison obligatoire : (1) session active `__Host-influx-session` vérifiée avant et après callback ; (2) cookie dédié `__Host-influx-social-oauth` (`Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax`, `Max-Age=600`, signé HMAC-SHA-256) contenant `nonce` ; (3) `state` opaque 32B stocké haché (`SHA-256`) dans `social.oauth_states` avec `account_id` + `nonce_hash`, consommé atomiquement (`UPDATE ... WHERE consumed_at IS NULL AND expires_at > now() RETURNING *`). |
| **Interception du code d'autorisation** | **PKCE `S256`** obligatoire (`code_verifier` 64 octets aléatoires stocké chiffré dans `social.oauth_states`, `code_challenge = base64url(SHA-256(verifier))`) sur tous les providers le supportant (YouTube, TikTok). |
| **Open Redirect** | `redirect_uri` est **construit côté serveur depuis `WEB_PUBLIC_ORIGIN`** (jamais lu dans une query string). Le retour UI après callback est limité à une liste fermée (`networks_hub`, `profile_step3_network`) avec validation du code réseau. |
| **Vol de chaîne / usurpation de compte tiers** | Index unique SQL `UNIQUE (network_code, external_account_id) WHERE status IN ('connected','partial_scopes','reauth_required')`. Si un second compte INFLUXX tente de connecter une chaîne déjà liée, le rattachement est **refusé** (`external_account_already_linked`), la tentative est journalisée (`social.duplicate_claim_blocked`) et une alerte `AL71` est levée pour revue backoffice. |
| **Exposition de secrets ou tokens** | Les tokens ne quittent jamais `apps/api` ni `worker`. `apps/web` ne reçoit jamais de token ; le callback Next.js transmet uniquement `(code, state, error)` au backend via `x-influx-internal`, puis redirige en `303 See Other` vers une URL propre (sans `code` ni `state` dans l'historique navigateur, avec `Referrer-Policy: no-referrer` et `Cache-Control: no-store`). |
| **SSRF / réponses malveillantes** | Les URL de base des API officielles sont **codées en dur** par provider dans `apps/api` (comme `APOLLO_OFFICIAL_BASE_URL`), surchargées par loopback `127.0.0.1` uniquement lorsque `INFLUX_ENV = 'development'`. Taille maximale des réponses JSON bornée (`1 MiB`) et timeout strict (`10 s`) via `boundedFetch`. |

### 4.3 Nouvelles variables d'environnement (`env-secrets`)

Toutes ajoutées à `apps/api/src/config/schema.ts`, `apps/api/.env.example`, et au contrôle `staging:check` :

| Variable | Porteurs | Format / Validation | Cloisonnement |
|---|---|---|---|
| `SOCIAL_TOKEN_ENCRYPTION_KEYS` | `api`, `worker` | `vN:<base64_32B>[,...]` | Propre à chaque environnement ; obligatoire en déployé si un connecteur est `live`. |
| `SOCIAL_YOUTUBE_MODE` | `api`, `worker` | `disabled \| live` | Permet un kill-switch immédiat par environnement sans redéploiement de code. |
| `YOUTUBE_OAUTH_CLIENT_ID` | `api`, `worker` | String non vide, pas de `CHANGE_ME` | Projet Google Cloud `staging` ≠ projet `production`. |
| `YOUTUBE_OAUTH_CLIENT_SECRET` | `api`, `worker` | Secret, jamais journalisé | Projet Google Cloud `staging` ≠ projet `production`. |
| `YOUTUBE_API_BASE_URL` | `api`, `worker` (`development` seul) | Loopback `127.0.0.1` uniquement en `development` (refusé en `staging`/`production`, où les URL officielles Google sont figées). | Anti-fuite / anti-SSRF (`16` RG148). |

### 4.4 Politique de rétention, révocation et conformité RGPD / API Terms

1. **Révocation / déconnexion à l'initiative du créateur :**
   - Effacement immédiat (synchrone dans la transaction) de la ligne `social.oauth_tokens` ;
   - Appel best-effort de révocation distante chez le fournisseur (ex. `https://oauth2.googleapis.com/revoke`, asynchrone hors transaction) ;
   - Passage de `social.connections.status = 'disconnected'` et journalisation dans `social.connection_history` + `audit.audit_events` ;
   - Planification immédiate d'un job `revocation_cleanup` qui **purge les snapshots bruts soumis à clause API** (pour YouTube Policy III.E.4 : purge sous **24 h**, très en dessous de la limite légale de 7 jours) ;
   - Mise à jour immédiate de la projection (retrait de la provenance `official_api`, passage du Trust Score en état dégradé / `unverified` ou `stale` selon badge manuel restant).
2. **Conformité à la règle des 30 jours (YouTube III.E.4) :**
   - La tâche périodique quotidienne `social_retention_purge` (`E-9`) vérifie tout snapshot dont `retention_expires_at < now()` (fixée à `collected_at + 30 jours` pour YouTube, renouvelée à chaque rafraîchissement réussi d'une connexion active). Toute donnée brute non rafraîchie sous 30 jours (ex. token en `reauth_required` non reconduit) est **automatiquement purgée**, et une alerte `AL72` remonte si une connexion active approche J+25 sans synchro réussie.
3. **Effacement de compte RGPD (`privacy.execute_request`, `D72`) :**
   - Purge immédiate de `social.oauth_tokens`, `social.oauth_states`, `social.account_snapshots`, `social.content_items`, `social.content_metric_snapshots`, `social.audience_demographics_snapshots`, `social.score_snapshots`, `social.anomaly_signals` ;
   - Pseudonymisation de `social.connections` (`external_account_id = 'deleted:' || id`, handles/URLs à `NULL`, `status = 'disconnected'`) et conservation de la preuve minimale dans `audit.audit_events` ;
   - Ajout de la section `social_connections` (hors tokens et anomalies internes) et `audience_sharing_consents` dans `privacy.export_document` (Art. 15 & 20 RGPD).

### 4.5 Supervision et nouvelles alertes (`15` §F, `D60`, `D108`)

Toutes les alertes suivent strictement `15` RG63–RG70 et `D108` (destinataire nommé, seuil en table, action attendue, zéro PII) :

| Code | Alerte | Seuil de départ (en table) | Nature | Destinataire | Action attendue |
|---|---|---|---|---|---|
| **AL66** | **Quota API social proche de saturation ou épuisé** | ≥ **80 %** du budget quotidien (`warning`) ou `429`/`quotaExceeded` (`saturated`) | État, par provider | `astreinte` + `admin` | Vérifier le rythme de synchro, demander une hausse de quota au fournisseur ou réduire la cadence dans `social.providers`. |
| **AL67** | **Taux d'erreurs élevé sur un connecteur social** | > **15 %** de jobs en échec sur **1 h** glissante (min 5 jobs) ou circuit breaker ouvert | État, par provider | `astreinte` | Vérifier les changements d'API du fournisseur ou les identifiants OAuth. |
| **AL68** | **Écart majeur déclaré ↔ API officielle** | Écart > **30 %** entre abonnés/commentaires déclarés et relevé API officiel (aligné `08` RG42) | Événement, par compte | Commercial responsable | Vérifier la fiche créateur et échanger avec le créateur. Aucune sanction automatique. |
| **AL69** | **Signal d'anomalie statistique Trust Score** | Déduction intégrité `T6` ≥ **4 pts** | Événement, par compte | Commercial + `admin` | Examiner l'évolution des métriques en vue backoffice et classer (`traitée`, `faux_positif`, `sans_suite`). Jamais de blocage automatique. |
| **AL70** | **Compte social connecté devenu inaccessible** | Erreur `account_not_found` ou `account_suspended` | Événement, par compte | Commercial responsable | Contacter le créateur pour vérifier l'état de sa chaîne/compte. |
| **AL71** | **Tentative de rattachement d'un compte externe déjà lié** | **1re occurrence** (`external_account_already_linked`) | Événement | `admin` | Enquêter sur une usurpation potentielle ou un doublon de compte créateur. |
| **AL72** | **Risque de dépassement de rétention API (YouTube 30 j)** | Connexion active sans synchro réussie depuis **25 jours** | État, par connexion | `astreinte` | Diagnostiquer l'échec de synchro avant la purge automatique obligatoire à J+30. |
