# L4H — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4h-fiche.md`, `l4h/annexe.md`, `l4h/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance (dont l'e-mail de tête reçu sur `staging`).
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ;
   verdicts notés.
3. Mettre à jour `12` (RG40 à RG50, RG79 à RG89, RG140, Q11 : « Écrit par `04xx` »), `10` Q11, `03` §9 (I-3), C(26),
   C(27), C(41), `04` (tables et colonnes neuves, `block_reasons`), `15` (AL9, AL11, file 10), `18` §6.5 (rappel
   mesuré, daté) et TM7 ; `lot4-plan.md` : L4H ✅, P10 close ou hypothèse codée.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de
   `ux.md`.
   Y reporter, mot pour mot, la puce `L4HU-J3` de l'annexe § Écarts (blocage posé et levé par un agent depuis le fil),
   échéance « Lot 5 ».
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha de 02 à 04 et des `fix` qui touchent une migration.
6. `node .claude/scripts/jalon.mjs usage l4h --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4h-fiche.md` et `l4h/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
