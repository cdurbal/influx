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
   Y ajouter aussi : `MESSAGE_WARNING_KEY` de `production`, valeur propre, à poser à l'ouverture de `production`.
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   la liste reprend mot pour mot les 16 sha de L4HS-1 : `c4b258ec 947b3ec1 28287d19 c29e559d c30eeb5c 0c25d6fb 56e44bcb f7ccfdf5 5ad53957 985a998b 08e7727e db5d38d3 0146ab2b a79e4742 00d38782 45c683b5` ; un sha de fix-7 à fix-10 s'y ajoute seulement s'il touche une migration, une politique, un `GRANT` ou `audit.*`.
6. `node .claude/scripts/jalon.mjs usage l4h --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4h-fiche.md` et `l4h/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
**Action FONDATEUR (avant l'étape 8)** : `MESSAGE_WARNING_KEY` est obligatoire ; absente de `staging`, l'api ne démarre
pas après le push de clôture. `openssl rand -base64 32`, valeur distincte des autres secrets, posée sur le seul service
api de `staging`, jamais recopiée. Aucun agent ne la pose. Sans confirmation du fondateur que la clé est posée :
`ETAT: arret fondateur` avant le push.

8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
