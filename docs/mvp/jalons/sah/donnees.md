# SAH — Source des scores de l'aperçu créateur (ligne 01, `architecte`)

> 2027-01-01 · `D114`, `D117`, `D122` intacts · corrige `EC-SAH-2`

## 1. Avant : `creator_open_scores` exécutée par le créateur

- **Constat** : `influx_creator` lit déjà les colonnes de scores de ses seules lignes (SELECT de table `0216` l. 307, `0218` l. 249 ; politiques `_member_select_own` ; `0461` l. 30-31 ; vérifié en base locale). Seul manque `EXECUTE` sur `profiles.creator_open_scores(uuid)`, réservé à la porte (`0461` l. 329).
- **Retenu** : `0465` = `grant execute on function profiles.creator_open_scores(uuid) to influx_creator` et son commentaire, rien d'autre. Précédent : `creator_layer_a`, `creator_line_audiences` (`SECURITY INVOKER`, créateur et porte, `expected-rights.ts` l. 8598, 9157). La RLS borne au compte : un autre identifiant rend `{networks: [], composite: null}`. Retour : `revoke`. **I-4 : oui** (un `GRANT`), droit exact dans le message.
- **Écartés** : SQL dans le code (second choix de ligne, `EC-SAG-04-3` dupliqué) ; `search.open_creator_profile` (marque, profil publié) ; vue créateur (`SAFS-2`) ; fonction `SECURITY DEFINER` (surface en plus, même borne).
- **Route** : `readCreatorPreview` appelle la fonction sur le compte de session, puis `layerAScoresOf` (`score-views.ts` l. 71), seul mapping. Contrat : `scores: layerAScoreSchema` **obligatoire à la racine**, près de `before` et `after`, comme `creator` + `scores` du profil ouvert (`creator-search-profile.ts` l. 66-76) ; `creatorProfileProjectionSchema` et `creatorProjectionAfterSchema` inchangés ; fixtures web de l'aperçu complétées du vide.
- **Tests (03)** : `SAH-T1` (+4, `profiles-creator-preview-route.test.ts`) : égal aux `scores` du profil ouvert, publié et visible ; signal `T6` ouvert : note de Couche A, pas celle de `GET /v1/me/social/scores` (modèle `SAG-T3`) ; sans score : vide ; T14 : `influx_creator` sur un autre compte scoré : vide. `SAH-T2` : `creatorPreviewResponseSchema` refuse `formats`, `trustPoints` ou un chiffre dans `scores`. `expected-rights.ts` : `influx_creator|function|profiles.creator_open_scores(uuid)|EXECUTE`. Suite base entière.

## 2. Après : Couche A seule

Aucune porte ne sert de Couche I de scores à une marque (`EC-SAH-1` ; `layerIScoreSchema` sans lecteur) : « après » montre la même clé `scores`, sans formats, `T1`–`T6` ni conseils (invariant 6). Pas de `after.scores` : une source, aucun écart possible. Réversible : un écran révélé lisant `layerIScoreSchema` ajoutera cette clé par sa porte (`21` §8).

## 3. Espace créateur

`GET /v1/me/social/scores` tel quel (`creatorScoreViewSchema`, RLS, `sag/modele.md` §8) : formats, `T1`–`T6`, conseils, déduction provisoire (`D117` amendé). Aucune route. Signal ouvert : sa note peut différer de l'aperçu ; la ligne 02 l'explique par un texte, sans calcul front.
