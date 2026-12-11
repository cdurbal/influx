# RUH-A2 — Arbitrage `architecte` : l'ancienneté servie
> 2026-12-11 · fiche `../ruh-fiche.md` · F0 Q9 amendée (« Un champ servi ») · A, S, `10` RG23, RG42, RG47, `17` §7.1, `06b` §7,
> maquettes lus. `M/` = `supabase/migrations/`, `D/` = `apps/api/src/domains/`.

## 1. Source : `published_at`, aucune colonne
- `profiles.creator_public_profiles.published_at` : écrit **une fois**, à la première publication (`M/0244:1053`, `M/0301:221`),
  jamais par un membre (`M/0243:1713`) ; déjà source de « Profil récent » (RG42) et du tri « Nouveaux profils » (`M/0320:221`).
  Jamais publié : `null`. Écartée : la date d'inscription du compte (la couche A ne lit pas `identity` ; `10` RG23 l'exclut).
- **Migration `0343_profiles_creator_layer_a_first_published_month.sql`** : `create or replace` de
  `profiles.creator_layer_a(uuid)` (`M/0319:151`), signature, propriétaire et droits égaux, une clé de plus. Les portes servent
  `layer - 'status' - 'lines'` (carte `M/0322:381`, profil `M/0327:503`, sélection `M/0324:368`) : aucune porte recréée. Aucun
  `GRANT` : le propriétaire des portes lit déjà `published_at` (`M/0319:313`). Fin : assertions de `M/0337` (S-6) rejouées.
- **EC-RUH-A2-1** : `0343` passe avant la 11 ; EC-37 (`check-migrations.ts`) refuserait ensuite `0342` : la ligne 11 prend
  **`0344`** (A §7 amendé). Le trou `0342` est toléré (règle 1).

## 2. Forme servie : mois et année, UTC
- `firstPublishedMonth` = `"YYYY-MM"`, `to_char(timezone('UTC', published_at), 'YYYY-MM')`, **calculé en SQL** : ni jour ni
  heure ne sortent de la base par la couche A. Proposé à S2 : le mois, comme les maquettes (« depuis novembre 2026 »).
  Repli si S2 le refuse : `firstPublishedYear`, entier. Tranche relative écartée (elle change seule, sans texte ni maquette).
- Aucun seuil de cohorte (façon RG15) : l'aperçu, sous les droits du créateur, ne lit pas la cohorte et différerait de ce que
  voit la marque (RG104). S2 l'exige : arrêt `fondateur`.

## 3. Lectures et schéma zod
- `creatorProjectionBeforeSchema` : `firstPublishedMonth: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/).nullable()`. Carte et
  profil gardent un schéma (CA6 ; S §8 : un champ au profil seul = veto) : la carte le reçoit **sans l'afficher** (RG47).
- Lectures : `GET /v1/creator-search/profiles/:alias` (`creator`), `GET /v1/me/creator-profile/preview` (`before`, `after` par
  `extend`) ; par la même source, cartes de recherche et de sélection, `anonymousView` de l'agent. Ni route, ni appel neuf.
- `D/profiles/creator/public-projection.ts` (`searchCardLayerASchema`, `projectionOf()`), `projection/repository.ts` (type).
- Déploiement : entre migration et API neuve, l'ancienne refuse la clé (porte lue stricte) : recherche, profil, sélections en
  500 le temps du redéploiement, `staging` seul, comme `0336`. Migration, contrat et API au même commit.

## 4. Droits
- Annonceur : aucun droit neuf ; la vitrine par les seules portes `SECURITY DEFINER` (T9.6, liste blanche T9 égale) ; aucune RLS.
- Filtre à la source (SQL, mois seul), puis en sortie (deux schémas stricts : un jour ou un instant, 500, jamais servi).
- Tests serveur (09c) : (a) marque, profil par alias : mois UTC de `published_at`, frontière comprise (le 30 à 23 h 30 UTC−2 :
  mois suivant) ; (b) réponse sans le jour ni l'instant de `published_at` (semé un jour qu'aucune autre date ne porte) ;
  (c) même valeur sur carte, profil, sélection et aperçu (RG104, CA6) ; (d) jamais publié : `null` ; republié : mois d'origine ;
  (e) contrat : `2026-11-14`, instant, `2026-13` refusés ; (f) listes de clés de la couche A : une clé de plus, rien retiré.

## 5. Fichiers autorisés pour 09c
`M/0343_…sql` ; `packages/contracts/src/creator-projection.ts`, `packages/contracts/tests/` ; `D/profiles/creator/public-projection.ts`,
`projection/repository.ts` ; `apps/api/db-tests/` dont une liste de clés ou un cas l'exige (`creator-profile-route`,
`creator-profile-door`, `creator-search-door`, `creator-search-route`, `profiles-creator-preview-route`, `search-shortlists-route`,
`t14-backoffice-accounts-route`, `rud-brand-page-route`) ; fixtures de `apps/web/tests/` (`creator-preview-view`,
`creator-search-view`, `shortlist-detail`, `shortlists-view` : champ ajouté, aucune assertion) ; `case-floors.ts` ; §7 ;
`run.md`. Jamais `apps/web/src`, `apps/backoffice/src`, ni une porte de `search`.

## 6. Clés gelées, RUH-T2
- Aucune clé gelée touchée ; aucune ne dit l'absence d'ancienneté (`frozen-keys-ruh`, `-rui`, `-rue`). 09b : clé neuve non gelée
  `cs:profile.onInfluxxSince` (« Sur INFLUXX depuis {month} », « On INFLUXX since {month} ») ; `textes.md` l. 110, 323.
- RUH-T2 (09b) : E02b et E15 écrivent le mois servi (`month: "long"`, `year`, fuseau UTC), aucun jour ; `main.innerHTML`,
  adresse, `history.state`, stockages sans jour ni instant ; `<time>` éventuel en `datetime="YYYY-MM"` ; absent de C31 et C54.
  Pastille : forme de S2.

## 7. Amendements
- Fiche (ce commit) : invariants 2 et 5, exception 09c. Invariant 4 (ancienneté, pastille) : S2.
- 09c : `10` l. 344 (facette toujours écartée, date d'inscription jamais servie ; mois de première publication servi) et RG47
  (paragraphe amendé) ; `07` RG102, ligne « Mois de première publication » visible avant et après ; `04` : ligne `0343` au
  registre, aucune colonne ; `03` : rien.
- 09b : `17` §7.1 règle 2 ; D102 cite F0 Q9 amendée et `firstPublishedMonth`.

**Arrêts : aucun.** Donnée existante, servie grossière.
