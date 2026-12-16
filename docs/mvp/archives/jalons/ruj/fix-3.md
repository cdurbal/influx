# RUJ-fix-3 — `test(web): the RUJ visual deviations at 1024 after the shell band`
Grille `dev-react-node`.
**Constat (ligne fix-2) :** les quatre couples E05.1 échouent à 1 024 px (243 lignes d'écart, identiques sans le diff
de fix-2 ; E05b.2 passe). Cause supposée, non prouvée : depuis 58040d4c le bandeau écrit le prénom et ne passe plus à
la ligne, tout remonte de 25,69 px. Les autres couples backoffice n'ont pas été relancés.
**Lire :** fiche (RUJ-T4) ; `apps/web/e2e/visual/app-deviations-ruj.ts` ; spec visuelle et manifeste nommés par
`visual-compare.test.ts`.
**Livrer :** rejouer **tous** les couples RUJ (`E2E_VISUAL=app`) ; prouver la cause des échecs ; réenregistrer
**seulement** les écarts que cette cause explique, avec la cause écrite, statut `submitted`.
**Ne pas toucher :** code des écrans, sources des maquettes, tolérances.
**Prouver :** deux passes vertes de suite des couples RUJ ; nombre de couples et d'écarts avant et après.
**Arrêt si :** un écart ne s'explique pas par ce déplacement (défaut d'écran à signaler, pas à enregistrer).
