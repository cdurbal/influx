# L4I-fix-2 — `test(api): polyglot documents, and two agents deciding at once`
Grille `testeur`. Constats : `L4IT-2`, `L4IT-3` (annexe § Revue).
**Tranches :** `docs/mvp/jalons/l4i/modele.md#1.` · `apps/api/tests/images.test.ts:60-90` · `apps/api/tests/images.test.ts:179-189` · `apps/api/tests/images.test.ts:475-546` · `apps/api/db-tests/l4i-document-review.test.ts:818-863` · `apps/api/db-tests/l4i-documents.test.ts:1430-1519` · `supabase/migrations/0445_messaging_document_review.sql:825-900`
**Code :** `apps/api/tests/images.test.ts`, `apps/api/tests/case-floors.ts` ;
`apps/api/db-tests/l4i-document-review.test.ts`, `apps/api/db-tests/case-floors.ts`. Aucun code de production.
**Livrer :**
- `reencodeMessageDocument`, trois cas : JPEG suivi de `INFLUX-TEST-TRAILER` (succès, `expectNoMetadata`) ;
  signature PNG suivie d'un JPEG ; RIFF/WEBP suivi d'un PNG ; attendu selon le code : succès sans métadonnée ni
  queue, ou `unsupported_type` / `undecodable` ; jamais une sortie qui porte la charge ;
- L4I-T2 à deux connexions engagées : un agent approuve, transaction ouverte ; l'autre refuse, bloqué derrière
  (`lockWaitersBehind`) ; après le premier commit : une revue au journal, une carte `document.available`, le second
  `already_decided` ; fixtures engagées créées et nettoyées comme `l4i-documents.test.ts`.
**Ne pas toucher :** `platform/images.ts`, migrations, attendus existants.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/images.test.ts --reporter=dot` ;
`pnpm --filter @influx/api test:db -- l4i-document-review --reporter=dot` ; planchers 34 → 37 et 12 → 13 ;
`pnpm check:fast`.
**Arrêt si :** un polyglotte sort avec sa charge (défaut de `images.ts`, à remonter, jamais un attendu) ; le second
agent n'attend pas le premier.
