# R2B-fix-1 — `fix(api): restrict --reupload-images to the seed domain and prove the T9.10 restore against the database`
Grille `dev-react-node`. Origine : annexe § Revue, R2BS-1, R2BT-1 (et R2BT-6, -7).
**Lire :** fiche inv. 8, 9 ; annexe § Revue, `EC-R2B-3` ; `seed-staging-fake-profiles.ts` l. 700-720, 740-875, 888-990, 1020-1040, 1095-1105 ; `src/platform/storage.ts` l. 76-91 ; `0242_profiles_portfolio_items.sql` l. 578-601 ; `db-tests/support.ts` l. 31-75 ; `db-tests/case-floors.ts`, `tests/staging-dataset-guards.test.ts` l. 270-300, 623-679.
**Livrer :**
- Sélections (l. 755, 794) et `UPDATE` (l. 821-838, 850-855) bornés en SQL à `signup_utm_source = MARKER and email like '%@cadaero.ovh'` (marqueur posé par `?utm_source=`) ; aucune ligne touchée : transaction annulée.
- État antérieur lu `for update` (l. 818-820).
- `412` et rendu ≠ base (l. 969-974 ; logo l. 1032-1037) : métadonnées écrites seulement si `store.read()` rend l'objet du rendu (même `checksum`, octets pour le logo) ; sinon `skipped` sans `UPDATE`. Unitaire : `R2B-T5`.
- `metadataUpdated` affiché (l. 1099-1101).
- `db-tests/seed-reupload-images.test.ts` (`R2B-T7`, plancher, ligne au § Tests) : `createPostgresReuploadDatabase(migrationRole())` sur les vrais triggers ; visuel `approved` → `approved`, décideur et `decided_at` inchangés, nouveau `checksum`, `outbox_events` inchangé, perte de `internal_comment`, `claimed_*`, `retention_due_at` assertée, commentée ; compte marqué hors domaine ni listé ni modifié.
- Cas l. 623 réductible à l'exception de croissance d'`outbox`.
**Ne pas toucher :** `supabase/**`, `apps/api/src/**`, autres scripts, `package.json` ; `staging` (ni seed ni SQL distant).
**Prouver :** cas hors domaine rouge avant, vert après ; planchers intacts ; `pnpm check:fast` ; `pnpm --filter @influx/api test:db -- db-tests/seed-reupload-images.test.ts --reporter=dot`.
**Arrêt si :** le rétablissement exige une migration ; un plancher baisserait ; `migrationRole()` ne peut écrire `portfolio_items`.
