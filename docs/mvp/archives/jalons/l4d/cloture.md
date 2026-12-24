# L4D-C — `docs(mvp): L4D closed, archived, reliquat recorded`
Grille `testeur`. Aucun code applicatif. **Préalable :** toutes les lignes `fix` à `fait`.
**Faire :**
1. `pnpm check`, puis `pnpm test:e2e` ; mesures dans `run.md` § Mesures de clôture, quatre éclats de la CI compris.
2. Push, suivi du run de CI en arrière-plan (`CLAUDE.md` §7 règle 4) ; « Migrate staging » vert ; migrations appliquées.
3. Script `--accept` de 09 sur `staging` : deux e-mails reçus, sortie collée dans `run.md`. Si l'environnement de
   clôture interdit `staging`, la case reste ouverte avec son motif et la ligne passe `à valider`.
4. Sortie du script à horloge simulée (J+3, J+6, J+7) collée dans `run.md`.
5. Annexe § Critère de fin : chaque case cochée avec sa preuve (run CI, fichier, sortie, captures de `l4d/captures/`).
6. `lot4-plan.md` : L4D ✅, P6 et P14 à jour ; `21` §8 : ligne de clôture ; L2GT-3 (T1.3, T1.6 « après ») et EC-L4B-1
   soldés ou reportés ; L4CT-5 soldé ; constats « avant production » et « plus tard », une ligne par groupe ; écarts
   D78 et D128 de `17` §7.2 et `13` RG69 consignés.
7. `node .claude/scripts/jalon.mjs usage l4d --write` (`conso.md`, commité ici).
8. Attestation I-4, commit à part, vide : `chore(security): attest the end-of-L4D review`, corps
   `security-reviewed: <date> covers <SHA complets>`, si la revue est soldée.
9. `git mv` de la fiche et du dossier vers `archives/jalons/` ; renvois à jour. `lot4-plan.md` reste (L4E à L4K).

**Prouver :** `node packages/test-kit/scripts/check-security-review.ts <commit d'ouverture>^ HEAD` ok ; CI verte.
**Arrêt si :** une case sans preuve ; une identité révélée avant la seconde acceptation ; CI bloquée par la
facturation (main rendue au fondateur).
