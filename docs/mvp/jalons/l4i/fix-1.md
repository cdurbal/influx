# L4I-fix-1 — `fix(db): the hourly purge removes abandoned and failed document uploads`
Grille `expert-database`. Constat : `L4IT-1` = `L4IS-1` (annexe § Revue). Skill : `supabase-schema`. **I-4**.
**Tranches :** `supabase/migrations/0340_campaigns_photos.sql:362-384` · `supabase/migrations/0340_campaigns_photos.sql:913-1190` · `supabase/migrations/0444_messaging_message_documents.sql:195-320` · `supabase/migrations/0444_messaging_message_documents.sql:985-1012` · `apps/api/src/domains/maintenance/storage-purge.ts` · `apps/api/db-tests/tm1-storage-purge.test.ts:417-470`
**Code :** migration neuve (prochaine libre, 0446 à ce jour) ; `schema/messaging.ts` si une colonne s'ajoute ;
commentaires de `storage-purge.ts` et `repository.ts:195-240` ; `db-tests/tm1-storage-purge.test.ts`,
`t2-rls-matrix.test.ts` si un droit bouge, `db-tests/case-floors.ts`.
**Livrer :**
- les deux portes de E-4 recréées par leur propriétaire, mêmes signatures, quatre sources inchangées ; cinquième :
  `messaging.document_uploads`, compartiment `message-documents`, `object_key` de la ligne ;
- `uploading` depuis 15 min → `purging`, `label_comment` et `original_filename` effacés ; tentatives comptées
  (colonnes comme 0340 l. 123-125) ; objet supprimé → `purged`, ligne gardée ; `retention.purged`, catégorie
  `message_document_uploads` ;
- `influx_maintenance_definer` : colonnes et politiques au plus juste (0340 l. 362-384) ; ROLLBACK écrit.
**Ne pas toucher :** `stored` et `messaging.documents` (conservation, Lot 6) ; portes de 0444, 0445 ; EC-L4I-01-3.
**Prouver :** +3 cas dans `tm1-storage-purge.test.ts` (`uploading` de 16 min : objet absent de la doublure, textes
nuls, place du plafond rendue ; `purging` de `fail_document_upload` purgé ; `uploading` frais et `stored` intacts,
objets gardés), plancher 7 → 10, attendus existants inchangés ; toute la suite base ; `pnpm check:fast`. Commit I-4.
**Arrêt si :** la purge exige un droit d'un rôle d'exécution sur `document_uploads`, ou change un résultat des quatre
sources existantes.
