# L4K — clôture (et clôture du Lot 4)
Grille `dev-react-node` (sonnet, medium). Lit `l4k-fiche.md`, `l4k/annexe.md`, `l4k/run.md`.

1. Cocher chaque case de l'annexe § Critère de fin avec sa preuve ; une case non tenue va au §8 de `21`, mot pour mot.
2. `18:1587-1605` (Lot 4) : chaque case cochée avec sa preuve (jalon, test, run de CI), lue dans les annexes archivées
   de L4A à L4K ; sinon reportée au §8 avec son échéance.
3. `node .claude/scripts/jalon.mjs run -- pnpm check`, puis `node .claude/scripts/jalon.mjs run -- pnpm test:e2e` ;
   consigner la durée de chacun des quatre éclats e2e et sa marge sous 7 min 30 (L4KT-4).
4. Mettre à jour `09` (RG7, CA6, CA7, RG94 : « Écrit par `04xx` » ; Q12 close), `17` (M1, C1, §6.5), `17b` §1.7,
   `10` RG54, D58 (`decisions.md`, `decisions-detail.md`) ; `lot4-plan.md` : L4K ✅, P13 close ; EC-L4B-2, RUCS-4 soldés.
5. `21` §8 : ligne de clôture de L4K et du Lot 4, sans récit ; constats « avant production » et « plus tard » de la
   revue et de `ux.md` ; recette du fondateur sur `staging` en réserve si elle manque.
6. Attestation `security-reviewed: <date> covers <sha>…` si la revue est soldée (commit séparé) : sha de 01, de 06 et
   07 s'ils touchent une migration, un `GRANT` ou la session, et de tout `fix` concerné.
7. `node .claude/scripts/jalon.mjs usage l4k --write` (`conso.md`, commité avec la clôture).
8. Dernier jalon du lot : `l4k-fiche.md`, `l4k/` et `lot4-plan.md` dans `docs/mvp/archives/jalons/` ; lignes closes et
   soldées du Lot 4 au §8 de `21` déplacées mot pour mot dans l'archive du lot ; références mises à jour ; `CLAUDE.md`
   §10 : Lot 4 clos, suivant Lot 5.
9. Push de clôture selon l'accord permanent de `CLAUDE.local.md` et lui seul ; CI suivie en arrière-plan ; rouge :
   skill `ci-repair`.
