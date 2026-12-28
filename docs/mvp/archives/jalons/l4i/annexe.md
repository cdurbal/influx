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
- [x] P11 close : avis `expert-cybersecurite` écrit (`modele.md` §1), `12` Q5 et `03` E1-11 mis à jour — preuve : `cac8913c`, clôture `12` Q5, `03` E1-11.
- [x] Document invisible de l'autre partie avant contrôle, reçu après — L4I-T1 (TB1), L4I-E1 (`b1d5cbe9`) ; base 4985/4985.
- [x] Aparté : jamais lu par l'autre partie, aucune file — TB2 (L4I-T1), L4I-E1.
- [x] Nom d'origine jamais servi à un membre — TB7, CA38 (L4I-T3) ; reste L4IT-6 (autre partie après transmission, e2e) au reliquat.
- [x] T9 tenu pour les documents (sniff, EXIF, clé, quotas, aucune URL) — L4I-T3, polyglottes `fix-2` (`c251e315`).
- [x] RG75 : quatre faits journalisés — L4I-T2.
- [ ] `pnpm check` : typecheck, tests (4985 cas base), build et artefacts verts ; format et lint rouges sur deux fichiers locaux non versionnés seulement. `pnpm test:e2e` : 409 cas, verts après correction de deux tests (autorisation `documents` de `account-creator`, `Transmettre` de L4I-T6) ; e2e ≤ 10 s **non tenu** en suite complète (L4I-E1 10,2 s, 9,6 s avant `fix-3`), plafond dur de 20 s tenu ; CI de `main` : au push de clôture (`21` §8, L4I-CI).
- [x] I-4 : migrations de 01 et 02 couvertes par la revue de sécurité (ligne R, I-4 conforme) ; attestation `security-reviewed:` en commit séparé.
- [ ] Compartiment R2 de `staging` en place si A en crée un (action du fondateur, F) : **non confirmé** ; au reliquat (`21` §8, L4I-R2), le dépôt répond 503 sur `staging` jusqu'à sa création.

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

**Verdict (ligne R, 2026-12-28, plage `568edc96^..f46f6309`).** `testeur` : 0 bloquant, 3 jalon, 3 avant production,
3 plus tard. `expert-cybersecurite` : 0 bloquant, 0 jalon ; I-4 conforme (0444, 0445), conditions C1 à C6 de P11
tenues dans le code ; 3 avant production (dont `L4IS-1` = `L4IT-1`), 4 plus tard, 1 à surveiller. UX (`ux.md`, ligne
U) : 0 bloquant, 3 jalon, P1 à P4 avant production, 3 plus tard. Correctifs, **à valider par le fondateur** : `fix-1`
(`L4IT-1`), `fix-2` (`L4IT-2`, `L4IT-3`), `fix-3` (`L4IU-J1` à `J3`) ; le reste au reliquat (`21` §8, clôture étape 4).

**Jalon** (une ligne `fix` chacun)
- `L4IT-1` = `L4IS-1` · jalon, **bloquant pour `production`** · `fix-1` : aucune purge des dépôts de documents.
  `ops.claim_storage_purges` et `ops.complete_storage_purges` (dernière version 0340 l. 925-1190) ignorent
  `messaging.document_uploads` ; `document_uploads_stale_idx` (0444 l. 253-255) ne sert à rien ; EC-L4I-01-5 (0444
  l. 62-63) renvoyait la purge au worker, aucune ligne ne l'a écrite (`maintenance/storage-purge.ts`,
  `repository.ts:195-240`). Scénario : une écriture interrompue laisse une ligne `uploading` qui tient une place du
  plafond de 10 pour toujours (rejeu de la même clé : 409 `upload_in_progress` sans fin, EC-L4I-01-3) et garde ses
  textes libres (`label_comment`, `original_filename`) ; l'objet d'une ligne `purging` (`fail_document_upload`, 0444
  l. 985-1003) reste dans `message-documents`. Correctif : migration neuve (I-4), les deux portes de E-4 recréées
  avec une cinquième source (`uploading` depuis 15 min → `purging`, textes effacés ; objet supprimé ; `purged`) ; cas
  dans `tm1-storage-purge.test.ts`.
- `L4IT-2` · jalon · `fix-2` : condition C2 de P11 (`modele.md` §1, « polyglotte comprise ») non prouvée pour les
  documents (`apps/api/tests/images.test.ts:475-545` : fichiers propres seulement). Scénario : JPEG suivi d'une
  charge, signature PNG suivie d'un JPEG, RIFF/WEBP suivi d'un PNG ; rien ne prouve que le WebP stocké en est exempt
  ou que le relais le refuse. Correctif : trois cas `reencodeMessageDocument`, `expectNoMetadata` sur la sortie ou
  attendu `unsupported_type` / `undecodable`.
