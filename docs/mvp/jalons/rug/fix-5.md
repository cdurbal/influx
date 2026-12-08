# RUG-fix-5 — `feat(api): the brand withdraws a draft, refused or submitted campaign`
Grille `dev-react-node`. Skill : `supabase-schema`.
**Décision du fondateur (2026-12-08) :** « Suppression = retrait journalisé » (annexe § Recette du fondateur (F1), mot
pour mot) ; lecture (a). Lève les invariants 2 et 5 de la fiche pour cette ligne.
**Lire :** annexe § Recette du fondateur (F1) ; `decisions-detail.md` l. 1138-1157 (D98, gabarit) ; `09` l. 150-183,
435-438, 1451, 1472 ; `04` §5.4 (l. 1704) ; `03` §3.3 (l. 318) ; `0303` l. 563-593 ; `0307` l. 159-166 ; `0309`
l. 1-80, 573-631 ; `0310` l. 96-132 ; code : `campaigns/routes.ts` l. 202-224, `campaign.ts` l. 114, 658 ; contrat
`campaign.ts` l. 488-536 ; db-tests `campaigns-lifecycle.test.ts`, `campaign-review-route.test.ts`.
**Livrer :**
- d'abord : `D99` dans `decisions.md` (titre « D1 à D99 ») et `decisions-detail.md` (gabarit de D98) : retours F1,
  décisions mot pour mot, réponses 1 à 3 de l'annexe, lecture (a) à (e) (stockage des photos : « compartiment `portfolio`
  réutilisé », clé `campaign/<photo>.webp`, aucune action sur R2) ; `09` RG3 (note : le retrait n'est pas un état), RG45, Q4, l. 1451 amendées ;
  une note datée dans `04` §5.4 et `03` §3.3 ; CLAUDE.md intact ;
- migration relue : `withdrawn_at`, `withdrawn_by_account_id` ; porte `withdraw_own_campaign` au modèle de
  `close_own_campaign` : brouillon, refusée, `pending_review`, `first_published_at` nul, sinon 55000
  `campaign_not_withdrawable` ; code `campaign.withdrawn` (exporté) ; entrée ouverte de file 7 `withdrawn`, verrou
  levé ; politiques : retirée hors de toute lecture membre et agent ; export et effacement la gardent ;
- `POST /v1/me/campaigns/:id/withdraw` (schéma de réponse, `no-store`, T14) ; après retrait, 404 partout ;
- db-tests : trois états admis ; publiée, en pause, close, déjà publiée refusées ; registre (auteur, date) ; entrée
  retirée ; décision d'un commercial ensuite refusée ; autre marque 404 ; export ; planchers relevés.
**Ne pas toucher :** `apps/web`, backoffice ; RG3 (six états) ; clés gelées.
**Prouver :** `pnpm check:fast` ; toute la suite base `pnpm --filter @influx/api test:db -- --reporter=dot`. I-4 dû
(porte, politiques, code d'audit).
**Arrêt si :** un septième état s'impose ; une retirée reste lisible d'un créateur ou en file 7 ; CLAUDE.md doit changer.
