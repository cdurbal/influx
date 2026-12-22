# L4B-fix-2 — arbitrage : une soumission rattachée à celle de l'autre partie (L4BS-1, L4BS-2)
Grille `architecte`, avis `expert-cybersecurite` (veto `production` de L4BS-1). Aucun code. Écrit
`docs/mvp/jalons/l4b/modele.md` § 10 (2 Ko au plus) ; commit `docs(mvp): L4B attached submission arbitrated (L4BS-1)`.
**Tranches :** `docs/mvp/jalons/l4b/modele.md#1. P5` · `docs/mvp/archives/jalons/l4a/modele.md#4.` · `supabase/migrations/0418_matching_brand_cap_counters_draft_purge.sql:174-250` · `supabase/migrations/0418_matching_brand_cap_counters_draft_purge.sql:500-600` · `supabase/migrations/0407_matching_open_introduction.sql:937-1005` · `supabase/migrations/0402_matching_submissions_and_caps.sql:714-760` · `11@RG76` · `D45` · `D128`
**Code :** `apps/api/db-tests/introductions-brand-cap-counters-drafts.test.ts:679-727` (comportement figé) ;
`apps/api/src/domains/introductions/routes.ts:313-320`, `member-reads.ts:221-231` ;
`apps/web/src/components/introductions/applications-view.ts:84-86`, `requests-view.ts:63-70`.
**Livrer :** `## 10. Rattachement (L4BS-1, L4BS-2)`, « Décision » puis « Motif » :
1. (a) la soumission rattachée prend la place de son auteur (P5, ou P1 et P2) par le même `UPDATE` conditionnel sous
   verrou, la rend avec la mise en relation, et son auteur la retire comme un initiateur ; ou (b) aucun rattachement
   entre types différents avant validation : une entrée de file par origine, liées pour le commercial (index de paire
   active, D45). Choix, coût, ce que voit le commercial.
2. (a) : le retrait du rattaché ferme la mise en relation ou retire sa seule soumission ; ce que lit l'autre partie
   (rien avant `approved`, C(18)) ; le rattaché lit déjà comme un initiateur (`0412`).
3. L4BS-2 : une tentative close par l'autre partie ne compte pas en P4 ; prédicat exact.
4. Pour `fix-3` : fonctions recréées dans `0420` à signature égale ; attendus inversés (L4B-T1 l. 679-727, tout cas
   qui fige l'absence de place ou le 404 du rattaché) ; cas ajoutés (T14 « rattaché », L4BS-2) ; écrans touchés ou non.

**Ne pas toucher :** les §1 à §9 (au §1, un renvoi « voir §10 » seulement) ; aucune migration ni code.
**Arrêt si :** aucune option ne tient C(18) sans réécrire une fonction de L4A hors de `open_member_introduction`,
`withdraw_introduction` et des déclencheurs de compte (`decision`, risque à accepter par le fondateur) ; une option
apprend à une partie un acte de l'autre avant `approved`.
