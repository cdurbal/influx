# RUI-fix-6 — `test(web): the refused audience and its redeposit on screen, axe on every verification state`
Grille `dev-react-node`.
**Lire :** annexe § Revue (RUIT-4, 5) ; `fix-2.md` ; `E14` l. 120-126, 143 ; code : `V/AudienceScreen.tsx`
l. 311-337, 514-528, 579-670 ; `e2e/verification-creator.spec.ts` l. 236-270, 395-415, 716-836 ;
`e2e/verification-lifecycle.spec.ts` ; `e2e/support/verification-cycle.ts` l. 19-118, `verification.ts` l. 141-200.
**Livrer :**
- RUIT-4, `verification-creator.spec.ts` après l. 759 : dans `[data-request="refused"]`, `[data-appeal-link="refusal"]`
  (`appeal.cta`) et `appeal.until` visibles (E14.3-CA06) ;
- RUIT-4, fin du cas de `verification-lifecycle.spec.ts` (après l. 360 : bandeau, instagram intacts) : ligne
  `facebook` semée (`seedNetworkLine`, compte `active`, audience `to_refresh`,
  `seedRefusal(…, "facebook", "evidence_too_wide", "audience_verified")`) ; sur `AUDIENCE.fr?network=facebook` : badge
  à rafraîchir et `audience.affirm.refresh` au-dessus du refus (ordre du DOM), motif, suite, lien, échéance ; clic
  « Redéposer une capture » : `data-step="deposit"`, champ de fichier, demande `draft` (E14.3-T03) ;
- RUIT-5 : `expectAxe` à 375 et 1 440 : propriété envoyée FR (l. 264) et EN (après l. 412) ; dépôt FR (l. 718) ;
  audience en examen FR (après l. 735) et EN (après l. 831), refusée FR (après l. 760), accordée FR (après l. 779) ;
  chaque passage rend la largeur d'avant.
**Ne pas toucher :** code des écrans ; assertions existantes ; `apps/api`, `packages/*` ; aucun cas neuf.
**Prouver :** `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/verification-creator.spec.ts e2e/verification-lifecycle.spec.ts --reporter=line` ;
chaque ajout de RUIT-4 rouge sans son comportement, une fois. Budget : ≤ +6 s (jalon à +9-10 s, fix-5 ≤ +2 s, cap
+20 s), mesuré avant et après (`--workers=1`), dit dans le corps du commit.
**Arrêt si :** axe trouve une règle ; l'écran diffère de fix-2 ou de `E14` §5 ; budget dépassé.
