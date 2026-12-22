# L4B-fix-3 — `fix(db): 0420 a filing joined to the other party's tells it nothing before approval`
Grilles `expert-database`, `expert-cybersecurite`. **Signalé I-4.** Constats L4BS-1 (veto `production`) et L4BS-2
(annexe § Revue) ; invariants 2, 3, 6. **Décision :** `modele.md` §10, écrit par `fix-2` ; absente : arrêt.
**Tranches :** `docs/mvp/jalons/l4b/modele.md#10.` · `supabase/migrations/0418_matching_brand_cap_counters_draft_purge.sql:174-250` · `supabase/migrations/0418_matching_brand_cap_counters_draft_purge.sql:500-620` · `supabase/migrations/0407_matching_open_introduction.sql:937-1010` · `supabase/migrations/0402_matching_submissions_and_caps.sql:714-790` · `apps/api/db-tests/introductions-brand-cap-counters-drafts.test.ts:679-727`
**Code :** `supabase/migrations/0420_matching_<…>.sql` (ou le numéro libre suivant) : recréer à signature
égale les seules fonctions que nomme le §10, copiées de leur dernière version (`open_member_introduction` : `0418`
l. 325-740 ; `withdraw_introduction` : `0407` l. 937-1010 ; déclencheurs de compte : `0418` l. 174-250, `0402`
l. 714-800). Tests : `introductions-brand-cap-counters-drafts`, `introductions-member-routes`, et ceux que trouve
`grep -n "attach" apps/api/db-tests/*.test.ts` ; `apps/api/db-tests/case-floors.ts`.
**Livrer :**
- le §10 appliqué : une marque qui demande A sur X lit la même réponse, le même compteur et le même retrait, que A ait
  ou non une candidature en file sur X ; symétrique côté créateur, qui retire ce qu'il a déposé (RG76) ;
- L4BS-2 : la clôture par l'autre partie ne consomme pas la tentative P4 du créateur ;
- L4B-T1 l. 679-727 inversé ; tout attendu qui fige l'absence de place ou le 404 du rattaché inversé, chacun cité au
  corps du commit ; aucun autre attendu affaibli ;
- cas neufs : T14 « rattaché » (marque sur une candidature, créateur sur une demande : compteur, `GET` et retrait
  comme un initiateur), L4BS-2 (le créateur postule de nouveau à X après le retrait de la marque).

**Ne pas toucher :** `0401` à `0419` ; les écrans, sauf si le §10 l'exige ; L4BS-3 à L4BS-7.
**Prouver :** toute la suite base (`jalon.mjs run -- pnpm --filter @influx/api test:db`), T2 et T4 compris ; `pnpm check:fast` ; planchers relevés ; mutation non commitée (place du rattaché non prise) : un cas rougit.
**Arrêt si :** décision absente ; une réponse, un compteur ou un délai dépend encore d'un acte de l'autre partie avant
`approved` (`invariant`) ; une fonction hors du §10 doit être recréée.
