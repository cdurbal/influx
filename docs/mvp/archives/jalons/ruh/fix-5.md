# RUH-fix-5 — `test(api): the verification queues hide an audience awaiting its ownership (RUHT-5)`
Grille `testeur`. Skill : `test-strategy`.
**Constat :** RUHT-5 (annexe § Revue) : RG12 au dépôt (`08`, D101) n'est prouvé que par une requête qui recopie
`not verification.awaits_ownership(r.id)` (RUH-T8.5) ; les filtres des routes ne sont exercés par aucun test.
**Lire :** `apps/api/src/domains/backoffice/verification-queues/repository.ts` l. 73-120, 248-320, 422-460, 561-600 ;
`verification-queues/guards.ts` l. 30-50 ; `verification-queues-routes.ts`, `queues-overview-routes.ts` ;
`apps/api/db-tests/ruh-grouped-submission.test.ts` l. 1-120 (`readyToSend`, `send`), 692-745 ; modèle :
`db-tests/t14-verification-queue-route.test.ts` l. 725-912 ; `0344_…grouped_submission.sql` l. 642-660.
**Livrer :** un `describe` « RUH-T8.5b », par les routes seules, sous une session d'agent :
- après l'envoi groupé (propriété et audience) : l'audience absente de la liste de la file 4, des compteurs (vue et vue
  d'ensemble), de la prochaine entrée, de l'ouverture (refusée comme une demande inconnue) et de la fiche ; la
  propriété présente ;
- propriété approuvée : l'audience paraît partout, compteurs relevés d'un ;
- rouge prouvé une fois : chaque filtre retiré localement fait échouer au moins un cas (nommé au corps ; retrait non
  commité).
**Ne pas toucher :** migrations, politiques, `apps/api/src` ; jeu de données ; aucune requête qui recopie le filtre.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/ruh-grouped-submission.test.ts
db-tests/t14-verification-queue-route.test.ts db-tests/rud-queue-overview-route.test.ts --reporter=dot` vert deux fois ;
`pnpm check:fast`. Budget e2e +0 s.
**Arrêt si :** un filtre retiré ne fait échouer aucun cas (filtre mort ou chemin non servi : constat à
`expert-cybersecurite`) ; l'audience paraît avant la propriété (RG12 : arrêt immédiat).
