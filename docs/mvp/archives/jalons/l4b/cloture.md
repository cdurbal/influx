# L4B-C — `docs(mvp): L4B closed, archived, reliquat recorded`
Grille `testeur`. Aucun code applicatif. **Préalable :** toutes les lignes `fix` à `fait`.
**Faire :**
1. `pnpm check`, puis `pnpm test:e2e` ; mesures dans `run.md` § Mesures de clôture, éclats de la CI compris.
2. Push, `gh run watch <id> --exit-status` en arrière-plan ; « Migrate staging » vert ; `0418`, `0419` appliquées.
3. Script de dépôt de 09 sur `staging` : sortie collée dans `run.md` ; une demande et une candidature en
   `pending_review`, lues par leur auteur, absentes de la projection de l'autre partie ; aucune conversation, affaire,
   e-mail ni ligne `introduction.%` dans la file.
4. Annexe § Critère de fin : chaque case cochée avec sa preuve (run CI, fichier, sortie, captures).
5. `lot4-plan.md` : P5 et P14 (part L4B) closes, L4B ✅ ; `13` Q9 close ; `21` §8 : ligne de clôture ; constats
   « avant production » et « plus tard », une ligne par groupe ; EC-L4B-1 et EC-L4B-2 inscrits au jalon qui les reçoit.
6. `node .claude/scripts/jalon.mjs usage l4b --write` (`conso.md`, commité ici).
7. Attestation I-4, commit à part, vide : `chore(security): attest the end-of-L4B review`, corps
   `security-reviewed: <date> covers <SHA complets>`, si la revue est soldée.
8. `git mv` de la fiche et du dossier vers `archives/jalons/` ; renvois à jour. `lot4-plan.md` reste.

**Prouver :** `node packages/test-kit/scripts/check-security-review.ts <commit d'ouverture>^ HEAD` ok ; CI verte.
**Arrêt si :** une case sans preuve ; la projection de l'autre partie montre le dépôt ; CI bloquée par la facturation
(main rendue au fondateur).
