# SAI — clôture
Grille `testeur` (rôle de clôture). Annexe : `sai/annexe.md`.

1. Cocher chaque case de `sai/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` (aucun parcours ajouté : non-régression seule).
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le corps du commit de clôture, chacune en début de ligne : `security-reviewed: <date>` puis `security-reviewed: <date> covers <sha>…` (liste donnée par la revue, I-4 distingués) ; sinon, reliquat écrit en `21` §8.
4. Spécifications : `15` §F RG68, lignes `AL66`–`AL72` (nature, seuil, destinataire, action, source `0466`) ; `17b` §3.6 et §3.15, amendement d'une phrase chacun ; `21` §8 : `SA1-JOURNAL` et `SAGS-5` retirés s'ils sont soldés, `SAE-D34` complété des clés de `sai/ecrans.md` § Porte juriste, constats « avant production » et « plus tard » de la revue et de `ux.md`.
5. `node .claude/scripts/jalon.mjs usage sai --write` (`sai/conso.md`, commité avec la clôture).
6. `21` §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAI ✅ clos », suite `/jalon-prepare saj` (remise `SA-4` en SAJ) ; `CLAUDE.md` §10 : « suite SAJ ».
7. Déplacer `sai-fiche.md` et `sai/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
8. Commit `docs(mvp): SAI closed, archived` ; avant le push de clôture (accord permanent de `CLAUDE.local.md`) : `node packages/test-kit/scripts/check-security-review.ts origin/main HEAD 979af2196a7501250b91df3ff7760869697dceb2` (aucune ligne « Malformed », aucun commit I-4 signalé) ; puis le push de clôture et `gh run watch <id> --exit-status` en arrière-plan.
