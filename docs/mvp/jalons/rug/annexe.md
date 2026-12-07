# Jalon RUG — annexe

## Tests
Identifiants des fiches (`E07.1-T01`… : `E07a` §7 l. 157-167, `E07b` §7 l. 114-123, `E07c` §7 l. 70-78 ; `E12.1-T01`… :
`E12` §7 l. 95-104 ; `E18.1-T01`… : `E18` §7 l. 118-128 ; `E08.1-T01`… : `E08` §7 l. 123-135) ; ce tableau en donne le
niveau et le commit. Le `wizard-visual.spec.ts` des fiches n'est pas créé : leur visuel passe par les couples de
`e2e/visual/app.spec.ts` (RUG-T4), comme en RUF. `E08.1-T03` (filtres) n'est pas créé : filtres laissés de côté (D87).
`RUG-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E07.1-T01, T03 | e2e, unitaire, axe | 02 | Cadre C41, `?step=`, reprise, focus au changement d'étape (jamais au chargement), échec d'enregistrement (C25), champs de l'étape 1, bornes et manques par étape (`tests/campaign-view.test.ts`) |
| E07.2-T01 ; E07.3-T01 | e2e | 03 | C46 par réseau, UGC, droits conditionnels, valeurs du contrat ; C23 au clavier, plafonds |
| E07.4-T01 ; E07.5-T01, T02 | e2e, unitaire | 04 | Conditionnels, zone interne C24, aucun chiffre public ; dates de la langue, ordre, 12 mois, éléments attendus |
| E07.6-T01 à T03 ; E07.7-T01 | e2e, axe | 05 | Récapitulatif, manques en liens, envoi unique ; D86 (profil non publié : pas d'envoi, CA2 refusé par l'API) ; RG85 ; page envoyée |
| E12.1-T01, T02, T04 | e2e, base, unitaire | 06 | Trois groupes, états, motif, liens ; création sans profil publié (D86, CA2-bis) ; regroupement (`tests/campaign-view.test.ts`) |
| E18.1-T01, T02, T05 | e2e, unitaire, axe | 07 | Cinq états, dates, historique, gestes du cycle, confirmation, pause d'INFLUX |
| E08.1-T01, T02, T04 ; E08.2-T01 à T03 | e2e, unitaire, axe | 08 | Grille C48, nombre, tri, suite, plafond, vide ; fiche, notices, aucune prise de contact, « n'est plus ouverte » ; faits servis |
| E18.1-T04 | e2e | 09 | Aperçu depuis E07.6 et E18, contenu servi par `creator-view` seul (RG102) |
| RUG-T1 | unitaire | 02 à 09 | Clés réglementaires de S : FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, `fixtures/frozen-keys-rug.json`) |
| RUG-T2 | unitaire | 02 à 04 | Aucun champ perdu : chaque champ modifiable du `PATCH` de campagne (`packages/contracts/src/campaign.ts`) a son étape (table de A) ; entière en 04 |
| RUG-T3 | e2e | 03, 05, 07 | Serveur inchangé : appels et charges interceptés (enregistrement, envoi, déclaration RG85, cycle) ; format décoché non envoyé ; aucun appel neuf |
| RUG-T4 | visuel | 02 à 09 | Couples N1 à N3 des 21 états (`fiche-close` selon F0), `E2E_VISUAL=app`, largeurs de `R05` §2 |
| RUG-T5 | e2e | 05 à 09 | États sans maquette (§5 des fiches, E18 §10) selon B (familles F1 à F8, D88) |
| RUG-T6 | base | 06 (04 selon S) | CA2-bis : brouillon créé et enregistré, profil non publié ; envoi refusé (`profile_not_published`) ; champs internes absents de `GET /v1/open-campaigns/:id` (RUBS-4) selon S |
| RUG-T7 | statique, e2e | 08, 09 | Aucun montant côté créateur : T16 (`packages/test-kit/tests/t16-static.test.ts`) ; E08 et l'aperçu sans budget, tranche, valeur, devise ni « € » |
| RUG-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts`, `apps/api/db-tests/case-floors.ts`
relevés au commit. Budget e2e (CI) : 02 +4 s, 03 +2 s, 04 +2 s, 05 +3 s, 06 +2 s, 07 +3 s, 08 +3 s, 09 +1 s = **+20 s**,
par spec contre le run 47750672053 (clôture de RUF, étapes Playwright 95 · 111 · 114 = 320 s), corrigé du bruit par les
specs non touchées ; un dépassement est un arrêt. Visuel : local (+0 s CI). X1 : +0 s.

