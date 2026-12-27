# L4G-fix-2 — `test(api): the Brevo guard tells a backoffice screen route from a Brevo call`
Grille `testeur`. Constat L4GT-1 (bloquant, revue R), à valider par le fondateur.
**Tranches :** `apps/api/tests/brevo-guard.test.ts:1-80` · `packages/contracts/src/route-models.ts:378-420` ·
`packages/test-kit/src/static/import-graph.ts` (namesIn, reachableModules) · `docs/mvp/jalons/l4g/annexe.md` § Revue (L4GT-1)
**Code :** `apps/api/tests/brevo-guard.test.ts`, `apps/api/tests/case-floors.ts` (l. 23).
**Livrer :**
- le cas « names /smtp/email, and no other Brevo path, in the modules reachable from main.ts » ne compte plus les
  chemins d'écran de `route-models.ts` ; le choix le plus étroit : l'inventaire des pages front (`*_PAGE_MODELS`,
  nommé avec sa raison) retiré du balayage, ou seules les chaînes passées à `fetch` testées ; aucun autre fichier
  exclu ; `BREVO_PATH` inchangée (`conversations` est un segment réel de l'API Brevo) ;
- un cas témoin : `/conversations` et `/conversations/:id` restent trouvés dans un fichier qui appelle Brevo (source
  en mémoire ou fixture sous `tests/`, jamais sous `src/`) ; le témoin échoue si l'exclusion s'élargit au-delà de
  l'inventaire des pages ;
- plancher `tests/brevo-guard.test.ts` : 3 → nombre réel de cas ;
- `note fix-2 decision` : la régression vient de `c331eb95` (ligne 07), non d'un état préexistant (notes 10 et 11).

**Ne pas toucher :** routes d'écran du backoffice (aucun renommage) ; `route-models.ts` ; `apps/api/src/` ; les
autres gardes statiques.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/brevo-guard.test.ts --reporter=dot` ;
`node .claude/scripts/jalon.mjs run -- pnpm test:unit` vert ; `pnpm check:fast` (échecs hors ligne à nommer :
fichiers locaux non versionnés).
**Arrêt si :** l'exclusion retire du balayage un fichier qui appelle réellement le réseau ; `conversations` doit
sortir de `BREVO_PATH` (`ETAT: arret decision`).
