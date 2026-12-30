# SAE — clôture
Grille `testeur` (rôle de clôture). Annexe : `sae/annexe.md`.

1. Cocher chaque case de `sae/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ; budget : `node packages/test-kit/scripts/sum-e2e-durations.ts` sur `SAE-E1` à `SAE-E3`.
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le commit de clôture, `security-reviewed: <date> covers <sha>…` (SHA listés par `expert-cybersecurite`) ; sinon, reliquat écrit en `21` §8.
4. `21` §8 : `SADS-5`, `SADT-3` et `SADT-2` retirés de la ligne SAD s'ils sont soldés ; une ligne « SAE-D34 » (porte juriste : clés de `sae/textes.md` § Porte juriste) ; constats « avant production » et « plus tard » de la revue et de `ux.md`.
5. Remise `SA-2` : `docs/ai/livraison-sa-2.md`, sur `.agents/templates/livraison-gemini.md` et comme `docs/ai/livraison-sa-1.md` (SAD et SAE) ; rappeler au fondateur la capture vidéo de vérification Google (`D127`).
6. `node .claude/scripts/jalon.mjs usage sae --write` (`sae/conso.md`, commité avec la clôture).
7. `docs/mvp/21-plan-de-developpement.md` §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAE ✅ clos », remise `SA-2`, suite `/jalon-prepare saf`.
8. Déplacer `sae-fiche.md` et `sae/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
9. Commit `docs(mvp): SAE closed, archived` ; `git push origin main` ; `gh run watch <id> --exit-status` en arrière-plan.
