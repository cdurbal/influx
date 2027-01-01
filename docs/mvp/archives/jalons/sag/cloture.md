# SAG — clôture
Grille `testeur` (rôle de clôture). Annexe : `sag/annexe.md`.

1. Cocher chaque case de `sag/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` (aucun parcours nouveau : non-régression seule).
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le commit de clôture, `security-reviewed: <date> covers <sha>…` (SHA listés par `expert-cybersecurite`, dont `0460`, `0461`, `0462`) ; sinon, reliquat écrit en `21` §8.
4. `21` §8 : une ligne pour les constats « avant production » et « plus tard » ; `SAFS-2` soldé par la ligne 01 (proposer l'amendement de `D117` dans `decisions.md` si la réponse est A ou C, texte du fondateur mot pour mot) ; export sans `anomaly_signals` à confirmer par `expert-conformite-rgpd` (Lot 6) ; nouveaux codes ajoutés à la porte juriste `D34`.
5. `node .claude/scripts/jalon.mjs usage sag --write` (`sag/conso.md`, commité avec la clôture).
6. `docs/mvp/21-plan-de-developpement.md` §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAG ✅ clos », suite `/jalon-prepare sah` ; `CLAUDE.md` §10 : « suite SAH » si la mention y figure.
7. Déplacer `sag-fiche.md` et `sag/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
8. Commit `docs(mvp): SAG closed, archived` ; `git push origin main` ; `gh run watch <id> --exit-status` en arrière-plan.
