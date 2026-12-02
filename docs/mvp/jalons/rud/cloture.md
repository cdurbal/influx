# RUD-C — `docs(mvp): RUD closed, archived, reliquat recorded`
Grille `testeur`.
**Lire :** fiche ; annexe (critère, revue) ; `run.md` ; `21` §0 et §8 (ligne RUC, l. 150 environ, comme modèle).
**Livrer :**
- chaque case du critère de fin cochée avec sa preuve (commande, sortie, run CI, sha) dans l'annexe ;
- `pnpm check`, puis `pnpm test:e2e` (pile Supabase locale) : sorties et totaux dans `run.md` § Mesures
  de clôture ; budget e2e mesuré (attendu 0 s) ;
- migration éventuelle : « Migrate staging » vert et `staging` lu en lecture seule ;
- RUDT-1 (bloquant, corrigé hors ligne) : sha du correctif et run CI vert (« Database tests (1/2) ») dans
  `run.md` § Mesures de clôture ;
- table identifiant RUD-Tnn → fichier et cas (fix-2, RUDT-3) relue au sha de clôture : chaque case du critère
  (« Journal », « Anonymat », « Droits ») prouvée par ses lignes et le run CI, jamais par un identifiant seul ;
- attestation I-4 : corps du commit de clôture, les deux lignes de l'annexe § Revue (I-4) mot pour mot
  (`security-reviewed: 2026-12-02`, puis `… covers` des quatre sha `e8a49ed1`, `21ce55aa`, `47a5bd20`, `957d4d82`) ;
  `packages/test-kit/scripts/check-security-review.ts` sur `fff010bd..HEAD` : aucun commit sans marqueur après ;
  un `fix-k` qui touche un chemin I-4 : relu par `expert-cybersecurite` avant d'y entrer ;
- écarts : tous les `EC-RUD-*` (`Grep "EC-RUD-"` : migrations, code, modèles A et S, `06b` §7, annexe § Écarts
  après fix-2) listés dans `run.md` § Mesures de clôture, plus RUDT-7 en EC (`fc02a8a8` : `state-board.spec.ts` +3,
  `verification-creator.spec.ts` +14, aucune assertion retirée ; accord du fondateur « a », 2026-12-01) ;
- `21` : ligne de clôture de RUD au §8 ; reliquat sur le modèle des lignes RUC, une ligne par groupe :
  « RUD avant production » (RUDT-4, RUDS-2 à RUDS-4 ; condition de `production` du verdict sécurité : RUDS-2 à
  RUDS-4 traités ou arbitrés par le fondateur avant la PR `release → production`) et « RUD plus tard » (RUDT-5 à
  RUDT-8, RUDS-5, RUDS-6 ; invariant 13 de 07 sous contrôle), source `archives/jalons/rud/annexe.md` § Revue ;
  §0 et `lot3bis-plan.md` « Avancement » mis à jour (RUD ✅, RUE suivant) ;
- `CLAUDE.md` §9 : D93 parmi les tranchées qui cadrent le travail courant, si 00 l'a créée ;
- fiche et dossier déplacés dans `archives/jalons/` (`rud-fiche.md`, `rud/`), références mises à jour ;
  `lot3bis-plan.md` reste ouvert (RUE à RUL suivent).
**Ne pas toucher :** code.
**Prouver :** documentation seule ; le hook régénère `INDEX.md`.
**Arrêt si :** une case reste sans preuve ; un constat « bloquant » ou « jalon » reste ouvert.
