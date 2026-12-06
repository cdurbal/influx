# RUF-fix-2 — `fix(web): say the profile is saved only once its save is confirmed`
Grille `dev-react-node`.
**Lire :** annexe § Revue UX (J2) ; `E03a` l. 72-73, 152-153 (CA04, CA05) ; `E10a` l. 37, 114 ; `textes.md` l. 84-85 ;
code (`apps/web/src/components/`) : `creator-profile/CreatorProfileScreen.tsx` l. 351-359, 652-663, 708-718 ;
`brand-profile/BrandProfileScreen.tsx` l. 302-303, 574-585, 646-653 ; `member/save-status-view.ts` ;
`brand-profile/use-brand-profile.ts` l. 48-51, 256 ; `apps/web/e2e/creator-profile.spec.ts` l. 427-446 ;
`e2e/brand-profile.spec.ts` l. 447-471.
**Livrer :**
- clic sur « Enregistrer et reprendre plus tard » : `flush` (créateur : `flushAll`), puis attente ; notice et
  `leaveAnnounce` au premier `saved` ou `idle` qui suit (rien à envoyer : aussitôt) ; à `retrying`, l'attente tombe et
  rien ne s'ajoute (C25 dit l'échec) ; une notice montrée se masque à `retrying` (condition l. 711 et 648 gardée) ;
- un effet sur `left` et `state.save.kind` par écran, ou une fonction pure partagée dans `member/save-status-view.ts`
  (testée dans `tests/profile-steps.test.ts`), au plus simple ; clés existantes.
**Ne pas toucher :** textes et clés ; C25 ; hooks d'enregistrement ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts e2e/brand-profile.spec.ts --reporter=line` ;
créateur, entre l. 436 et 437 (PATCH interrompu, échec affiché) : clic, ni `wizard.leaveNotice` ni `leaveAnnounce` ;
après « Réessayer » (l. 438-440), l'annonce reste `save.recovered`, sans notice ; l. 442-446 inchangées ; marque, même
cas entre l. 467 et 468 (503) ; chaque ajout rouge sans le correctif, une fois. Budget ≤ +2 s, mesuré avant et après
(`--workers=1`), dit dans le corps.
**Arrêt si :** une clé ou un texte neuf serait nécessaire ; C25 n'annonce plus l'échec ; budget dépassé.
