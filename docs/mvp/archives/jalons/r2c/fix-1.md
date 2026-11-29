# R2C-fix-1 — `test(api): carry the R2C-T1 identifier in the Supabase guard titles`
Grille `testeur`. Origine : annexe § Revue, R2CT-1 ; R2CS-1 ajouté par le fondateur.
**Lire :** annexe § Tests (l. 3-10), § Revue ; `apps/api/tests/supabase-guards.test.ts` l. 41-139 ; `apps/api/tests/case-floors.ts` l. 74 ; titres seuls (`Grep "describe\(|it\("`) des 5 suites `R2C-T2` : `apps/api/db-tests/{profiles-brand-logo,profiles-portfolio,verification-evidence,t9-evidence-unreachable,creator-profile-door}.test.ts`.
**Livrer :**
- `supabase-guards.test.ts` : préfixe `R2C-T1: ` au titre du `describe` l. 101 et des cas l. 71 et 87 ; rien d'autre dans le fichier.
- Annexe § Tests, ligne `R2C-T2` : correspondance notée, par suite, le `describe` ou les cas qui prouvent `CA18` (titres cités mot pour mot) ; les 5 suites restent inchangées. Décision « a » : `creator-profile-door` ne prouve pas `CA18` ; le dire, citer son cas L3F-T3 comme garde voisine (aucun droit sur Storage), `CA18` porté par les 4 autres (dire quel volet chacune couvre).
- R2CS-1 : `runbooks/staging.md` l. 306-308 et `production.md` l. 440-442 : le revert de `R2C` exclut `83f03407`, le protocole S3 reste coupé (`L2BS-4`).
- Annexe § Revue, R2CT-1 et R2CS-1 : « Soldé (`fix-1`) ».
**Ne pas toucher :** assertions, autres titres, `case-floors.ts` (plancher 11), les 5 suites `R2C-T2`, fiche, `21`, autres constats ; aucun fichier `I-4` (pas d'attestation).
**Prouver :** `pnpm --filter @influx/api exec vitest run tests/supabase-guards.test.ts` : 11 cas verts ; `git grep -n "R2C-T1:" -- apps/api/tests/supabase-guards.test.ts` : 3 lignes ; puis `pnpm check:fast` ; `git diff --cached --name-only` limité à ce fichier, aux 2 runbooks et à `r2c/{annexe,run,fix-1}.md`.
**Arrêt si :** un titre ne peut changer sans toucher une assertion ; le fichier compte moins de 11 cas ; une des 4 autres suites `R2C-T2` n'a aucun cas qui prouve `CA18`, ou un volet de `CA18` n'est porté par aucune.
