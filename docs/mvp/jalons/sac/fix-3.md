# SAC-fix-3 — `fix(db): keep official badges out of the identifier change and audience restore triggers`
Grille `expert-database`. Skill : `supabase-schema`. Constat : `SACS-2` (jalon). **I-4** (marqueur à la revue).
**Tranches :** `supabase/migrations/0233_verification_identifier_changes.sql:493-595` · `supabase/migrations/0233_verification_identifier_changes.sql:673-818` · `supabase/migrations/0418_social_official_provenance.sql:48-66` · `supabase/migrations/0418_social_official_provenance.sql:221-232` · `apps/api/db-tests/social-schema.test.ts:3011-3090`
**Cause :** un compte manuel et un officiel coexistent depuis 0418. `track_identifier_change` (0233 l. 511-514) prend un `account_verified` actif quelconque : l'entrée de file 6 peut viser l'officiel, puis tomber à la déconnexion (`withdraw_identifier_reviews`). `badges_restore_reconfirmed_audience` (l. 811-815) part à l'insertion d'un officiel et rend `active` une audience manuelle `to_reconfirm` : élévation d'un manuel (invariant 9).
**Code :** `0418_social_official_provenance.sql` modifié en place (hors `main`, comme 856cba82) : `verification.track_identifier_change()` recréée avec `and b.evidence_source = 'public_profile'` ; trigger recréé avec `when (… and new.evidence_source not in ('oauth_official','official_api'))` ; propriétaire, `search_path=''` et commentaires repris de 0233 ; en-tête : `EC-SAC-06-4` révoqué pour la restauration. `db-tests/social-schema.test.ts`, `db-tests/case-floors.ts`.
**Livrer :**
- `SA-DB-32` : deux badges compte sur la ligne, changement de poignée → l'entrée vise le manuel.
- `SA-DB-33` : puis déconnexion → l'entrée reste `open`.
- `SA-DB-34` : insertion d'un officiel → l'audience manuelle reste `to_reconfirm`.
- Plancher `social-schema` 31 → 34. Prévenir `architecte` : `J note sac fix-3 decision "EC-SAC-06-4 révoqué (restauration) : …"`.
**Ne pas toucher :** 0233, les deux autres triggers d'`EC-SAC-06-4`, `apps/api/src/`, droits (`expected-rights.ts` inchangé).
**Prouver :** `pnpm check:fast` (dont `check-migrations`) ; base en CI (Option A) : `note suite` SA-DB-32 à 34, T2, T4 à relever verts.
**Arrêt si :** un attendu existant (SA-DB-26 à 31, SAC-T7) change ; un droit nouveau est requis.
