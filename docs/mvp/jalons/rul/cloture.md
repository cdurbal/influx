# RUL-C — `docs(mvp): RUL and Lot 3bis closed, archived, reliquat recorded`
Grille `testeur`. **Dernier jalon du lot.**
**Lire :** fiche ; annexe (§ Critère de fin, § Revue) ; `run.md` ; F0, F1 ; `21` §0 et §8 (clôture de RUK, modèle) ;
`lot3bis-plan.md` ; `CLAUDE.md` §10.
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) ;
- `pnpm check`, puis `pnpm test:e2e` : totaux dans `run.md` § Mesures de clôture ; budget de l'annexe rempli, corrigé du
  bruit (référence : 953 s) ; `E2E_VISUAL=app` à deux passes, couples de 02 et 03 compris ;
- `07` §3, colonne « État » : « à valider à F1 » devient « fait » (F1 « validé »), sinon raison écrite (critère 1, RULT-3) ;
- R soldée (fix-5 fait ; F0 q. 2) : attestation de `79b961b7`, commit à part `docs(mvp): RUL security review`, corps de
  l'annexe § Revue ; `check-security-review.ts <base> HEAD 56b80460` « ok » ;
- `21` : ligne de clôture de RUL au §8 ; reliquat en une ligne par groupe (RUB reports, RUB questions, RUH avant
  production, RUDS-6, RUJ I-4 soldés ou reportés ; RULT-2, 5 à 8, RULS-1 à 3 ; lecteur d'écran NVDA : avant production, F0 q. 3) ; §0 : « Lot 3bis ✅ clos le <date> », suite : Lot 4 ;
- `lot3bis-plan.md` « Avancement » (RUL ✅, lot clos), puis **archivé** dans `archives/jalons/` ; fiche et dossier de RUL
  aussi ; références mises à jour (`21`, `22-refonte-ux-ui.md`, `CLAUDE.md`) ;
- `CLAUDE.md` §10 : « 3bis Refonte UX/UI ✅ (<date>, réserves au §8 de `21`) » entre 3 et 3ter.
**Ne pas toucher :** code de produit (recalage de couples : commit `test(web)` séparé, avant) ; les écarts `granted`
(F1) d'`app-deviations-rul.ts`.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case sans preuve ; un constat « bloquant » ou « jalon » ouvert ; F1 sans « validé » ; un marqueur I-4
manquant.
