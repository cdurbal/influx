# L4I — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4i-fiche.md`, `l4i/annexe.md`, `l4i/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance.
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ;
   verdicts notés.
3. Mettre à jour `12` (RG65 à RG78 : « Écrit par `04xx` » ; Q5 close), `03` E1-11 et C(51), `04` (§5.7 documents,
   §5.7.2 (2) : 10 Mo ou 8 Mio, `document_downloads` sans URL), `15` (file 11, alerte), `17b` I12, `18` T9 et T20 ;
   `lot4-plan.md` : L4I ✅, P11 close.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de
   `ux.md` ; action du fondateur restante (compartiment R2 de `production`, si A en crée un).
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha de 01, 02 et de tout `fix` touchant une migration, une politique, un `GRANT` ou `audit.*`.
6. `node .claude/scripts/jalon.mjs usage l4i --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4i-fiche.md` et `l4i/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
**Action FONDATEUR (avant l'étape 8)**, si A crée un compartiment : présent sur `staging`, sinon le dépôt échoue après
le push. Sans confirmation du fondateur : `ETAT: arret fondateur` avant le push.

8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