- `L4IT-3` · jalon · `fix-2` : « contrôle unique sous concurrence » (invariant 8, `12` cas limite 4) prouvé en
  séquence seulement (`db-tests/l4i-document-review.test.ts:818-860`). Scénario : deux agents décident au même
  instant ; rien ne prouve que le verrou de ligne de `decide_document` (0445 l. 862) sérialise les deux transactions.
  Correctif : test à deux connexions (approuver, transaction ouverte ; refuser, bloqué derrière ; patron
  `l4i-documents.test.ts:1482-1519`) : une revue au journal, une carte, le second `already_decided`.
- `L4IU-J1` · jalon · `fix-3` : « Transmettre » de la carte du fil agent agit d'un clic, sans image vue ni
  confirmation (`AgentDocumentCard.tsx:160-171`) ; désactivé avec raison écrite tant que l'image n'est pas ouverte,
  puis le panneau de confirmation de la file (`DocumentsDecision.tsx:70-105`).
- `L4IU-J2` · jalon · `fix-3` : focus perdu après « Déposer » et « Retirer », succès non annoncé
  (`DocumentComposer.tsx:311-343`) ; focus au champ de saisie, ligne `role="status"` (phrases de `ux.md` J2).
- `L4IU-J3` · jalon · `fix-3` : « 8 Mio » / « 8 MiB » affichés contre `modele.md` §2 (« 8 Mo ») ; « 8 Mo » /
  « 8 MB », web et backoffice.

**Avant production** (au reliquat)
- `L4IT-4` : frontières exactes d'un seul côté : 8 388 608 octets acceptés, 4 096 × 4 096 accepté, `output_too_large` à l'API.
- `L4IT-5` : budget e2e annoté (9,6 s sur 10 s), éclats de 7 min 30 non mesurés : à mesurer au premier run CI.
- `L4IT-6` : CA38, nom porteur d'un numéro non vérifié chez l'autre partie après transmission (ni e2e ni test API).
- `L4IS-2` : aucune borne des lectures relayées simultanées (`documents.ts:430-470`, 8 Mio plus base64) → sémaphore de
  lecture partagé avec les visuels (503 au-delà) et plafond par compte en base des téléchargements.
- `L4IS-3` : fastify 5.12.5 (`apps/api/package.json:37`), avis faible corrigé en 5.12.6 → ≥ 5.12.6, verrou rafraîchi avant la branche `release`.
- `L4IU-P1` à `P4` et contrôles en navigateur (a) à (c) : `ux.md` § Avant production, § À contrôler en navigateur.

**Plus tard**
- `L4IT-7` : `await inParty("send", discard)` non gardé au refus de ré-encodage (`documents.ts`) : ligne restée `uploading` (purgée par `fix-1`).
- `L4IT-8` : rôle backoffice hors agent et admin sur les 7 routes `/v1/bo/documents*`, à vérifier dans l'inventaire T14.
- `L4IT-9` : budget mémoire du ré-encodage de 8 Mio non mesuré.
- `L4IS-4` : `list_my_documents` rend le `label_comment` d'autrui (0444 l. 1189) → `case when is_mine then label_comment end`.
- `L4IS-5` : `agent_read_reason` sans limite d'âge de la session de lecture (0445 l. 236-247).
- `L4IS-6` : `decide_document` approuve sans preuve que l'agent a vu l'image (0445 l. 873-887) → exiger une ligne
  `document_downloads` de l'appelant (`fix-3` ne le tient qu'à l'écran).
- `L4IS-7` : file 11 sans débit par compte ni budget, liste non journalisée (`documents-queue-routes.ts:129-153`).
- `L4IU` plus tard : `ux.md` § Plus tard (carte refusée sans issue, repli « la marque », zoom sur mobile).
- À surveiller : `L4IS-8`, politique `documents_intro_owner_system_select` (0445 l. 181-183) sans session.

**I-4** : marqueur de la clôture (commit séparé) : `security-reviewed: 2026-12-28 covers 568edc96 a580a43c 0b8f0d4a
fbb3bfda cd4338f6 0ed92a54 b1d5cbe9`, plus les sha des `fix` (`fix-1` : migration, portes `SECURITY DEFINER`, `GRANT`).