## Critère de fin
- [ ] Les 11 écrans et l'aperçu refondus en entier, FR et EN : table écran → commit → spec.
- [ ] **Brouillon avant publication (D86)** : RUG-T6 (CA2-bis) et E12.1-T02 verts ; création sans profil publié vue à F1.
- [ ] **Aucun montant côté créateur** : RUG-T7 et T16 verts ; valeurs internes dans C24 côté marque (E07.4-T01).
- [ ] Aucun champ perdu : RUG-T2 vert ; table champ → étape → test.
- [ ] Serveur inchangé : RUG-T3 vert ; `git diff <ouverture>~1..HEAD --stat` de `apps/api`, `supabase`, `packages/contracts`,
  `packages/domain`, `apps/backoffice/src` vide hors les exceptions de F0.
- [ ] Parcours sur `staging` par le fondateur, FR et EN : réponse F1.
- [ ] Chaque `CA` de E07, E12, E18, E08 nommé par un test : table `CA` → test.
- [ ] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 ; `E2E_VISUAL=app` vert à deux passes.
- [ ] axe 0 (RUG-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré en CI.
- [ ] Vitrine intacte ; RUG-T1 vert.
- [ ] Anciens composants sans appelant supprimés, règles `TRANSITIONAL_COPIES` réduites ; reliquat soldé ou reporté (`21` §8).
- [ ] Revue groupée soldée ; I-4 au commit de clôture ; `check-security-review.ts` : aucun commit sans marqueur.

## Écarts, décisions ouvertes, risques
- Questions des fiches (E07-Q1 à Q25, E12-Q1 à Q9, E18-Q1 à Q15, E08-Q1 à Q10) : à solder par F0, P, A, B, S et 00
  (D98). **Déjà tranchées** : RU-31 (E07-Q1, Q2, E18-Q4, D87) ; RU-37 sans nom (E18-Q2) ; RU-36 (E07-Q13, D89) ; RU-32
  principe (E07-Q6, Q8) ; RU-29 aucun délai chiffré (E07-Q17, E12-Q2, E18-Q9, D94) ; RU-25 (E08-Q3 : `topic`,
  `audience_country` servis par RUD-07, D93) ; filtres laissés de côté (E08-Q1, D87) ; C47 part UX (E07-Q11, Q14,
  `rub/modele-ux.md` §3). **Servies** par RUD-05 : E12-Q1 (`missingCount`), E18-Q5 (cycle, examens) ; **retirée** : E18-Q1
  (référence `CMP-…`) ; E08-Q6 : page de marque livrée par RUI-05.
- **Soldées (F0, P, A, B, S, puis `RUG-00`, D98, 2026-12-07)** : colonne (D97, Q4 a) ; E07-Q9, Q12, Q15, Q20, E18-Q6 (règles
  amendées) ; RU-35 (E08-Q2 tri, Q4 carte, Q5 fiche close : réponse unique) ; E07-Q25 (retirée jusqu'au Lot 4) ; serveur
  (table étape par champ en `apps/web`, domaine intact ; test base CA2-bis en 06) ; E07-Q4, Q6, Q8, Q10, Q11, Q16, Q17 ;
  E12-Q2 à Q5, Q9 ; E18-Q3, Q6, Q7, Q9, Q10, Q12. **Reste ouvert** : textes (01) ; écarts de `R06b` §8 (F1) ; RU-14 (F1).
- **Reliquat repris** (`21` §8 l. 257, 260, 261, 270, 272) : copie `SaveStatus` de `CampaignFormScreen` (02) ;
  `ErrorNotice` non annoncé (`CampaignFormScreen`, `CampaignSubmitPanel` : 02, 05) ; `CampaignFeedCard` non migré (05,
  08 : C48) ; RUBS-4 (champs internes de campagne : filtre de sortie ou RLS, et test serveur) et RUBS-5 (`href`, `src`
  issus d'une saisie) selon S ; « Lire la suite » de C40 (RUB U-11 : 07, 08) ; erreur contre « À vérifier » pour l'ordre
  des dates (P) ; RUFT-12 (X1) ; EC-L3B-10-1 (`totalBudgetMinor` non saisi, inchangé) ; EC-L3B-10-2 (délai, RU-29).
- **Risques** : `CampaignReadBody` partagé par E08.2, l'aperçu et E18 (une régression touche trois écrans ; 09 après 08,
  RG102) ; `brand-campaign.spec.ts` (986 l.) réécrit en partie (radios des listes fermées, `data-submit-panel`,
  `data-creator-box`) : assertions remplacées listées ; table étape par champ lue aussi par
  `missingCampaignFieldsOfStep` (`packages/domain/src/campaign/required.ts` l. 252) et ordre de `missingRequired` servi
  par l'API, miroir SQL de `0305` (l. 381-484, ordre en commentaires) ; bruit CI (320 à 405 s d'un run à l'autre en RUF).

## Revue UX (U)

## Revue
