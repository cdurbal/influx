# RUD-M — `docs(mvp): RUD arbitration, compared facts`
Grille `expert-matching`. Skill : `matching-spec`.
**Lire :** fiche ; `R06a` l. 55 (RU-25, écart accordé D87) ; `E05b` l. 211-229 (Q3) ; `E08` l. 151-163
(Q3) ; `E15` l. 123-149 (Q2) ; `10` : D11 et la règle des tranches (par `Grep "D11"`) ; `rud/modele-archi.md`.
**Livrer :** `rud/modele-matching.md` :
- les **deux faits fermés** (thématique, pays d'audience) : entrées exactes (champs de la campagne, de
  la marque, du créateur), sortie (liste fermée de codes, aucun chiffre du créateur réaffiché, aucun
  pourcentage, aucun score, D11) ;
- la **fonction pure unique** (nom, module, signature) partagée par E05b et E08 ; section absente
  quand aucun fait n'est vrai ;
- E15 : exemple construit des seules valeurs servies (E15-Q2), aucune donnée reconstituée (RU-43) ;
- cas de test RUD-T12 (vrais, faux, vides, valeurs hors liste).
**Ne pas toucher :** code ; un seul `.md`.
**Prouver :** chaque fait est explicable en une phrase au créateur et surchargeable au backoffice.
**Arrêt si :** un fait exige une donnée identifiante ou un calcul de score.
