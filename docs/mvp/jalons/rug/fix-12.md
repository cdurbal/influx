# RUG-fix-12 — `feat(web): the campaign photos in the preview, the creator record and the feed card`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Retour du fondateur (F1, 2026-12-08), mot pour mot :** « ces images doivent s'afficher dans l'aperçu comme pour les
profils créateur » ; décision : aperçu, fiche créateur, carte C48 du fil, première photo (D99).
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; maquette `proto-apercu.html` l. 21-36, 94-101, 164-194 ; `E15`
l. 23-88 ; `R02b` l. 24 (C34), 47 (C48) ; code : `U/MediaGallery.tsx` (jumeau backoffice), `FeedCard.tsx`,
`feed-card-classes.ts` ; `CA/CampaignReadBody.tsx` l. 68, 333-360, `CampaignFeedScreen.tsx` l. 288,
`CampaignReview.tsx` l. 385, `use-open-campaigns.ts`, `use-open-campaign-record.ts`, `use-campaign-preview.ts`,
`open-campaigns-api.ts` l. 36-44 ; `creator-search/use-card-visuals.ts` ; specs `e2e/creator-campaigns.spec.ts`,
`e2e/brand-campaign.spec.ts`.
**Livrer :**
- d'abord, sans correctif : cas rouge (publiée à trois photos : aucune sur E08.2, l'aperçu ni la carte) ;
- `MediaGallery` (C34) tel quel dans `CampaignReadBody`, sous l'en-tête (E08.2 et aperçu ensemble, RG102) ; noms
  « Photo {n} sur {total} » ; sans photo, rien ; chaque image lue une fois (route du créateur ou de la marque), `data:` ;
  une photo en échec retirée, jamais « en chargement » pour toujours ;
- C48 : propriété optionnelle `photo` de `FeedCard` (en tête, 4/3, `object-cover`, décorative, tokens seuls), au fil et
  sur E07.6 ; sans photo, carte inchangée ;
- clés neuves listées ; aucun montant, contact ni nom de fichier.
**Ne pas toucher :** API ; `MediaGallery` et son jumeau (G8) ; clés gelées `campaign:`.
**Prouver :** cas e2e FR puis EN, 375 et 1 440 : mosaïque puis carrousel, galerie au clavier, première photo au fil et
sur E07.6, aperçu identique à la fiche, sans photo inchangé ; RUG-T7, T16 ; axe ; `pnpm check:fast` ; Playwright des
deux specs (`--reporter=line`) ; `E2E_VISUAL=app` E07.6, E08.1, E08.2 : couples inchangés (états sans photo) ;
planchers relevés. Budget +3 s.
**Arrêt si :** `MediaGallery` doit changer ; un couple sans photo change ; budget dépassé.
