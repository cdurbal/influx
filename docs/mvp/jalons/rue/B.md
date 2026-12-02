# RUE-B — `docs(mvp): RUE arbitration, UX`
Grille `expert-ux`. Skill : `design-system-influx`.
**Lire :** fiche ; `modele-po.md`, `modele-archi.md` ; §5 et §9 des fiches (`E11a` l. 109-117, 177-193 ;
`E11b` l. 96-102, 152-182 ; `E01a` l. 123-130, 195-206 ; `E01b` l. 91-97, 150-163 ; `E20a` l. 105-112, 164-179 ;
`E20b` l. 100-108, 159-189) ; `R06a` l. 49 (RU-17), 59 (RU-27) ; `R02b` l. 79, 98, 109 ; `R02c` l. 62, 68-70, 75.
**Livrer :** `docs/mvp/jalons/rue/modele-ux.md`, 10 Ko au plus, une ligne par question :
- questions d'arbitre `expert-ux` : E11-Q3, Q7, Q9 à Q13, Q20, Q25, Q26 ; E01-Q5, Q7, Q8, Q14, Q16, Q17 ;
  E20-Q4 à Q6, Q8, Q11 à Q13, Q19 à Q21, Q23, Q24 ;
- E20-Q7 : `h1` 20 px du compte (RU-17 tranchée, D88), à appliquer ;
- écrans sans maquette (E11b §10, E20b §10) : représentation retenue, gabarit, composant, textes actuels ;
- tokens à nommer (`container-auth`, `container-auth-wide`, `size-otp`, largeurs d'E20) : nom, valeur, bloc KEO ;
- formats de date (E01-Q5, E20-Q12, Q21) : une règle `Intl` par usage, FR et EN.
**Ne pas toucher :** code ; maquettes ; spécifications ; questions d'un autre arbitre.
**Prouver :** chaque identifiant a sa ligne ; tout token nommé a sa valeur et son contraste (paires de `20` §11.4).
**Arrêt si :** une représentation retire un texte réglementaire ou un geste existant (RU-26) ; un token exige une
couleur nouvelle.
