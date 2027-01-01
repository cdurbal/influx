# Jalon SAH — Écrans des scores Trust et Performance, créateur et marque (`SA-3`)
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAH) · `docs/social-apis/08-lots-jalons-commits.md` l. 139–149 · 2027-01-01 · Branche : `main`, base locale (`EC-SAH-0`) · Statut : à valider · Annexe : `sah/annexe.md`

## Objectif et périmètre
Clore le jalon macro `SA-3` côté écrans (`apps/web`, charte KEO Emerald), sur les scores servis par SAG :
- source des scores de l'aperçu créateur tranchée (`sah/donnees.md`, `architecte`), puis servie par la route de l'aperçu ;
- modèle et textes (`sah/modele.md`, `sah/textes.md`, `expert-ux`) : emplacements, états, jauge, explications, conseils, détail par format ;
- composants communs `ScoreGauge` et `ScoreExplanation` (tokens KEO, jamais la couleur seule) ;
- espace créateur : scores par réseau, détail vidéos longues et Shorts, conseils (`GET /v1/me/social/scores`) ;
- profil anonyme ouvert côté marque : scores par réseau, score global dès deux réseaux et disparité (`D122`) ;
- aperçu créateur « avant/après » fidèle à ce que sert l'API ; tests d'état, `axe` FR/EN, parcours synchro → calcul → lecture ; **remise `SA-3`**.

**Ne change pas :** `PhotoCard.tsx`, carte de résultats, liste et sélections (`D101`, `D122`) ; tri de la recherche (`RG-SC05`, `D11`) ; `packages/domain/src/scoring/` et `weights.ts` (aucun calcul ni seuil côté front, `RG-SC01`, `RG-SC06`) ; backoffice (`SAI`) ; clés gelées ; `D48`, `D78`, `D11`.

## Invariants
1. **Couche A (`D114`, `D117`, `RG-SC04`)** : l'écran marque n'affiche que `scores` servi : note, statut, confiance, période, codes traduits ; ni chiffre brut, ni format, ni `T1`–`T6`, ni conseil.
2. **Jamais 0/100 (`D120`)** : `unverified` se lit « Non vérifié », `insufficient_data` « Pas encore calculable » ; aucune jauge vide ni zéro pour une valeur `null`.
3. **Score global (`D122`, `05` §3.5)** : affiché seulement si `composite` est servi, après les scores par réseau, jamais à leur place ; disparité par un texte dédié.
4. **Confiance et période toujours jointes (`D117`)** : aucune note sans son niveau de confiance ni sa période de référence.
5. **Vocabulaire `D34`** : jamais « certifié », « sans faux abonnés », « fraude », « ROI garanti » ; `T6` neutre ; chaque nouvelle clé listée pour le juriste.
6. **Aperçu fidèle (`SAFS-2`, `D117`)** : l'onglet « avant » montre les scores de Couche A servis par le serveur, jamais recalculés ni tirés de la vue créateur (déduction provisoire) ; l'onglet « après » ne promet rien qu'aucune porte ne sert.
7. **Vue créateur** : les `T1`–`T6`, les formats et les conseils ne sont lus que par le créateur, sur sa session.
8. **Front sans logique métier** : règles d'affichage dans des modules `*-view.ts` purs et testés ; appels par le relais avec les schémas de `@influx/contracts` ; aucune clé Supabase ; aucun seuil recopié de `weights.ts`.
9. **Charte et accès** : tokens seuls, WCAG AA, état porté par un texte et une forme, clavier, FR/EN à parité ; `axe` sans violation sur chaque nouvel état.
10. **Parcours** : doublure et tours de synchro et de calcul appelés par le test, aucun processus worker ; e2e ≤ 20 s pour le jalon.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sah <n>`).
- **01 (données)** : `public-projection.ts:279-340` ; `score-views.ts:40-120` ; `0461` l. 225–330 ; `creator-projection.ts:220-240` ; `sag/modele.md` §4, §8.
- **02 (modèle)** : `05` l. 29–58, 158–172, 188–196 ; `saf/modele.md` §6–§7 ; `scoring.ts:72-132` ; `D101`, `D117`, `D122`, `D34` ; `sah/donnees.md`.
- **03 (aperçu, serveur)** : `sah/donnees.md` ; fichiers de 01 ; `db-tests/profiles-creator-preview-route.test.ts`.
- **04 à 08 (écrans)** : `sah/modele.md`, `sah/textes.md` ; `ProfileBody.tsx`, `CreatorPreviewTabs.tsx`, `creator-preview-{view,body}.ts`, `VerificationHubScreen.tsx`, `CreatorNetworksFields.tsx`, `member/ui/{InfoTip,ProvenanceMark}.tsx`.
- **09 à 11 (preuves)** : `e2e/support/social.ts`, `playwright.config.ts`, `score-worker.ts:840-900`, `worker.ts:560-575`, `test-kit/src/social-api-double.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | — *(arbitrage `architecte`)* | `sah/donnees.md` : comment l'aperçu créateur reçoit les scores de Couche A de son compte, et ce que l'onglet « après » peut montrer. |
| 02 | — *(arbitrage `expert-ux`)* | `sah/modele.md` (emplacements, états, jauge, explications, formats, aperçu) et `sah/textes.md` (clés FR/EN, porte juriste). |
| 03 | `feat(api): serve the layer A scores in the creator preview` | L'aperçu porte les scores de Couche A de son propre compte, selon `sah/donnees.md` (I-4 si un droit change). |
| 04 | `feat(web): add FR/EN i18n keys for Trust Score, Performance Score and explanations` | Clés de `sah/textes.md`, parité FR/EN, aucune clé gelée réécrite. |
| 05 | `feat(web): build shared KEO ScoreGauge and ScoreExplanation UI components` | Jauge et explication accessibles, tokens seuls, états sans valeur, `InfoTip` confiance et période. |
| 06 | `feat(web): display creator Trust and Performance score breakdown in creator space` | Scores par réseau, détail par format, `T1`–`T6` et conseils aux emplacements de `sah/modele.md`. |
| 07 | `feat(web): display Trust and Performance scores on brand anonymous profile` | Section des scores du profil ouvert, global et disparité (`D122`), `scores` rendu obligatoire dans le contrat. |
| 08 | `feat(web): update creator preview (avant/après) with format breakdown` | Onglets « avant » et « après » fidèles à `sah/donnees.md`, même rendu que la marque. |
| 09 | `test(e2e): compute scores in browser journeys through one score turn` | Aide `runSocialScoreTurn()`, chaîne doublée avec vidéos longues et Shorts, un cas de preuve. |
| 10 | `test(web): add unit and accessibility tests for score display components` | Matrice d'états des vues ; `axe` FR/EN des nouveaux états (`SAH-E2`). |
| 11 | `test(e2e): add Playwright journeys for creator and brand score visualization` | Synchro → calcul → lecture créateur puis marque, zéro chiffre brut côté marque (`SAH-E3`). |
