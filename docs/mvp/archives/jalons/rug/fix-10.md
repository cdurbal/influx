# RUG-fix-10 — `feat(bo): the photos of a campaign under review`
Grille `dev-react-node`. Skills : `backoffice-ops`, `design-system-influx`.
**Décision du fondateur (2026-12-08) :** « même contrôle que les visuels des créateurs » ; lecture (b) : le contrôle humain
est l'examen de la campagne en file 7 (RG5), le commercial voit les photos avant de décider. Lève l'invariant 2 pour
cette ligne (`apps/backoffice/src`).
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; `E17` l. 22-61, 87-110 ; code (`apps/backoffice/src/components/`) :
`CreatorVisual.tsx` (modèle : lecture au geste, `blob:`, registre), `CampaignReviewBlocks.tsx` (212 l.),
`CampaignReviewEntryScreen.tsx` (239 l.), `CampaignRecordBlocks.tsx` ; route de l'agent de fix-9 ; spec
`apps/web/e2e/campaign-review.spec.ts` (313 l.).
**Livrer :**
- d'abord, sans correctif : cas rouge (entrée de file 7 d'une campagne à deux photos : aucune photo lisible) ;
- bloc « Photos ({n}) » de l'entrée de file 7, et de la fiche si fix-9 la sert : un bouton par photo, lecture au geste
  par la route de l'agent, image affichée et focalisée, échec dit ; la décision n'attend jamais une image ; sans photo,
  une phrase ; textes FR seuls (D36) ;
- `CreatorVisual` réutilisé tel quel, ou généralisé sans changer ses appelants ni leurs tests (sinon EC) ; jumeaux
  intacts (G8) ; état hors du composant.
**Ne pas toucher :** décisions, motifs (aucun neuf : une photo non conforme se refuse par les motifs existants) ; API ;
espaces membres.
**Prouver :** cas e2e : entrée à deux photos lues au geste, une ligne de registre par photo, entrée sans photo, échec de
lecture ; axe ; `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/campaign-review.spec.ts
--reporter=line` ; planchers relevés (`apps/backoffice/tests/case-floors.ts` compris). Budget +2 s.
**Arrêt si :** une image se lit à l'ouverture de l'écran ; un motif de refus neuf est requis ; un jumeau doit diverger.
