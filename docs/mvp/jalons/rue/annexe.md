# Jalon RUE — annexe

## Tests
Identifiants des fiches (`E11.1-T01`… `E20.7-T01`, §7 de chaque fiche) ; ce tableau en donne le niveau et le
commit. `RUE-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E11.1-T01 à E11.3-T02 | e2e, visuel, axe | 02 | Porte, e-mail, connexion ; erreur effacée à la frappe (U25) ; langue sans perte (D66) |
| E11.4-T01 à T05 | e2e, unitaire | 03 | Phrase, champ unique, collage, compte à rebours (RG50), canal de secours (RG65) |
| E11.5-T01 à E11.7-T02 | e2e, unitaire | 04 | Manques et focus (C20), CGU et consentement non pré-cochés (RG23, RG24), RG67, session fermée (E11-Q22) |
| E01.1-T01 à T05 | e2e, unitaire | 05 | Tâches, compteur, verrous (`member-home-view`), brouillon avant publication (D86), chargement, erreur |
| E01.2-T01 à T05 | e2e, unitaire | 06 | Accueil créateur, manques par rubrique, liens, sans « € » |
| E20.1-T01 à E20.5-T02 | e2e, unitaire | 07 | Menu, une seule `nav`, enregistrement au fil (selon A), RG34, RG95, RG143, RG144 |
| E20.3-T01 à T03 | e2e, unitaire | 08 | Adresse avant code frais, RG57, RG58, U33 |
| E20.6-T01 à E20.7-T01 | e2e, unitaire | 09 | Export, téléchargement, suppression dans le repli (D72, E20-Q16) |
| RUE-T1 | unitaire | 02 à 09 | Clés réglementaires (invariant 4) : valeurs FR et EN égales à celles d'avant le jalon (instantané lu par test) |
| RUE-T2 | e2e | 04 | Envoi marque : corps de requête strictement égal à `advertiserSignupBodySchema` (E11-Q15) |
| RUE-T3 | visuel | 02 à 09 | Couples N1 à N3 de chaque état de maquette, `E2E_VISUAL=app`, 4 largeurs de `R05` §2 |
| RUE-T4 | e2e | 09 | Écrans sans maquette : 404, erreur, compte interne, suspendu, déconnecté, supprimé, CGU bloquantes |
| RUE-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, en FR et en EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `artifact-floors.ts` relevés au commit.
Budget e2e (CI) : 02 +3 s, 03 +3 s, 04 +4 s, 05 +2 s, 06 +2 s, 07 +3 s, 08 +1 s, 09 +2 s = **+20 s** ; un
dépassement est un arrêt (le fondateur accorde ou on regroupe les cas). Visuel : local seul (+0 s CI) sauf A.

## Critère de fin
- [ ] Les 16 écrans refondus en entier, FR et EN : liste écran → commit → spec (preuve : table dans `run.md`).
- [ ] Inscription marque et créateur jusqu'à l'accueil, FR et EN, validée sur `staging` par le fondateur (F1).
- [ ] Chaque `CA` des six fiches couvert par un test nommé (table CA → test, preuve : `Grep` des identifiants).
- [ ] N1 à N3 : 0 écart non accordé ; écarts accordés en `R06b` §7 avec l'accord F1.
- [ ] axe 0 (RUE-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré ≤ +20 s.
- [ ] Invariants 2 à 4 : `git diff <ouverture>..HEAD --stat` des chemins interdits vide ; RUE-T1 vert.
- [ ] Reliquat RUBT-7, RUBS-4, RUBS-5, L2AT-2, L2AT-3 soldés ou reportés par écrit (A) ; anciens composants
      sans appelant supprimés (liste dans `run.md`).
- [ ] Revue groupée soldée ; I-4 attesté si un commit l'exige (S).

## Écarts, décisions ouvertes, risques
- Ouvertes avant le code : **aucune** (soldées le 2026-12-02 par F0 et RUE-P, A, B, S ; `RUE-00`, D94). Restent hors code :
  relecture des textes anglais (RU-14) à F1 ; avis RGPD et juriste avant `production` (RU-30, RU-02, D34, D63) ; accord du
  fondateur à F1 sur les écarts E01-Q20 et E11-Q15 (`06b` §7).
- Déjà tranchées : RU-17 (`h1` 20 px du compte, D88) ; RU-27 (états non dessinés, D88) ; RU-30 principe (D87) ;
  RU-38 et RU-29 écarts accordés (D87).
- Risques : premier câblage des composants RUB (liens, RUBT-7) ; enregistrement au fil et rafale `lead.updated`
  (E20-Q3) ; nombreuses specs e2e réécrites (`member-shell`, `brand-profile`, `account`) : perte d'assertion ;
  budget e2e serré ; recette d'inscription sur `staging` = envois réels (D70).
- Micro-écarts `EC-RUE-*` : inscrits ici en fin de commit, au choix le plus sûr.

## Revue
