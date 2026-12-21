# L4A-C — `docs(mvp): L4A closed, archived, reliquat recorded`
Grille `testeur`. Aucun code applicatif. **Préalable :** toutes les lignes `fix` à `fait`.
**Faire :**
1. `pnpm check`, puis `pnpm test:e2e` ; mesures dans `run.md` § Mesures de clôture, éclats base de la CI compris.
2. Push, `gh run watch <id> --exit-status` en arrière-plan ; « Migrate staging » vert. Lecture SQL de `staging` : `0401` à
   `0411` appliquées, `billing.commission_rates` et `matching.introductions` vides.
3. `pnpm --filter @influx/api db:staging-introduction-cycle` : sortie collée dans `run.md` ; relire ensuite
   `matching.introductions`, `billing.deals`, `messaging.conversations` et la file : aucune ligne neuve.
4. Annexe § Critère de fin : chaque case cochée avec sa preuve (run CI, fichier, sortie).
5. `lot4-plan.md` : P1 à P4 closes, L4A ✅. `18` §10 Lot 4 : TM2.1 à TM2.3 cochés avec leur preuve. `21` §7 (numéros) et
   §8 : ligne de clôture ; constats « avant production » et « plus tard », une ligne par groupe.
6. Remises de l'annexe inscrites au plan du lot : L4B, L4D.
7. `node .claude/scripts/jalon.mjs usage l4a --write` (`conso.md`, commité ici) : premier jalon depuis l'optimisation du
   2026-12-19, comparé à `docs/claude-code/optimisation-tokens.md`, une phrase dans `run.md`.
8. Attestation I-4, commit à part, vide : `chore(security): attest the end-of-L4A review`, corps
   `security-reviewed: <date> covers <SHA complets>`, si la revue est soldée.
9. `git mv` de la fiche et du dossier vers `archives/jalons/` ; renvois à jour. `lot4-plan.md` reste (premier jalon).

**Prouver :** `node packages/test-kit/scripts/check-security-review.ts <commit d'ouverture>^ HEAD` ok ; CI verte.
**Arrêt si :** une case sans preuve ; une ligne reste sur `staging` après le script ; CI bloquée par la facturation (main
rendue au fondateur).
