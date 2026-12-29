# L4K-fix-1 — `fix(api): serve campaignRevisedOn on the introduction card (L4K C8)`
Grille `expert-database` (porte) puis `dev-react-node` (lecture). Constat de la ligne 10 : `GET /v1/me/introductions` ne sert jamais `campaignRevisedOn`, la ligne C8 est introuvable et L4K-E1 échoue sur `[data-application-campaign-revised]`.
**Tranches :** `docs/mvp/jalons/l4k/modele.md#3.` · `packages/contracts/src/introductions.ts:225-245` · `apps/api/src/domains/introductions/member-reads.ts` · `supabase/migrations/0452_campaigns_correction_after_publication.sql:255-300`
**Livrer :**
- une porte SQL `SECURITY DEFINER` en lecture (migration neuve `0454`, en-tête modèle 0453, I-4 signalé) qui rend, pour une candidature de l'appelant, la date de la dernière ligne `campaign_revised` de `matching.introduction_emails` ; aucun droit direct de table pour un rôle membre ; propre au compte appelant, jamais d'autre colonne ;
- `member-reads.ts` sert `campaignRevisedOn` (date seule) sur la carte, nul sinon ; ni titre, ni champ, ni montant ;
- `expected-rights.ts` à jour ; tests ajoutés à `l4k-awaiting-routes.test.ts` ou fichier neuf `l4k-revised-on.test.ts` (plancher posé) : date servie au candidat non clos, nulle sans révision, jamais servie à une autre partie.
**Ne pas toucher :** la spec e2e `l4k-journey.spec.ts` (ligne 10) ; le retrait de L4B.
**Prouver :** `pnpm check:fast` (hors fichiers locaux non versionnés) ; `pnpm --filter @influx/api test:db -- <fichiers du domaine> --reporter=dot`, suite base complète (migration, droits).
**Arrêt si :** la date ou un champ interne de la campagne devenait lisible hors du candidat concerné.
