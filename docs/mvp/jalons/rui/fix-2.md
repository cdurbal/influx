# RUI-fix-2 — `fix(web): keep the badge and the redeposit after a refused audience renewal`
Grille `dev-react-node`.
**Lire :** `ux-constats.md` (fix-2) ; `modele-ux.md` §4 ; code : `V/AudienceScreen.tsx` (l. 172-186, 309-331,
506-522, 573-664), `verification-view.ts` (l. 520-598) ; `tests/verification-view.test.ts`.
**Livrer :**
- badge `to_refresh` et dernière demande refusée : `RefreshNotice` (badge daté, `audience.affirm.refresh`)
  au-dessus du refus ;
- « Redéposer une capture » offert quand `audienceActionOf` rend `restart` **ou** `refresh`, comme le hub ; au
  clic seul (E14-Q2) ; libellé actuel `line.cta.audienceRestart` ;
- la règle « relançable » en fonction pure de `verification-view.ts`, hors composant.
**Ne pas toucher :** API ; textes et clés ; `audienceActionOf` et `audienceJourneyOf` ; refus sans badge.
**Prouver :** cas unitaires « RUI-fix-2 » (refus sans badge relançable et non relançable inchangés ; badge à
rafraîchir et refus ; propriété non établie), plancher de `tests/case-floors.ts` relevé ; couples visuels
inchangés ; `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/verification-creator.spec.ts e2e/verification-lifecycle.spec.ts --reporter=line`.
Budget e2e : +0 s (les +20 s du jalon sont répartis) : aucun cas ni parcours e2e neuf.
**Arrêt si :** une clé neuve est nécessaire ; une assertion existante est à retirer ; l'API refuse la demande.
