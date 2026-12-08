# RUG-fix-8 — `feat(api): the brand deposits, reads and removes the photos of its campaign`
Grille `dev-react-node`. Skill : `env-secrets`.
**Décision du fondateur (2026-12-08) :** photos de campagne, « même stockage (R2) et même contrôle que les visuels des
créateurs » (annexe § Recette du fondateur (F1)) ; lectures (b), (d). Lève les invariants 2 et 5 pour cette ligne.
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; migration de fix-7 ; code : `profiles/creator/portfolio.ts`
(512 l., modèle), `platform/images.ts` l. 206-305, `platform/storage.ts` l. 31-59, `campaigns/routes.ts`, `campaign.ts` ;
contrats `creator-portfolio.ts`, `campaign.ts` l. 413-486 ; `23` l. 257-345 ; db-tests `profiles-portfolio-route.test.ts`,
`campaigns-route.test.ts`, `t14-campaigns-route.test.ts`.
**Livrer :**
- compartiment logique `campaign-photo` (`STORAGE_BUCKETS`, motif de clé, borne de lecture de `portfolio`), contrôle de
  démarrage et catalogue des variables au besoin ; compartiment R2 et jetons : action du fondateur, dite dans le corps ;
- `PUT /v1/me/campaigns/:id/photos` (octets bruts d'un fichier, `reencodePortfolio` : mêmes pixels, sans métadonnées,
  mêmes refus typés), `DELETE …/photos/:photoId`, `GET …/photos/:photoId/image` (JSON base64, jamais une adresse) ;
  schémas de réponse ; T14 inchangé ; 409 hors brouillon et refusée, 429 quotas, 503 créneau ;
- `photos: [{ id, position }]` dans `campaignResponseSchema` ; contrats et web compilent (rien d'affiché encore) ;
- journal pino : issue, tailles, durée ; jamais compte, clé ni nom de fichier (D60) ;
- db-tests de route : dépôt, ré-encodage, refus de format, 4e, gel, autre marque, retrait, lecture, T14 ; planchers
  relevés.
**Ne pas toucher :** lecture créateur, vue créateur, file 7 (fix-9) ; web, backoffice.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/api test:db -- campaigns-route t14-campaigns-route <fichier neuf>
--reporter=dot` (s3-double, jamais `.env.local`).
**Arrêt si :** un nom de fichier ou un type déclaré est lu ; une adresse R2 sort d'`apps/api` ; une variable neuve
s'impose sans `env-secrets`.
