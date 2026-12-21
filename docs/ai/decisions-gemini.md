# Registre des Décisions Provisoires Gemini (`DG-1` à `DG-14`) — Chantier Social APIs, Statistiques & Scoring (`SA`)

> **Date :** 2026-12-16 · **Branche :** `gemini-social-apis`
> **Protocole anti-collision (`gemini-environment.md` §2) :** Les décisions structurantes proposées sur une branche `gemini-*` reçoivent un identifiant provisoire **`DG-<n>`** dans ce fichier afin d'éviter tout conflit d'édition sur `docs/mvp/decisions.md`. Lors de l'intégration dans `main`, les agents Claude attribuent les numéros définitifs `D*` après arbitrage du fondateur et des référents désignés.
> **Règle d'or (`CLAUDE.md`) :** Aucune de ces décisions ne doit être codée sans validation explicite de son arbitre.

> **Numéros définitifs (2026-12-21, intégration dans `main`) :** `DG-n` devient `D(113 + n)`, soit `DG-1` → D114 … `DG-14` → D127. Le registre fait foi dans `docs/mvp/decisions.md` et `decisions-detail.md` ; ce fichier garde l'argumentaire des arbitrages.

---

## Tableau récapitulatif

| # | Sujet | Arbitre(s) | Bloque quel lot | Statut | Recommandation |
|---|---|---|---|---|---|
| **`DG-1`** | Visibilité des données publiques (nom de compte, URL, abonnés exacts) vs anonymisation `D16`/`D45` | **Fondateur** + `expert-matching` + `expert-cybersecurite` | `SA-2`, `SA-3` | **Tranchée 2026-12-16 (Fondateur)** | **Option 1 retenue :** frontière Couche A (tranches, zéro handle/URL/exact avant révélation `D45`) → Couche I (nom, URL, abonnés exacts après double acceptation `D45`). |
| **`DG-2`** | Articulation OAuth officiel vs attribution manuelle des badges (`08` RG9, `D34`, `D65`) | **Fondateur** + `product-owner` + `expert-conformite-rgpd` | `SA-1` (`SAC-06`), `SA-2` | **Tranchée 2026-12-16 (Fondateur)** *(porte juriste `D34` en `production`)* | **Option A retenue :** OAuth accorde automatiquement `account_verified` (`oauth_official`) et la collecte API active/fraîche alimente `audience_verified` (`official_api`, débloquant `engagement_band`), distincts du constat manuel. |
| **`DG-3`** | Consentement démographique granulaire opt-in : transition des profils manuels existants (`07` RG63, `D110`) | **Fondateur** + `product-owner` + `expert-conformite-rgpd` | `SA-2` (`SAD-01`) | **Tranchée 2026-12-16 (Fondateur)** | **Option A retenue :** opt-in strict par défaut (`false`) sur toute donnée API officielle ; maintien transitoire à `true` pour les dimensions déjà saisies manuellement avant `SA-2`, avec les 4 interrupteurs de retrait immédiat. |
| **`DG-4`** | Exposition du Trust Score & Performance Score en Couche A (note `/100` vs palier) et libellés `D34` | **Fondateur** + `expert-matching` + `expert-cybersecurite` + **Juriste** (`production`) | `SA-3` (`SAG-02`, `SAH`) | **Tranchée 2026-12-16 (Fondateur)** *(revue `expert-cybersecurite` `SAG` + juriste `D34` en `production`)* | **Retenue :** note entière `/100` toujours accompagnée de son niveau de confiance et de 2–4 explications neutres sans valeur brute ; jamais de mention « sans faux abonnés » (`D34`). |
| **`DG-5`** | Schéma SQL dédié `social` + 3 opérations élevées nommées (`E-7`, `E-8`, `E-9`) + rôle `influx_social_definer` | `architecte` + `expert-database` + `expert-cybersecurite` | `SA-1` (`SAA-01`) | **Tranchée 2026-12-16 (Fondateur)** *(revue `I-4` `expert-cybersecurite` en `SAA`)* | **Retenue :** schéma `social` isolé (zéro droit `influx_advertiser`, `oauth_tokens` verrouillée `USING(false)`, zéro `BYPASSRLS`), 100 % aligné `03` P1–P7. |
| **`DG-6`** | Stockage chiffré applicatif AES-256-GCM + AAD (`node:crypto`) vs `pgcrypto` / Supabase Vault | `architecte` + `expert-cybersecurite` | `SA-1` (`SAA-03`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** chiffrement applicatif **AES-256-GCM + AAD + rotation `kid` (`SOCIAL_TOKEN_ENCRYPTION_KEYS`)** dans `apps/api/src/platform/token-cipher.ts` (clé hors base, zéro dépendance tierce). |
| **`DG-7`** | Barème et pondérations du **INFLUXX Trust Score** (`trust-v1.0` : 30 / 20 / 15 / 15 / 10 / 10) et état `unverified` | **Fondateur** + `product-owner` + `expert-matching` | `SA-3` (`SAF-01`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** barème 6 sous-indicateurs dans `weights.ts` (`05` §2.2), cas froid neutre `7/10` sur `T6`, annulation après classement `reviewed_benign`, et affichage **« Non vérifié »** (jamais `0/100`) pour un compte non connecté. |
| **`DG-8`** | Ajustement de la pondération du **INFLUXX Performance Score** (`35 / 30 / 25 / 10` au lieu de `35 / 30 / 20 / 15`), fichier unique de constantes et priors de démarrage | **Fondateur** + `expert-matching` + `product-owner` | `SA-3` (`SAF-02`, `SAF-03`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue + directive fondateur :** **35 % Visibilité · 30 % Engagement · 25 % Régularité · 10 % Progression** avec redistribution dynamique, priors `social.benchmark_priors` (`N ≥ 30`), et **toutes les pondérations centralisées dans un fichier de constantes unique** (`packages/domain/src/scoring/weights.ts`) pour faciliter l'optimisation ultérieure. |
| **`DG-9`** | Règle d'affichage du score global multi-réseaux et placement sur la carte de recherche résumée (`D101`) | **Fondateur** + `expert-ux` + `expert-matching` | `SA-3` (`SAH-04`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** score global affiché uniquement dès **≥ 2 réseaux calculés** (pondération `log10(abonnés) × γ_conf` + alerte disparité ≥ 20 pts) ; scores affichés sur le **profil anonyme ouvert uniquement** (carte `PhotoCard` gardée légère conformément à `D101`). |
| **`DG-10`** | Politique de rétention stricte des données API brutes (30 j max / purge 24 h sur révocation pour YouTube III.E.4) | `architecte` + `expert-conformite-rgpd` + **Fondateur** | `SA-1` (`SAB-06`, `SAC-05`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** `retention_expires_at = +30 j` (renouvelé par synchro active) et purge sous **24 h** après révocation/déconnexion ; documenté dans la Politique de confidentialité avant Google OAuth Verification. |
| **`DG-11`** | Clients API natifs `node:crypto` + `boundedFetch` (zéro `googleapis` / zéro SDK externe) | `architecte` | `SA-1` (`SAC-01`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** zéro `googleapis`, clients REST natifs + Zod, aligné `D64` et `D90`. |
| **`DG-12`** | Catalogue d'alertes `AL66`–`AL72` et fréquence de synchronisation par défaut (24 h stats / 7 j démographie) | `architecte` + `product-owner` + `integrateur` | `SA-1` (`SAC`), `SA-4` (`SAI-01`) | **Tranchée 2026-12-16 (Fondateur)** | **Retenue :** alertes `AL66`–`AL72` (`02` §4.5) sous cadence `D108`, fréquences configurables en table `social.providers`. |
| **`DG-13`** | Organisation en **Lot 6.1 MVP** unique et cohérent (`SA-1` → `SA-5`) incluant YouTube, Instagram, TikTok et Facebook | **Fondateur** + `chef-de-projet` | Démarrage Lot 6.1 | **Tranchée 2026-12-16 (Fondateur — amendée ×2)** | **Arbitrage fondateur :** **Lot 6.1 MVP (`SA`)** en **5 jalons macro** (`SA-1` Socle+YouTube → `SA-2` Consentements+UI → `SA-3` Scoring+UI → `SA-4` Backoffice+Sécurité → **`SA-5` Instagram+TikTok+Facebook**), exécutés en **13 sous-jalons D77 (`SAA`–`SAM`, 80 commits)**. Cohabitation locale `main` : **Option A** (zéro `supabase db reset` local sur `54322`, preuve `db`/`e2e` sur CI `origin/gemini-social-apis`). |
| **`DG-14`** | Soumission Google OAuth App Verification (prérequis non technique) et lien société `D25` | **Fondateur** + **Juriste** | Ouverture `production` YouTube | **Tranchée 2026-12-16 (Fondateur)** *(porte `production`)* | **Retenue :** projets Google Cloud distincts `staging` et `production` (`D70`), mise à jour Politique de confidentialité (*Limited Use* + 30 j) et soumission Google OAuth Verification (2–6 sem.) dès `SA-2` en `staging`. |

---

## Détail argumenté des 4 arbitrages métier majeurs (`DG-1` à `DG-4`)

### `DG-1` — Visibilité publique des comptes sociaux (§4.1) vs Anonymisation anti-contournement (`D16`, `D45`, `10` RG48)

- **Contexte :** Le cahier des charges §4.1 indique que les informations publiques d'un compte social (nom du compte, URL du profil, nombre d'abonnés, réseau, date d'actualisation) doivent pouvoir être affichées aux marques. Or, l'invariant central du MVP courté (`D16`, `D45`, `10` RG48 & RG79–RG82) interdit de révéler le nom de compte, l'URL et les valeurs exactes avant la double acceptation validée par un commercial.
- **Options :**
  - **Option 1 (Recommandée) :** Maintenir la séparation **Couche A (avant révélation `D45`)** : réseau + **tranche d'abonnés** + provenance `API officielle`/date + scores + tranches démographiques consenties (zéro handle, zéro URL, zéro chiffre exact) ; et **Couche I (après double acceptation `D45`)** : nom du compte + URL + **nombre exact d'abonnés** + scores détaillés + % démographiques consentis.
  - **Option 2 (Déconseillée) :** Exposer le nom du compte et l'URL YouTube dès la recherche marque. *Conséquence :* abroge `D16` et `D45`, permet un contournement immédiat en 1 clic sur YouTube (perte de la commission 35 %), et impose de refondre les tests de sécurité T1/TM11 et `search.*`.
- **Recommandation :** **Option 1.**

### `DG-2` — Coexistence entre OAuth officiel (`D65`) et badges manuels (`08` RG9, `D34`)

- **Contexte :** `08` RG9 impose que tout badge soit attribué manuellement par un agent, alors que `D65` (`08` RG24bis) prévoit de remplacer progressivement le challenge bio par OAuth en commençant par YouTube.
- **Options :**
  - **Option A (Recommandée) :** OAuth validé (avec contrôle d'unicité `external_account_id` et identité de chaîne) accorde automatiquement `account_verified` avec `evidence_source = 'oauth_official'`. La collecte API officielle active et fraîche (< 30 j) accorde `audience_verified` avec `evidence_source = 'official_api'` (qui débloque `engagement_band` et repasse automatiquement à `to_refresh` / expiré si le token est révoqué ou non rafraîchi > 30 j). Les deux provenances sont distinguées dans le libellé et l'infobulle, et revues par un juriste avant `production` (`D34`).
  - **Option B (Hybride manuelle) :** OAuth pré-remplit une entrée en file 4 et un agent clique « Approuver » en 1 clic. *Inconvénient :* maintient une charge opérationnelle humaine inutile sur une preuve cryptographique plus fiable qu'un code bio copié-collé.
- **Recommandation :** **Option A**, en conservant le contrôle manuel intégral pour les réseaux sans API et la revue humaine pour les alertes `AL68`/`AL69`/`AL71`.

### `DG-3` — Consentement démographique granulaire opt-in vs profils manuels existants (`07` RG63, `D110`)

- **Contexte :** Aujourd'hui, l'audience saisie manuellement est affichée par défaut en tranches (`07` RG63, `D110`). La mission §4.3 exige qu'aucune donnée démographique ne soit partagée sans consentement explicite, révocable dimension par dimension.
- **Options :**
  - **Option A (Recommandée) :** Défaut strict **`false` (opt-in obligatoire)** pour **toutes** les données démographiques collectées via API officielle (YouTube et futurs réseaux). Pour les profils déjà publiés en saisie manuelle avant `SA-2`, migration initiale à `true` uniquement sur les dimensions que le créateur a lui-même volontairement saisies pour publication, tout en lui offrant immédiatement les 4 interrupteurs de retrait.
  - **Option B :** Passer rétroactivement tous les profils manuels existants à `false`. *Inconvénient :* vide brutalement la facette `F6` (pays d'audience) de la recherche marque tant que les créateurs existants ne se reconnectent pas.
- **Recommandation :** **Option A** (zéro régression sur les profils existants + conformité 100 % opt-in sur toutes les API sociales).

### `DG-4` — Précision des scores en Couche A et compatibilité juridique (`D34`, `10` RG5, `10` RG82)

- **Contexte :** Un score exact à la décimale ou même à l'unité sur un petit catalogue peut théoriquement contribuer à corréler un profil anonyme, et `D34` interdit toute promesse d'authenticité absolue des abonnés.
- **Options :**
  - **Précision Couche A :** Entier `/100` (ex. `84/100`) — *alternative ultra-conservatrice si demandée par `expert-cybersecurite` en revue `SAG` : arrondi au palier de 5 points en Couche A (`85/100`) et entier exact en Couche I*.
  - **Vocabulaire `D34` :** Le libellé et l'infobulle du **Trust Score** énoncent explicitement : *« Mesure la vérification de la connexion, la provenance officielle, la fraîcheur et la cohérence statistique des données — ne constitue pas une certification d'absence de comptes inactifs ou inauthentiques. »* Relecture juridique obligatoire avant `production` (rattachée à la porte `D34` existante).
- **Recommandation :** Entier `/100` avec confiance + 2 à 4 explications sans valeur brute, relecture juridique rattachée à `D34`.
