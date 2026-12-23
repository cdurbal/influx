# L4C-C — `docs(mvp): L4C closed, archived, reliquat recorded`
Grille `testeur`. Aucun code applicatif. **Préalable :** toutes les lignes `fix` à `fait`.
**Faire :**
1. `pnpm check`, puis `pnpm test:e2e` ; mesures dans `run.md` § Mesures de clôture, éclats de la CI compris.
2. Push, suivi du run de CI en arrière-plan (`CLAUDE.md` §7 règle 4) ; « Migrate staging » vert ; `0421` appliquée.
3. Script `--decide` de 07 sur `staging` : sortie collée dans `run.md` ; deux agents, une seule décision, refus lu par
   son auteur, rien chez l'autre partie. Si l'environnement de clôture interdit `staging`, la case reste ouverte avec
   son motif et la ligne passe `à valider`.
4. Annexe § Critère de fin : chaque case cochée avec sa preuve (run CI, fichier, sortie, captures de `l4c/captures/`).
5. `lot4-plan.md` : L4C ✅ ; `21` §8 : ligne de clôture ; constats « avant production » et « plus tard », une ligne par
   groupe ; écarts D78 de `13` RG32, RG33 et `17b` §3.1 consignés ; A4 à A10 inscrits au jalon qui les reçoit.
6. `node .claude/scripts/jalon.mjs usage l4c --write` (`conso.md`, commité ici).
7. Attestation I-4, commit à part, vide : `chore(security): attest the end-of-L4C review`, corps
   `security-reviewed: <date> covers <SHA complets>`, si la revue est soldée.
8. `git mv` de la fiche et du dossier vers `archives/jalons/` ; renvois à jour. `lot4-plan.md` reste (L4D à L4K).

**Prouver :** `node packages/test-kit/scripts/check-security-review.ts <commit d'ouverture>^ HEAD` ok ; CI verte.
**Arrêt si :** une case sans preuve ; un second agent a pu décider ; CI bloquée par la facturation (main rendue au
fondateur).
