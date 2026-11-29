# RUC-fix-2 — `fix(bo): one focus ring around a queue row`
Grille `dev-react-node`. Skill : `design-system-influx`. U-J3 (annexe § Revue, règles communes).
**Lire :** `ux-constats.md` l. 34-38 ; `E16` l. 84, 140 (S18, CA07) ; code : `BC/ui/dense-table-classes.ts`,
`BC/ui/DenseTable.tsx`, `B/app/globals.css` l. 25-33, `B/styles/tokens-backoffice.css` l. 31 ;
`backoffice-queue.spec.ts` (RUC-T3).
**Reproduire d'abord :** lien d'une ligne focalisé au clavier, 1 024 et 1 440 px : contour du `tr` et
anneau du lien calculés ensemble ; capture (dossier temporaire de la session) lue par `Read`.
**Livrer :** une forme, portée par les cellules, même déclencheur (focus clavier dans la ligne),
jetons de focus seuls ; jeton composé dans `tokens-backoffice.css` s'il n'assemble que des jetons.
**Effets autorisés (liste fermée), files et planche `table.board.tsx` seules :**
1. ligne focalisée : anneau fermé, trait haut et bas sur chaque cellule, bord gauche sur la première,
   droit sur la dernière (S18), cellule collante comprise ;
2. plus de contour sur le `tr` ;
3. plus d'anneau propre au lien de la ligne, **seulement** si 1 est vérifié dans Firefox et WebKit.
Tout autre effet (survol, filet vert, fond, lien étiré, `j`/`k`/`Entrée`, focus d'un autre contrôle,
tableaux de `bo-classes.ts`) : `ETAT: arret decision` AVANT tout commit.
**Firefox, WebKit :** seul Chromium est installé (2026-11-29) ;
`pnpm --filter @influx/web exec playwright install firefox webkit` (cache local, aucun fichier du
dépôt), cas lancé par une configuration temporaire non commitée reprenant `playwright.config.ts`
(`--browser` refuse les `projects`), captures lues. Impossible ou rouge : `ETAT: arret decision`.
**Prouver :** RUC-T3 (+1 e2e Chromium, ≤ +2 s) : styles calculés de chaque cellule (1), `tr` sans contour,
lien sans anneau (3) ; TK5.2, TK6.2, RUC-AX verts ; `pnpm check:fast` ; `backoffice-queue.spec.ts`,
`backoffice.spec.ts --grep "TK5|TK6"`.
**Arrêt si :** valeur hors jeton ; filet vert perdu ou doublé.
