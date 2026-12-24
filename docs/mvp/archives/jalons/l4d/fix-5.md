# L4D-fix-5 — `fix(db): refusal e-mail from the recipient's projection; one acceptance door`
Grille `expert-database`. Constats : `L4DS-1` (jalon, veto `production`), `L4DS-2` jointe. Signalé **I-4**.
**Tranches :** `13@RG45` · `13@RG111` · `D45` · `supabase/migrations/0412_matching_attached_party_reads.sql:14-26` · `supabase/migrations/0412_matching_attached_party_reads.sql:312-330` · `supabase/migrations/0420_matching_attached_party_takes_its_place.sql:1100-1170` · `supabase/migrations/0429_matching_introduction_email_context.sql:87-235` · `apps/api/src/domains/introductions/introduction-email.ts:200-221` · `apps/api/src/locales/fr/email.json:669-705` · `apps/api/db-tests/introductions-email-context.test.ts:294-349`
**Cause :** le contexte sert à tout destinataire de `rejection_motivated` l'origine et le motif réels : le rattaché
(0412 b) apprend la demande de l'autre et le jugement du commercial (C(18)). Les membres gardent EXECUTE sur
`record_introduction_acceptance` (0426 l. 36) : sans case ni CGU (RG68, RG70).
**Code :** migration `0430_…` (ou le suivant libre), fenêtre de propriétaire de 0429 ;
`locales/{fr,en}/email.json` ; `packages/test-kit/src/rights/expected-rights.ts:9172-9186` ;
`apps/api/scripts/replay-introduction-cycle.ts:425-440` ; tests.
**Livrer :**
- `introduction_email_context` recréée à signature, propriétaire, droits égaux : pour `rejection_motivated`, origine
  et motif de `introductions_of(destinataire, côté, id)` ; sans ligne, les deux nuls (échec visible) ;
- clés `not_retained`, `application_not_retained`, FR et EN, neutres ;
- EXECUTE de `record_introduction_acceptance` retiré aux deux membres, gardé par le propriétaire ; assertions de fin.

**Ne pas toucher :** le corps des fonctions de 0408, 0412, 0420, 0426 ; les autres rendus ; l'API.
**Prouver :** d'abord rouges, via `reject_introduction` : rattachés créateur (`off_brief`) et marque lisent leur
origine et le motif neutre, l'initiateur le sien ; membre sur `record_introduction_acceptance` : 42501 ; worker : rendu
rattaché sans texte de l'autre liste. Appels directs (`matching-intro-*`, `introductions-privacy`, `t1-anonymisation`,
script) par `accept_introduction` ; un attendu propre à 0408 : appel sous `influx_intro_owner`, session du membre.
Attendus I-4 de `matching-intro-reveal` l. 1703-1718 et `-invitation` l. 1026-1060 mis à jour (demandé ici). Toute la
suite base ; `pnpm check:fast`.
**Arrêt si :** la projection ignore le rattaché hors session ; un attendu d'un autre code change.
