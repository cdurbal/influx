# 06 — Étude Technique Documentée du Premier Connecteur : YouTube (`YouTubeProvider`)

> **Date :** 2026-12-16 · **Statut :** Capacités API officielles vérifiées (Google Identity OAuth 2.0, YouTube Data API v3, YouTube Analytics API v2, YouTube API Services Developer Policies).
> **Livrable couvert :** Livrable 11 (Étude technique documentée de l'intégration YouTube, connecteur de référence validant le socle commun).
> **Règle d'ingénierie :** Aucune capacité inventée ; zéro dépendance `googleapis` (`node:crypto` + `boundedFetch`, cohérent avec `D64` et `D90`).

---

## 1. Architecture OAuth 2.0 Google / YouTube

### 1.1 Endpoints officiels et paramètres obligatoires

- **Authorization Endpoint :** `https://accounts.google.com/o/oauth2/v2/auth`
- **Token Endpoint :** `https://oauth2.googleapis.com/token`
- **Revocation Endpoint :** `https://oauth2.googleapis.com/revoke`
- **Paramètres obligatoires à l'initialisation :**
  - `response_type=code`
  - `access_type=offline` *(obligatoire pour obtenir un `refresh_token`)*
  - `prompt=consent select_account` *(garantit le choix explicite de la chaîne/compte Google et la délivrance d'un `refresh_token` lors des reconnexions)*
  - `include_granted_scopes=false` *(strict principe de moindre privilège)*
  - `code_challenge` + `code_challenge_method=S256` *(PKCE obligatoire)*
  - `state` *(32 octets opaques, consommé une seule fois dans `social.oauth_states`)*

### 1.2 Scopes OAuth exacts demandés (lecture seule stricte)

| Scope | Sensibilité Google | Ce qu'il autorise | Obligatoire ? |
|---|---|---|---|
| `https://www.googleapis.com/auth/youtube.readonly` | **Sensible** (OAuth App Verification requise) | Lecture de la chaîne propriétaire (`channels.list?mine=true`), liste des uploads (`playlistItems.list`), métadonnées et compteurs des vidéos (`videos.list`). | **Oui** (socle minimal de propriété et métriques publiques OAuth) |
| `https://www.googleapis.com/auth/yt-analytics.readonly` | **Sensible** (OAuth App Verification requise) | Requêtes `youtubeAnalytics.reports.query` : vues journalières, partages (`shares`), temps de visionnage, `creatorContentType` (Shorts vs VOD), démographie (`country`, `ageGroup`, `gender`, `viewerPercentage`). | **Demandé par défaut** (toléré absent en `partial_scopes` si l'utilisateur le décoche sur l'écran granulaire Google !) |

> **Scopes explicitement EXCLUS :** `youtube`, `youtube.force-ssl`, `youtube.upload`, `yt-analytics-monetary.readonly` (revenus AdSense jamais collectés).

### 1.3 Cycle de vie des jetons et pièges connus

1. **Durée de vie :** `access_token` expire en **3 600 s (1 h)**. En mode Google Cloud **Production (app vérifiée)**, le `refresh_token` n'expire pas tant qu'il est utilisé au moins une fois tous les 6 mois et non révoqué (limite Google : 100 refresh tokens actifs par couple client/utilisateur).
2. **Piège critique — Mode « Testing » Google Cloud :** tant que l'application Google Cloud reste en statut *Testing* (ex. en `staging` ou avant validation OAuth), **Google révoque automatiquement tout `refresh_token` au bout de 7 jours** et plafonne à 100 utilisateurs de test ! Cela impose :
   - de prévoir une bannière/procédure claire en `staging` ;
   - de lancer la **Google OAuth App Verification** (voir §6) bien avant l'ouverture `production`.
3. **Piège critique — Brand Accounts & YouTube Studio Channel Permissions :**
   - Une chaîne rattachée à un **Brand Account** fonctionne via OAuth si l'utilisateur sélectionne la chaîne dans l'écran Google (`select_account`) en tant que **Primary Owner / Owner** du Brand Account.
   - En revanche, un utilisateur ayant uniquement reçu un rôle **YouTube Studio Channel Permission** (*Manager*, *Editor*, *Viewer* migré hors Brand Account) **ne peut pas accéder aux YouTube Data/Analytics APIs** (`items: []` ou `403 Forbidden`). Le connecteur doit détecter ce cas (`account_type_ineligible`) et guider le créateur à se connecter avec le compte propriétaire principal.

---

## 2. Ce qui est accessible vs restreint vs indisponible (matrice de vérité)

| Catégorie | Accessible publiquement (API Key) | Accessible après OAuth `youtube.readonly` | Nécessite en plus `yt-analytics.readonly` | Indisponible / Restriction plateforme |
|---|---|---|---|---|
| **Identité & propriété de chaîne** | Lecture publique par ID/handle (ne prouve PAS la propriété !) | `channels.list(mine=true, part=id,snippet,contentDetails,statistics,status)` → **prouve cryptographiquement la propriété** (`UC...` immuable, customUrl, uploads playlist `UU...`) | — | Rôles délégués Studio Channel Permissions exclus. |
| **Nombre d'abonnés** | `statistics.subscriberCount` **(arrondi à 3 chiffres significatifs dès ≥ 1 000 abonnés, ex. `123 000`)** ; absent si `hiddenSubscriberCount = true`. | Même comportement (`subscriberCount` arrondi à 3 chiffres significatifs ; `hiddenSubscriberCount` booléen explicite). | `subscribersGained` et `subscribersLost` par jour (deltas exacts, pas le solde total exact !). | **Le nombre exact à l'unité près des abonnés n'est pas fourni par Data API v3 pour les chaînes ≥ 1 000 abonnés** (`followers_is_rounded = true`). |
| **Liste & détails des vidéos** | `playlistItems.list(playlistId=UU...)` + `videos.list(part=snippet,contentDetails,statistics,status,liveStreamingDetails)` (jusqu'à 50 IDs/requête). | Idem + distinction `privacyStatus` (`public`, `unlisted`, `private`) permettant d'exclure les vidéos privées/non répertoriées du scoring ! | — | **Pas de booléen `isShort` officiel dans Data API v3.** |
| **Séparation Shorts / VOD / Live** | Heuristique seule (`contentDetails.duration` ≤ 180 s + `liveStreamingDetails`). | Idem. | **Dimension officielle `creatorContentType`** (`VIDEO_ON_DEMAND`, `SHORTS`, `LIVE_STREAM`) dans `reports.query` ! | Combiner `creatorContentType` avec certaines dimensions historiques déclenche `400 Bad Request` (requêtes séparées nécessaires). |
| **Vues, Likes, Commentaires** | `statistics.viewCount`, `likeCount`, `commentCount` par vidéo (si commentaires/likes non désactivés par le créateur). | Idem + identification exacte de `commentCount` absent (commentaires désactivés ≠ 0). | `views`, `likes`, `dislikes`, `comments` par `day` ou par `video` sur n'importe quelle période historique. | `dislikes` public supprimé ; si commentaires désactivés, `commentCount` est omis (`unavailable_by_api` / `disabled_by_owner`). |
| **Partages (`shares`), temps de visionnage, rétention** | **Indisponible.** | **Indisponible.** | **Disponible** : `shares`, `estimatedMinutesWatched`, `averageViewDuration`, `averageViewPercentage` (`reports.query`). | Latence Analytics de **24 à 48 heures** (non temps réel). |
| **Portée (`reach`) & Impressions vignettes** | **Indisponible.** | **Indisponible.** | **Impressions / CTR vignettes NON exposés par YouTube Analytics API v2** (visibles uniquement dans l'UI YouTube Studio !). `uniqueViewers` non exposé de façon générale en API v2 standard. | **Ne jamais promettre `reach` ni `impressions` sur YouTube !** Marqués `unavailable_by_api`. |
| **Démographie (Pays, Âge, Genre)** | **Indisponible.** | **Indisponible.** | **Disponible** via `reports.query` :<br>• `dimensions=country`, `metrics=views`<br>• `dimensions=ageGroup,gender`, `metrics=viewerPercentage` | • **Thresholding confidentialité :** YouTube retourne un tableau vide si trafic insuffisant sur la période → marquer `restricted_by_threshold` (jamais `0` !).<br>• `gender` est utilisable **uniquement** avec `viewerPercentage` (jamais avec `views` brutes).<br>• Tranche `age13-17` **obligatoirement filtrée et jetée** à l'ingestion (`D15`).<br>• Données individuelles d'abonnés : **strictement indisponibles**. |
| **Historique** | Compteurs cumulés uniquement (pas de série temporelle). | Compteurs cumulés uniquement. | **Historique complet depuis la création de la chaîne** (requêtes par `startDate`/`endDate`), permettant de booter `D4 Progression` dès la connexion initiale sur YouTube ! | Soumis à la règle de rétention **30 jours max sans rafraîchissement** (Policy III.E.4). |

---

## 3. Budget de quotas YouTube et capacité de mise à l'échelle

### 3.1 Coût exact d'une synchronisation complète par chaîne (stratégie anti-gaspillage)

> **Règle d'or quota :** Ne **JAMAIS** utiliser `search.list` (**100 unités/appel**) pour lister les vidéos d'une chaîne ! Utiliser exclusivement `channels.list` (1 unité) → `playlistItems.list` sur la playlist `uploads` (`UU...`, 1 unité/page de 50 vidéos) → `videos.list` par lots de 50 IDs (1 unité/lot).

| Étape de synchronisation d'une chaîne | API & Endpoint | Coût Data API v3 | Fréquence |
|---|---|---:|---|
| 1. Identité, abonnés & ID playlist `uploads` | `GET /youtube/v3/channels?mine=true&part=id,snippet,contentDetails,statistics,status` | **1 unité** | 1× / jour |
| 2. Liste des 50 dernières vidéos publiées (couvre 90–180 j pour 99 % des chaînes) | `GET /youtube/v3/playlistItems?playlistId=UU...&part=contentDetails&maxResults=50` | **1 unité** *(+1 si > 50 vidéos sur 90 j, plafonné à 3 pages = 150 vidéos)* | 1× / jour |
| 3. Détails, durée, statut public & stats par lot de 50 vidéos | `GET /youtube/v3/videos?id=id1,...,id50&part=snippet,contentDetails,statistics,status,liveStreamingDetails` | **1 à 3 unités** | 1× / jour |
| 4. Analytics 90 j par jour & par format (`creatorContentType`) | `GET youtubeanalytics.googleapis.com/v2/reports` (`views,likes,comments,shares,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost`) | **0 unité Data API** *(quota Analytics séparé : généreux par projet/minute)* | 1× / jour *(+ 1 appel par lot de vidéos pour `shares`)* |
| 5. Démographie 90 j (`country` puis `ageGroup,gender`) | `GET youtubeanalytics.googleapis.com/v2/reports` (2 requêtes distinctes pour éviter le sur-filtrage combiné !) | **0 unité Data API** | **1× / 7 jours** *(et à l'initial sync)* |
| **Total Data API v3 par chaîne et par synchro** | | **3 à 5 unités** | |

### 3.2 Dimensionnement réel sur le quota par défaut

- **Quota par défaut Google Cloud :** **10 000 unités / jour** (réinitialisé chaque nuit à **00:00 Pacific Time**, géré dans `social.quota_usage_buckets` avec clé `YYYY-MM-DD-PT`).
- **Avec réserve de sécurité de 20 % (`RG-SA22`) :** 8 000 unités utiles/jour pour les `periodic_sync` + 2 000 unités réservées aux `initial_sync` et `on_demand_sync`.
- **Capacité sur quota gratuit par défaut :** `8 000 / 4 unités moy.` ≈ **2 000 chaînes synchronisées chaque jour** sans même demander d'augmentation de quota !
- **Plan de croissance :** au-delà de 1 500 chaînes actives (alerte `AL66` à 80 %), bascule vers un rythme adaptatif (chaînes actives 24 h / chaînes peu actives 72 h) + demande d'audit/extension de quota auprès de Google Cloud.

---

## 4. Table complète métrique par métrique (YouTube)

| Métrique normalisée | Définition précise | Endpoint / Mécanisme | Scope requis | Disponibilité réelle | Fréquence MAJ | Usage dans les scores |
|---|---|---|---|---|---|---|
| `followers_count` | Nombre d'abonnés de la chaîne (`subscriberCount`, arrondi 3 chiffres significatifs dès 1 000) | `channels.list` (`statistics`) | `youtube.readonly` | `available` ou `hidden_by_owner` | 24 h | **Trust** (`T4` écart, `T6` spikes/drops) · **Perf** (`audience_tier`, `V2` ratio vues/abonnés) · **Couche A/I** (tranche / exact) |
| `total_content_count` | Nombre total de vidéos publiques (`videoCount`) | `channels.list` (`statistics`) | `youtube.readonly` | `available` | 24 h | Contrôle de cohérence interne |
| `posts_last_30_days` | Décompte des vidéos publiques (`privacyStatus=public`) publiées sur `[J−30, J0]` (hors lives non archivés) | Calculé depuis `playlistItems.list` + `videos.list` | `youtube.readonly` | `available` | 24 h | **D61** (Couche A/I) · **Perf** (`R3` régularité) |
| `content_format` | `long_video` · `short_video` · `live` | Croisement `reports.query(dimensions=creatorContentType,video)` + repli `contentDetails.duration` (≤ 180 s) & `liveStreamingDetails` | `youtube.readonly` (+ `yt-analytics.readonly` recommandé) | `available` (`api_native` ou `duration_heuristic`) | 24 h | **Perf** (séparation stricte cohortes VOD vs Shorts) |
| `views` (par vidéo) | Nombre total de visionnages publics de la vidéo | `videos.list` (`statistics.viewCount`) + `reports.query` (`views`) | `youtube.readonly` | `available` | 24 h | **Perf** (`V1` vues médianes, `V2`, `R1` IQR, `R2` hit-rate, `D4` progression) |
| `likes` (par vidéo) | Nombre de mentions « J'aime » sur la vidéo | `videos.list` (`statistics.likeCount`) | `youtube.readonly` | `available` (ou `hidden_by_owner` si masqués) | 24 h | **Perf** (`D2` engagement pondéré `×1`) · **Trust** (`T6` ratio outlier) |
| `comments` (par vidéo) | Nombre de commentaires sur la vidéo | `videos.list` (`statistics.commentCount`) | `youtube.readonly` | `available` (ou `hidden_by_owner` si désactivés) | 24 h | **D61** (`avg_comments_last_12`) · **Perf** (`D2` engagement `×3` + `E2`) · **Trust** (`T4`, `T6`) |
| `shares` (par vidéo / période) | Nombre de partages via le bouton Partager YouTube | `reports.query(metrics=shares, dimensions=video)` | `yt-analytics.readonly` | `available` (latence 24–48 h) ou `permission_denied` | 24 h | **Perf** (`D2` engagement pondéré `×4` si disponible) |
| `avg_view_duration_sec` & `avg_view_percentage_bp` | Durée moyenne et % moyen de visionnage | `reports.query(metrics=averageViewDuration,averageViewPercentage)` | `yt-analytics.readonly` | `available` (latence 24–48 h) ou `permission_denied` | 24 h | Indicateur qualitatif interne & futur raffinement `perf-v1.1` (stocké en `platform_extras`/colonne) |
| `subscribers_gained` / `subscribers_lost` | Croissance nette d'abonnés sur fenêtre 90 j | `reports.query(metrics=subscribersGained,subscribersLost, dimensions=day)` | `yt-analytics.readonly` | `available` (latence 24–48 h) | 24 h | **Perf** (`D4` croissance audience) · **Trust** (`T6` détection anomalies) |
| `reach` / `impressions` / `saves` | Portée unique / impressions vignette / enregistrements | *Non exposé par YouTube Data/Analytics API v2* | — | **`unavailable_by_api`** | — | **Jamais utilisés ni mis à 0 sur YouTube** |
| `audience_country` | Part des vues par pays ISO 3166-1 sur 90 j | `reports.query(dimensions=country, metrics=views)` converti en `bp` sur le total des vues | `yt-analytics.readonly` | `available` ou `restricted_by_threshold` | 7 j | **Confidentialité opt-in** (`04`) ; **0 impact scores** |
| `audience_age` (18+) | Part des spectateurs par tranche d'âge adulte (`18_24`, `25_34`, `35_44`, `45_plus` agrégant `45-54`/`55-64`/`65+` ; `age13-17` jetée!) | `reports.query(dimensions=ageGroup, metrics=viewerPercentage)` | `yt-analytics.readonly` | `available` ou `restricted_by_threshold` | 7 j | **Confidentialité opt-in** (`04`) ; **0 impact scores** |
| `audience_gender` | Part des spectateurs (`female`, `male`, `user_specified`) | `reports.query(dimensions=gender, metrics=viewerPercentage)` | `yt-analytics.readonly` | `available` ou `restricted_by_threshold` | 7 j | **Confidentialité opt-in** (`04`) ; **0 impact scores** |

---

## 5. Conformité YouTube API Services Developer Policies & Google OAuth Verification

Toute mise en production du connecteur YouTube impose **cinq obligations juridiques et techniques non négociables** (à préparer dès `SA-1` et vérifier en `SA-4` / `SAJ`) :

1. **Règle des 30 jours (YouTube API Services Developer Policy III.E.4) :**
   - Aucune *Authorized Data* ni statistique YouTube ne peut rester stockée plus de **30 jours calendaires** sans vérification active de l'autorisation OAuth et rafraîchissement.
   - Implémenté nativement par `retention_expires_at = collected_at + interval '30 days'`, tâche quotidienne `E-9 social_retention_purge` et alerte préventive `AL72` à J+25.
2. **Purge sur révocation (Policy III.E.4.e/h — délai max 7 jours) :**
   - En cas de déconnexion créateur ou d'erreur `invalid_grant` définitive, INFLUXX purge les données brutes YouTube sous **24 heures** (job `revocation_cleanup`), avec marge de sécurité de 6 jours sous le plafond Google.
3. **Mentions légales obligatoires (Policy III.A.2 & Google API Services User Data Policy — Limited Use) :**
   - Afficher un lien explicite vers les **Conditions d'utilisation de YouTube** (`https://www.youtube.com/t/terms`) et les **Règles de confidentialité de Google** (`https://policies.google.com/privacy`) sur l'écran de connexion OAuth et dans la Politique de confidentialité d'INFLUXX.
   - Mentionner la possibilité de révoquer l'accès via `https://security.google.com/settings/security/permissions` ET via le bouton interne « Déconnecter » d'INFLUXX.
   - Respecter strictement la clause **Limited Use** : les données YouTube ne sont jamais revendues, jamais utilisées pour de la publicité tierce, jamais transférées vers Brevo ou Apollo (`15` RG70).
4. **Dossier de Google OAuth App Verification (prérequis non technique avant `production`) :**
   - Les deux scopes (`youtube.readonly`, `yt-analytics.readonly`) étant classés **Sensibles**, Google exige : (a) domaine vérifié dans Google Search Console ; (b) page d'accueil et Politique de confidentialité publiques alignées sur la durée de 30 j et la purge ; (c) **vidéo screencast en anglais** montrant le flux OAuth complet (écran de consentement, URL avec Client ID visible, affichage des données, déconnexion) ; (d) compte de test pour les reviewers Google.
   - **Délai moyen constaté :** 2 à 6 semaines → à soumettre par le fondateur dès le déploiement de `SA-1`/`SA-2` en `staging` (après création de la société `D25`).
5. **Respect du branding YouTube :** utiliser le logo/libellé officiel YouTube conforme aux *YouTube Brand Guidelines* (sans altération ni confusion de marque).
