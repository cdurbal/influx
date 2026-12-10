# RUG-fix-16 — `test(web): the campaign delays are expected from the browser's civil day`
Grille `testeur`.
**Constat :** RUGT-2 (annexe § Revue) : « attendu 10 jours, reçu 9 jours » à 00:25 heure de Paris. Graine et attente
comptent depuis le jour UTC (`civilDateIn`), l'écran depuis le jour civil local du navigateur (RG73) : défaut du test
entre 00:00 et 01:00 (02:00 l'été) ; CI (UTC) non touchée.
**Lire :** `apps/web/e2e/support/campaign-calendar.ts` (26 l.) ; `e2e/creator-campaigns.spec.ts` l. 59, 92-100, 177-181,
294, 378 ; `e2e/brand-campaign.spec.ts` l. 239, 1219-1279 ; `src/components/campaign/campaign-view.ts` l. 459-463
(`civilDayOf`), `campaign-record-view.ts` l. 44-60 ; `playwright.config.ts`.
**Livrer :**
- d'abord, sans correctif : le rouge reproduit à toute heure, contexte du navigateur forcé (`timezoneId`) dans un fuseau
  dont le jour civil diffère du jour UTC à l'heure du run (`Pacific/Kiritimati` ou `Etc/GMT+12`) ;
- `civilDateIn` gardé pour ce que juge le serveur (graines, RG71, grisé RG26) ; chaque attente sur un délai ou une date
  que l'écran calcule tirée du jour civil du navigateur lui-même (`page.evaluate`, aide `localCivilDateIn` ou voisine),
  jamais du processus si les fuseaux peuvent différer ; à défaut, `timezoneId: "UTC"` au contexte, dit en EC ;
- chaque usage de `civilDateIn` des specs passé en revue, `brand-campaign.spec.ts` l. 1219-1279 compris ; liste au corps.
**Ne pas toucher :** code de produit ; aucune attente retirée ni assouplie ; tolérances.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-campaigns.spec.ts
e2e/brand-campaign.spec.ts --reporter=line` vert au fuseau de l'hôte, puis au fuseau forcé ; `RUG-fix-12` et `RUG-fix-1`
de `creator-campaigns` passés et mesurés (durées au corps, pour C). Budget +0 s.
**Arrêt si :** l'écart vient du produit (un délai compté depuis le jour UTC à l'écran) : constat, pas de correctif de
test ; un cas ne passe qu'en figeant l'horloge du serveur.
