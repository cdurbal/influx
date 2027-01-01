# Fiche de remise Gemini → Contrôle qualité Claude (`main`) — SA-3

> **Date :** 2027-01-01 · **Branche :** `main` (`EC-SAF-0`, `EC-SAG-0`, `EC-SAH-0` : SAF, SAG et SAH exécutés directement sur `main`, base locale) · **Plage de commits :** `6877cd66..` commit de clôture de SAH ; SAF et SAG archivés dans `docs/mvp/archives/jalons/saf/` et `sag/`
> **Statut :** Déjà sur `main` ; revue groupée des agents Claude (`expert-ux`, `testeur`, `expert-cybersecurite`) faite pour SAH le 2027-01-01
> **Rappel :** Gemini ne réalise jamais de merge dans `main`.

## 1. Objet de la livraison
- **Chantier / Lot :** Lot 6.1 API sociales, jalon macro `SA-3` (scoring et écrans)
- **Jalons clos inclus :** `SAF` (2026-12-31, `docs/mvp/archives/jalons/saf-fiche.md`), `SAG` (2027-01-01, `docs/mvp/archives/jalons/sag-fiche.md`), `SAH` (2027-01-01, `docs/mvp/archives/jalons/sah-fiche.md`)
- **Résumé fonctionnel :** SAF : moteur pur Trust et Performance Score (`packages/domain/src/scoring/`, contrats `@influx/contracts/scoring`). SAG : persistance des scores, cohortes, priors YouTube, anomalies, worker, Couche A et `AL69` (`0460` à `0464`). SAH : écrans `apps/web` des scores, jauge et explication communes (tokens KEO, jamais la couleur seule), « Mes scores » du créateur (formats, six composantes, conseils), section des scores du profil ouvert côté marque (note, fiabilité, période, codes ; score global dès deux réseaux avec disparité, `D122`), aperçu créateur servi par le serveur (`0465`, `creator_open_scores`). Jamais 0/100 pour une valeur absente (`D120`). Aucun calcul ni seuil côté front.

## 2. Vérifications automatiques et CI
- **Run CI GitHub Actions :** celui du push de clôture, cité dans la ligne de clôture de `docs/mvp/21-plan-de-developpement.md` §8.
- **`pnpm check` local :** typecheck, build, artefacts et tests unitaires verts (web 2129, backoffice 1012, api 2666, domain 515, contracts 249, test-kit 331) ; base 5218/5218 après remise à zéro de la base locale (`SAET-8`). `format:check` et `lint` ne signalent que des fichiers locaux non versionnés (`CLAUDE.local.md`, `apps/web/playwright.local.config.ts`).
- **`pnpm test:e2e` local :** voir `docs/mvp/archives/jalons/sah/annexe.md` § Critère de fin ; budget `SAH-E1` à `SAH-E3` ≤ 20 s (projet Playwright `social`, un worker).
- **Non-régression Claude :** aucune modification de `.claude/` ; `CLAUDE.md` : ligne « suite SAI » seulement.

## 3. Revue groupée interne
- **Revue `expert-ux` (`SAHU-*`) :** 0 bloquant, 4 jalon soldés (`fix-1` à `fix-4`), 6 avant production, 3 plus tard.
- **Revue `testeur` (`SAHT-*`) et `expert-cybersecurite` (`SAHS-*`) :** 0 bloquant, 2 jalon soldés (`fix-5`, `fix-6`), 7 avant production, 5 plus tard.
- **Écarts techniques mineurs :** `EC-SAH-0` à `EC-SAH-4` (branche, Couche I côté marque, aperçu, découpage, leviers chiffrés).

## 4. Points de réconciliation
| Point | État | Action attendue |
|---|---|---|
| **Migrations SQL ajoutées** | SAG : `0460` à `0464` ; SAH : `0465` (`GRANT EXECUTE` de `creator_open_scores` au rôle créateur, I-4) | Aucune |
| **Marqueurs I-4** | `security-reviewed: 2027-01-01` et sa ligne `covers`, posés au commit de clôture de SAH | Contre-revue avant `production` |
| **Décisions proposées** | Aucune | — |
| **Planchers de tests** | Relevés par les lignes SAH ; aucun baissé | Ne jamais baisser |
| **Plan et index** | Ligne de clôture et reliquat (`SAH-AVANT-PROD`, `SAF-D34`) dans `21` §8 | `INDEX.md` régénéré par le hook |
| **Variables d'environnement** | Aucune | — |

**Reliquat avant `production` :** `SAF-D34` (porte juriste : libellés des scores), `SAH-AVANT-PROD`, `SAG-AVANT-PROD` de `21` §8 ; déployer l'API avant le web (`scores` obligatoire au contrat du profil ouvert, `SAHT-5`).

## 5. Checklist de remise
- [x] Aucun commit sur une branche `gemini-*` : travail direct sur `main`
- [x] Aucune modification dans `.claude/`
- [x] Tests exigés par SAH verts (local, voir §2)
- [x] Constats `bloquant` et `jalon` soldés
- [x] Aucun secret dans les commits, logs ou documents
- [ ] Recette fondateur : avis juriste sur les libellés (`D34`), passe `staging`
