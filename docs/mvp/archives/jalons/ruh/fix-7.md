# RUH-fix-7 — `fix(api): the badge and figures dates reach the brands by the day (RUHS-1)`
Grille `dev-react-node` ; migration relue selon `expert-database`. Skill : `supabase-schema`.
**Accord du fondateur requis** (D95 : dates de badge vues des marques, en infobulle depuis R1). Ignoré : option (b)
de RUHS-1 (dates de badge au mois côté marque) à arbitrer avant `production`.
**Constat :** RUHS-1 (annexe § Revue) : `badges[].since` et `figuresMeasuredAt`, servis à la milliseconde par la couche
A, redonnent le jour de publication que S2 §1 refuse (file 2 ouverte au badge, 0344).
**Lire :** `ruh/modele-secu-anciennete.md` §1 à §3 ; `0343_…_month.sql` l. 1-60, 100-125 ;
`packages/contracts/src/creator-projection.ts` l. 38-60 ; `creator-search-view.ts`, `shortlists-view.ts`,
`shortlist-detail-view.ts`, `creator-preview-view.ts`.
**Livrer :**
- `0345_…` : `profiles.creator_layer_a(uuid)` recréée à signature, mode, propriétaire et `EXECUTE` égaux, ces deux
  dates en `'YYYY-MM-DD'` (UTC), rien d'autre ; ni `GRANT`, ni politique, ni rôle ; assertions de 0337 rejouées ;
  en-tête : déploiement (fenêtre 500 sur `staging`, comme 0343), retour arrière ;
- contrat en `z.iso.date()` ; migration, contrat et API dans un commit ;
- fronts : formatage en UTC, texte affiché inchangé (FR, EN, 375 et 1 440) ; aperçu (RG104) et vue anonyme de l'agent
  de même valeur ; RUH-T2 : ni heure ni instant pour ces deux champs dans la charge d'une marque.
**Ne pas toucher :** badge de marque ; vues du créateur hors couche A ; routes, champs, clés gelées.
**Prouver :** `pnpm check:fast` ; **toute la suite base** (`pnpm --filter @influx/api test:db -- --reporter=dot`) ;
`pnpm --filter @influx/web exec playwright test brand-creator-search brand-creator-shortlists creator-preview
--reporter=line`. Signalé I-4 : SHA ajouté à l'attestation après relecture `expert-cybersecurite`.
**Arrêt si :** un lecteur calcule une durée ou une péremption depuis ces instants ; une autre porte les sert aux marques
à l'instant ; un diff de `apps/backoffice/src` dépasse le formatage.
