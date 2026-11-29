# R2C-fix-1 — `test(api): carry the R2C-T1 identifier in the Supabase guard titles`
Grille `testeur`. Origine : `r2c/annexe.md` § Revue, R2CT-1.
**Lire :** annexe § Tests (l. 3-10), § Revue ; `apps/api/tests/supabase-guards.test.ts` l. 41-139 ; `apps/api/tests/case-floors.ts` l. 74 ; titres seuls (`Grep "describe\(|it\("`) des 5 suites `R2C-T2` : `apps/api/db-tests/{profiles-brand-logo,profiles-portfolio,verification-evidence,t9-evidence-unreachable,creator-profile-door}.test.ts`.
**Livrer :**
- `supabase-guards.test.ts` : préfixe `R2C-T1: ` au titre du `describe` l. 101 et des cas l. 71 et 87 ; rien d'autre dans le fichier.
- Annexe § Tests, ligne `R2C-T2` : correspondance notée, par suite, le `describe` ou les cas qui prouvent `CA18` (titres cités mot pour mot) ; les 5 suites restent inchangées.
- Annexe § Revue, R2CT-1 : « Soldé (`fix-1`) ».
**Ne pas toucher :** assertions, autres titres, `case-floors.ts` (plancher 11), les 5 suites `R2C-T2`, fiche, `21`, autres constats, `run.md` ; aucun fichier `I-4` (pas d'attestation).
**Prouver :** `pnpm --filter @influx/api exec vitest run tests/supabase-guards.test.ts` : 11 cas verts ; `git grep -n "R2C-T1:" -- apps/api/tests/supabase-guards.test.ts` : 3 lignes ; puis `pnpm check:fast` ; `git diff --cached --name-only` limité à ce fichier et `r2c/annexe.md`.
**Arrêt si :** un titre ne peut changer sans toucher une assertion ; le fichier compte moins de 11 cas ; une suite `R2C-T2` n'a aucun cas qui prouve `CA18`.
