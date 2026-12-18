# RUK-C — `docs(mvp): RUK closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (§ Revue : RUKT-5, RUKS-1) ; `run.md` ; `21` §0 et §8 (clôture de RUJ, modèle) ;
`lot3bis-plan.md` l. 7, 36.
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) ;
- `pnpm check`, puis `pnpm test:e2e` : totaux dans `run.md` § Mesures de clôture ; table « Budget e2e » de l'annexe
  remplie, corrigée du bruit (indicatif : shards « Browser journeys » 983 s, run 49882228585 → 876 s, run 50252528340) ;
  `E2E_VISUAL=app` à deux passes ;
- tables écran → commit → spec et `CA` → test, une raison par `CA` sans test (liste de fix-6 et fix-7) ; composants
  retirés ; tous les `EC-RUK-*` ;
- `app-deviations-ruk.ts` reste `submitted` malgré l'accord de F1 (convention de RUJ, `visual-compare.test.ts:887`) ;
- commit d'attestation à part (RUKS-1) `docs(mvp): RUK security review`, corps à deux lignes :
  `security-reviewed: 2026-12-18` et `security-reviewed: 2026-12-18 covers 5a26cf4f 864a1dd6 cd4d86a1 adcd8db7` ;
  `check-security-review.ts` vert ; poussé avant toute PR `release/… → production` ;
- `21` : ligne de clôture au §8, reliquat en une ligne par groupe, RUCS-5, U-T2, RUDS-6, vue provisoire de RUJ soldés ou
  reportés ; §0 et `lot3bis-plan.md` « Avancement » (RUK ✅, RUL suivant) ;
- fiche et dossier déplacés dans `archives/jalons/`, références mises à jour ; `lot3bis-plan.md` reste ouvert (RUL).
**Ne pas toucher :** code de produit (recalage de couples : commit `test(web)` séparé, avant).
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case sans preuve ; un constat « bloquant » ou « jalon » ouvert ; un marqueur I-4 manquant.
