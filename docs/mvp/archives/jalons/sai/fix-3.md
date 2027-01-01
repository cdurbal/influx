# SAI fix-3 — `fix(db): bound the agent resync per calling account` (SAIS-1, SAIS-2)
Grille `expert-database`. Constats : annexe § Revue, `SAIS-1`, `SAIS-2`.
**Tranches :** `docs/mvp/jalons/sai/annexe.md#Revue` · `docs/mvp/jalons/sai/modele.md:68-85` · `supabase/migrations/0466_social_backoffice_doors.sql:584-702` · `supabase/migrations/0142_backoffice_session_bound_r_and_admin_grants.sql:220-230` · `apps/api/db-tests/social-backoffice-doors.test.ts:326-446`
**Code :** `0466` (l. 466-480, 804-825, droits l. 880-900, assertions l. 1400-1410), `expected-rights.ts` ; `backoffice-social.test.ts` (modèle `SAI-T4.5` l. 406), `db-tests/case-floors.ts` ; `modele.md` §4, §5.
**Livrer :**
- `request_agent_sync`, après les refus existants : compte les `social.agent_sync_requested` de l'appelant (`actor_account_id`) sur fenêtre glissante ; au seuil, `rate_limited` et `retry_after_seconds`, rien écrit. Seuil et fenêtre en donnée lue par la porte : 10 par minute et par agent (`modele.md` §5).
- Registre lu par la voie la plus étroite (appelant et code seuls) ; droit ajouté : `expected-rights.ts` et assertions de `0466`.
- `read_account_social` et `read_accounts_scores` en `volatile` (`SAIS-2`).
- `0466` amendée (non poussée), aucune nouvelle migration ; base locale remise à zéro (`CLAUDE.local.md`). Commit I-4, couvert en clôture.
- Cas `SAI-T1-13` (deux agents : l'un au seuil refusé sans job ni ligne, l'autre servi), `SAI-T4.20` (429 et `Retry-After`) ; planchers 13 et 20.
- `modele.md` §4, §5 : « 10/min par agent, en base (`SAIS-1`) » ; l'écart dans le corps du commit.
**Ne pas toucher :** `member-rate.ts`, délai de 6 h, réserve de quota, route, écrans.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/social-backoffice-doors.test.ts --reporter=dot`, puis `db-tests/backoffice-social.test.ts` ; toute la suite base ; `pnpm check:fast`.
**Arrêt si :** la borne exige un `SELECT` large du registre ou un `BYPASSRLS` : `ETAT: arret decision`.
