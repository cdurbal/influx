# RUF-B — `docs(mvp): RUF arbitration, UX`
Grille `expert-ux`. Skill : `design-system-influx`.
**Lire :** fiche ; modèles P, A ; `E03a` l. 48-64, 135-147, 209 ; `E03b` l. 21-28, 76-99 ; `E03c` l. 13-18, 53-63,
96-103 ; `E10a` l. 18-26, 102-109 ; `E10b` l. 19-25, 84-101 ; `E07a` l. 19-33, 117-130 ; `R02b` l. 65-90 (C41 à
C46) ; `R02c` l. 34-36, 60-65 ; `R06a` l. 64 (RU-27), 73 (RU-36) ; maquettes `proto-profil.html`,
`proto-profil-marque.html` ; code : `U/Wizard.tsx`, `Recap.tsx`, `InternalZone.tsx`, `TagPicker.tsx`,
`MediaGallery.tsx`, `SaveStatus.tsx`, `LayerBadge.tsx`.
**Livrer :** `docs/mvp/jalons/ruf/modele-ux.md`, 10 Ko au plus :
- états non dessinés : E03-Q14 (`E03b` l. 76-99), E10-Q14, Q15 (`E10b` l. 84-101) : composant par état, dans les
  familles F1 à F8 (RU-27, D88) ;
- formes de F0 Q4 (replis, ligne d'état, dialogue du visuel C27), F0 Q5 (étiquette par étape, `aria-describedby`),
  F0 Q6 (« à compléter » en mots) ;
- E03-Q9, Q10, Q12, Q18, Q21 ; E10-Q13, Q18 (retour « ‹ Compte » sous 1 024 px, D74), Q23 ; cibles de 44 px ;
- C44, C45, C46 : états, clavier, annonces (étoile du principal, ordre, retrait en deux temps) ;
- RUET-13 : `--color-border-selected` lu ou supprimé ; tokens : aucun neuf, ou chacun motivé (valeur, rôle,
  contraste).
**Ne pas toucher :** code ; maquettes ; spécifications ; textes réglementaires.
**Prouver :** chaque point a sa ligne ; contraste calculé pour toute couleur nouvelle.
**Arrêt si :** une forme masque un texte réglementaire, une date de badge (RG4) ou un manque obligatoire ; un token
neuf touche la vitrine.
