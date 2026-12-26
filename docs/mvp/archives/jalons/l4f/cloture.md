# L4F — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4f-fiche.md`, `l4f/annexe.md`, `l4f/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance.
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ; verdicts notés.
3. Mettre à jour `12` (RG40, RG53, RG93, RG104, RG136 : « Écrit par `04xx` »), `17` §4.7 et §6.5 (selon F), `20` §7
   (écarts de la maquette retenus), `04` pour toute table ou colonne neuve ; `lot4-plan.md` : L4F ✅, P7 close.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de
   `ux.md` ; texte de `supervision_notice` à faire valider par un juriste et `expert-conformite-rgpd` avant `production`.
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha : annexe § Revue, ligne I-4, plus ceux des `fix` qui touchent une migration.
6. `node .claude/scripts/jalon.mjs usage l4f --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4f-fiche.md` et `l4f/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
