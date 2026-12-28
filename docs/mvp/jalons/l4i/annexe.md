# Jalon L4I — annexe

## Tests
| Identifiant | Ligne | Niveau | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| L4I-T1 | 01 | base | TB1, TB2, TB3, TB7 ; CA37, CA41, CA82 à CA84 ; charge brute de l'autre partie identique avant `available_at` (lignes, compteur, ordre, activité, non-lus) ; plafond 10 sous concurrence ; libellé `autre` sans commentaire refusé | 14 |
| L4I-T2 | 02 | base | Contrôle unique sous concurrence ; refus typé sans message (CA39) ; `document.available` à la mise à disposition (CA40) ; fil clos non rouvert ; file 11 et SLA en table ; alerte de dépassement ; lecture non participante motivée et journalisée ; RG75 sur dépôt, contrôle, mise à disposition, téléchargement | 12 |
| L4I-T3 | 03 | route | T9.2 à T9.5, T9.8, T9.9 étendus aux documents ; CA36 (`.docx`, PDF) ; CA38 (nom porteur d'un numéro, jamais rendu, déposant compris) ; T14 (404 unique) ; T15 (débits) ; aucun hôte, clé ni `x-amz-` dans réponses et journaux | 14 |
| L4I-T4 | 04 | route | Dépôt et contrôle d'agent ; 409 nommé au second agent ; file 11 : prise exclusive, libération ; nom d'origine pour l'agent seul ; lecture non participante sans motif refusée | 8 |
| L4I-T5 | 05 | vue | États de `17` §4.8 (vide, chargement chiffré, erreur, plafond, refusé, succès) ; phrase de RG65 par canal ; aucun nom de fichier rendu | 10 |
| L4I-T6 | 06 | vue | Carte « À contrôler », décision typée, conflit ; file 11 et ses états (`17b` §2.8) | 8 |
| L4I-E1 | 07 | e2e | Commun retenu puis transmis ; aparté lu aussitôt, invisible de l'autre ; PDF refusé | budget 10 s |

T20 (part documents) = L4I-T1 + L4I-T2 ; T9 étendu = L4I-T3. Suite base complète à 01 et 02 (migrations, RLS).

## Critère de fin
- [ ] P11 close : avis `expert-cybersecurite` écrit (`modele.md` §1), `12` Q5 et `03` E1-11 mis à jour — preuve : sha.
- [ ] Document invisible de l'autre partie avant contrôle, reçu après — L4I-T1 (TB1), L4I-E1.
- [ ] Aparté : jamais lu par l'autre partie, aucune file — TB2, L4I-E1.
- [ ] Nom d'origine jamais servi à un membre — TB7, CA38 (L4I-T3).
- [ ] T9 tenu pour les documents (sniff, EXIF, clé, quotas, aucune URL) — L4I-T3.
- [ ] RG75 : quatre faits journalisés — L4I-T2.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; e2e ≤ 10 s ; CI de `main` verte au push de clôture.
- [ ] I-4 : migrations de 01 et 02 couvertes par la revue de sécurité.
- [ ] Compartiment R2 de `staging` en place si A en crée un (action du fondateur, F).

## Écarts, décisions ouvertes, risques
- **P11** : seule décision bloquante ; refus du veto ⇒ arrêt en A, ligne F, aucune ligne de code.
- **10 Mo contre 8 Mio** (`04` §5.7.2) : tranché en A ; si la valeur change, RG68, `04` et les libellés suivent à la
  clôture.
- **Compartiment R2** : en créer un sur `staging` ou `production` est une action du fondateur ; la doublure
  `s3-double` couvre local et CI.
- **Progression chiffrée** (`17` §4.8) : `fetch` ne donne pas l'envoi ; prévoir `XMLHttpRequest` derrière la même
  couche d'API.
- **Ré-encodage** : coûteux en mémoire ; borne de concurrence de `platform/images.ts` réutilisée.
- **Conservation** : 3 ans après clôture (`04` §9) ; la purge des objets n'est pas de ce jalon (Lot 6).

## Revue
*(rempli par `/jalon-run` : L4IT-n, L4IS-n, une ligne chacun)*
