# Lot 6.1 MVP — Socle d'Intégration des Réseaux Sociaux, Statistiques & Scoring INFLUXX (Code `SA`)

> **Date :** 2026-12-16 · **Branche de rédaction :** `gemini-social-apis` (worktree Antigravity / Gemini)
> **Statut :** **Validé par le fondateur le 2026-12-16 (`DG-1` à `DG-14` toutes tranchées dans `docs/ai/decisions-gemini.md`)** — prêt pour le découpage D77 (`/lot-decoupe lot6.1`) puis préparation du premier jalon (`SAA`).
> **Organisation retenue (`DG-13`) :** un lot unique et cohérent — **`Lot 6.1 MVP`** — regroupant les **4 jalons macro** (`SA-1` Socle+YouTube → `SA-2` Consentements+UI créateur → `SA-3` Scoring+UI marque → `SA-4` Backoffice+Multi-réseaux), exécutés en 10 sous-jalons D77 (`SAA`–`SAJ`, 63 commits).
> **Conformité anti-collision (`main`) :** Ce dossier vit dans `docs/social-apis/` afin de ne créer aucune collision avec le Lot 3bis (`RUJ`–`RUL`) et les Lots 4–6 conduits en parallèle sur `main`. Aucun document `docs/mvp/` existant n'a été réécrit ni dupliqué ; les amendements nécessaires à l'intégration sont listés ci-dessous sous forme de deltas explicites.

---

## 1. Cartographie du dossier de spécifications

Chaque document est borné et modulaire afin de rester lisible sobrement en session de jalon (discipline D77) :

| # | Document | Livrables couverts | Public principal |
|---|---|---|---|
| **01** | [01-audit-existant-et-cartographie.md](./01-audit-existant-et-cartographie.md) | Synthèse d'audit du code, de la base et des UI · Cartographie des chevauchements specs · Recommandation sur les lots | Fondateur, `chef-de-projet`, `architecte` |
| **02** | [02-architecture-socle-et-connecteurs.md](./02-architecture-socle-et-connecteurs.md) | Architecture cible (socle / connecteurs / services métier) · Contrats modulaires des providers · Modèle SQL `social.*` & RLS · Chiffrement AES-256-GCM · Sécurité, exploitation & alertes `AL66`–`AL72` | `architecte`, `expert-database`, `expert-cybersecurite`, `expert-integrations-api` |
| **03** | [03-spec-auth-collecte-normalisation.md](./03-spec-auth-collecte-normalisation.md) | Spécification fonctionnelle & technique : OAuth, gestion des comptes sociaux, collecte & historisation des statistiques, normalisation multi-plateformes (`RG-SA01` à `RG-SA35`, Gherkin) | `product-owner`, `dev-react-node`, `expert-integrations-api`, `testeur` |
| **04** | [04-spec-confidentialite-et-consentements.md](./04-spec-confidentialite-et-consentements.md) | Spécification confidentialité 4 niveaux · Réconciliation Couches A / I / N (`D16`/`D45`) · Consentements démographiques granulaires opt-in · Traçabilité & RGPD (`RG-CONF01` à `RG-CONF24`, Gherkin) | `product-owner`, `expert-conformite-rgpd`, `expert-ux`, `expert-database` |
| **05** | [05-spec-scoring-trust-et-performance.md](./05-spec-scoring-trust-et-performance.md) | Spécification mathématique et fonctionnelle complète : **INFLUXX Trust Score (/100)** · **INFLUXX Performance Score (/100)** · Benchmarks/cohortes · Données manquantes · Score multi-réseaux (`RG-SC01` à `RG-SC06`, exemples chiffrés) | `expert-matching`, `product-owner`, `dev-react-node`, `testeur` |
| **06** | [06-etude-technique-youtube.md](./06-etude-technique-youtube.md) | Étude technique vérifiée du connecteur de référence **YouTube** (OAuth 2.0, scopes, Brand Accounts, endpoints Data API v3 + Analytics API v2, quotas, Shorts vs VOD, table métrique par métrique, Politique III.E.4 30 j / 7 j, Google App Verification) | `expert-integrations-api`, `dev-react-node`, `expert-cybersecurite`, Fondateur |
| **07** | [07-strategie-multi-reseaux.md](./07-strategie-multi-reseaux.md) | Stratégie d'intégration progressive : YouTube → Instagram → TikTok → Facebook → autres réseaux · Matrice des capacités réelles, limites API, pièges et points d'extension du socle | `architecte`, `expert-integrations-api`, `chef-de-projet` |
| **08** | [08-lots-jalons-commits.md](./08-lots-jalons-commits.md) | Découpage complet du **Lot 6.1 MVP** en **4 jalons macro (`SA-1` à `SA-4`)**, **10 sous-jalons D77 (`SAA` à `SAJ`)** et **63 commits atomiques** avec critères d'acceptation, risques, tests `TSA-*`, marqueurs I-4 et réconciliation `main` | `chef-de-projet`, `dev-react-node`, `testeur`, `integrateur` |
| **DG** | [../ai/decisions-gemini.md](../ai/decisions-gemini.md) | Registre des **14 décisions d'architecture et arbitrages métier (`DG-1` à `DG-14`)** à valider avant démarrage du développement | Fondateur, `architecte`, `product-owner`, `expert-cybersecurite`, `expert-conformite-rgpd` |

---

## 2. Invariants INFLUXX préservés sans exception

