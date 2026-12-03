# RUE-fix-3 — `test(web): the deviations granted at the F1 of RUE, each case named by its test and CA`
Grille `dev-react-node`.
**Lire :** fiche (invariants 11, 13) ; annexe § Critère de fin (cases 3, 4), § Revue (RUET-1, RUET-2) ; `run.md`
ligne F1 ; `R06b` §7 (`06b-ecarts-et-anomalies.md` l. 137-141, RUB l. 176-179, RUE l. 214-216) ; code :
`e2e/visual/app-deviations.ts` l. 1-20, 297-320, 620-640 (`Grep 'status: "submitted"'`),
`tests/visual-compare.test.ts` l. 670-705 ; fiches `E11a`, `E11b`, `E01a`, `E01b`, `E20a`, `E20b` :
`Grep -o "E[0-9.]+-CA[0-9]+"` seulement.
**Livrer :**
- RUET-2 : les 120 `status: "submitted"` de `app-deviations.ts` à `granted` (168 identifiants distincts à
  l'exécution : RUE-02 16, 03 12, 04 22, 05 18, 07 83, 08 17, suffixes `b` à `d` compris) ; en-tête à jour ;
- `R06b` §7 : une ligne par plage (commit, écran), datée 2026-12-03, chaque identifiant écrit `(RUE-0n-Dm)`
  comme le garde le cherche, jamais « D1 à D83 » ; accord, mot pour mot :
  `Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette »)` ; l. 214-215 complétées de la même citation ;
- `visual-compare.test.ts` l. 690 : `expect(deviation.status, …).toBe("granted")` à la place de la branche
  `submitted`, puis le `toContain` du journal ;
- RUET-1 : chaque test du jalon (e2e et unitaire) nomme dans son titre son `E..-Tnn` et les `E..-CAnn` qu'il
  prouve ; chaque `CA` des six fiches trouvé par `Grep` dans au moins un titre.
**Ne pas toucher :** assertions, tolérances, masques (titres et statuts seuls) ; planchers ; code des écrans.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec vitest run tests/visual-compare.test.ts` ;
`E2E_VISUAL=app` des couples (local) ; liste des `CA` sans titre vide (commande dans le corps du commit).
**Arrêt si :** un écart n'est pas couvert par Q2 de F1 ; un `CA` n'a aucun test (liste) ; un renommage change
un chemin de référence visuelle ou un plancher.
