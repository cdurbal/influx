# RUF-P — `docs(mvp): RUF arbitration, rules`
Grille `product-owner`. Skill : `feature-spec`.
**Lire :** fiche ; F0 (`run.md`) ; `E03a` l. 200-209 ; `E03b` l. 142-153 ; `E03c` l. 96-103 ; `E10a` l. 154-169 ;
`E10b` l. 141-153 ; `R06a` l. 63 (RU-26), 64 (RU-27), 69 (RU-32), 70 (RU-33) ; `17` §4.2 (l. 701-822), §5.2
(l. 1363-1469) ; `07` §A (l. 154-242), §I (l. 799-838) ; `06` §A (l. 124-205), §F (l. 465-500) ;
`archives/jalons/rua/ux-constats.md` l. 35 (AP4) ; `21` l. 180 (EC-L2C-15-1).
**Livrer :** `docs/mvp/jalons/ruf/modele-po.md`, 10 Ko au plus, une ligne par question : réponse, règle touchée,
amendement à faire en 00.
- Bloquantes : E03-Q5, Q6, Q7 (part de l'arbitre de RU-33 : tranches du seul principal, « Complet » d'une ligne,
  message `wrong_network` sans domaine, facultatifs visibles sans être des manques) ; E03-Q13 (écran par état de
  `/compte/profil`) ; E10-Q4 (pays en lecture) ; E10-Q6 (format décoché gardé en session, jamais envoyé ; UGC) ;
  part de F0 Q4 et Q5 (règles et places à amender).
- Non bloquantes : E03-Q11, Q17, Q19 ; E10-Q3, Q5, Q7, Q10, Q16, Q20, Q21, Q22 (aucun délai chiffré, D94) ; AP4 (un
  mot par état : « À corriger » ou « Refusé », accueil et profil) ; EC-L2C-15-1 (clés à relire en 01).
**Ne pas toucher :** code ; spécifications (00 les amende) ; décisions du fondateur ; textes réglementaires (S).
**Prouver :** chaque identifiant cité a sa ligne (`Grep -c` dans le corps du commit).
**Arrêt si :** une réponse exige une route d'API, un champ ou une migration (RUF n'en a pas) ; une réponse touche
la commission, l'anonymat ou un texte réglementaire : la question devient une ligne `fondateur`.
