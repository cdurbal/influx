# SAC-fix-6 — `fix(db): renumber the official provenance migration past the main migrations`
Grille `expert-database`. Skill : `supabase-schema`. Constat : `SACS-10` (jalon). **I-4**. Prévenir `architecte`.
**Tranches :** `docs/mvp/jalons/lot6.1-social-apis-plan.md:20-24` · `supabase/migrations/0418_social_official_provenance.sql:1-75`
**Cause :** `main` porte `0418_matching_brand_cap_counters_draft_purge` et `0419_matching_own_reads_and_feed`, la branche `0418_social_official_provenance` : version en double à la fusion, ordre d'application faux.
**Code :** `git fetch origin main` ; N = premier numéro libre au-dessus du plus haut de `origin/main` (0420 au 2026-12-22). Renommer par `mv` puis `git add` des deux chemins (pas de `git mv`) ; en-tête et mentions du numéro. Références `0418` de la provenance : `packages/test-kit/src/rights/expected-rights.ts`, `apps/api/db-tests/{social-schema.test,social-youtube-connector.test,case-floors}.ts`, `apps/api/tests/social-sync-worker.test.ts`, `apps/api/src/db/schema/verification.ts`, `apps/api/src/domains/social/{sync-worker,worker/repository}.ts`. Docs vivantes : `lot6.1-social-apis-plan.md` (SAC `N`, SAD décalé), `sac-fiche.md`, `sac/annexe.md`, `sac/modele.md`, `sac/cloture.md`. Jamais `CMP-2026-0418`.
**Livrer :**
- Aucun préfixe en double dans `supabase/migrations/` ; `check-migrations` vert.
- Recoupement : `git show origin/main:` des deux migrations de `main` ne recrée ni `ops.run_badge_lifecycle`, ni les politiques de `verification.badges` remplacées (0319, 0225, 0227), ni les objets de 0233 recréés par fix-3 ; résultat dans le corps du commit.
- `J note sac fix-6 decision "architecte : provenance renumérotée N, SAD N+1 à N+3, recoupement : …"`.
**Ne pas toucher :** SQL hors commentaires, migrations de `main`, prompts déjà exécutés.
**Prouver :** Grep `0418` sans reste côté provenance ; `pnpm check:fast` ; base en CI : toute la suite (migration).
**Arrêt si :** un objet est recréé des deux côtés (l'ordre change le résultat) : `ETAT: arret decision`, pour `architecte`.
