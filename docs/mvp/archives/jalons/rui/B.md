# RUI-B — `docs(mvp): RUI arbitration, UX`
Grille `expert-ux`. Skill : `design-system-influx`.
**Lire :** fiche ; modèles P, A ; `E14` l. 23-31, 79-104, 163-175 ; `E05b` l. 21-36, 116-144, 211-229 ; `E18`
l. 163-172 ; `R02b` l. 28-33 (C35, C36), 57-61 (C66, C68), 103-110 (C52, C64, C65) ; `R02c` l. 54-55, 71-77 ;
`R06a` l. 61 (RU-27) ; maquettes `proto-verifications.html`, `proto-marque.html` ; code : `U/CheckLists.tsx`,
`BrandHero.tsx`, `KeyFigures.tsx`, `StickyAside.tsx`, `LogoPlate.tsx`, `V/BrandVerificationScreen.tsx` (635 l.).
**Livrer :** `docs/mvp/jalons/rui/modele-ux.md`, 10 Ko au plus :
- E14-Q1 : place de « Mes vérifications » dans le sous-menu et la page-menu du téléphone (C56) ;
- E14-Q10 : `h2` de l'affirmation, bouton de 349 px à 375, libellé `.props` à 375, empilement sous 480 px ;
- états non dessinés de `E14` §5 (l. 86-100) et `E05b` §5 (l. 128-140) : composant par état, dans les familles F1
  à F8 de RU-27 (D88) ;
- E05b-Q8 (sans logo : initiales ; encadré à trois cases), E05b-Q10 (non-contact sous 1 024 px) ;
- E18 §10 : composition du parcours « Marque vérifiée » au gabarit E14 (C65 affirme / n'affirme pas, C52 code
  publié, suivi C17), textes inchangés ;
- tokens : aucun neuf, ou chacun motivé (valeur, rôle, contraste).
**Ne pas toucher :** code ; maquettes ; spécifications ; textes réglementaires.
**Prouver :** chaque point a sa ligne ; contraste calculé pour toute couleur nouvelle.
**Arrêt si :** une forme proposée masque un texte réglementaire ou une date de badge (RG4) ; un token neuf touche
la vitrine.
