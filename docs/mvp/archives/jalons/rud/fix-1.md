# RUD-fix-1 — `test(api): next entry label on queues 3, 5 and 6, no silent branch (RUDT-2)`
Grille `dev-react-node`. Skill : `test-strategy`. Origine : annexe § Revue, RUDT-2 (jalon).
**Lire :** annexe § Revue (RUDT-2) ; fiche, invariant 13 ; `D` = `apps/api/src/domains/backoffice/` : `creator-queues/lists/repository.ts`
l. 605-627, `verification-queues/claimed/repository.ts` l. 496-517 (`next` des décisions et levées) ; `DT` =
`apps/api/db-tests/` : `campaign-review-route.test.ts` l. 686-701, `t14-backoffice-queue-route.test.ts` l. 1521-1535,
`team-selection-queue-route.test.ts` l. 508-520, modèle `t14-creator-queue-route.test.ts` l. 1120-1131 ; file 3 : même fichier,
l. 1486 et suiv. ; files 5 et 6 : `t14-verification-queue-route.test.ts` l. 2622-2941 et 2942-3104 ; `DT/case-floors.ts`.
**Livrer :**
- chaque `if` des trois lieux remplacé par une précondition explicite (`expect(next).not.toBeNull()`, `expected` défini) ; sans
  suivant dans le jeu, le cas sème une entrée libre ; l'assertion de libellé inchangée ;
- un cas par file 3, 5 et 6 : deux entrées en attente, la première décidée ou levée, `next.entryId` = la seconde, `next.label` =
  la valeur lue en base comme le repository la lit (alias), la réponse brute sans pseudo ni nom légal ; titres préfixés `RUD-T06` ;
- planchers relevés d'autant.
**Ne pas toucher :** `apps/api/src`, contrats, migrations ; `DT/rud-joined-selection-route.test.ts` (RUDT-1, autre correctif) ;
aucune assertion retirée ni assouplie.
**Prouver :** chaque cas neuf rouge quand le repository rend `label: null` (mutation locale non commitée), vert sans elle ;
`pnpm check:fast` lu jusqu'au bout ; `pnpm --filter @influx/api test:db -- t14-creator-queue-route t14-verification-queue-route
campaign-review-route t14-backoffice-queue-route team-selection-queue-route --reporter=dot`.
**Arrêt si :** un libellé servi diffère de la valeur en base (défaut de code : le rapporter, `src` intact) ; une précondition ne
se satisfait pas sans toucher au code.
