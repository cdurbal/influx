# 07 — Stratégie d'Intégration Progressive Multi-Réseaux (YouTube → Instagram → TikTok → Facebook → Autres)

> **Date :** 2026-12-16 · **Auteurs :** `architecte`, `expert-integrations-api`, `chef-de-projet`
> **Livrable couvert :** Livrable 12 (Préparation de l'intégration progressive des autres réseaux sociaux et analyse des différences réelles entre plateformes).

---

## 1. Tableau comparatif vérifié des capacités réelles par plateforme

Ce tableau reflète l'état réel et vérifié des API officielles (2025–2026) afin d'éviter toute promesse fonctionnelle irréalisable ou toute abstraction forcée dans le socle commun :

| Critère | **YouTube** *(Phase 1 — Référence)* | **Instagram** *(Phase 2)* | **TikTok** *(Phase 3)* | **Facebook** *(Phase 4)* |
|---|---|---|---|---|
| **API officielle cible** | YouTube Data API v3 + YouTube Analytics API v2 | **Instagram API with Instagram Login** (`graph.instagram.com`) — *(Basic Display API supprimée fin 2024)* ; option Graph Facebook Login si besoin étendu | **TikTok Display API v2** (Login Kit) *(TikTok for Business / Creator Marketplace API = agrément partenaire distinct très restrictif)* | **Facebook Graph API — Pages Insights** (`graph.facebook.com`) |
| **Type de compte exigé** | Chaîne standard ou Brand Account (Primary Owner requis ; Studio Channel Permissions exclus) | **Compte Professionnel obligatoire** (Business ou Creator). **Comptes personnels exclus.** Avantage Instagram Login : **ne nécessite plus de Page Facebook liée**. | Tout compte TikTok public (vérifier si profil privé). | **Page Facebook uniquement.** **Profils personnels exclus** (plus d'API stats). |
| **Protocole & durée des tokens** | OAuth 2.0 + PKCE · Access **1 h** · Refresh permanent en prod *(7 j en mode Testing !)* | OAuth 2.0 Meta · Short-lived **1 h** → Long-lived **60 jours** (renouvelable avant expiration ; pas de refresh token classique séparé, échange via endpoint `refresh_access_token`) | OAuth 2.0 + PKCE · Access **24 h** · Refresh **365 jours** (rotation manuelle obligatoire avant expiration) | OAuth 2.0 Meta · User Long-lived **60 jours** → **Page Access Token** (non expirant tant que non révoqué / mot de passe inchangé) |
| **Piège permissions / scopes** | `youtube.readonly` + `yt-analytics.readonly` (utilisateur peut décocher Analytics → `partial_scopes`) | `instagram_business_basic` (+ `instagram_manage_insights` selon route) ; certaines métriques (`total_views`, `follower_demographics_percentage`) divergent entre Instagram Login et Facebook Login | **Octroi partiel granulaire par l'utilisateur** (`user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list`) : le token réussit silencieusement même si `user.info.stats` a été décoché ! | `pages_show_list`, `pages_read_engagement`, `read_insights` ; l'utilisateur peut posséder **plusieurs Pages** (écran de sélection de Page requis après OAuth !) |
| **Agrément / App Review** | **Google OAuth App Verification** (scopes sensibles, screencast, 2–6 sem.) | **Meta App Review + Business Verification** obligatoire (screencast + société `D25`, 2–8 sem.) | **TikTok Developer App Review** (audit de l'usage des scopes, 2–6 sem.) | **Meta App Review + Business Verification** (mutualisable avec Instagram !) |
| **Abonnés** | `subscriberCount` (arrondi 3 chiffres significatifs dès 1 000 ; masquable) | `followers_count` (exact) | `follower_count` (via `user.info.stats`) | `followers_count` / `fan_count` de la Page |
| **Métriques par contenu disponibles** | `views`, `likes`, `comments` (+ `shares`, `averageViewDuration` via Analytics) · **Pas de `reach` ni `impressions` ni `saves`** | `views` (remplace `impressions`/`plays`), `reach`, `likes`, `comments`, `shares`, `saved` · Distinction native `IMAGE`, `VIDEO`, `CAROUSEL_ALBUM`, `REELS` | `view_count`, `like_count`, `comment_count`, `share_count`, `duration` (via `/v2/video/list/`) · **Pas de `reach`, pas de `saves`, pas de rétention** | `views` / `page_total_media_view_unique` (remplace legacy reach/impressions), réactions (`likes`), `comments`, `shares` |
| **Démographie (Pays / Âge / Genre)** | **Disponible** (`country`, `ageGroup`, `gender` via Analytics ; thresholding trafic faible ; latence 24–48 h ; filtrer `13-17`) | **Disponible** (`follower_demographics` / `engaged_audience_demographics`) **uniquement si ≥ 100 abonnés** ; top 45 valeurs ; latence ≤ 48 h | **INDISPONIBLE dans Display API v2** (`unavailable_by_api`) ! Nécessite agrément Business/Creator Marketplace ultérieur ou conservation du constat manuel pour la démographie. | **Disponible** (agrégé sur les fans/viewers de la Page, sous seuils de confidentialité Meta) |
| **Historique rétroactif au jour 1** | **Oui** (Analytics API depuis création chaîne) | **Limité** (Insights compte sur fenêtres glissantes max 2 ans / 30 j selon métriques ; pas de série historique d'abonnés rétroactive complète) | **Non** (compteurs instantanés uniquement ; l'historique se construit à partir de la date de connexion dans INFLUXX) | **Partiel** (fenêtres Insights plafonnées, max 90 j par requête, jusqu'à 2 ans) |
| **Modèle de quotas / rate limits** | **10 000 unités / jour** (reset minuit PT) + quotas Analytics | **Formule dynamique Meta** (`200 appels × DAU / heure` + plafonds par compte) | **Fenêtre glissante fixe** (**600 req / min** par endpoint, HTTP 429) | **Formule dynamique Meta** (`200 × DAU / h` + `4 800 × engaged users / 24 h` par Page) |
| **Clause de rétention API spécifique** | **Stricte (Policy III.E.4) : refresh/delete ≤ 30 j, purge révocation ≤ 7 j** | **Meta Platform Terms** : suppression sur révocation + Data Deletion Callback URL obligatoire ! | **TikTok Developer Terms** : suppression sur révocation / effacement compte | **Meta Platform Terms** : Data Deletion Callback URL obligatoire ! |

---

## 2. Conséquences architecturales déjà intégrées dans le socle commun (`02`)

L'étude comparative ci-dessus révèle **cinq spécificités critiques** qui auraient forcé une refonte si l'architecture avait été conçue uniquement pour YouTube — et qui sont **déjà anticipées** dans notre socle commun :

1. **Sélection de compte/Page post-OAuth (`pending_account_selection`) :**
   - Sur YouTube (1 compte Google = parfois plusieurs chaînes/Brand Accounts via `select_account`) et surtout sur **Facebook Pages** (1 utilisateur Meta = N Pages administrées), l'échange OAuth peut renvoyer une liste de comptes éligibles.
   - **Extension prévue dans le socle :** `SocialAuthProvider.fetchConnectedIdentity()` retourne une union discriminée `{ kind: "single", identity } | { kind: "selection_required", candidates[] }`. En Phase 1 YouTube, le sélecteur Google gère le choix avant callback ; dès la Phase 4 Facebook, le socle saura afficher une étape de choix de Page sans modifier `social.oauth_tokens` ni le chiffrement.
2. **Modèle de renouvellement de token polymorphe :**
   - Google et TikTok utilisent un couple `(access_token, refresh_token)`.
   - Instagram Long-Lived utilise un échange `access_token → new_access_token` (sans `refresh_token` distinct) à exécuter avant J+60.
   - Facebook Page Access Token issu d'un User Long-Lived n'expire pas mais nécessite une vérification de validité périodique (`/debug_token`).
   - **Extension prévue :** `social.oauth_tokens` rend `refresh_token_*` nullable, et la méthode `refreshAccessToken()` est **optionnelle** sur `SocialAuthProvider` (chaque provider déclare sa propre fenêtre proactive de renouvellement `refreshBeforeExpirySeconds` : 5 min pour YouTube, 7 jours pour Instagram Long-Lived, 2 h pour TikTok).
3. **Gestion native des permissions partielles (`partial_scopes`) :**
   - Indispensable pour **TikTok** (où l'utilisateur peut décocher `user.info.stats` ou `video.list`) et utile dès **YouTube** (case `yt-analytics.readonly`).
   - Le socle stocke `granted_scopes text[]`, ne plante jamais sur un scope manquant, et marque les métriques correspondantes `permission_denied`.
4. **Démographie découplée et coexistence API + déclaratif/constaté :**
   - Parce que **TikTok Display API v2** ne fournit aucune démographie, le socle maintient **indépendamment** la collecte des performances (via API TikTok → Performance Score & Trust Score) et la démographie (soit via API sur YouTube/IG/FB, soit via saisie/constat manuel sur TikTok). Un créateur TikTok connecté n'est **jamais pénalisé** sur son Trust Score ni sur son Performance Score pour l'absence de démographie API !
5. **Webhook de suppression Meta (`Data Deletion Callback`) :**
   - Requis par Meta pour Instagram et Facebook (App Review bloquante). Le socle `apps/api` dispose déjà du pattern webhook entrant sécurisé (`domains/leads/brevo-webhook.ts`, `WRITE_ORIGIN_EXCEPTIONS`, vérification HMAC) : un endpoint `POST /v1/webhooks/meta/data-deletion` (signé `signed_request` HMAC-SHA-256 Meta) se branchera directement sur le même job `revocation_cleanup` (`E-9`) lors de la Phase 2.

---

## 3. Feuille de route d'intégration progressive recommandée

| Phase | Réseau(x) | Prérequis métier & légal | Périmètre technique | Valeur métier |
|---|---|---|---|---|
| **Phase 1 (Lot 6.1 MVP — `SA-1` à `SA-4`)** | **YouTube** *(connecteur de référence)* | Société créée (`D25`) + soumission Google OAuth App Verification (2–6 sem.) | Socle complet + `YouTubeProvider` + Consentements + Trust/Performance Scores + UI + Backoffice | Valide 100 % du socle de bout en bout (OAuth, Data + Analytics, multi-formats VOD/Shorts, démographie, rétention 30 j) et concrétise `D65`. |
| **Phase 2 (Futur Lot `SA-5`)** | **Instagram** *(Business / Creator via Instagram Login)* | Meta Business Verification (`D25`) + Meta App Review + Meta Data Deletion Callback | Ajout de `providers/instagram/` (~4 fichiers) + webhook Meta + priors `instagram / reel,image,carousel`. **Zéro modification du moteur de scoring ni du modèle de consentement.** | Couvre le 1er réseau d'influence commerciale (beauté, mode, lifestyle) avec `reach` et `saves` réels. |
| **Phase 3 (Futur Lot `SA-6`)** | **TikTok** *(Display API v2)* | TikTok Developer App Review + validation gestion `partial_scopes` | Ajout de `providers/tiktok/` + rate-limiter `600 req/min` + priors `tiktok / short_video`. Démographie reste manuelle/constatée jusqu'à agrément Business. | Couvre le 2e réseau prioritaire ; valide la résilience du scoring sans démographie API et avec historique progressif (D4 redistribuée les 60 premiers jours). |
| **Phase 4 (Futur Lot `SA-7`)** | **Facebook** *(Pages Insights)* | Extension de l'App Meta déjà vérifiée en Phase 2 | Ajout de `providers/facebook/` + écran de sélection de Page post-OAuth (`selection_required`) + priors `facebook`. | Coût marginal très faible une fois l'App Meta validée en Phase 2. |
| **Phase 5 (Opportuniste, sur demande marché)** | **Twitch, LinkedIn, Pinterest, X, Snapchat, Threads** | Évaluation coût/accès API (ex. **X API** payante et très restrictive ; **LinkedIn** accès analytics créateur sur agrément partenaire ; **Twitch** OAuth ouvert et simple pour le gaming) | Connecteurs additionnels en plug-in sur `SocialProviderRegistry` ; les réseaux sans API économiquement viable conservent le workflow manuel `08` + Trust Score plafonné au palier constaté (~75/100). | Prioriser **Twitch** (API ouverte gratuite) avant LinkedIn/X si la verticale gaming/tech décolle. |
