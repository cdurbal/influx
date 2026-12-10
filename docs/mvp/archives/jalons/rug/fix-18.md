# RUG-fix-18 — `feat(db,api,bo): a campaign is published only once its decider has opened each photo`
Grille `expert-database`, puis `dev-react-node`. Skills : `supabase-schema`, `backoffice-ops`.
**À valider (annexe § Revue, question RUGS-2) :** option A, ici ; B réécrit ce prompt ; report : `ignoré`. Lève les
invariants 2 et 5 pour cette ligne.
**Constat :** RUGS-2 : lecture au geste (fix-10), aucune porte : une photo jamais vue (numéro, QR code, montant) peut être
publiée ; l'examen humain est le seul contrôle (D99 (4) (b), D46, D78).
**Lire :** § D99 ; `0313` l. 371-545 ; `0341` l. 350-420 ; `0307` l. 180-205 ; `0136` l. 183-260 (`audit.append`) ;
`contracts/src/campaign-review.ts` l. 730-760 ; `backoffice/campaign-queue/acts/repository.ts` ; backoffice
`claimed-entry-view.ts` l. 215-230, `CampaignReviewEntryScreen.tsx` l. 100-160, `CampaignPhotosBlock.tsx` ; db-tests
`campaigns-publication.test.ts`, `campaigns-photos-reads.test.ts` ; e2e `campaign-review.spec.ts`,
`support/campaign-review.ts` l. 300-330.
**Livrer :**
- migration relue : `publish_campaign_review_entry` refuse (55000 `photos_unread`) tant qu'une photo `stored` n'a pas de
  ligne `campaign.photo_read` (`review_entry`, `photo_id`) de l'appelant depuis la création de l'entrée ; refus, second
  avis, lecture de 0341 inchangés ; aucun droit neuf sur `audit.*` hors de la fonction ;
- `photos_unread` au contrat et à l'API ; backoffice : phrase FR (D36) nommant les photos à ouvrir, focus sur le bloc ;
- note D99 (7) datée (`decisions-detail.md`, `decisions.md`), `09` RG5 amendée.
**Ne pas toucher :** lecture au geste de fix-10 ; motifs ; espaces membres.
**Prouver :** db-tests : sans lecture, lue par un autre agent, lue avant la dernière soumission : refusée ; toutes lues :
publiée ; sans photo, refus : inchangés ; `pnpm --filter @influx/api test:db -- --reporter=dot` (toute la suite) ;
`pnpm check:fast` ; e2e `campaign-review.spec.ts` (refus, lecture, publication) ; planchers ; I-4 dû. Budget +2 s.
**Arrêt si :** droit sur `audit.audit_events` hors d'une fonction ; une graine publiée par l'API ne peut lire ses photos ;
réponse du fondateur autre que A.
