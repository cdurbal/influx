# RUC-C — clôture
Grille `testeur`. Skill : `test-strategy`. Modèle sonnet · medium.
**Lire :** fiche ; annexe § Critère de fin, § Revue ; `run.md` (toutes les lignes `fait`/`ignoré`) ;
`21` §8 ; `lot3bis-plan.md` (avancement).
**Faire :**
- cocher **chaque case** du critère de fin de l'annexe, avec sa preuve (SHA, nom de test, run CI) ;
- **budget e2e (RUCT-4)**, chiffre et méthode dans `run.md` § Mesures de clôture : brut = somme des durées par cas
  (rapports des éclats CI), run 46147055932 (`0bd2493e`) contre celui du dernier push ; cas neufs, allongés ou renommés,
  `fix-5` à `fix-7` compris ; l'estimation normalisée à côté (méthode de R, annexe § Revue). Brut > 20 s : accord écrit du
  fondateur dans `run.md`, reporté dans D91 (modèle D89), sinon arrêt. Plafonds : éclats ≤ 7 min 30, job ≤ 8 min ;
- `pnpm check` puis `pnpm test:e2e` verts en local (noter les fichiers d'une autre session éventuels) ;
  CI du dernier push verte (`gh run watch`) ;
- vérifier le **diff vide** sur `apps/api`, `supabase`, `packages/contracts`, `packages/domain`,
  `apps/web/src` (hors effets A), `packages/ui` (aucun `.tsx`, aucun token) sur toute la plage RUC ;
- **I-4 (RUCS-1)** : `node packages/test-kit/scripts/check-security-review.ts 0bd2493e HEAD` ne liste que `87a52036` ;
  le commit de clôture porte, mot pour mot, `security-reviewed: 2026-11-29` et
  `security-reviewed: 2026-11-29 covers 87a52036198e646ceb772b36d24210e58abe1160` (modèle `f6ee8d5c`) ;
- **reports** au reliquat de `21` §8 (lignes du modèle RUB, source `archives/jalons/ruc/annexe.md` § Revue) : avant
  production U-P1 à U-P4, RUCT-5 à RUCT-7, RUCS-2, RUCS-3 ; plus tard U-T1 à U-T6, RUCT-8 à RUCT-11, RUCS-4 à RUCS-6 ;
  attendus nommés par jalon : RUJ (U-P1, U-P2, U-T5, RUCS-5), RUK (U-T2, RUCS-5), Lot 4 (RUCS-4) ;
- `decisions.md` : la ligne D91 reçoit sa dernière colonne `§ D91` (écart relevé par A2) ; D91 et D92 « réalisée » datées ;
- `R06b` §7 (l. 135-189) contient chaque écart accordé en cours de jalon, accord mot pour mot depuis `run.md` (notes 02,
  03, 04, 07, 08, A2, fix-6 ; F1 : « oui, écarts accordés, effets acceptés ») ; un manquant y est ajouté ;
- écrire la **ligne de clôture** dans `21` §8 (une ligne, aucun récit) et l'avancement dans
  `lot3bis-plan.md` (RUC ✅ clos le AAAA-MM-JJ, archivé) ;
- déplacer `ruc-fiche.md` et `ruc/` dans `archives/jalons/`, mettre à jour les références.
**Ne pas faire :** archiver `lot3bis-plan.md` (RUC **n'est pas** le dernier jalon du lot : RUJ, RUK, RUL suivent).
**Arrêt si :** une case du critère n'a pas de preuve ; `pnpm check` ou `pnpm test:e2e` rouge ; un diff interdit (invariant 2)
non expliqué ; I-4 liste un autre commit que `87a52036`, ou un `fix-k` a touché `SECURITY_PREFIXES` (revue propre requise) ;
budget brut > 20 s sans accord du fondateur.
