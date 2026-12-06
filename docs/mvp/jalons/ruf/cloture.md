# RUF-C — `docs(mvp): RUF closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUI, l. 309, comme
modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget
  e2e mesuré par spec en CI contre la clôture de RUI (run 47510731311, étapes Playwright 337 s) ;
  `E2E_VISUAL=app` : couples et écarts ;
- table écran → commit → spec ; table `CA` → test ; table « aucun champ perdu » (champ → étape → test) ; liste des
  composants supprimés ;
- attestation I-4 (exigée par R) : corps du commit de clôture, lignes de l'annexe § Revue « À la clôture » mot pour mot ;
  `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- même section : `modele-secu.md` §4 reformulé (RUFS-2) ; seconde passe `E2E_VISUAL=app`, un autre jour que fix-4 ;
- écarts : tous les `EC-RUF-*` (`Grep "EC-RUF-"`) listés dans `run.md` § Mesures de clôture ;
- `21` : ligne de clôture de RUF au §8 ; reliquat (RUF avant production, RUF plus tard), une ligne par groupe ;
  L2BT-4, L2BT-5, EC-L2C-15-1, RUBS-4, RUBS-5, `SaveStatus`, `ErrorNotice`, « à compléter », AP4, RUET-13 soldés ou
  reportés ; §0 et `lot3bis-plan.md` « Avancement » mis à jour (RUF ✅, RUG suivant) ;
- `CLAUDE.md` §9 : D96 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`ruf-fiche.md`, `ruf/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUG, RUH, RUC… suivent).
**Ne pas toucher :** code.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert.
