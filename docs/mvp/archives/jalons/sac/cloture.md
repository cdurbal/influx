# SAC — clôture
Grille `testeur` (rôle de clôture). Annexe : `sac/annexe.md`.

1. Cocher chaque case de `sac/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` (Option A : si la base locale est requise, prendre le verdict du run CI vert à la place et l'écrire).
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le commit de clôture, `security-reviewed: <date> covers <sha SAC-06> <sha fix(db)…>`.
4. Fiche de remise `SA-1` : `docs/ai/livraison-sa-1.md` sur le gabarit `.agents/templates/livraison-gemini.md`, consolidant `SAA`, `SAB` (relevés de `archives/jalons/{saa,sab}/annexe.md`) et `SAC` (migrations `0413`–`0417`, `0421`, `0422`, SHA I-4, deltas de planchers, fichiers partagés, décisions `D114`–`D127`).
5. `node .claude/scripts/jalon.mjs usage sac --write` (`sac/conso.md`, commité avec la clôture).
6. `docs/mvp/21-plan-de-developpement.md` §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAC ✅ clos », suite `/jalon-prepare sad`, rappel au fondateur : projet Google Cloud *Testing* de `staging`.
7. Déplacer `sac-fiche.md` et `sac/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
8. Commit `docs(mvp): SAC closed, archived, SA-1 hand-off` ; push ; `gh run watch <id> --exit-status` en arrière-plan.
