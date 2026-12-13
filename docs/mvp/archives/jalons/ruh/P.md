# RUH-P — `docs(mvp): RUH arbitration, rules`
Grille `product-owner`. Skill : `feature-spec`.
**Lire :** fiche ; F0 (`run.md`) ; `E02` l. 227-248 ; `E02b` l. 243-260 ; `E09` l. 223-248 ; `E15` l. 123-149 ; `R06a`
l. 47 (RU-02), 71 (RU-26), 79 (RU-34), 88 (RU-44), 89 (RU-43), §6 (l. 183-213) ; `10` §E (l. 515-624), §F (l. 625-678),
CA6 (l. 1075), CA39 (l. 1203-1215) ; `17` §4.4 (l. 968-1097), §7.1 (l. 2199-2298) ; `07` RG104 (l. 960) ; `08` RG4,
RG10 (l. 172, 198).
**Livrer :** `docs/mvp/jalons/ruh/modele-po.md`, 10 Ko au plus, une ligne par question : réponse, règle touchée,
amendement à faire en 00.
- Bloquantes : E02-Q2 (pastille appliquée au clic, seau de 30 recherches), Q7 (RG50), Q8 (RG47) ; E02b-Q3 (mosaïque,
  formes à 1 à 4 visuels), Q4 (badge daté et mention RG10 : part RU-02), Q5 (pastille, ancienneté) ; E09-Q9
  (pré-remplissage depuis la recherche, page §10) ; E15-Q1 (RU-43, RG104) ; part règle de F0 Q4 et Q8.
- Non bloquantes : E02-Q1, Q12 ; E09-Q3 (`cible-equipe` : spécifier plus tard ou abandonner), Q8 (sélection vide).
- Part règle de E02-Q5, E09-Q11 (vigilance RG42, date des chiffres) : avec M.
- **Demande groupée (F0 Q12)**, lire `08` §B à §D, §G (l. 212-386, 506-546), `07` RG4, RG88 : RG12 amendée au dépôt
  (audience déposée avec la propriété ; si la propriété est refusée, sort de l'audience : refus `ownership_prerequisite`
  sans délai RG60, ou annulation) ; réseaux couverts (non vérifiés ; vérifiés ou en cours sautés) ; capture facultative ;
  profil incomplet, refus RG14 ou RG60, code expiré (assistant au-delà de 7 jours) : tout ou rien, message par cas ;
  code ouvert par quel geste de l'étape (ajout du réseau ou bouton, D95 E14-Q2) ; RG88 ; « Mes vérifications » inchangée.
**Ne pas toucher :** code ; spécifications (00 les amende) ; décisions du fondateur ; textes réglementaires (S).
**Prouver :** chaque identifiant cité a sa ligne (`Grep -c` dans le corps du commit).
**Arrêt si :** une réponse exige une route, un champ ou une migration hors de la demande groupée (F0 Q12) ; une réponse touche l'anonymat au-delà de F0 Q8,
un montant ou un texte réglementaire : ligne `fondateur`.
