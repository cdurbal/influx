# RUJ-fix-1 — `fix(backoffice): decision keys stay quiet behind an open dialog`
Grille `dev-react-node`.
**Constat (revue UX, ligne U, lu dans le code, non reproduit) :** sur les neuf décisions, les touches agissent derrière
le dialogue « Raccourcis » ouvert : `?` puis `l` rend l'entrée ; `v`, `r` ouvrent un volet derrière la modale ;
`Échap` ferme le volet au lieu du dialogue.
**Lire :** fiche ; code : `apps/backoffice/src/components/use-claimed-entry.ts` (`onKey`, l. 365-427) ;
`use-list-keys.ts` l. 43 et `BoShortcuts.tsx` l. 31 (le garde déjà en place ailleurs).
**Livrer :** reproduire d'abord par un e2e rouge ; puis le même garde que les listes en tête d'`onKey`
(`dialog[open]` : aucune touche, `i` comprise).
**Ne pas toucher :** les touches elles-mêmes, leurs libellés, le verrou et le cycle de l'entrée.
**Prouver :** e2e : `?` puis `l`, on reste sur l'entrée ; `Échap` ferme le dialogue. Spec de file 1 ou du cadre verte.
e2e +1 s au plus.
