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

**I-4 (revue R, `expert-cybersecurite`, 2026-12-10 : 0 bloquant, aucun veto).** Commits à attester : 02 `b5086126`, 04
`bbcb2a22`, 05 `0123dbc5`, 07 `e0e59a10`, 08 `d271056c`, 09 `ca5f1e15`, fix-5 `b03a522c`, fix-6 `9def80d0`, fix-7
`36ff72e2`, fix-8 `dc69c9be`, fix-9 `f3fd1b34`, fix-10 `c4be8eaa`, fix-11 `ab80945e`, fix-12 `9519d72b`, fix-14
`05efd365`, liens `a0ee90e8`. `fix-18` (porte, si A) : I-4 dû, son SHA ajouté seulement après sa relecture par
`expert-cybersecurite`. Corps du commit C, mot pour mot :
```
security-reviewed: 2026-12-10
security-reviewed: 2026-12-10 covers b5086126 bbcb2a22 0123dbc5 e0e59a10 d271056c ca5f1e15 b03a522c 9def80d0 36ff72e2 dc69c9be f3fd1b34 c4be8eaa ab80945e 9519d72b 05efd365 a0ee90e8
```

**Mesure du budget e2e (RUGT-3, `fix-20`).** Tableau et total accordé (~+41 s, fix-14 +2 s en sus) : annexe § Tests.
Procédure : lister les cas ajoutés par fichier de spec et début de titre (`E2eCase`), lire chacun dans chaque rapport
JSON des passes de clôture, prendre la médiane, sommer (`packages/test-kit/src/e2e-durations.ts` ; un cas absent,
ambigu ou non passé est un problème). Cas : 02 à 09 (RUG-02 à RUG-09, `git show --stat <sha> -- apps/web/e2e`) ;
`brand-campaign-states.spec.ts` « RUG-fix-1 » (états) ; `creator-campaigns.spec.ts` « RUG-fix-1 », « RUG-fix-12 »
(fix-14 compris) ; `brand-campaign.spec.ts` « RUG-fix-4 », « RUG-fix-11 » (fix-13 compris), le calendrier de fix-3
(« RUG-fix-3 », `state-board.spec.ts`) ; fix-6 dans le cas des états ; fix-10 dans les photos du backoffice ;
fix-16 et fix-18 : aucun cas neuf (fix-18 ignoré). Comparer la somme au run 47750672053 (320 s), corrigée du bruit des
specs non touchées. Le fondateur entérine par écrit le chiffre et un éventuel dépassement.
