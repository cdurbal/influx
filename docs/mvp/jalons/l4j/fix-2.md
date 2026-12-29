# L4J-fix-2 — `test(api): an overridden message is served and notified as a plain one, compared raw`
Grille `testeur`. Constat : `L4JT-2` (jalon). Test seul.
**Tranches :** `12@CA90` · `apps/api/db-tests/l4j-recap-amount-routes.test.ts:100-160` · `apps/api/db-tests/l4j-recap-amount-routes.test.ts:200-262` · `apps/api/db-tests/l4j-recap-amount-routes.test.ts:377-542` · `supabase/migrations/0448_messaging_direct_member_doors.sql:597-650` · `supabase/migrations/0434_messaging_message_notifications.sql:289-343`
**Cause :** l. 499-541 comparent le passé outre et l'ordinaire par leurs clés (`keysOf`), sans les notifications.
**Code :** ce fichier seul. Clé d'outbox `message.notification:<destinataire>:<fil>:<canal>:<cycle>:<étape>` ; un second
message du même cycle n'écrit rien : nouveau cycle par la lecture du commun (`READ_ROUTE`,
`apps/api/src/domains/conversations/member-routes.ts` l. 112 ; modèle
`apps/api/db-tests/l4f-message-notifications.test.ts` l. 360-380, 450-465).
**Livrer :**
- l. 499 : `keysOf` retiré ; le passé outre et l'ordinaire, objets lus dans le corps brut de
  `messages?channel=advertiser_private` (`memberView`), égaux en entier (`toEqual`) une fois identifiants, horodatages et
  texte remplacés par des marqueurs fixes ; rien d'autre normalisé.
- l. 401 : un ordinaire en `common` d'abord, puis lecture du commun par chaque partie ; pour chaque partie, ses lignes
  `message.notification:%` (passé outre, ordinaire) égales en entier hors `id`, `event_id`, `message_id`, cycle de la
  clé et horodatages ; leur JSON sans `amount` ni `warning`.
- Aucun nouveau cas : plancher inchangé (14) ; autres attendus inchangés.
**Ne pas toucher :** `apps/api/src`, migrations, autres tests.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/l4j-recap-amount-routes.test.ts --reporter=dot` ;
`pnpm check:fast`.
**Arrêt si :** un écart propre au passé outre subsiste : `ETAT: arret invariant` (CA90, RG164), champ jamais normalisé.
