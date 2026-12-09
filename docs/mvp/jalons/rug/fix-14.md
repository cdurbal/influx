# RUG-fix-14 — `feat(web): the photos of a campaign on its record and its review`
Retour F1 6 (fondateur, 2026-12-09, mot pour mot en annexe ; D99 (6)). Fait en session, sans sous-agent.
**Livré :** `CampaignPhotoGallery.tsx` (C34, alt « Photo n sur N », rien sans photo), partagé par `CampaignReadBody.tsx`
(aperçu, fiche créateur), `CampaignRecord.tsx` (fiche E18.1 de la marque, sous l'en-tête, `data-record-section=photos`)
et `CampaignReview.tsx` (E07.6, sous la carte C48, titre `photos.title`, la première photo partagée avec la carte).
`use-campaign-photos.ts` : `readImages`, lecture des octets à la seule étape 1, la vérification et la fiche lisant les leurs
(`useCampaignPhotoSources`) : une lecture par photo et par affichage.
**Prouvé :** `creator-campaigns.spec.ts` RUG-fix-12 : fiche de la marque, galerie identique à l'aperçu, deux lectures
pour deux photos, axe 0 à 375 px, aucune galerie sans photo ; vérification d'un brouillon à une photo, galerie
« Photo 1 sur 1 », une seule lecture pour la carte et la galerie, axe 0 à 375 px.
