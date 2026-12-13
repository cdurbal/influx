# RUH-fix-2 — `fix(web): the heart of a selection card no longer contradicts its own state (RUHT-1)`
Grille `dev-react-node`.
**Constat :** RUHT-1 (annexe § Revue) : cœur de la carte de « Ma sélection » à `aria-pressed="true"` et nom « Retirer
Profil X de la sélection » (WCAG 4.1.2), le défaut de RUHU-1 que `fix-1` (`154a6f10`) a laissé ici.
**Lire :** `creator-search/ShortlistScreen.tsx` l. 600-640 ; `member/ui/PhotoCard.tsx` l. 74-120, 250-320 ; le diff de
`154a6f10` (nom constant et `aria-pressed` du cœur de recherche ; trois boutons à verbe visible sans `aria-pressed`) ;
`apps/web/tests/guards.test.ts` G-8 (l. 1422) et `packages/test-kit/tests/catalogue-guards.test.ts` G8, G8b (jumeaux :
commentaires et blancs seuls).
**Livrer :**
- voie première : le cœur de la variante `shortlist` sans `aria-pressed`, le nom d'action gardé, si G8 l'admet sans
  diff dans `apps/backoffice/src` ;
- si le fondateur a validé « fix-2 a », ou après l'arrêt et son accord : nom constant « Ma sélection : Profil {alias} »
  (clé de `fix-1`, aucune clé neuve) avec `aria-pressed="true"`, dans `ShortlistScreen.tsx` seul ;
- l'assertion de `brand-creator-shortlists.spec.ts:577` remplacée (listée au corps, invariant 15) ; au cœur de la carte
  de recherche (même spec, vers l. 712) : `aria-pressed` faux puis vrai et nom constant avant et après l'ajout.
**Ne pas toucher :** `apps/backoffice/src` ; les quatre points de `fix-1` ; l'aperçu E15.1 ; textes gelés (RUH-T1).
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test brand-creator-shortlists
brand-creator-search --reporter=line` ; axe 0 sur E09.2 à 375 et 1 440. Budget +0 s (assertions dans les cas existants).
**Arrêt si :** la voie première exige un diff du jumeau (G8 rouge) et « a » n'est pas validé : `ETAT: arret` avec les
options (a) nom constant et `aria-pressed`, `ShortlistScreen.tsx` seul ; (b) les deux jumeaux changés, ce qui lève
l'invariant 2 pour `apps/backoffice/src` (accord du fondateur).
