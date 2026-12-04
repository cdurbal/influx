# RUI-C — `docs(mvp): RUI closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUE, l. 306, comme
modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget
  e2e mesuré par spec en CI contre la clôture de RUE (run 47144145346, 340 parcours) ; `E2E_VISUAL=app` : couples
  et écarts ;
- table écran → commit → spec ; table `CA` → test ; liste des composants supprimés ;
- attestation I-4 (si S l'exige) : corps du commit de clôture, lignes de l'annexe § Revue mot pour mot ;
  `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- écarts : tous les `EC-RUI-*` (`Grep "EC-RUI-"`) listés dans `run.md` § Mesures de clôture ;
- `21` : ligne de clôture de RUI au §8 ; reliquat (RUI avant production, RUI plus tard), une ligne par groupe ;
  `ErrorNotice` (reports de RUB) et RUDT-6 soldés ou reportés ; §0 et `lot3bis-plan.md` « Avancement » mis à jour
  (RUI ✅, RUF suivant) ;
- `CLAUDE.md` §9 : D95 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`rui-fiche.md`, `rui/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUF à RUL suivent).
**Ne pas toucher :** code.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert.
