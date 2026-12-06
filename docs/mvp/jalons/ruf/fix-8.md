# RUF-fix-8 — `test(web): axe on the profile screens at 375 and 1 440 px, in French and English`
Grille `dev-react-node`. **Révisé le 2026-12-06 (RUF-X)** : les écrans réels après fix-11 à fix-13 ; objectif RUFT-2 inchangé
(titre : « fifteen » retiré, E03.6 et E03.7 n'existant plus).
**Lire :** annexe § Tests (RUF-AX, budget), § Revue (RUFT-2), § Extension RUF-X ; fiche, invariants 15 et 17 ;
`e2e/support/axe.ts` ; passes actuelles (`Grep "expectNoAxeViolation"` dans `creator-profile.spec.ts`,
`creator-portfolio.spec.ts`, `brand-profile.spec.ts`, `verification-brand.spec.ts`, `creator-preview.spec.ts` s'il existe
encore) ; corps des commits depuis R (fix-3, fix-4, fix-9 à fix-13, fix-5 à fix-7 : budgets mesurés).
**Livrer :**
- une aide locale (langue × largeur) sur les écrans réels : assistant (E03.1 à E03.5, E10.1 à E10.3, avec la colonne à
  étapes à 1 440), aperçu « Mon profil » (brouillon avec bloc « Publier » et manques, publié, gelé), étape seule (E03.8,
  E10.7), marque (E10.4, E10.5, E10.6), à 375 et 1 440 px, FR et EN, dans les pages déjà ouvertes par les parcours
  (`setViewportSize`, aucun parcours neuf) ; passes existantes comptées, rien en double ; l'étape 3 couvre l'entête C44 de
  fix-13 ;
- une violation trouvée : corrigée si classes ou attributs suffisent, sans token ni texte neuf, dite dans le corps.
Changé par rapport à la version validée : E03.6 et E03.7 remplacés par trois états de l'aperçu ; colonne à étapes et entête
C44 dans les passes ; rien de retiré.
**Ne pas toucher :** règles et exclusions de `axe.ts` ; textes ; tokens ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts
e2e/creator-portfolio.spec.ts e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts --reporter=line` ; rouge une fois sur
un défaut injecté, non commité : un lien vide ajouté à `main` (`page.evaluate`) fait échouer la passe de chaque écran.
Budget mesuré avant et après (`--workers=1`) : borne cumulée du jalon **357 s en CI** (RUI 337 s + 20 s), soit 325 s à R plus
les ajouts mesurés depuis R (corps des commits) plus celui-ci ; au-delà : mesurer, ne pas commiter, arrêt (accord du
fondateur ou matrice réduite par écrit).
**Arrêt si :** cumul au-delà de 357 s ; une violation demande un token, un texte ou une autre structure.
