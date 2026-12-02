# RUE-C — `docs(mvp): RUE closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUD comme modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget
  e2e mesuré contre la clôture de RUD (330 parcours, 6,7 min) ; `E2E_VISUAL=app` : couples et écarts ;
- table écran → commit → spec ; table `CA` → test ; liste des composants supprimés ;
- attestation I-4 : corps du commit de clôture, lignes de l'annexe § Revue mot pour mot ;
  `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- écarts : tous les `EC-RUE-*` (`Grep "EC-RUE-"`) listés dans `run.md` § Mesures de clôture ;
- `21` : ligne de clôture de RUE au §8 ; reliquat (RUE avant production, RUE plus tard), une ligne par groupe ;
  RUBT-7, RUBS-4, RUBS-5, L2AT-2, L2AT-3 soldés ou reportés ; §0 et `lot3bis-plan.md` « Avancement » mis à jour
  (RUE ✅, RUI suivant) ; « Charge relue » : vélocité du premier jalon d'écran (`R08` §16) ;
- `CLAUDE.md` §9 : D94 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`rue-fiche.md`, `rue/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUI à RUL suivent).
**Ne pas toucher :** code.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert.
