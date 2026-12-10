# RUG-fix-13 — `feat(web): the photos of a campaign right after its public summary`
Retour F1 5 (fondateur, 2026-12-09, mot pour mot en annexe ; D99 (6)). Fait en session, sans sous-agent.
**Livré :** `CampaignOfferFields.tsx` : `CampaignPhotosField` après le résumé public, hors du pli ; pli à 3
(`OFFER_FOLD_COUNT` retiré). `CampaignPhotosField.tsx` : titre suivi de `campaign:field.optional`, comme `contentDueOn`.
`photos.help` FR et EN sans « Facultatif. » / « Optional. ».
**Prouvé :** `brand-campaign.spec.ts` RUG-fix-11 (assertion remplacée : photos visibles pli fermé, entre résumé et
brief, pli à 3, titre « (facultatif) ») ; couple `E07.1:etape-1` (écarts réécrits depuis le rendu, cause
`campaignStep1` mise à jour, toujours `submitted` à F1).
