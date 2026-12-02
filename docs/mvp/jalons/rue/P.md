# RUE-P — `docs(mvp): RUE arbitration, rules`
Grille `product-owner`. Skill : `feature-spec`.
**Lire :** fiche ; F0 (`run.md`) ; `R06a` l. 34 (RU-02), 46 (RU-14), 61 (RU-29), 62 (RU-30), 70 (RU-38) ;
§9 des fiches : `E11a` l. 177-193, `E11b` l. 152-182, `E01a` l. 195-206, `E01b` l. 150-163, `E20a` l. 164-179,
`E20b` l. 159-189 ; `17` §2.4, §2.5 (l. 264-315), §3.4, §3.5 (l. 496-578), §4.1 (l. 629-672), §5.1
(l. 1273-1322), §6.3 (l. 1858-1929), §6.7 (l. 1962-1977) ; `05` RG2, RG3, RG11, RG22, RG67, RG115 (`Grep`) ;
`decisions-detail.md` D86 (`Grep "^## D86 " -A 20`).
**Livrer :** `docs/mvp/jalons/rue/modele-po.md`, 10 Ko au plus, une ligne par question : réponse, règle touchée,
amendement à faire en 00.
- Bloquantes : E01-Q1, E01-Q11 (composition de l'accueil par état, première visite → actif, refusé, suspendu) ;
  E01-Q2, E01-Q19 (RU-29 : aucun contrat membre ne sert le délai ; RUE ne touche pas l'API : texte sans chiffre,
  sauf décision contraire écrite) ; E01-Q20 (date du badge de marque dans les lignes, `08` RG4) ; E11-Q15, Q18, Q22
  (avec S) ; E20-Q1, Q2 (RU-38 : nom en lecture seule avec lien, statut au créateur seul).
- Non bloquantes : E01-Q3, Q4, Q6, Q10, Q12, Q13, Q15 ; E11-Q2, Q5, Q21, Q24 ; 404 membre (`17` §6.7, E11b §10) ;
  E20-Q9, Q14, Q22 ; D86 sur l'accueil marque (brouillon visible avant publication, CA2 inchangé).
- RU-38 et RU-29 : part de l'arbitre écrite (l'écart à la maquette est accordé, D87).
**Ne pas toucher :** code ; spécifications (00 les amende) ; décisions du fondateur ; textes réglementaires (S).
**Prouver :** chaque identifiant cité a sa ligne (`Grep -c` dans le corps du commit).
**Arrêt si :** une réponse exige une route, un champ ou une migration (RUE n'en a pas) ; une réponse touche la
commission, l'anonymat ou un texte réglementaire : la question devient une ligne `fondateur`.
