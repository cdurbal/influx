# RUJ-C — `docs(mvp): RUJ closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe ; `run.md` ; `21` §0 et §8 (ligne de clôture de RUH, modèle) ; `lot3bis-plan.md` l. 7, 35.
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) ;
- `pnpm check`, puis `pnpm test:e2e` : totaux dans `run.md` § Mesures de clôture ; budget e2e par spec contre le run
  49166815433, corrigé du bruit ; `E2E_VISUAL=app` à deux passes ;
- tables écran → commit → spec et `CA` → test ; composants retirés ; tous les `EC-RUJ-*` ;
- attestation I-4 dans le corps du commit (`security-reviewed: <date> covers <sha>…`) ; `check-security-review.ts` sur la
  plage : aucun commit sans marqueur ;
- `21` : ligne de clôture au §8, reliquat en une ligne par groupe, U-P1, U-P2, U-T5, RUCS-5 soldés ou reportés ; §0 et
  `lot3bis-plan.md` « Avancement » (RUH ✅ à corriger s'il manque, RUJ ✅, RUK suivant, vue provisoire des échecs à retirer) ;
- fiche et dossier déplacés dans `archives/jalons/`, références mises à jour ; `lot3bis-plan.md` reste ouvert.
**Ne pas toucher :** code de produit (recalage de couples : commit `test(web)` séparé, avant).
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case sans preuve ; un constat « bloquant » ou « jalon » ouvert ; un marqueur I-4 manquant.
