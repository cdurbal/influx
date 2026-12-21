# RUL-M — `docs(mvp): RUL memory of the identified search measured`
Grille `integrateur`. Skill : `railway-deploy`.
**Lire :** fiche ; `21` l. 265 (RUDS-6, EC-RUD-S-1 : mémoire des 20 couvertures de E13, `COVERS_MAX`) ;
`archives/jalons/rud/annexe.md` § Revue (RUDS-6) ; `docs/mvp/runbooks/staging.md` (journaux, mémoire du service `api`).
**Livrer :**
- sur `staging` seulement : mémoire du service `api` avant, pendant et après dix recherches identifiées à 20 couvertures
  (compte d'agent de `staging`, données synthétiques), relevée dans les journaux ou les métriques de Railway ;
- verdict dans l'annexe § Revue (`RULT-M`) : pic, retour au repos, marge contre la limite du service ; ou report motivé
  (ce qui manque pour mesurer).
**Ne pas toucher :** code ; variables ; `COVERS_MAX` ; production (aucune commande qui la nomme).
**Prouver :** commandes et sorties résumées dans l'annexe, sans donnée personnelle ni valeur de secret.
**Arrêt si :** la mesure demande un redéploiement, un changement de variable ou un accès à `production`.
