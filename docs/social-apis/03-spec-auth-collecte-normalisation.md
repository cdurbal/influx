# 03 — Spécification Fonctionnelle et Technique : Authentification OAuth, Gestion des Comptes Sociaux, Collecte et Normalisation des Statistiques

> **Date :** 2026-12-16 · **Format :** `feature-spec` INFLUXX (Besoin, Acteurs, User Stories, Règles de gestion vérifiables `RG-SA01`–`RG-SA35`, Cas limites, Critères d'acceptation Gherkin).
> **Livrables couverts :** Livrables 6 (Authentification et gestion des comptes) et 7 (Récupération, historisation et normalisation des statistiques).

---

## 1. Besoin et acteurs

Permettre aux créateurs INFLUXX de connecter officiellement leurs comptes de réseaux sociaux (à commencer par YouTube) via OAuth 2.0, de prouver de manière cryptographique la propriété de chaque compte, puis de collecter, historiser et normaliser automatiquement leurs statistiques de compte, de contenus et d'audience dans le respect des quotas, des limites réelles de chaque API et des clauses de rétention.

**Acteurs :**
- **Créateur (`creator`)** : connecte, reconnecte, déconnecte ou actualise (sous plafond) ses comptes sociaux ; consulte l'état de connexion, la provenance et la fraîcheur de ses données.
- **Système (`worker`, `E-7`/`E-9`)** : rafraîchit les jetons, planifie et exécute les synchronisations initiales et périodiques, gère les quotas et retries, applique les purges de rétention.
- **Commercial / Administrateur (`agent` / `admin`)** : consulte l'état de connexion, l'historique exact et les écarts ; déclenche une resynchronisation manuelle journalisée en cas d'incident.
- **Annonceur (`advertiser`)** : ne manipule jamais les connexions ; bénéficie indirectement des indicateurs normalisés et vérifiés via les couches A et I (`04-spec-confidentialite-et-consentements.md`).

---

## 2. User Stories

- **US-SA1** — En tant que **créateur**, je veux connecter officiellement mon compte social (ex. ma chaîne YouTube) depuis « Mes réseaux » ou l'étape 3 de mon profil, afin de prouver que j'en suis le propriétaire sans coller de code temporaire ni envoyer de captures manuelles.
- **US-SA2** — En tant que **créateur**, je veux connecter plusieurs réseaux sociaux — et plusieurs comptes distincts sur un même réseau — tout en gardant un compte principal clairement identifié.
- **US-SA3** — En tant que **créateur**, je veux savoir exactement quelles permissions INFLUXX demande, voir l'état de santé de ma connexion (connecté, permissions partielles, reconnexion requise), et pouvoir déconnecter mon compte à tout moment en un clic.
- **US-SA4** — En tant que **système**, je veux synchroniser automatiquement les statistiques initiales puis périodiques de chaque compte connecté, sans dépasser les quotas API et sans jamais écraser l'historique ni confondre une métrique indisponible avec un zéro.
- **US-SA5** — En tant que **commercial / admin**, je veux voir l'état de connexion, la date de dernière synchronisation, les écarts entre déclaratif et API, et pouvoir relancer une synchronisation en échec.

---

## 3. Règles de gestion

### A — Fournisseurs et prérequis

- **RG-SA01 (Catalogue des fournisseurs) :** Seuls les réseaux présents dans `reference.networks` **et** activés dans `social.providers` (`is_enabled = true`) **et** configurés en mode `live` dans l'environnement (`SOCIAL_<NETWORK>_MODE = 'live'`) proposent le parcours OAuth. Tout autre réseau conserve le parcours manuel existant (`08` RG21–RG38bis).
- **RG-SA02 (Kill-switch par fournisseur) :** Basculer `social.providers.is_enabled = false` ou `SOCIAL_<NETWORK>_MODE = 'disabled'` bloque immédiatement toute nouvelle initialisation OAuth et met en pause les jobs du fournisseur concerné sans affecter les autres réseaux ni le reste d'INFLUXX.
- **RG-SA03 (Scopes minimaux, lecture seule) :** INFLUXX demande **exclusivement des permissions en lecture seule** (jamais de scope de publication, suppression, écriture de commentaires ou lecture de messages privés). La liste exacte des scopes demandés par fournisseur est déclarée en code et affichée en langage clair avant la redirection OAuth.

### B — Parcours d'authentification OAuth et liaison de compte

- **RG-SA04 (Initialisation authentifiée) :** Seul un créateur connecté (`influx_creator`, compte `active`) peut initier une connexion via `POST /v1/me/social/connections/:networkCode/oauth/start`. Le corps précise facultativement `socialAccountId` (pour lier une ligne existante de `profiles.creator_social_accounts`) et `returnContext` (`networks_hub | profile_step3_network`).
- **RG-SA05 (État anti-CSRF & PKCE) :** À l'initialisation, `apps/api` génère un `state` opaque (32 octets aléatoires), un `nonce` (32 octets) et un `code_verifier` PKCE (64 octets), persiste leurs empreintes/chiffrés dans `social.oauth_states` avec expiration stricte à **10 minutes**, pose le cookie `__Host-influx-social-oauth` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Max-Age=600`, signé HMAC-SHA-256), et renvoie l'URL d'autorisation du fournisseur.
- **RG-SA06 (Callback unique et sécurisé) :** Le retour OAuth arrive sur `GET /api/social/oauth/:networkCode/callback` (`apps/web`), qui relaie `(code, state, error)` + cookies vers `apps/api` (`POST /v1/me/social/oauth/:networkCode/complete`). `apps/api` vérifie simultanément : (1) session créateur active ; (2) correspondance du `account_id` de session avec celui de `social.oauth_states` ; (3) validité du cookie `__Host-influx-social-oauth` (`nonce_hash`) ; (4) consommation atomique unique (`consumed_at IS NULL AND expires_at > now()`). Toute divergence renvoie un refus propre sans révéler de détail interne et efface le cookie OAuth.
- **RG-SA07 (Vérification d'identité du compte connecté) :** Après échange du code contre les jetons (hors transaction SQL), le connecteur appelle `fetchConnectedIdentity()` pour obtenir l'identifiant canonique immuable (`external_account_id`, ex. YouTube Channel ID `UC...`), le handle, le nom d'affichage, l'URL officielle et le type de compte.
- **RG-SA08 (Prévention de fraude et d'usurpation — unicité globale) :** Un même couple `(network_code, external_account_id)` ne peut être actif (`connected`, `partial_scopes`, `reauth_required`) que sur **un seul compte INFLUXX**. Si un autre créateur tente de le connecter, l'opération échoue avec `external_account_already_linked`, les jetons nouvellement obtenus sont immédiatement révoqués chez le tiers sans être stockés, un événement `social.duplicate_claim_blocked` est écrit au registre d'audit et l'alerte `AL71` est levée.
- **RG-SA09 (Cohérence avec une ligne existante) :** Lorsque le créateur connecte OAuth sur une ligne existante qui avait déjà un `handle` ou une `profile_url` déclarés, INFLUXX met à jour `handle` et `profile_url` depuis les valeurs canoniques renvoyées par l'API officielle et conserve les anciennes valeurs dans le journal d'audit. Si la ligne détenait déjà un `external_account_id` différent (ex. tentative de substituer une autre chaîne lors d'une reconnexion), le backend **refuse** avec `external_account_mismatch` et invite le créateur à ajouter une nouvelle ligne ou à déconnecter l'ancienne d'abord.
- **RG-SA10 (Multi-réseaux et multi-comptes) :** Un créateur peut connecter plusieurs réseaux distincts et plusieurs comptes distincts sur un même réseau (cohérent avec `07` RG42), à condition que leurs `external_account_id` diffèrent. Plafond de sécurité : **10 comptes sociaux actifs au total** par créateur (paramètre en table).
- **RG-SA11 (Permissions partielles et refus) :**
  - Si l'utilisateur annule ou refuse sur l'écran du fournisseur (`error=access_denied`), aucune connexion n'est créée et l'UI affiche un message neutre en FR/EN (« Connexion annulée. Aucune donnée n'a été importée. »).
  - Si le fournisseur autorise l'octroi partiel de scopes (ex. TikTok ou case décochée sur Google `yt-analytics.readonly`), la connexion est acceptée si le scope d'identité minimal est présent, mais enregistrée avec `status = 'partial_scopes'` et les permissions manquantes clairement listées au créateur avec un bouton « Compléter les autorisations ».
- **RG-SA12 (Chiffrement et non-exposition des jetons) :** Les `access_token` et `refresh_token` sont chiffrés immédiatement via AES-256-GCM + AAD (`token-cipher.ts`) et stockés dans `social.oauth_tokens`. Aucune route API, aucun log `pino` et aucun export RGPD ne contient jamais un token en clair ou chiffré.

### C — Cycle de vie des connexions et des jetons

- **RG-SA13 (Machine à états d'une connexion) :** Une ligne `social.connections` occupe exactement un état parmi :
  - `connected` : jetons valides, tous les scopes demandés accordés, synchro active.
  - `partial_scopes` : jetons valides, mais au moins un scope analytique/démographique absent.
  - `reauth_required` : `refresh_token` expiré ou révoqué (`invalid_grant`) ; le créateur est notifié (bannière espace créateur + e-mail transactionnel Brevo unique, jamais spammé) pour se reconnecter.
  - `external_unavailable` : compte supprimé, privé ou suspendu chez le fournisseur (`account_not_found`/`account_suspended`) ; synchro suspendue, alerte `AL70`.
  - `disconnected` : déconnexion volontaire par le créateur ; jetons effacés immédiatement, révocation distante best-effort, purge des snapshots API planifiée (`revocation_cleanup`).
  - `revoked` : révocation constatée côté fournisseur puis purgée après expiration du délai de grâce ou immédiatement selon clause API.
  - `suspended_by_admin` : suspension administrative motivée et journalisée (ex. fraude avérée).
- **RG-SA14 (Renouvellement proactif des jetons) :** Avant tout appel de collecte, le worker vérifie `access_token_expires_at <= now() + 5 minutes`. Si proche d'expiration, il exécute `refreshAccessToken()` (hors transaction SQL, sous verrou `FOR UPDATE` sur `social.sync_jobs` pour éviter deux refresh concurrents sur un même compte), rechiffre les nouveaux jetons avec un **nouvel IV aléatoire** et met à jour `social.oauth_tokens`. Si le fournisseur effectue une rotation du `refresh_token` (ex. TikTok), le nouveau `refresh_token` remplace immédiatement l'ancien de façon atomique.
- **RG-SA15 (Déconnexion et révocation volontaire) :** Via `DELETE /v1/me/social/connections/:connectionId`, le créateur peut déconnecter son compte à tout moment. Effets immédiats dans la transaction : suppression physique de `social.oauth_tokens`, passage à `status = 'disconnected'`, enregistrement dans `social.connection_history` et `audit.audit_events`, création d'un job P0 `revocation_cleanup` (purge des données brutes API sous 24 h) et recalcul immédiat des projections et du Trust Score. Révocation distante : la porte rend une seule fois le chiffré effacé (0422) ; après le commit, la route le déchiffre (AAD du worker) et révoque au mieux chez le fournisseur avant de répondre `204` ; un échec ou une clé absente laisse un code au journal sans bloquer la réponse. Aucun jeton ni chiffré ne sort du handler. La ligne `profiles.creator_social_accounts` n'est **pas supprimée** (le créateur peut choisir de la conserver en déclaratif ou de la retirer à l'étape 3).
- **RG-SA16 (Reconnexion propre) :** Un créateur sur une connexion en `reauth_required`, `partial_scopes` ou `disconnected` peut relancer le flux OAuth sur la même ligne. Si l'`external_account_id` concorde, la connexion repasse en `connected`, les jetons sont remplacés, l'historique est conservé (s'il n'a pas été purgé) et un job `initial_sync` est déclenché.

### D — Orchestration de la collecte, quotas et résilience

- **RG-SA20 (Trois déclencheurs de synchronisation) :**
  1. **`initial_sync` (priorité 10)** : enfilé automatiquement à la seconde où une connexion ou reconnexion OAuth aboutit. Cible de complétion : < 60 secondes.
  2. **`periodic_sync` (priorité 50)** : planifié par la tâche périodique E-4 `social_sync_scheduler` (toutes les heures, sélectionne les connexions `connected`/`partial_scopes` dont `next_sync_at <= now()`). Fréquence par défaut configurable par provider et taille de compte dans `social.providers` : **toutes les 24 h** pour les métriques de compte/contenus, **tous les 7 jours** pour la démographie d'audience (qui varie lentement et présente une latence de 24–48 h).
  3. **`on_demand_sync` (priorité 20)** : déclenchable par le créateur via `POST /v1/me/social/connections/:connectionId/sync` (**plafonné à 1 demande toutes les 6 heures par connexion**, `429 rate_limited` sinon) ou par un agent/admin backoffice (journalisé, plafonné à 1 demande/heure).
- **RG-SA21 (Idempotence des synchronisations) :** Chaque job porte une `idempotency_key` déterministe (ex. `periodic:<connection_id>:<YYYY-MM-DD>`). Les écritures de contenus utilisent `INSERT ... ON CONFLICT (connection_id, external_content_id) DO UPDATE`. Les snapshots horodatés dans une même fenêtre de déduplication (ex. même journée UTC pour une synchro périodique) mettent à jour ou évitent les doublons redondants.
- **RG-SA22 (Gestion active des quotas API) :** Avant chaque lot d'appels externes, le worker consulte `social.quota_usage_buckets` pour le fournisseur.
  - **Réserve de sécurité (`20 %`)** : dès que `units_used >= 80 % × units_budget`, seuls les jobs prioritaires (`initial_sync`, `revocation_cleanup`) sont autorisés ; les `periodic_sync` sont reportés au créneau suivant et l'alerte `AL66` est levée.
  - En cas de réponse `429` ou `quotaExceeded`, le bucket est mis en pause (`paused_until = now() + retryAfter` ou prochain reset provider) et le job revient en `pending` sans épuiser son compteur de retries fatals.
- **RG-SA23 (Classification des erreurs, retries et reprise) :**
  - **Erreurs transitoires** (`timeout`, `5xx`, réseau) : backoff exponentiel avec jitter (`1 min → 5 min → 15 min → 1 h → 6 h`, max `5` tentatives), puis passage en `failed` avec alerte si seuil `AL67` dépassé.
  - **Erreurs définitives d'autorisation** (`invalid_grant`, `token_revoked`) : **zéro retry**, passage immédiat en `reauth_required`, notification créateur.
  - **Reprise sur crash worker (`SIGTERM` / plantage)** : tout job laissé en `processing` depuis plus de **10 minutes** est automatiquement récupéré (`recover_stale_sync_jobs`) et remis en `pending` (même pattern que `leads.recover_stale_outbox_lines`).
- **RG-SA24 (Collecte partielle tolérée) :** Si la collecte des métriques de compte réussit mais que la collecte Analytics/Démographie échoue (ex. seuil de confidentialité plateforme ou timeout partiel), les métriques obtenues sont **persistées** (`job.status = 'partial'`), les dimensions manquantes sont explicitement marquées (`restricted_by_threshold` / `unavailable_by_api` / `permission_denied`), et la date `last_synced_at` est mise à jour par famille de données.

### E — Modèle de normalisation des statistiques

- **RG-SA30 (Interdiction absolue d'inventer des équivalences) :** Deux plateformes ne mesurant pas la même réalité ne sont **jamais** fusionnées sous une même définition trompeuse :
  - `views` (visionnages, potentiellement multiples par personne) est **strictement distinct** de `reach` (comptes uniques touchés) et de `impressions` (affichages d'écran).
  - Si un réseau ne fournit que `views` (ex. YouTube), `reach` et `impressions` valent `NULL` avec `metric_availability.reach = 'unavailable_by_api'` — **jamais `0` et jamais copiés depuis `views`**.
- **RG-SA31 (Métadonnées obligatoires de chaque donnée collectée) :** Tout snapshot de compte, contenu ou démographie stocke impérativement :
  1. `provenance` (`official_api_data` · `official_api_analytics` · `agent_observed` · `declared`) ;
  2. `collected_at` (`timestamptz` UTC) ;
  3. `period_start_date` et `period_end_date` (pour les métriques de période) ou `is_instantaneous = true` (pour les compteurs instantanés comme `followers_count` ou `total_views`) ;
  4. `availability` explicite par métrique (`MetricAvailability`) ;
  5. unité normalisée documentée (entiers bruts `bigint` pour compteurs, **points de base `bp`** `0..10000` pour les ratios/pourcentages — jamais de flottants imprécis —, secondes entières pour les durées).
- **RG-SA32 (Modèle commun vs attributs spécifiques) :**
  - **Noyau commun comparable** (colonnes typées SQL) : `followers_count`, `total_content_count`, `posts_last_30_days`, `avg_comments_last_12`, `views`, `reach`, `impressions`, `likes`, `comments`, `shares`, `saves`, `avg_view_duration_sec`, `avg_view_percentage_bp`.
  - **Attributs spécifiques par plateforme (`platform_extras` JSONB validé par Zod)** : ex. YouTube `estimatedMinutesWatched`, `subscribersGained`, `subscribersLost`, `averageViewPercentage`, `hiddenSubscriberCount`, `subscriberCountIsRounded` ; Instagram `profileVisits`, `replies`, `plays` ; TikTok `totalLikesReceived`. Jamais utilisés directement dans une formule générique sans adaptateur explicite.
- **RG-SA33 (Distinction instantané vs historique) :** Les compteurs instantanés (`followers_count`, `views` cumulées d'une vidéo) sont **append-only dans les tables `*_snapshots`** afin de reconstruire les tendances (évolution d'abonnés, vélocité de vues, détection d'anomalies Trust Score). La dernière valeur valide est projetée vers `profiles.creator_social_accounts` et `profiles.creator_public_networks`.
- **RG-SA34 (Filtrage mineurs dans la démographie, `D15` / `07` RG60) :** Toute tranche d'âge inférieure à 18 ans éventuellement retournée par une API (ex. YouTube `age13-17`) est **exclue à l'ingestion** dans le connecteur avant toute persistance en base. Seules les tranches adultes normalisées (`18_24`, `25_34`, `35_44`, `45_plus` — en agrégeant `45-54`, `55-64`, `65+` vers `45_plus`) sont enregistrées. Les pourcentages conservés ne sont **pas renormalisés à 100 %** (le reliquat reste implicite, cohérent avec `07` RG57).
- **RG-SA35 (Projection vers les 3 métriques prioritaires `D61`) :** À chaque synchro réussie, le socle calcule et projette automatiquement les 3 métriques D61 sur `profiles.creator_social_accounts` (`figures_source = 'official_api'`, `figures_measured_at = collected_at`) :
  - `followers_count` = abonnés officiels (si non masqués) ;
  - `posts_last_30_days` = nombre de contenus permanents publics publiés dans les 30 derniers jours UTC (hors stories éphémères et directs non archivés, cohérent avec `07` RG114) ;
  - `avg_comments_per_post` = moyenne arrondie à l'entier des commentaires sur les 12 derniers contenus permanents publics (cohérent avec `07` RG115).
  Les anciennes valeurs déclarées ne sont **jamais effacées de l'historique** (`profiles.creator_network_metrics_history` garde les deux sources pour comparaison et Trust Score `T4`).

---

## 4. Cas limites obligatoires

| # | Cas limite | Comportement attendu |
|---|---|---|
| **CL-1** | Créateur clique deux fois sur « Connecter YouTube » ou ouvre deux onglets OAuth | Deux `oauth_states` distincts créés ; seul le dernier cookie `__Host-influx-social-oauth` correspond au dernier onglet ; le callback du premier échoue proprement (`oauth_state_mismatch`) sans corrompre la session. |
| **CL-2** | Callback OAuth rejoué (rafraîchissement F5 de l'URL de callback) | `consumed_at` déjà posé → rejet silencieux + redirection propre vers « Mes réseaux » si déjà connecté. |
| **CL-3** | Utilisateur connecté sur Google avec un compte sans chaîne YouTube (`items: []`) | Le connecteur retourne `account_not_found` (`no_channel_on_google_account`) ; aucun jeton n'est stocké ; message FR/EN guidant vers le bon compte Google. |
| **CL-4** | Chaîne YouTube avec `hiddenSubscriberCount = true` | Connexion OAuth acceptée (propriété prouvée !), `followers_count = NULL`, `followers_availability = 'hidden_by_owner'` (jamais `0` !). Le créateur est averti que masquer ses abonnés empêche le calcul de certaines dimensions du Performance Score et l'affichage de la tranche d'abonnés. |
| **CL-5** | Deux créateurs INFLUXX tentent de connecter la même chaîne YouTube | Le second est bloqué par la contrainte unique SQL (`external_account_already_linked`), son token est révoqué à distance, `AL71` est levée pour l'admin. |
| **CL-6** | Chaîne YouTube gérée via *YouTube Studio Channel Permissions* (non Primary Owner du Brand Account) | L'API renvoie `403` / liste vide → refus typé `account_type_ineligible` avec aide expliquant que seul le propriétaire principal du compte de marque peut autoriser l'accès API. |
| **CL-7** | Créateur révoque l'accès INFLUXX directement depuis `myaccount.google.com/permissions` | Au prochain refresh/sync, Google renvoie `invalid_grant` → connexion passe en `reauth_required`, e-mail unique au créateur, et si non reconnecté sous 7 j (ou 30 j max depuis dernière synchro valide), purge automatique des données brutes YouTube (`E-9`). |
| **CL-8** | Panne globale de l'API Google / timeout > 10 s | Circuit breaker ouvert après 5 échecs consécutifs (60 s), backoff exponentiel, aucune panne de l'espace créateur ni de la recherche marque (derniers snapshots valides conservés jusqu'à expiration). |
| **CL-9** | Créateur demande l'effacement de son compte INFLUXX (`D72`) pendant qu'un job `periodic_sync` tourne | Le job vérifie l'état `active` avant toute écriture ; `privacy.execute_request` révoque et purge tous les tokens et snapshots de `social.*`. |

---

## 5. Critères d'acceptation (Gherkin)

```gherkin
Fonctionnalité: Connexion OAuth, collecte et normalisation d'un compte social

  Scénario: CA-SA01 — Connexion OAuth réussie avec PKCE et synchro initiale
    Étant donné un créateur actif connecté sur apps/web et le connecteur YouTube en mode live
    Quand il clique sur "Connecter YouTube" et accepte les scopes youtube.readonly et yt-analytics.readonly
    Alors le callback vérifie la session, le cookie __Host-influx-social-oauth et consomme social.oauth_states une seule fois
    Et les tokens sont chiffrés en AES-256-GCM avec AAD dans social.oauth_tokens
    Et une ligne social.connections est créée avec external_account_id et status = "connected"
    Et un job initial_sync est enfilé et produit un account_snapshot normalisé avec provenance "official_api"

  Scénario: CA-SA02 — Refus d'usurpation d'un compte externe déjà lié
    Étant donné une chaîne YouTube "UC_123" déjà liée en état "connected" au créateur A
    Quand le créateur B tente de connecter la même chaîne YouTube "UC_123"
    Alors la requête échoue avec le code "external_account_already_linked"
    Et aucun token du créateur B n'est stocké dans social.oauth_tokens
    Et une alerte AL71 est créée et l'événement social.duplicate_claim_blocked est journalisé

  Scénario: CA-SA03 — Une métrique indisponible par API n'est jamais enregistrée à zéro
    Étant donné un compte connecté dont le fournisseur ne fournit pas la métrique "reach"
    Quand le worker exécute le job periodic_sync
    Alors social.account_snapshots enregistre period_reach = NULL et metric_availability.reach = "unavailable_by_api"
    Et aucun calcul en aval ne traite period_reach comme 0

  Scénario: CA-SA04 — Déconnexion volontaire et purge conforme
    Étant donné un créateur disposant d'une connexion YouTube active avec des snapshots stockés
    Quand il déconnecte son compte YouTube depuis "Mes réseaux"
    Alors sa ligne dans social.oauth_tokens est immédiatement supprimée
    Et social.connections passe en status = "disconnected"
    Et un job revocation_cleanup est créé pour révoquer le token chez Google et purger les snapshots bruts sous 24 h
    Et la ligne de réseau reste présente sur son profil sans données API actives

  Scénario: CA-SA05 — Respect du budget de quotas API
    Étant donné que social.quota_usage_buckets atteint 80 % du budget journalier YouTube
    Quand le scheduler tente de lancer des jobs periodic_sync
    Alors les jobs periodic_sync sont différés, les jobs initial_sync restent prioritaires, et l'alerte AL66 est levée
```
