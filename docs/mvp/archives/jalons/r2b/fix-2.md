# R2B-fix-2 — `docs(mvp): bring the R2B annex and run table up to date and record the measured budget`
Grille `testeur`. Origine : `r2b/annexe.md` § Revue, R2BT-2.
**Lire :** `r2b/annexe.md` l. 14 (budget), § Critère de fin (l. 16-44), § Revue ; `r2b/run.md` l. 9-10 ; `gh run view 46147055932`.
**Livrer :**
- `annexe.md` l. 30 : la puce « Reste à constater par les écrans » réécrite au passé : renvoi au test par les écrans (l. 32-37) et à la réserve (l. 38) ; seule la pièce en file 4 reste non constatée (R2BT-5, avant production).
- `run.md` ligne `F1` : « `05` reste ouverte » remplacé (`05` `fait` sous réserve acceptée), note ≤ 160 car.
- `annexe.md` l. 14 : budget mesuré, « e2e `R2B-T6` +3,0 s (CI `46147055932`), éclats db 164–202 s », budget tenu.
- § Revue, R2BT-2 : « Soldé (`fix-2`) ».
**Ne pas toucher :** code, fiche, `21`, autres constats, ligne `fix-1` et ce qu'elle livre.
**Prouver :** ligne `F1` de `run.md` sans « reste ouverte » ; § Critère de fin sans puce « Reste à constater » au présent ; `git diff --cached --name-only` limité à `r2b/annexe.md` et `r2b/run.md`.
**Arrêt si :** le run `46147055932` ne montre pas +3,0 s ou un éclat db dépasse 7 min 30.
