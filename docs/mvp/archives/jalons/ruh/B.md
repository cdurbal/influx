# RUH-B — `docs(mvp): RUH arbitration, UX`
Grille `expert-ux`. Skill : `design-system-influx`.
**Lire :** fiche ; modèles P, M, A ; §2, §3, §5 des fiches (`E02` l. 26-143 ; `E02b` l. 23-168 ; `E09` l. 27-144,
242-248 ; `E15` l. 23-88) ; `R02a` l. 193-200 (C28, C30) ; `R02b` l. 8-62, 85 (C31 à C40, C45, C54, C55, C66) ;
`R06a` l. 54 (RU-09), 81 (RU-36) ; `archives/jalons/rug/modele-ux.md` ; `archives/jalons/rub/modele-ux.md` §8 ; les quatre
maquettes ; code : `U/PhotoCard.tsx`, `MediaGallery.tsx`, `KeyFigures.tsx`, `RangeBar.tsx`, `StickyAside.tsx`,
`ReadingLayout.tsx`, `FiltersDialog.tsx`, `FilterBar.tsx`, `PreviewFrame.tsx`, `SegmentedControl.tsx`.
**Livrer :** `docs/mvp/jalons/ruh/modele-ux.md`, 10 Ko au plus :
- états non dessinés (§5 des fiches, E09 §10) : composant par état, familles F1 à F8 (D88) ;
- E02-Q5, Q9, Q10, Q11, Q13 à Q16 ; E02b-Q6, Q7, Q8, Q10 ; E09-Q4, Q5, Q7, Q10, Q12 ; E15-Q5 à Q8 ;
- C54 et C55 (formes, états, 375 px) ; vigilance et date sur la carte selon M ; clic au centre de la photo (RUB U-8) ;
  halo de C68 (RUB U-11) : fait en RUH ou reporté, motivé ;
- aperçu : décor inerte (RU-09, RU-43), phrase sous 1 024 px ; ordre clavier recherche → profil → sélection (RUH-T6) ;
- **demande groupée (F0 Q12, ligne 12)**, lire `E03a`, `E03c` (étape « Réseaux »), `E14-verifications.md`,
  `CP/CreatorNetworksFields.tsx`, `W/verification/OwnershipScreen.tsx`, `AudienceScreen.tsx` : code et captures sur la
  page du réseau (D100, ligne 11b), copie du code, consigne de propriété par réseau (E14-Q6) ; statut par
  réseau avant l'envoi (« prêt », « sans capture ») ; bouton unique et son libellé ; refus groupé (lequel, où
  corriger, focus) ; confirmation ; reprise par E14.1 ;
- **réseaux en pages (D100, ligne 11b)** : H2 à H4 de `rur-reseaux-en-pages.md` §4.3 ; ligne-lien, étoile distincte,
  vérifications datées ; titre, retour, mention « Compte principal » ; 375 px ;
- tokens : aucun neuf, ou chacun motivé (valeur, rôle, contraste).
**Ne pas toucher :** code ; maquettes ; spécifications ; textes réglementaires.
**Prouver :** chaque point a sa ligne ; contraste calculé pour toute couleur nouvelle.
**Arrêt si :** une forme masque un texte réglementaire, la demande de sélection (RG61) ou une règle d'anonymat ; un
token neuf touche la vitrine.
