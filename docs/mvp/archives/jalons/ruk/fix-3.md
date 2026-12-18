# RUK-fix-3 — `fix(backoffice): the focus stays on the cover asked for`
Grille `dev-react-node`.
**Constat :** annexe § Revue, RUKU-2 (jalon) : « Voir le visuel » parti, le focus tombe sur `body` (prêt et échec) ;
`j` repart de la première carte.
**Lire :** fiche (invariants 7, 13, 16) ; code : `BO/IdentifiedResults.tsx` l. 225-298 (`CoverFrame`), 300-330, 375-379 ;
`CreatorVisual.tsx` l. 94-98, 141-149 (L2GU-10, le modèle) ; `use-list-keys.ts` l. 51-85 ;
`identified-search-classes.ts` l. 79-82 ; `PW/backoffice-identified-search.spec.ts` l. 138-160, 268-275.
**Livrer :**
- au geste, le focus passe au cadre de la carte (`data-cover-frame`, `tabIndex={-1}`, anneau visible) avant que le
  bouton ne parte, et y reste au chargement et une fois prêt ; échec : « Réessayer » ; aucune clé neuve ;
- `j` et `k` partent de la carte qui tient le focus : option de `useListKeys` (l'ancre de l'élément qui contient le
  focus) ; sans l'option, les files ne changent pas.
**Ne pas toucher :** `BO/ui/PhotoCard.tsx` (jumeau G8) ; ordre de tabulation (RUKU-15, plus tard) ; appels : une
lecture par geste, aucune au focus (RUK-T4, RU-42).
**Prouver :** test de la l. 268, au clavier : après « Voir le visuel », focus dans la carte au chargement et prêt, puis
`j` donne le nom de la carte suivante ; échec (500 routé) : focus sur « Réessayer » ; `coverReads` inchangé ; axe 0 carte
ouverte ; unitaire de l'option si elle est pure ; `PW/backoffice-queue.spec.ts` vert ; `pnpm check:fast`. e2e +1 s au
plus.
**Arrêt si :** axe refuse le cadre focalisable ; il faut toucher un jumeau `ui/` ou apps/web.
