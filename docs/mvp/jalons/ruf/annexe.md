# Jalon RUF — annexe

## Tests
Identifiants des fiches (`E03.1-T01`… : `E03a` §7 l. 173-186, `E03b` §7 l. 117-127, `E03c` §7 l. 74-81 ;
`E10.1-T01`… : `E10a` §7 l. 130-139, `E10b` §7 l. 118-128) ; ce tableau en donne le niveau et le commit. Le
`wizard-visual.spec.ts` des fiches E10 n'est pas créé : leur visuel passe par les couples de `e2e/visual/app.spec.ts`
(RUF-T4). `RUF-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E03.1-T01 à T05 | e2e, visuel, axe | 02 | Cadre C41, compteur, segments en liens, Continuer et Précédent, focus et annonce au changement d'étape, reprise (`?step=`, première étape incomplète), échec d'enregistrement et « Réessayer » (C25, RG111), champs de l'étape 1, zone interne C24 |
| E03.2-T01 | e2e | 03 | Jetons, limites, sept tons ; résidence, langue, déplacements selon F0 Q4 |
| E03.3-T01 à T03 | e2e, unitaire, axe | 04 | Lignes C44, tranches du seul principal, étoile unique annoncée, retrait en deux temps, chiffres confirmés et datés, ligne d'état vers E14.1 (`tests/creator-networks-view.test.ts`) |
| E03.4-T01 | unitaire, e2e | 05 | Un réseau à la fois, reliquat servi, total > 100, 4 autres pays au plus (`tests/creator-audience-view.test.ts`) |
| E03.5-T01, T02 | e2e | 06 | Formats, trois droits, exclusivité, contrepartie, aucun montant ; C45 : dépôt, remplacement, ordre, retrait, légende, consentement, refus (`e2e/creator-portfolio.spec.ts`) |
| E03.6-T01 à T03 | e2e, visuel, axe | 07 | C42 complet, manques C20 en liens par étape (`data-publish-missing`), envoi, double clic, 409, échec |
| E03.7-T01, T02 ; E03.8-T01 | e2e, unitaire, visuel | 07 | Liste C06, état par ligne (`tests/creator-profile-view.test.ts`), interrupteur de visibilité, modification d'une étape et retour |
| E10.1-T01 à T03 ; E10.2-T01 ; E10.3-T01 | e2e, unitaire, visuel, axe | 08 | Trois étapes, logo (dépôt, refus, retrait), C46 formats par réseau (`tests/brand-profile-form.test.ts`), zone interne, fonction en liste fermée publique |
| E10.4-T01 ; E10.5-T01 ; E10.6-T01 à T03 ; E10.7-T01 | e2e, unitaire, visuel, axe | 09 | Manques, envoi unique, page envoyée, liste de tâches à lien étiré, ligne du badge (`e2e/verification-brand.spec.ts`), huit états (`tests/brand-profile-view.test.ts`), modification |
| RUF-T1 | unitaire | 02 à 09 | Clés réglementaires de S : valeurs FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, instantané `fixtures/frozen-keys-ruf.json`) |
| RUF-T2 | unitaire | 02 à 09 | Aucun champ perdu : chaque champ modifiable des schémas `PATCH` créateur et marque (`packages/contracts`) a son étape (table de A) ; complétée commit par commit, entière en 07 et 09 |
| RUF-T3 | e2e | 07, 09 | Serveur inchangé : appels et charges de la soumission et de l'envoi interceptés ; format décoché non envoyé ; aucun appel neuf |
| RUF-T4 | visuel | 02 à 09 | Couples N1 à N3 des 16 états de maquette (+ `etape-2`, `etape-4`), `E2E_VISUAL=app`, 4 largeurs de `R05` §2 |
| RUF-T5 | e2e | 07, 09 | États sans maquette : `E03b` §5 (l. 76-99), `E10b` §5 (l. 84-101), selon B (familles F1 à F8, D88) |
| RUF-T6 | base | 02, 08 | Champs C24 absents des lectures de l'autre partie : T1 et TM11 rejoués, ou cas ajouté selon S (RUBS-4) |
| RUF-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts` relevés au commit.
Budget e2e (CI) : 02 +4 s, 03 +1 s, 04 +3 s, 05 +2 s, 06 +3 s, 07 +2 s, 08 +3 s, 09 +2 s = **+20 s**, mesuré par
spec contre la clôture de RUI (run 47510731311, étapes Playwright 337 s) ; un dépassement est un arrêt (le fondateur
accorde ou on regroupe les cas). Visuel : local (+0 s CI).

