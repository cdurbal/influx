# L4C-fix-1 — `fix(backoffice): every active refusal reason has its label`
Grille `dev-react-node`. Constat : L4CU-1 (annexe § Revue). Fondateur, 2026-12-23 : « je reprends avec tous les fix ».
**Tranches :** `apps/backoffice/src/components/introduction-queue-view.ts:186-195` · `apps/backoffice/src/messages/fr.ts:5770-5787` · `apps/backoffice/tests/introduction-queue-view.test.ts:398-406` · `supabase/migrations/0401_matching_introductions.sql:185-233` · `supabase/migrations/0412_matching_attached_party_reads.sql:38-47`
**Code :** `messages/fr.ts` (`introductionMeasures.reasons`) ; `tests/introduction-queue-view.test.ts` ; plancher
`apps/backoffice/tests/case-floors.ts:40`. `reasonWords` sert aussi le sélecteur du refus (`introduction-decision-view.ts:73-80`).
**Livrer :**
- libellés FR : `suspected_circumvention` « Soupçon de contournement », `application_other` « Autre (candidature) »,
  `not_retained` « Non retenue », `application_not_retained` « Non retenue (candidature) » (ces deux derniers proposés
  par la passe des constats : `EC` à noter) ;
- un cas : pour chacun des 20 codes actifs d'origine `brand_contact_request` ou `creator_application` (`0401`, `0412` ;
  ni `budget_mismatch` ni `application_rate_mismatch`, inactifs, ni `declined_by_party`), `reasonWords(code)` diffère
  du code et n'est pas vide ; deux codes ne partagent aucun libellé ;
- le repli d'un code inconnu (`unknown_code`, :404) reste, pour un code de demain seulement.

**Ne pas toucher :** API, base, textes des membres, autres libellés.
**Prouver :** `pnpm --filter @influx/backoffice test -- tests/introduction-queue-view.test.ts --reporter=dot` ;
plancher 17 → 18 ; `pnpm check:fast` ; e2e : aucun cas (0 s).
**Arrêt si :** une migration postérieure à `0412` insère ou active un code (`Grep "rejection_reasons" supabase/migrations`) :
`ETAT: arret decision <code sans libellé>`.
