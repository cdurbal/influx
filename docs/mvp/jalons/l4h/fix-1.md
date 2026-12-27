# L4H-fix-1 — `fix(db): event alerts name the thread they concern`
Grille `expert-database`. Constats : L4HU-B1, L4HU-J1 (annexe § Revue). Skill : `supabase-schema`.
**Tranches :** `docs/mvp/jalons/l4h/ux.md:13-33` · `supabase/migrations/0439_messaging_contact_detections_and_event_alerts.sql:1197-1235` · `supabase/migrations/0440_messaging_reports_and_party_blocks.sql:1383-1435` · `supabase/migrations/0440_messaging_reports_and_party_blocks.sql:731-780` · `apps/api/src/domains/backoffice/safety/repository.ts:325-362` · `packages/contracts/src/backoffice-safety.ts:240-262`
**Code :** migration neuve (prochaine libre) ; `safety/repository.ts`, `backoffice-safety.ts` ; `db-tests/l4h-backoffice-routes.test.ts`, `l4h-contact-detections.test.ts`, `l4h-reports-blocks.test.ts` ; `expected-rights.ts` si un droit bouge ; `case-floors.ts`.
**Livrer :**
- `backoffice.list_event_alerts()` rend aussi `conversation_id`, `introduction_reference`, `message_channel` : AL9, le fil et l'espace du message ; AL11, le fil du signalement ; AL75, l'introduction de la paire que la session voit (agent : dont il est responsable ; admin : la plus récente), `common` ; AL36 et autres : nuls ;
- pour chaque session, les mêmes lignes qu'avant (`event_alert_visible` inchangée) ; identifiants seuls : ni contenu, ni compte, ni auteur (C(27), RG70) ;
- `DROP` puis `CREATE`, même propriétaire, `search_path` vide, `EXECUTE` à `influx_agent` et `influx_admin` seuls ; ROLLBACK écrit ;
- `EventAlertRow` : `conversationId`, `introductionReference`, `messageChannel`, nullables.
**Ne pas toucher :** `party_blocks` (0317, sans introduction : aucune colonne), `event_alert_visible`, écrans (fix-2).
**Prouver :** +3 cas au moins (AL9 d'un aparté, AL75 du responsable, AL36 nul ; lignes inchangées pour un agent non destinataire), plancher relevé ; `pnpm --filter @influx/api test:db -- l4h-backoffice-routes l4h-contact-detections l4h-reports-blocks --reporter=dot` ; toute la suite base ; `pnpm check:fast`. Commit I-4.
**Arrêt si :** désigner le fil d'une AL75 exige une colonne ou un droit de lecture nouveaux.
