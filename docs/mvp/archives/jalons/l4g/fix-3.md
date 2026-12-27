# L4G-fix-3 — `test(api): CA67 for an agent who joins, the archive at exactly 90 days, each CA traced`
Grille `testeur`. Constats L4GT-2 (jalon, revue R) et L4GT-7, à valider par le fondateur.
**Tranches :** `12:908-934` (CA28 à CA34) · `12:1471-1532` (CA60 à CA75) ·
`apps/api/db-tests/l4g-supervision.test.ts:879-1000` · `supabase/migrations/0438_messaging_read_supervision.sql:800-840` ·
`apps/api/db-tests/l4g-thread-gestures.test.ts:963-1060` · `docs/mvp/jalons/l4g/annexe.md:1-30`
**Code :** les deux tests ci-dessus (ou `l4g-agent-read.test.ts`), `apps/api/db-tests/case-floors.ts` (l. 114-120),
`apps/backoffice/tests/case-floors.ts` (l. 12), annexe (section « CA → test » neuve, après § Tests).
**Livrer :**
- CA67, un cas `L4G-T3 CA67 …` : un message dans l'aparté créateur, puis l'agent B ajouté par la porte d'ajout (motif
  de la liste) ; B lit cet aparté par `read_conversation()` en `suivi_de_l_affaire` et reçoit le message antérieur à
  son ajout ; exactement une ligne de journal, à ce canal, participation enregistrée ; le message système qui le nomme
  reste prouvé par le cas l. 963 ;
- archivage, un cas `L4G-T4 RG23 …` : fil fermé à exactement 90 jours archivé, à 90 jours moins une minute en
  attente ; `closed_at` posé dans la transaction de l'appel (même `now()`), sinon `<=` et `<` se confondent ;
  mutation constatée, non commitée : avec `<` (0438 l. 826), le cas échoue ;
- annexe : tableau `| CA | Preuve (identifiant) ou renvoi | Note |`, une ligne par CA de la case du critère de fin
  (CA28 à CA34, CA60, CA67, CA68, CA75). Point de départ : CA28 → L4G-R3, L4G-T2 ; CA29 → L4G-T1 (T5.1) ; CA30,
  CA31 → L4G-T1 (T5.3) ; CA32 → L4G-T1 (T5.4) ; CA33, CA34 → L4G-T4 ; CA60 → L4G-E1 ; CA67 → le cas neuf ; CA68 →
  L4G-T1 (T5.2) ; CA75 → L4G-T2 (`l4g-agent-conversations.test.ts` l. 1038). Identifiants vérifiés par `Grep` ; CA
  sans preuve : « non prouvé », ce qui manque, `note fix-3 suite` ; la clôture cite ce tableau ;
- planchers : `l4g-supervision` et le fichier qui reçoit CA67 relevés au nombre réel ; `reading-log-view` 9 → 11.

**Ne pas toucher :** migrations (0438 comprise), API, écrans ; attendus des cas existants ; § Revue de l'annexe ;
fenêtre de RG61 (L4GT-4, reliquat).
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/l4g-supervision.test.ts db-tests/l4g-thread-gestures.test.ts --reporter=dot`
(plus `db-tests/l4g-agent-read.test.ts` s'il est touché) ; `pnpm --filter @influx/backoffice test -- tests/reading-log-view.test.ts` ;
`pnpm check:fast`.
**Arrêt si :** le cas « exactement 90 jours » passe avec `<` et ne se tient pas sans attente fixe
(`ETAT: arret echec-repete`) ; B ne reçoit pas le message antérieur à son ajout (`ETAT: arret invariant`).
