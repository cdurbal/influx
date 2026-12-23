# L4C-fix-2 — `fix(api): unavailable reasons speak for INFLUXX, never of the creator`
Grille `product-owner` (avis RG85), puis `dev-react-node`. Constat : L4CU-2. Fondateur, 2026-12-23 : « je reprends avec
tous les fix ».
**Tranches :** `13@RG83` · `13@RG84` · `13@RG85` · `13:1209-1211` · `11@RG94` · `apps/api/src/locales/fr/introduction-reasons.json` · `apps/api/src/locales/en/introduction-reasons.json` · `apps/web/src/locales/fr/introductions.json:355-364` · `apps/web/src/locales/en/introductions.json:355-364` · `apps/api/tests/introduction-reason-messages.test.ts:29-60`
**Livrer :**
- `creator_unavailable` et `account_unavailable`, mot pour mot dans les quatre fichiers (API et écran membre : la
  parité est testée) : FR « INFLUXX ne peut pas donner suite à cette demande pour le moment. » ; EN « INFLUXX cannot
  follow up on this request at the moment. » ;
- avis `product-owner` au titre de RG85 (et RG84 : refus de secteur silencieux), répétition avec la phrase d'en-tête
  comprise : `jalon.mjs note l4c fix-2 decision "<avis>"`, repris dans le corps du commit ;
- `13` RG83 (ses deux lignes) et CA23 aux mêmes mots, « *(amendé le <date>, L4CU-2)* » ;
- un cas : pour ces deux codes, en FR et en EN, la phrase servie ne contient ni « créateur » ni « creator ».

**Ne pas toucher :** les codes, la base, les autres motifs, `13:514` (compte suspendu, autre écran).
**Prouver :** `pnpm --filter @influx/api test -- tests/introduction-reason-messages.test.ts --reporter=dot` ; plancher
`apps/api/tests/case-floors.ts:47` 4 → 5 ; un test ou un spec qui cite l'ancienne phrase (`Grep`) la suit ;
`pnpm check:fast`.
**Arrêt si :** `product-owner` juge ces mots contraires à RG84 ou RG85, ou en propose d'autres :
`ETAT: arret decision <proposition>` (les mots du fondateur ne changent pas sans lui).
