# L4K-fix-3 — `fix(db): the reveal e-mail names the campaign by its published title (L4KS-1)`
Grille `expert-database`. Constat L4KS-1 (`annexe.md` § Revue) : `reveal_confirmation` sert au créateur le titre non validé ou refusé de `campaigns.campaigns` (0430:155, :178).
**Tranches :** `docs/mvp/jalons/l4k/modele.md#2.` · `supabase/migrations/0430_matching_rejection_email_projection.sql:40-185` · `supabase/migrations/0429_matching_introduction_email_context.sql:56-75` · `supabase/migrations/0419_matching_own_reads_and_feed.sql:76-90` · `supabase/migrations/0454_matching_own_campaign_revised_on.sql:1-40`
**Code :** `supabase/migrations/0455_matching_reveal_email_published_title.sql` (en-tête modèle 0454) ; `packages/test-kit/src/rights/expected-rights.ts` ; `apps/api/db-tests/introductions-email-context.test.ts` (révision : helpers de `l4k-campaign-correction.test.ts`) ; `modele.md` §2.
**Livrer :**
- 0455 recrée `matching.introduction_email_context(bigint, text)`, signature, propriétaire `influx_intro_owner` et `EXECUTE` (`influx_worker` seul) inchangés ; titre lu dans l'instantané courant (`s.id = c.current_snapshot_id`, `s.payload ->> 'title'`), NULL sans instantané (rendu `noCampaign`) ;
- politique `SELECT` de `influx_intro_owner` sur l'instantané hors session membre, bornée comme 0429 1.1 (mise en relation révélée), sans paramètre reçu ; aucun `GRANT` de table neuf ;
- fin d'état : plus aucune lecture `c.title` dans la source ; I-4 signalé, `ROLLBACK` écrit ;
- test base (plancher relevé) : révision en attente puis refusée, le contexte rend le titre publié au créateur et à la marque ; sans instantané, titre nul ;
- `modele.md` §2 : 0430 (rebasculée par 0455) dans la liste des portes basculées.
**Ne pas toucher :** `introduction-email.ts` ; la référence interne (marque et agent seuls) ; L4KS-2 à 5, L4KT-14.
**Prouver :** `pnpm check:fast` (hors fichiers locaux non versionnés) ; suite base complète : `node .claude/scripts/jalon.mjs run -- pnpm --filter @influx/api test:db`.
**Arrêt si :** une autre lecture créateur de `campaigns.campaigns` porte une valeur révisable (la signaler) ; la politique exige un paramètre reçu ou un droit au-delà de l'instantané.
