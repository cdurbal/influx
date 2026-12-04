# RUI-P — `docs(mvp): RUI arbitration, rules`
Grille `product-owner`. Skill : `feature-spec`.
**Lire :** fiche ; F0 (`run.md`) ; `E14` l. 163-175 ; `E05b` l. 211-229 ; `E18` l. 163-172 ; `R06a` l. 36 (RU-02),
58 (RU-24), 61 (RU-27), 71 (RU-37), 74 (RU-40) ; `17` §4.2 (l. 701-816), §5.3 (l. 1464-1539), §5.6 (l. 1665-1760) ;
`08` RG1 à RG13 (l. 140-269) ; `06` RG53, RG54, RG73, RG74 (`Grep`) ; `rud/modele-archi.md` l. 116-119.
**Livrer :** `docs/mvp/jalons/rui/modele-po.md`, 10 Ko au plus, une ligne par question : réponse, règle touchée,
amendement à faire en 00.
- Bloquantes : E14-Q1 (part `product-owner` de RU-40 : entrée « Mes vérifications » du créateur, rang, « Mes
  sessions » gardée, E14.1 parent des trois parcours) ; E14-Q2 (avec S : demande ouverte au clic depuis E14.1 ; visite
  directe sans demande : affirmation et « Obtenir mon code », non dessiné) ; E05b-Q4 (accroche, ancienneté : retirées
  ou servies ; RUI ne touche pas l'API) ; E05b-Q6 (RU-02 pour E05b : `08` RG4 sans exception, `brandProfile.badge.label`,
  comme E01-Q20 en RUE) ; E05b-Q9 (phrase de non-contact selon RU-37, D45).
- Non bloquantes : E14-Q6 (`ownership.code.where.*`) ; E05b-Q5, Q11 ; `17` §5.3 (propriété en 2 écrans, audience en
  une page) ; E18 §10 : règles du parcours « Marque vérifiée » inchangées (`06` RG50 à RG56).
- F0 Q5 : part de l'arbitre (lien provisoire ou adresse seule) écrite.
**Ne pas toucher :** code ; spécifications (00 les amende) ; décisions du fondateur ; textes réglementaires (S).
**Prouver :** chaque identifiant cité a sa ligne (`Grep -c` dans le corps du commit).
**Arrêt si :** une réponse exige une route d'API, un champ ou une migration (RUI n'en a pas) ; une réponse touche
la commission, l'anonymat ou un texte réglementaire : la question devient une ligne `fondateur`.
