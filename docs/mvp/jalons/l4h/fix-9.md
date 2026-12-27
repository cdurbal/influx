# L4H-fix-9 — `test(api): the failure paths of the nightly audit tasks`
Grille `testeur`. Constat L4HT-5 (jalon, annexe § Revue), à valider par le fondateur.
**Tranches :** `apps/api/src/domains/maintenance/audit-head.ts:1-223` · `docs/mvp/jalons/l4h/modele.md#7. I-3`
**Code :** `apps/api/tests/audit-head.test.ts` (neuf) ; `apps/api/tests/case-floors.ts` ; doublures de `AuditHeadStore`, `TransactionalSender`, `PeriodicLogger` (`apps/api/src/domains/maintenance/periodic.ts`), à l'imitation de `apps/api/tests/periodic-scheduler.test.ts`.
**Livrer :** 4 cas au moins :
- statut `gap` (et `broken`) : compté, `audit.chain_check.not_ok`, un envoi `internal.audit_chain_alert` par destinataire (admins et boîte du fondateur, sans doublon de casse) ;
- statut non `ok` sans destinataire : `audit.chain_check.no_recipient`, `alert_sent = 0`, aucun envoi ;
- échec partiel (un `sent`, un `undeliverable`, un rejet) : `audit.email.not_sent` avec les seuls comptes, la tâche réussit ;
- publication sans envoi accepté : `PeriodicTaskError` `audit_head.send_failed` ;
- dans chaque cas, la sérialisation de tous les appels du journal et de l'erreur ne porte ni adresse, ni empreinte, ni objet, ni corps.
**Ne pas toucher :** `audit-head.ts` et la base (aucun changement de comportement).
**Prouver :** `pnpm --filter @influx/api test -- audit-head --reporter=dot` ; plancher du fichier neuf ; `pnpm check:fast`.
**Arrêt si :** une ligne de journal porte une adresse ou l'empreinte (`ETAT: arret invariant`, D60).
