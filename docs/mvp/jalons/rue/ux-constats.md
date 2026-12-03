# RUE-U — constats `expert-ux` (lignes 00 à 09, bc12bc53)
> 2026-12-03 · aucun « changement demandé » · `ETAT: ok` · **Limites** : revue sur le code, les fiches et `app-deviations.ts` ; ni navigateur ni git dans le fil de l'agent : focus, contraste rendu, débordement et `forced-colors` en rendu ne sont pas déclarés vérifiés (aux largeurs 375, 768, 1 024 et 1 440, FR et EN).

## 1. Constats
| ID | Gravité | Écran | Constat et correctif |
|---|---|---|---|
| RUE-U-1 | à montrer en F1 | E01.1 actif, E01.2 (2 états), E20.3 `email-codes` et `email-fait`, E20.6, E20.7 | 7 états de maquette sans couple N1 à N3, donc sans mesure d'écart. Correctif : loader composable (§2), sinon réserve inscrite au §8 de `21`. |
| RUE-U-2 | à montrer en F1 | E01.2, fil de campagnes | EC-RUE-06-3 : marque et badge sous le titre ; la maquette (S22 avant S23) et `CampaignFeedCard` font l'inverse. Correctif : slot additif facultatif au-dessus du titre dans `RowList` (jumeau BO inchangé), ou accepter l'écart. |
| RUE-U-3 | plus tard | E20.6 / E20.7, repli de suppression | EC-09-2 : un lecteur d'écran entend 3 fois « Supprimer mon compte ». Correctif : retirer `aria-labelledby` de la `section` (`DataScreen.tsx:467`), garder le `h2`. |
| RUE-U-4 | à montrer en F1 | EN, entrée et accueils | Deux mots pour un rôle : 39 « account manager », 4 « salesperson ». Correctif : « account manager » seul. |
| RUE-U-5 | plus tard | tout RUE | Aucun e2e n'émule `reducedMotion` ni `forcedColors`. Correctif : une spec les émulant, avec axe, sur code, accueils et E20.3. |
| RUE-U-6 | plus tard | E20.7 | `confirm.next` (« Un code vous sera ensuite demandé ») en 12 px `text-secondary`, alors qu'elle conditionne le geste. Correctif : `text-sm`. |

**Vérifié par le code.** C49 : cases à bordures, distinction conservée en `forced-colors`, un seul `input` `one-time-code`. C43 et C51 : état écrit (« n sur N »), jamais par la couleur seule, barre décorative `motion-safe`, `aria-current="step"`. Contrastes : `text-primary` et `focus-ring` 15,66 ; `text-secondary` ≈ 8 ; `text-tertiary` ≈ 5,3. Aucun token ni couleur neufs.

## 2. Couples N1 à N3 non écrits
Cause (`e2e/support/recette.ts`) : les options de `loadCreatorSpace` s'excluent (`profile: "published"` retourne tôt ; `verification` sans profil `bare` lève) et aucun fil de campagnes, chiffre périmé (> 90 jours) ni demande de données n'est servi ; `loadBrandSpace` a des branches `draft` et `published` exclusives.
À écrire : **créateur** `profile × verification × staleFigures × feed` (≥ 2 campagnes ouvertes d'une marque publiée, avec ou sans badge) ; **marque** `published × brouillon × ≤ 3 sélections` ; **compte** `emailChange: "codes" | "done"` puis `dataRequests` (export prêt, export ouvert, suppression demandée).
**Bloque la clôture : non, sous conditions** : (1) F1 voit la liste et l'accepte comme réserve datée (RUE-T3, loader composable) ; (2) l'accueil créateur, écran le plus vu, s'écrit en premier, avant `production`. Les états restent couverts par les e2e et axe de chaque écran.

## 3. Écarts N1 à N3 soumis à F1 : 10 décisions (recommandation : valider les 10)
1. **Élément changé, mots et rendu identiques** (lien devenu bouton, cible de 44 px, rayon d'anneau) : 02-D1, D2, D4 ; 03-D2, D8 ; 04-D11 ; 05-D11 à D14 ; 07-D24, D25, D38, D72 ; 08-D10, D11. Refuser retire la zone de 44 px.
2. **Texte de conformité visible, jamais replié ni omis** : 02-D3, 03-D1, D3, 04-D7, 07-D73, D74. Refuser rouvre des textes gelés.
3. **Erreur dite en mots, liée au champ** : 02-D6, D7 ; 03-D4 à D6 ; 04-D3, D5, D6.
4. **Retraits et simplifications propres au rôle** : 04-D2, D8, D12 ; 05-D5 ; 07-D1, D2, D14, D20, D21 ; 08-D1, D2 (« n sur N » au lieu de « n % », délai « 8 heures » retiré, RU-29).
5. **Structure plus riche pour lecteur d'écran, sans effet visuel** : 02-D10 ; 03-D9 ; 05-D6 à D9 ; 07-D44, D45, D61, D62, D66 ; 08-D6, D7.
6. **Géométrie héritée des composants partagés RUB (C02, C03, C06, C05)** : en-tête 16 px de marge, titre de section 20,8 px au lieu de 24,8, ligne de `RowList` 4 px plus basse, chevron 20 px au lieu de 16 px ; cascade : 02-D5, D9 ; 04-D1, D13 ; 05-D1 à D4, D15 à D18 ; 07-D3 à D13, D15 à D19, D26 à D43, D46 à D60, D63 à D65, D75 à D83 ; 08-D5, D14 à D17. Refuser force à modifier les jumeaux du backoffice.
7. **Nom de session en Manrope 700** (07-D68 à D71).
8. **Listes natives sans chevron dessiné** (04-D9, 07-D33).
9. **Données de test, non des choix** : 249 pays contre 3, 2 sessions contre 3, adresses de boîtes de run, etc. (04-D4 ; 07-D22, D23, D67 ; 08-D3, D4, D8, D9, D12 ; 03-D7).
10. **Rendu calculé sans effet visible** : halo du bouton, contour au repos (02-D8, 04-D10, 05-D10, 08-D13).

## 4. Verdicts
- **EC-09-2** : valider (RUE-U-3 plus tard). **EC-03-4** (phrase en 800) : valider. **Dates numériques d'E20 écartées** : valider (format `Intl` à mois abrégé).
- **Vocabulaire EN** : harmoniser sur « account manager ». Les 4 « salesperson » sont `step2.notReceived.promise`, `.received`, `heardFrom.options.influx_salesperson` (**3 clés gelées de `auth.json` : accord du fondateur**) et une occurrence de `creator-profile.json`. Aucun texte réglementaire ne change de sens (RG65 intact).
- **EC-RUE-06-3** : voir RUE-U-2.

Aucune ligne `fix-n` demandée : RUE-U-1, U-2 et U-4 sont des décisions de F1.
