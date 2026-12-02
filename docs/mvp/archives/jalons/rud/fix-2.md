# RUD-fix-2 — `docs(mvp): RUD test identifiers mapped, three deviations recorded (RUDT-3, RUDS-1)`
Grille `dev-react-node`. Origine : annexe § Revue, RUDT-3 et RUDS-1 (jalon). Documentation seule.
**Lire :** annexe § Tests, § Critère de fin, § Écarts, § Revue ; `run.md` (fix-1) ; `modele-secu.md` l. 136-142 (forme d'un EC) ;
identifiants : `Grep "RUD-T[0-9]{2}" apps packages -n` (titres `describe` et `it`) ; EC-RUD-07-4 : `apps/api/src/domains/backoffice/
creator-views/creator-views.ts` l. 43-49, `apps/api/db-tests/t14-backoffice-accounts-route.test.ts` l. 1204-1215 ; EC-RUD-07-6 et
08-5 : `git show 47a5bd20` et `git show 957d4d82`, listes blanches des tests (`apps/api/tests/tm11-identifying-fields.test.ts`,
`apps/api/db-tests/t1-anonymisation.test.ts`, `creator-search-door.test.ts`, `packages/test-kit/src/rights/expected-rights.ts`),
`0337` l. 50-60, `0338` l. 52-65.
**Livrer (`annexe.md` seul) :**
- § Tests, sous la table : « Identifiant → fichier et cas », une ligne par RUD-T01 à T14 : fichier(s) et titre exact du
  `describe` ou de l'`it`, avec l'étiquette que porte le test (ex. T13 → `RUD-T08.x` de `rud-joined-selection-route.test.ts`) ;
  les cas de fix-1 compris ; un identifiant sans cas : « aucun cas », jamais un cas voisin ;
- § Critère de fin : « Journal » et « Anonymat » renvoient à cette table ; exigence inchangée ;
- § Écarts : EC-RUD-07-4, EC-RUD-07-6, EC-RUD-08-5, une ligne chacun : objet (fichier:ligne), décision « accordé,
  `expert-cybersecurite`, 2026-12-02 (RUDS-1) ».
**Ne pas toucher :** code, tests (aucun titre renommé), migrations, modèles A, S, M ; `rud-joined-selection-route.test.ts`.
**Prouver :** chaque ligne de la table retrouvée par `Grep` de son titre ; `git diff --cached --name-only` : `annexe.md` (et
`INDEX.md` régénéré par le hook) ; aucun `pnpm` requis.
**Arrêt si :** l'objet de l'un des trois écarts ne s'établit pas depuis le dépôt sans hypothèse (`ETAT: arret decision`, la
question posée) ; fix-1 n'est pas `fait`.
