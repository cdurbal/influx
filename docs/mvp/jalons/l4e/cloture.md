# L4E — clôture
Grille `dev-react-node` (sonnet, medium). Lit `l4e-fiche.md`, `l4e/annexe.md`, `l4e/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve (identifiant de test, commande, run de CI) ; une case
   non tenue va au §8 de `21`, mot pour mot, avec son échéance.
2. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ; verdicts notés.
3. Mettre à jour `13` (RG54, RG63, RG64 : « Écrit par `04xx` »), `10` RG16 (G4 à G6 livrés, G7 non), `17b` §3.2 et §3.3
   (une ligne d'amendement chacun) ; `04` pour toute colonne neuve ; `lot4-plan.md` : L4E ✅ et L3GU-A4 soldé.
4. `21` §8 : une ligne de clôture, sans récit ; constats « avant production » et « plus tard » de la revue et de `ux.md`.
5. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé, jamais de réécriture) ;
   sha : annexe § Revue, ligne I-4, plus ceux de fix-4 et fix-5.
6. `node .claude/scripts/jalon.mjs usage l4e --write` (`conso.md`, commité avec la clôture).
7. Déplacer `l4e-fiche.md` et `l4e/` dans `docs/mvp/archives/jalons/` ; références mises à jour.
8. Push de clôture, selon l'accord permanent de `CLAUDE.local.md` et lui seul ; suivre la CI en arrière-plan ;
   CI rouge : skill `ci-repair`.
