# RUI-fix-4 — `test(web): the deviations granted at the F1 of RUI, written in 06b`
Grille `dev-react-node`.
**Lire :** annexe § Revue (RUIT-1), § Écarts (l. 42-43, EC-RUI-02-5) ; `run.md` ligne F1 ; `git show dbabd65d` (diff de
`visual-compare.test.ts` et de `06b`, modèle) ; `R06b` §7 (l. 138-241) ; `modele-po.md` l. 6-7, 14-15, 23, 33, 36 ;
`modele-ux.md` l. 25, 44, 53, 59, 67, 69, 86, 88, 92 ; `modele-secu.md` l. 41 ; code : `e2e/visual/app-deviations.ts`
l. 1-8, 620-900, `tests/visual-compare.test.ts` l. 735-775.
**Livrer :**
- `rui`, `rui03`, `rui04`, `rui05` (l. 713, 776, 831, 894) rendent `granted` ; commentaires l. 1-8, 623, 718, 781, 836 à
  jour ; 125 identifiants à l'exécution (RUI-02 39, 03 27, 04 19, 05 40, suffixes compris), listés depuis
  `SUBMITTED_DEVIATIONS` par script, jamais à la main ;
- `R06b` §7, à la suite : une ligne par commit et couple, datée 2026-12-05, chaque identifiant écrit `(RUI-0n-Dm…)`
  comme le garde le cherche, jamais « D1 à D20 » ; puis une ligne par décision « F1 » de P et B, et le repli de
  E14.3-CA02 (S) ; accord, mot pour mot : `Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés »)` ;
- garde (l. 754-761) : `expect(deviation.status, …).toBe("granted")` puis le `toContain` du journal, sans branche
  `submitted` ; titre du cas (l. 735) sans « or those of RUI submitted to F1 » ;
- annexe § Écarts : l. 42-43 et EC-RUI-02-5 disent « accordés à F1 (2026-12-05), inscrits en `R06b` §7 (fix-4) ».
**Ne pas toucher :** `lines`, `widths`, `why`, tolérances, masques ; type `status` ; planchers ; code des écrans.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec vitest run tests/visual-compare.test.ts` ;
`E2E_VISUAL=app` des 13 couples RUI (local), écarts inchangés. Budget e2e : +0 s (aucun parcours).
**Arrêt si :** un identifiant ne relève d'aucun point accordé à F1 ; un écart apparaît ou disparaît au visuel.