Toute l'architecture du chantier `SA` est construite en conformité stricte avec les invariants existants du dépôt :

1. **Zéro clé externe / zéro accès Supabase côté fronts (`CLAUDE.md` §5 règle 1)** : les flux OAuth transitent par `apps/web` (route handler / relais interne `x-influx-internal`) vers `apps/api`, sans jamais exposer de secret OAuth, de jeton d'accès ou de clé API au navigateur.
2. **Séparation stricte par objets SQL & rôles Postgres sans `BYPASSRLS` (`03` P1–P7)** : le schéma dédié `social` n'accorde aucun `GRANT` direct à `influx_advertiser` ; les accès élevés du worker passent par des opérations nommées ajoutées à la liste fermée `ELEVATED_OPERATIONS` (`03` §P7).
3. **Préservation de l'anonymisation avant révélation (`D16`, `D45`, `10` RG48, RG79–RG82)** : sauf révocation explicite de `D16`/`D45` par le fondateur (`DG-1`), la Couche A (`advertiser_anonymous`) ne reçoit jamais de handle, d'URL de chaîne ni de chiffre brut exact — uniquement des tranches, des indicateurs de fraîcheur/source, des scores explicables et les tranches démographiques **consenties**. Les valeurs publiques exactes (nom du compte, URL, abonnés exacts) sortent en Couche I après double acceptation (`D45`).
4. **Aucun calcul de commission ni montant côté créateur (`CLAUDE.md` §2, `D48`, `D78`)** : le chantier `SA` ne touche ni les tarifs ni le revenu ; il reste 100 % orthogonal au régime financier transitoire du MVP.
5. **Séparation stricte des scores et du matching (`D11`, §6.8)** : le **Trust Score** (fiabilité des comptes/données) et le **Performance Score** (capacité de visibilité et d'engagement) sont totalement découplés de la future adéquation à une campagne (`D11`).
6. **Zéro appel externe en test automatisé (`16` RG148, `21` §0 règle 4)** : tous les tests unitaires, `db-tests` et Playwright E2E s'exécutent contre une doublure HTTP loopback (`social-api-double` dans `@influx/test-kit`), sur le modèle éprouvé de `brevo-double`, `apollo-double` et `s3-double`.
7. **Zéro dépendance SDK lourde (`D64`, `D90`)** : `apps/api` reste sans étape de build (Node ≥ 24.12, syntaxe TS effaçable) ; les clients OAuth/API et le chiffrement AES-256-GCM reposent sur `node:crypto` + `boundedFetch` natifs (aucun package `googleapis`).

---

## 3. Deltas d'amendement prévus sur `docs/mvp/` (à appliquer lors de l'intégration `main`)

Pour éviter toute collision avec `main` durant la phase d'audit/spécification, aucun fichier `docs/mvp/` n'est modifié ici. Après arbitrage fondateur (`DG-1` à `DG-14`) et lors de la réconciliation sur `main`, les amendements suivants seront reportés :

| Document `docs/mvp/` | Section / Règle | Nature de l'amendement requis | Décision liée |
|---|---|---|---|
| `00-cadrage-mvp-v2.md` | §7, §8 | Référencer le **Lot 6.1 MVP** (`SA-1`–`SA-4`, extension de `D65` : socle API sociales, YouTube, consentements, Trust & Performance Scores). | `DG-13` |
| `03-matrice-des-droits-et-rls.md` | §3, §4 P7, §8 T2 | Ajouter le domaine `social`, les opérations élevées `E-7` (`social.sync_accounts`), `E-8` (`social.compute_scores`) et `E-9` (`social.purge_retention`), et les lignes de `expected-rights.ts`. | `DG-5` |
| `04-modele-de-donnees-mvp.md` | §5.2, §5.12 (nouveau), §9 | Documenter le schéma `social`, l'évolution de `profiles.creator_social_accounts.figures_source` (`official_api`), et les règles de rétention/effacement RGPD + YouTube III.E.4. | `DG-5`, `DG-10` |
| `07-criteres-profil-createur-reseaux-audience.md` | RG48, RG49, RG55–RG63, RG119 | Ajouter la source `official_api`, le consentement démographique granulaire opt-in, et l'affichage des scores sur la ligne de réseau. | `DG-1`, `DG-2`, `DG-3` |
| `08-verification-et-badge.md` | RG6, RG9, RG24bis, RG31 | Préciser la coexistence entre vérification manuelle par agent et preuve OAuth officielle (`evidence_source = 'oauth_official'` / `'official_api'`), et l'articulation avec le Trust Score (`D34`). | `DG-2`, `DG-4` |
| `10-recherche-createurs-anonymisee.md` | RG5, RG47, RG48, RG82 | Autoriser l'exposition encadrée du Trust Score et du Performance Score (avec explications et niveau de confiance) en Couche A sans exposer de métrique brute. | `DG-1`, `DG-4` |
| `15-backoffice-files-et-supervision.md` | §F RG68 | Ajouter les codes d'alerte `AL66` à `AL72` (quotas API, tokens révoqués, échecs de synchro, anomalies Trust Score, dépassement 30 j YouTube). | `DG-12` |
| `decisions.md` / `decisions-detail.md` | `D65` + nouvelles `D*` | Promouvoir `DG-1` à `DG-14` en numéros `D*` définitifs par les agents Claude à l'intégration. | `DG-1`–`DG-14` |
