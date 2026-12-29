# L4J-fix-1 — `test(api): prove CA87, a word of a direct exchange's message alone finds nothing`
Grille `testeur`. Constat : `L4JT-1` (jalon). Test seul.
**Tranches :** `12@CA87` · `apps/api/db-tests/l4j-direct-doors.test.ts:625-680` · `supabase/migrations/0449_messaging_direct_agent_doors.sql:220-280`
**Cause :** le test « L4J-T2 lists the direct exchange of a participant agent… » (l. 627-676) cherche l'objet et un mot
absent, jamais un mot du seul message : CA87 n'est pas prouvé pour l'échange direct.
**Code :** ce seul test. `memberSend` (l. 378-385) écrit « Bonjour INFLUXX » ; `newSubject` (l. 237-239) n'a pas ce
mot ; la porte met la requête en minuscules (0449 l. 226).
**Livrer :**
- Dans le même `scenario` : `byBody`, `mine(rowsOf(await asInternal(tx, AGENT_LIST, ["bonjour"]))).length`, attendu `0` ;
  garde : `d.subject` en minuscules ne contient pas `bonjour`.
- « (CA87) » ajouté au titre du test.
- Aucun nouveau cas : plancher de `l4j-direct-doors.test.ts` inchangé (17) ; attendus existants inchangés.
**Ne pas toucher :** `apps/api/src`, migrations, autres tests.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/l4j-direct-doors.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** « bonjour » rend la ligne (la porte lit un message) : `ETAT: arret invariant` (RG150, CA87), rien
contourné dans le test.
