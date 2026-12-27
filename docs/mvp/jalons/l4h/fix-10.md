# L4H-fix-10 — `test(api): L4H floors held and CA21 counted on every table`
Grille `testeur`. Constats L4HT-6, L4HT-7 (jalon), avec L4HT-11 et L4HT-13 (annexe § Revue), à valider par le fondateur.
**Tranches :** `12@CA21` · `12@CA44` · `12@CA46` · `apps/api/db-tests/l4h-contact-check-routes.test.ts:200-240` · `apps/api/db-tests/case-floors.ts:122-142`
**Code :** `l4h-contact-check-routes.test.ts` (`written()`, cas l. 325-450) ; `l4h-reports-blocks.test.ts` (L4H-T3) ; `l4h-report-block-routes.test.ts` (L4H-R2) ; `case-floors.ts` ; modèles de recherche : `db-tests/creator-search-kit.ts`, `creator-search-route.test.ts`, `campaign-feed-route.test.ts`.
**Livrer :**
- CA21 : `written()` devient un instantané `count(*)` de chaque table, lue au catalogue, des schémas `messaging`, `audit`, `backoffice`, `leads`, `matching`, avant et après chaque 409 ; égalité exacte ;
- L4H-T3 +1 (L4HT-11) : en concurrence (deux connexions, `Promise.all`, aucune attente fixe), deux signalements au-delà du 4e : 5 actifs au plus ; deux blocages d'une paire : un seul actif ; une clé d'idempotence rejouée : une ligne, si la porte en porte une ;
- L4H-R2 +1 (L4HT-13, CA46) : après `POST /v1/me/conversations/:id/block`, la marque ne trouve plus le créateur (ni ligne, ni total) et le créateur ne voit plus la campagne ; tous deux présents après la levée ;
- planchers au nombre réel (T3 ≥ 12, R2 ≥ 8), commentaires de `case-floors.ts` complétés.
**Ne pas toucher :** migrations, routes, plafonds, attendus existants.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/l4h-contact-check-routes.test.ts db-tests/l4h-reports-blocks.test.ts db-tests/l4h-report-block-routes.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** l'instantané montre une ligne écrite par le 409, ou la concurrence admet un 6e actif ou deux blocages (`ETAT: arret invariant`, table nommée).
