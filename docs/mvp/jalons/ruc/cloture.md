# RUC-C — clôture
Grille `testeur`. Skill : `test-strategy`. Modèle sonnet · medium.
**Lire :** fiche ; annexe § Critère de fin, § Revue ; `run.md` (toutes les lignes `fait`/`ignoré`) ;
`21` §8 ; `lot3bis-plan.md` (avancement).
**Faire :**
- cocher **chaque case** du critère de fin de l'annexe, avec sa preuve (SHA, nom de test, run CI) ;
- relever le **budget e2e** mesuré par ligne (gabarit RUB § Tests), confirmer +20 s au plus et les
  plafonds (éclats ≤ 7 min 30, job ≤ 8 min) ;
- `pnpm check` puis `pnpm test:e2e` verts en local (noter les fichiers d'une autre session éventuels) ;
  CI du dernier push verte (`gh run watch`) ;
- vérifier le **diff vide** sur `apps/api`, `supabase`, `packages/contracts`, `packages/domain`,
  `apps/web/src` (hors effets A), `packages/ui` (aucun `.tsx`, aucun token) sur toute la plage RUC ;
- écrire la **ligne de clôture** dans `21` §8 (une ligne, aucun récit) et l'avancement dans
  `lot3bis-plan.md` (RUC ✅ clos le AAAA-MM-JJ, archivé) ;
- si la revue est soldée : attestation `security-reviewed: <date> covers <sha>…` (I-4) ;
- déplacer `ruc-fiche.md` et `ruc/` dans `archives/jalons/`, mettre à jour les références.
**Ne pas faire :** archiver `lot3bis-plan.md` (RUC **n'est pas** le dernier jalon du lot : RUJ, RUK, RUL suivent).
**Arrêt si :** une case du critère n'a pas de preuve ; `pnpm check` ou `pnpm test:e2e` rouge ; un diff interdit (invariant 2) non expliqué.
