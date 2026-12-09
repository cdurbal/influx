# RUG-fix-15 — `test(api): the photo rights case reads the photos of its own data set only`
Grille `testeur`.
**Constat :** RUGS-1 = RUGT-1 (annexe § Revue) : lecture de l'agent et de l'admin sans borne, puis `toEqual(both)` ; les
photos `stored` laissées en base locale par des e2e interrompus donnent 4 lignes au lieu de 2 ; CI verte (base neuve) ;
aucun effet de sécurité (`campaign_photos_internal_select`, 0341, les sert à bon droit).
**Lire :** `apps/api/db-tests/campaigns-photos.test.ts` l. 1016-1081 ; `packages/test-kit/src/db/dataset.ts` l. 189-192
(`CAMPAIGN_IDS`), 240-243 (`CAMPAIGN_PHOTO_IDS`) ; même motif à chercher (`from campaigns.campaign_photos` sans borne,
compte exact attendu) dans `campaigns-photos-reads.test.ts`, `campaigns-photos-route.test.ts`, `campaigns-withdrawal.test.ts`.
**Livrer :**
- d'abord, sans correctif : le rouge sur la base locale telle quelle (4 lignes) ; base propre : rouge provoqué par une
  photo `stored` d'une campagne hors du jeu, posée dans la transaction du test ;
- lecture bornée à `campaign_id = any(<campagnes du jeu>)` (ou comparaison sur `CAMPAIGN_PHOTO_IDS`), pour la marque,
  l'agent et l'admin ; même borne partout où le domaine photos compare un compte exact sur la table entière ;
- refus (42501), clé jamais lue par l'agent : assertions intactes ; corps : lignes touchées.
**Ne pas toucher :** migrations, politiques, `apps/api/src` ; jeu de données ; planchers (aucun cas neuf).
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/campaigns-photos.test.ts db-tests/campaigns-photos-reads.test.ts
db-tests/campaigns-photos-route.test.ts db-tests/campaigns-withdrawal.test.ts --reporter=dot` vert deux fois, base locale
non nettoyée ; `pnpm check:fast`. Budget +0 s.
**Arrêt si :** la borne exige de changer une politique ou le jeu ; la marque ou le créateur lit une ligne hors du jeu
(effet de sécurité : constat à `expert-cybersecurite`).
