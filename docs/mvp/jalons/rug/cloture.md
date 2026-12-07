# RUG-C — `docs(mvp): RUG closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUF, modèle) ;
`lot3bis-plan.md` l. 7, 32.
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : totaux dans `run.md` § Mesures de clôture ; budget e2e
  par spec en CI contre le run 47750672053 (320 s), corrigé du bruit ; `E2E_VISUAL=app` à deux passes : couples,
  écarts ;
- tables écran → commit → spec, `CA` → test, champ → étape → test ; composants supprimés ; tous les `EC-RUG-*` ;
- attestation I-4 : corps du commit de clôture, lignes de l'annexe § Revue « À la clôture » mot pour mot ;
  `packages/test-kit/scripts/check-security-review.ts` sur la plage du jalon : aucun commit sans marqueur ;
- `21` : ligne de clôture de RUG au §8 ; reliquat (RUG avant production, RUG plus tard), une ligne par groupe ; D86
  réalisée ; `SaveStatus`, `ErrorNotice`, `CampaignFeedCard`, RUBS-4, RUBS-5, RUFT-12, « Lire la suite » soldés ou
  reportés ; §0 et `lot3bis-plan.md` « Avancement » (RUG ✅, RUH suivant) ;
- `CLAUDE.md` §9 : D98 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`rug-fiche.md`, `rug/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUH, RUC, RUJ… suivent).
**Ne pas toucher :** code de produit (un recalage de couples : commit `test(web)` séparé, avant celui de clôture).
**Prouver :** documentation seule pour le commit de clôture ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert ; un commit signalé par
S n'a pas de marqueur.
