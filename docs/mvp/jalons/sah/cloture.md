# SAH — clôture
Grille `testeur` (rôle de clôture). Annexe : `sah/annexe.md`.

1. Cocher chaque case de `sah/annexe.md` § Critère de fin avec sa preuve (SHA, numéro de run, noms de cas).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ; budget : `node packages/test-kit/scripts/sum-e2e-durations.ts` sur `SAH-E1` à `SAH-E3`.
3. Revue soldée (0 « bloquant », 0 « jalon » ouvert) : attestation dans le commit de clôture, `security-reviewed: <date> covers <sha>…` (SHA listés par `expert-cybersecurite`) ; sinon, reliquat écrit en `21` §8.
4. `21` §8 : ligne `SAF-D34` complétée des clés de `sah/textes.md` § Porte juriste ; `SAEU-5` retiré de la ligne SAF s'il est soldé ; `EC-SAH-1` (Couche I côté marque, aucun écran révélé) ; constats « avant production » et « plus tard » de la revue et de `ux.md`.
5. Remise `SA-3` : `docs/ai/livraison-sa-3.md`, sur `.agents/templates/livraison-gemini.md` et comme `docs/ai/livraison-sa-2.md` (SAF, SAG et SAH).
6. `node .claude/scripts/jalon.mjs usage sah --write` (`sah/conso.md`, commité avec la clôture).
7. Plan de développement (`21`) §8 : une ligne de clôture, sans récit ; `lot6.1-social-apis-plan.md` : avancement « SAH ✅ clos », remise `SA-3`, suite `/jalon-prepare sai` ; `CLAUDE.md` §10 : « suite SAI ».
8. Déplacer `sah-fiche.md` et `sah/` dans `docs/mvp/archives/jalons/`, mettre à jour les références.
9. Commit `docs(mvp): SAH closed, archived` ; `git push origin main` ; `gh run watch <id> --exit-status` en arrière-plan.