## Critère de fin
- [ ] Les 15 écrans refondus en entier, FR et EN : table écran → commit → spec dans `run.md` § Mesures de clôture.
- [ ] **Aucun champ perdu** : RUF-T2 vert ; table « Contrôle champ par champ » (`E03a` l. 24-46) et « À préserver »
  de E03a, E03b, E03c, E10a, E10b soldés ligne à ligne dans `run.md`.
- [ ] **Publication et envoi inchangés côté serveur** : RUF-T3 vert ; `git diff <ouverture>~1..HEAD --stat` des
  chemins de l'invariant 2 vide, hors exceptions écrites.
- [ ] Parcours sur `staging` par le fondateur, FR et EN : réponse F1.
- [ ] Chaque `CA` de E03 et de E10 nommé par un test : table `CA` → test dans `run.md`.
- [ ] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 ; passage `E2E_VISUAL=app` de clôture.
- [ ] axe 0 (RUF-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré en CI.
- [ ] Vitrine intacte ; RUF-T1 vert.
- [ ] Anciens composants sans appelant supprimés (liste de A) ; reliquat repris soldé ou reporté par écrit.
- [ ] Revue groupée soldée ; I-4 au commit de clôture si S l'exige ; `check-security-review.ts` sur la plage du
  jalon : aucun commit sans marqueur.

## Écarts, décisions ouvertes, risques
- Questions des fiches (E03-Q1 à Q21, E10-Q1 à Q23) : soldées par F0, P, A, B, S et 00 (D96). Déjà tranchées :
  RU-23 (site interne, `RUD-07a`), RU-26 (principe), RU-27 (D88), RU-31 (fonction), RU-32, RU-33, RU-36 (D87, D89) ;
  E10-Q17 servie (`RUD-07` : `GET /v1/me/brand-profile/creator-view`).
- Sans service d'API (RUF n'en ajoute aucun) : domaine attendu par réseau (E03-Q6 : message `issues.wrong_network`
  actuel) ; réseau d'un format de marque (`E10a` l. 152 : préfixe du code, contrainte `formats_network_prefix` de
  `0201`, à confirmer par A) ; secteur réglementé du profil ; tranches des comptes non principaux (RU-33).
- Reliquat repris (`21` §8 ; `lot3bis-plan.md` l. 42-48) : L2BT-4 (échec d'enregistrement de M2, e2e) et L2BT-5
  (largeurs de M2, FR et EN) en 08 ; EC-L2C-15-1 (libellés membres) en 01 ; RUBS-4 (C24 : filtre de sortie ou RLS et
  test serveur) en 02, 08 ; RUBS-5 (`href`, `src` en https dans les contrats) au premier `href` servi, selon A et S ;
  copies `SaveStatus` (RUB) en 02, 08 ; `ErrorNotice` sous un champ (`VerificationLineState`,
  `BrandVerificationBlock`) en 04, 09 ; « à compléter » par la seule couleur (C41) selon F0 Q6 ; AP4 (« À corriger »
  contre « Refusé ») par P ; RUET-13 (`--color-border-selected` non lu) par B ; `ScoreGauge` gardé pour RUF (RUE).
- Avis à venir : juriste (D34), RGPD (Lot 6 : étiquettes de couche, visibilité dans la recherche, consentement de
  marque) ; aucun ne bloque `main`.
- Risques : route partagée par deux rôles et huit commits (forme de transition, soumission à chaque commit) ;
  assertions perdues dans `creator-profile.spec.ts` (799 l.), `brand-profile.spec.ts` (916 l.),
  `creator-portfolio.spec.ts` (251 l.), `member-shell.spec.ts` (1 385 l.) ; liens de l'accueil vers les ancres
  (`CreatorHome.tsx:229`, `:499`) ; saisie perdue au changement d'étape (pause de 600 ms) ; budget e2e ; débordement
  du pied à 375 (RU-36).
- Micro-écarts `EC-RUF-*` : inscrits ici en fin de commit, au choix le plus sûr.

## Revue
