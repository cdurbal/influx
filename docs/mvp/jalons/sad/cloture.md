# SAD — clôture
Grille `testeur` (rôle de clôture). Annexe : `sad/annexe.md`.

1. Cocher chaque case de `sad/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e`.
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le commit de clôture, `security-reviewed: <date> covers <sha 0456> <sha 0457> <sha 0458> <sha fix(db)…>` ; sinon, reliquat écrit en `21` §8.
4. `SA1-RGPD` : déplacée de `21` §8 si `expert-conformite-rgpd` l'a soldée, sinon sa ligne mise à jour.
5. `node .claude/scripts/jalon.mjs usage sad --write` (`sad/conso.md`, commité avec la clôture).
6. `docs/mvp/21-plan-de-developpement.md` §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAD ✅ clos », suite `/jalon-prepare sae` (remise `SA-2` à la clôture de `SAE`).
7. Déplacer `sad-fiche.md` et `sad/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
8. Commit `docs(mvp): SAD closed, archived` ; `git push origin main` ; `gh run watch <id> --exit-status` en arrière-plan.
