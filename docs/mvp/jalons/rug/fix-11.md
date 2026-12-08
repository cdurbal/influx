# RUG-fix-11 — `feat(web): the brand adds up to three photos to its campaign`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Retour du fondateur (F1, 2026-12-08), mot pour mot :** « La marque doit pouvoir téléverser des photos, facultatives » ;
décision : jusqu'à 3 (D99) ; lecture (c) : étape 1, pli « Facultatif ».
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; `E07a` l. 117-129 ; code (modèle) :
`creator-profile/CreatorPortfolioFields.tsx`, `use-creator-portfolio.ts`, `creator-portfolio-api.ts` ;
`U/PortfolioGrid.tsx`, `Dialog.tsx` ; `CA/CampaignOfferFields.tsx`, `CampaignFormScreen.tsx`, `CampaignReview.tsx`,
`campaign-api.ts` ; specs `e2e/brand-campaign.spec.ts`, `e2e/creator-portfolio.spec.ts` ; `e2e/visual/app-deviations.ts`
l. 989-1024.
**Livrer :**
- d'abord, sans correctif : cas rouge (étape 1 sans dépôt de photo) ;
- « Photos de la campagne » (facultatif) au pli de l'étape 1 : `PortfolioGrid` `edit`, `max` 3, tuile de dépôt (un
  fichier, images seules), photo ouverte en C27 avec « Retirer » confirmé ; dépôt en cours et refus typé (format, poids,
  quota, créneau) dits sous la grille ; hors brouillon et refusée : ni tuile ni retrait ; une phrase : photos examinées
  avec la campagne, jamais de coordonnée ni de prix (RG45, D78) ;
- état dans `use-campaign-photos.ts`, appels dans `campaign-api.ts` ; nom de fichier jamais lu ni montré ; E07.6 : les
  photos au récapitulatif de l'étape 1 ;
- clés neuves `campaign:photos.*` FR/EN listées ; aucune clé gelée ; cause `campaignStep1` complétée, écarts `rug()`
  de E07.1 et E07.6 qui changent.
**Ne pas toucher :** API ; lecture créateur (fix-12) ; `PortfolioGrid`, `Dialog`.
**Prouver :** cas e2e FR puis EN : trois dépôts, tuile absente à 3, retrait, format refusé, soumise figée, aucun nom de
fichier dans le DOM ; RUG-T3 étendu aux photos ; axe 375 et 1 440 ; `pnpm check:fast` ; Playwright de
`brand-campaign.spec.ts` (`--reporter=line`) ; `E2E_VISUAL=app` E07.1, E07.6 ; planchers relevés. Budget +3 s.
**Arrêt si :** `PortfolioGrid` doit changer ; une valeur sans token ; budget dépassé.
