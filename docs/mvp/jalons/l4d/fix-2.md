# L4D-fix-2 — `fix(web): acceptance back link follows the entry point`
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : `L4DU-2` (jalon), validé par le fondateur.
**Tranches :** `apps/web/src/components/introductions/AcceptanceScreen.tsx:144-160` · `apps/web/src/lib/member-paths.ts:105-125` · `apps/web/src/lib/member-paths.ts:226-245` · `packages/contracts/src/introductions.ts:192-231` · `apps/web/src/locales/fr/introductions.json:398-432`
**Cause :** le retour mène toujours à « Demandes » (marque) ou « Mes candidatures » (créateur), alors que `PARENT_PAGES`
déclare « Invitations » parent de l'écran : un créateur invité n'a pas de candidature, une marque sollicitée par INFLUXX
n'a pas fait de demande.
**Code :** `acceptance-view.ts` (fonction pure : la page de retour d'une carte), `AcceptanceScreen.tsx`,
`locales/{fr,en}/introductions.json`, `apps/web/tests/acceptance-view.test.ts`, `packages/test-kit/src/case-floors.ts`.
**Livrer :**
- sa propre demande (`origin` `brand_contact_request`, `side` `advertiser`) : `advertiserRequests`, « Demandes » ;
- sa propre candidature (`creator_application`, `creator`) : `creatorApplications`, « Mes candidatures » ;
- tout autre cas (invitation de marque, proposition INFLUXX, `origin` nul), chargement et échec compris :
  `introductionInvitations`, libellé du titre de cette page (marque « Invitations », créateur « Mes relations »,
  `invitations.title` et `titleCreator`), rôle de `me` tant que la carte manque ; FR et EN ;
- préfixe `sr-only` « Retour à » conservé.

**Ne pas toucher :** `PARENT_PAGES`, la navigation, l'API, les autres liens de l'écran.
**Prouver :** `acceptance-view.test.ts` +4 cas (demande propre, candidature propre, créateur invité, marque sollicitée
par INFLUXX), plancher relevé ; `pnpm --filter @influx/web test -- tests/acceptance-view.test.ts --reporter=dot` ;
une assertion `href` du retour dans L4D-07, aucun cas neuf,
`pnpm --filter @influx/web exec playwright test introduction-acceptance --reporter=line` ; `pnpm check:fast`.
**Arrêt si :** `origin` et `ownSubmission.kind` se contredisent sur une carte d'initiateur servie par l'API de 06.
