# L4J — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4j-fiche.md`, `l4j/annexe.md`, `l4j/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance.
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ;
   verdicts notés.
3. Mettre à jour `12` (RG147 à RG166 : « Écrit par `04xx` » ; Q16 close), `03` C(50), C(52), C(53) et T20, `04`
   §5.7.2 (1), (3), (4) et §12.1 point 7, `15` (file « Messages sans commercial »), `18` (T20, `18:1601`) ;
   `lot4-plan.md` : L4J ✅, P12 close ; `21` §8 : L4HS-9 soldée.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de
   `ux.md` ; recette des trois parcours sur `staging` par le fondateur ; Q18 (juriste) rappelée.
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha de 02 à 05 et de tout `fix` touchant une migration, une politique, un `GRANT` ou `audit.*`.
6. `node .claude/scripts/jalon.mjs usage l4j --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4j-fiche.md` et `l4j/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
