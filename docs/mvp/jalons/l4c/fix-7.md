# L4C-fix-7 — `fix(db): 0422 an introduction is reassigned by its owner or an admin alone`
Grilles `expert-database`, `expert-cybersecurite`. **Signalé I-4.** L4CS-1 (veto `production`, annexe § Revue) ;
invariant 8 ; D50, `14` RG39.
**Tranches :** `supabase/migrations/0410_matching_introduction_decisions.sql:463-625` · `supabase/migrations/0421_matching_introduction_queue_reads.sql:745-800` · `apps/api/src/domains/backoffice/introduction-queue-decision-routes.ts:175-240` · `apps/api/db-tests/introduction-queue-decision-route.test.ts:760-810` · `apps/api/db-tests/matching-intro-decisions.test.ts:1395-1440` · `03:499-502` · `14:84-85` · `D50`
**Code :** `supabase/migrations/0422_matching_introduction_reassign_owner_or_admin.sql` ; ces deux tests ;
`apps/api/db-tests/case-floors.ts:63`, `:158` ; `docs/mvp/03-matrice-des-droits-et-rls.md:501`.
**Livrer :**
- d'abord le test rouge : un agent ni responsable ni masqué appelle `reassign` (vers lui, vers un tiers) et
  `reassign-candidates` : 404 unique, rien d'écrit ; en base, 42501 aux deux portes ;
- `0422` recrée à signature égale, depuis leur dernière version, `reassign_introduction` et
  `introduction_reassign_candidates` : appelant `owner_agent_id` ou `admin`, sinon 42501 ; motifs, historique C(22),
  affaire, conversation, journal, propriétaire et `GRANT` inchangés ;
- `introduction-queue-decision-route.test.ts:770-795` inversé (`colleague` : 404), cité au corps ; L4A-T10 (`:1192`,
  le nouveau responsable réattribue) intact ;
- `03` l. 501, colonne `agent` : responsable de l'entrée seul (D50), un autre agent demande.

**Ne pas toucher :** `0401` à `0421` ; API et écran, sauf si le 42501 ne donne pas déjà le 404 unique ; L4CS-2 à 5.
**Prouver :** toute la suite base (`jalon.mjs run -- pnpm --filter @influx/api test:db`), T2, T4 compris ;
`pnpm check:fast` ; planchers relevés ; garde retirée (non commitée) : le cas rougit.
**Après :** relecture `expert-cybersecurite` (opus xhigh) ; sa ligne `security-reviewed: <date> covers <SHA>` rejoint
l'attestation de la clôture et lève le veto L4CS-1.
**Arrêt si :** `03` l. 501 est maintenue (repli `newOwnerId` = appelant interdit hors admin : `decision`) ; un attendu
hors `:770-795` s'affaiblit (`invariant`).
