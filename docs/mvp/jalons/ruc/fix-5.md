# RUC-fix-5 — `test(e2e): the sideways checks of the backoffice read the work zone`
Grille `testeur`. Skill : `test-strategy`. RUCT-1 (annexe § Revue, règles communes).
**Lire :** `ruc/modele-defilement.md` (D92 : qui défile) ; e2e de `apps/web/e2e/` : `backoffice.spec.ts` l. 896-950
(jetons, `LG`, `pageScrollsSideways`), l. 1637-1654 (DS-12b) ; `backoffice-queue.spec.ts` l. 486-512 ;
`backoffice-ops-screens.spec.ts` (119 l.) ; `support/computed-styles.ts` (forme d'un module d'aide) ; `case-floors.ts`.
**Reproduire d'abord :** cas `RUCT-1` neuf dans `backoffice-ops-screens.spec.ts`, page statique (`page.setContent`,
1 024 × 900) : `#main` dans une zone parente `overflow: auto` de la hauteur de la fenêtre, contenu de 3 000 px. L'ancienne
mesure (`scrollWidth - innerWidth`) rend 0 ; le module rend « déborde » ; sans le contenu large, « ne déborde pas ». Ancienne
mesure non trompée : `ETAT: arret decision — RUCT-1 non reproduit`.
**Livrer :**
- `pageScrollsSideways` déplacé dans `support/` (module existant ou neuf), avec sa lecture de `--breakpoint-lg` dans les
  jetons (aucune largeur en dur) ; aucune copie laissée ; ses six appels de `backoffice.spec.ts` inchangés ;
- employé à la place des mesures de fenêtre : `backoffice.spec.ts` l. 1645-1649 ; `backoffice-queue.spec.ts` l. 501-503
  (attendu `page: 0` → `false`) ; `backoffice-ops-screens.spec.ts` : `sidewaysOverflow` retiré, appels l. 64, 79, 100, 113 ;
- le cas négatif ci-dessus, gardé ; plancher e2e de `backoffice-ops-screens.spec.ts` 2 → 3.
**Effets autorisés (liste fermée) :** aucun ; tests seuls, `apps/*/src` intact. Tout effet visible ou de comportement :
`ETAT: arret decision` AVANT tout commit.
**Ne pas toucher :** les autres attendus de ces cas ; tout écran (aucun correctif d'écran, même si une mesure rougit).
**Prouver :** RUCT-1 vert ; `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test backoffice.spec.ts
backoffice-queue.spec.ts backoffice-ops-screens.spec.ts --reporter=line` ; ≤ +1 s (secondes notées pour C, RUCT-4).
**Arrêt si :** une mesure corrigée rougit (un écran déborde vraiment) : `ETAT: arret decision — <écran, largeur, px>`.
