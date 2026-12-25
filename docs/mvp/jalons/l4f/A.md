# L4F-A — arbitrage : transport, formes de base, d'API et d'écran de la messagerie membre
Grilles `architecte`, `expert-database`, `product-owner`. Aucun code. Écrit `l4f/modele.md` (8 Ko au plus).
**Tranches :** `12:1208-1340` · `12:351-372` · `12:439-457` · `12:641-694` · `04:4038-4070` · `04:4366-4385` · `04:1190-1200` · `17:2192-2206` · `D112` · `D113` · `supabase/migrations/0405_messaging_messages_by_channel.sql:101-172`
**Code :** `0405:211-430` (garde, `assert_message_writable`, `on_message_inserted`), `0405:560-600` (curseurs),
`0427` (lectures révélées), `0428` (relances : modèle de tâche), `introductions/member-reads.ts`, `member-rate.ts`,
`maintenance/periodic.ts:160-190`, `brevo/index.ts:1540-1608`, `lib/member-paths.ts`, `lib/member-nav.ts`.
**Livrer :** `modele.md`, `## 1.` à `## 10.`, « Décision » puis « Motif » :
1. P7 : transport (sondage par l'API, cadence), jamais Supabase au front ; écrit en décision (premier numéro libre,
   `decisions.md` et `-detail.md`), P7 close dans `lot4-plan.md`.
2. Portes de lecture membre : liste (non-lus, dernière activité, ordre, état sur canaux visibles), fil par canal
   paginé, nom « Prénom » d'agent par message, curseur commun de l'autre partie (accusé RG53).
3. Envoi : porte, clé d'idempotence (où, durée, canal inclus), plafonds RG40 en table, alerte au backoffice.
4. Notifications : où naît l'événement (déclencheur ou porte), charge utile, clé de `04` §5.7.1 (5), rappel à 24 h
   (tâche de `periodic.ts`), lien du fil et de l'espace privé face au contrôle de sortie (D130).
5. Préférence immédiat ou récapitulatif (CA52 contre `17` §6.5) : options et recommandation pour F.
6. `supervision_notice` : version FR et EN (RG103, RG141, sans mots de RG105, RG142), prise de connaissance.
7. API : routes, corps, réponses fermées, codes (404 unique, 400, 409 par état, 429).
8. Écrans : chemins FR et EN, rubrique 4, espace ouvert quand les deux ont du nouveau, émojis, hors ligne (D37).
9. Numéros de migration libres ce jour (Lot 6.1 en parallèle) ; I-4 de 01 et 02.
10. Questions pour F, mot pour mot dans `F.md`, avec options, recommandation et effet sur 01 à 08.

**Ne pas toucher :** aucun code ; 0404, 0405 (politiques, matrice) restent.
**Arrêt si :** une forme exige un droit de lecture des messages à `influx_agent` ou `influx_admin` ; une donnée
dérivée ne peut pas se calculer sur les seuls canaux visibles.
