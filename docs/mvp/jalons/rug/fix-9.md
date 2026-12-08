# RUG-fix-9 — `feat(api): the photos of a published campaign read by creators and by the review`
Grille `dev-react-node`. Skill : `supabase-schema`.
**Décision du fondateur (2026-12-08) :** photos visibles dans l'aperçu, sur la fiche créateur et sur la carte C48 (première
photo) (annexe § Recette du fondateur (F1), mot pour mot) ; lectures (b), (c). Lève les invariants 2 et 5 pour cette ligne.
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; `0308` l. 1-60 (instantané) ; `0314` l. 1-80 (portes) ; `0335`
(lecture de l'agent, modèle) ; migrations de fix-5 et fix-7 ; code : `search/open-campaigns/routes.ts` (route
`brand-logo`, modèle), `campaigns/creator-view.ts` ; contrats `open-campaigns.ts`, `campaign-creator-view.ts`,
`campaign-review.ts` ; db-tests `campaign-parity`, `campaigns-creator-view-route`, `campaign-feed-route`,
`t14-campaign-feed-route`, `campaign-review-route`.
**Livrer :**
- migration relue : `campaign_creator_view()` porte les photos posées (`[{ id, position }]`), donc l'instantané publié ;
  la carte du fil, l'identifiant de la première ; porte créateur au régime de `brand-logo` (campagne visible, photo de
  l'instantané courant, seau, registre, 404 unique RG24) ; porte de l'agent au modèle de 0335 (verrou de l'entrée de
  file 7, ou fiche), une ligne de registre par photo lue ;
- `GET /v1/open-campaigns/:id/photos/:photoId` ; lecture de l'agent (file 7, fiche) ; `…/creator-view` de la marque
  avec `photos` (RG102) ; JSON base64, jamais clé ni adresse ; contrats stricts étendus ;
- lecture dans le compartiment `portfolio` réutilisé (clé `campaign/<photo>.webp`, jamais montrée) ; aucun compartiment
  neuf ;
- rien servi d'une campagne non publiée, retirée, en pause, close, ou d'une marque suspendue ; aucun montant (T16) ;
- db-tests : parité vue et instantané ; T14 (rôles, photo d'une autre campagne) ; seau ; registre de l'agent ; retrait ;
  planchers relevés.
**Ne pas toucher :** écrans web et backoffice ; routes de la marque (fix-8).
**Prouver :** toute la suite base `pnpm --filter @influx/api test:db -- --reporter=dot` ; `pnpm check:fast`. I-4 dû.
**Arrêt si :** une photo est servie hors de l'instantané ; une lecture d'agent n'est pas journalisée ; un champ interne
entre dans la vue créateur.
