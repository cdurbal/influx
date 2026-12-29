# L4K-fix-4 — `test: scope the revision outbox check, render the phone reveal sheets, stale token on a revision (L4K)`
Grille `testeur`. Constats L4KT-1 à L4KT-3 de la revue (`annexe.md` § Revue). Aucun code de production.
**Tranches :** `apps/api/db-tests/l4k-campaign-correction.test.ts:1120-1200` · `apps/web/e2e/support/campaign-cleanup.ts` · `apps/backoffice/src/components/IntroductionPhoneDecision.tsx` · `apps/backoffice/tests/phone-views.test.ts:250-290`
**Code :** ces trois fichiers de test et le support e2e ; planchers `apps/api/db-tests/case-floors.ts` et `apps/backoffice/tests/case-floors.ts`.
**Livrer :**
- L4KT-1 : la requête Q12 sur `leads.outbox_events` (`:1150-1153`) se limite aux `subject_key` des créateurs du scénario ou à `payload->>'introduction_id'` de ses mises en relation ; attendus inchangés ;
- L4KT-1 : `campaign-cleanup.ts` supprime aussi les lignes d'outbox non envoyées des créateurs de E1 (même garde `transactional_sends` que celle des marques) ; le test base reste vert après un passage de E1 ;
- L4KT-2 : rendu statique (`renderToStaticMarkup`, comme `PhoneViewLinks`) d'`IntroductionPhoneDecision` avec `reveal="confirm"` puis `"reauth"` : `ReauthForm` présent seulement en `reauth`, boutons `lg`, avertissement d'irréversibilité, aucune identité ; plancher relevé ;
- L4KT-3 : cas neuf dans `l4k-campaign-correction.test.ts` : ouvrir une révision, prendre le jeton, corriger `creators_wanted`, publier avec l'ancien jeton : `55000 stale_token`, état de l'entrée et instantané inchangés (charge brute comparée) ; plancher 17 relevé.
**Ne pas toucher :** les attendus des tests existants ; `l4k-journey.spec.ts` (L4KT-5 à L4KT-7 avant production) ; tout fichier de `src/`.
**Prouver :** `pnpm --filter @influx/api test:db -- l4k-campaign-correction --reporter=dot` ; `pnpm --filter @influx/backoffice test -- phone-views --reporter=dot` ; `pnpm --filter @influx/web exec playwright test l4k-journey --reporter=line` puis de nouveau le test base ; `pnpm check:fast` (hors fichiers locaux non versionnés).
**Arrêt si :** le rendu révèle un défaut du composant (le signaler, ne pas corriger `src/`) ; `stale_token` n'est pas levé (défaut de 0452 : arrêt `invariant`).
