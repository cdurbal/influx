# L4G — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4g-fiche.md`, `l4g/annexe.md`, `l4g/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance (dont la tenue sur `staging` par le fondateur).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ;
   verdicts notés.
3. Mettre à jour `12` (Q7, Q9, RG55 à RG64, RG153 à RG155 : « Écrit par `04xx` »), `03` §5 et §9 (I-11), `04`
   (tables et colonnes neuves), `17b` §3.4 (écarts retenus), `18` §T5 ; `lot4-plan.md` : L4G ✅, P8 et P9 closes.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de
   `ux.md`.
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha de 01 à 04 et des `fix` qui touchent une migration.
6. `node .claude/scripts/jalon.mjs usage l4g --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4g-fiche.md` et `l4g/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
