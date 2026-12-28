# L4I — modèle (ligne A, 2026-12-28)
`architecte`, `expert-cybersecurite` (veto), `expert-database`. Migrations : `0444` (01), `0445` (02).

## 1. P11 antivirus
**Décision.** Avis `expert-cybersecurite` : **accepté sous conditions vérifiables**, sans antivirus au MVP. Chaque
condition est un test, rouge = `production` bloquée :
- C1 PNG, JPEG, WebP seuls, premiers octets et décodeur d'accord ; PDF, SVG, GIF, HEIC refusés (T9.4, PDF en `.png`).
- C2 Seul le WebP ré-encodé (chaîne d'une pièce, D82 (2)) va dans R2 ; octets reçus jamais stockés, journalisés ni
  gardés après la requête ; sortie sans EXIF, XMP, ICC ni octet de queue, lue sur les octets (T9.5, polyglotte comprise).
- C3 Servi par `apps/api` seule, après la ligne de téléchargement, en relais JSON (`23` A4), `no-store`, `nosniff` ;
  aucune URL, hôte, clé ni en-tête R2 (T9.2, T9.7).
- C4 Décodeur borné : 8 Mio, 4 096² pixels, première page, `failOn: warning`, deux ré-encodages à la fois.
- C5 Contrôle humain avant transmission dans le commun ; quotas et plafond en base.
- C6 Aucun avis élevé ou critique ouvert sur `sharp` (libvips, libwebp) à chaque revue groupée.
Réouverture (`03` E1-9) : tout type non image, ou tout octet d'origine servi.
**Motif.** Le destinataire ne reçoit que des pixels ré-encodés par notre encodeur : une signature antivirale n'a plus
rien à reconnaître. Reste une faille de décodeur au dépôt, surface du logo, des pièces et du portfolio depuis L2B,
qu'un antivirus ne couvre pas. Gravité « à surveiller », non renvoyée au fondateur.

## 2. P11 taille et quotas
**Décision.** 8 Mio (8 388 608 octets) reçus au plus, limite de la seule route de dépôt (D82), et 8 Mio stockés ;
RG68 et `04` passent de 10 Mo à 8 Mio, affichés « 8 Mo ». `received_bytes` (tentative, décomptée) et `byte_size`
(WebP servi). E1-10 : ligne `message-documents` de `profiles.storage_quotas`, 20 dépôts et 80 Mio reçus par compte et
jour UTC, agents compris, décomptés avant décodage.
**Motif.** Une limite pour relais, compartiment et lecture ; 4 096² pixels tiennent dans 8 Mio ; les 10 Mo dataient
du PDF. Relever plus tard est additif.

## 3. Stockage
**Décision.** Compartiment R2 neuf `${R2_BUCKET_PREFIX}message-documents`, privé. Clé générée en base
`<conversation_id>/<document_id>.webp`, vérifiée par `storage.ts` avant tout appel (T9.3, T9.9). Ligne puis objet :
`messaging.document_uploads` (`uploading`, `stored`, `purging`, `purged` ; clé d'idempotence unique par conversation
et déposant) ; octets refusés : ligne supprimée ; écriture en échec ou `uploading` depuis 15 min : `purging`, purge du
worker (comme 0242). `documents` naît au stockage, même `id`. Aucun objet sans ligne ; un document stocké, refusé
compris, suit la conservation du fil.
**Motif.** E1-2 : `portfolio` est lu par les routes de marque, `verification-evidence` ne doit jamais l'être (T9.6).
`documents` reste sans état technique : les contraintes de `04` y tiennent sans condition.

## 4. Tables
**Décision.** `documents` selon `04` §5.7.2, plus : `object_key` générée (remplace `storage_path`), `content_type` =
type reniflé, `label_comment` 1 à 500 exigé sur `autre`, `original_filename` 1 à 255 sans contrôle, `width`,
`height`, `sha256`, prise (`claimed_by_agent_id`, `claimed_at`, `claim_expires_at`). Libellés : six (RG69), sans
contrat, devis ni facture ; motifs de refus : six (`04`). `document_downloads` append-only : document, conversation,
canal, compte, rôle, `purpose` (`member`, `participant`, `review`, `non_participant`), `reason_code` exigé pour
`non_participant`, session, `request_id`, date ; **ni URL ni `signed_url_expires_at`**. Plafond : 10 envois
`uploading` ou `stored` par conversation et déposant, tous canaux, déclencheur sous verrou consultatif. RLS forcée ;
**aucun `GRANT`** aux rôles membres, agent, admin (portes seules) ; politiques de `influx_intro_owner` portant la
session : partie, listes constantes de 0405, ses lignes ou `available_at` non nul ; agent `aal2`.
**Motif.** Invariants 1, 3, 6, 7 ; TB7 tient sans filtre.

## 5. Portes (`SECURITY DEFINER`, `search_path` vide)
**Décision.**
- Dépôt (`begin`, `discard`, `fail`, `store`) : partie active aux conditions d'écriture d'un message (blocage
  compris), commun ou son aparté ; agent participant actif, tout canal. Commun d'une partie : `pending` et
  `review_due_at` seuls ; sinon `available_at = created_at` et message système.
- Lecture membre : ses dépôts (état, motif, commentaire) ; ceux d'autrui si `available_at` non nul, datés de lui seul,
  sans `created_at`, contrôle, compte ni nom d'origine. Sinon : introuvable.
- Contrôle (agent `aal2`, `pending`, ligne verrouillée, prise vivante ou libre) : une fois ; le second reçoit
  `already_decided`, prénom et heure. Refus typé sans message. Acceptation : `available_at = moderated_at`,
  `document.available` même fil clos (la garde de 0405 laisse passer un message système).
- Lecture agent : participant, `suivi_de_l_affaire` ; non-participant, ligne de `conversation_access_log` de même
  session, compte, conversation et canal exigée, motif repris (journal de L4G lu seulement) ; preneur : `review`.
- Téléchargement : ligne écrite avant la clé ; si elle échoue, rien n'est servi.
**Motif.** C(23), C(24), C(51), RG71 à RG75, cas limites 4 et 5, fil clos.

## 6. `document.available`, `document.shared`
**Décision.** `system_params` `{document_id, uploader_role}`, écrits à la mise à disposition seule ; la porte membre
rend `document_id`, jamais un compte. Non-lus : comptés
si `uploader_role` n'est pas le rôle du lecteur. Activité : `on_message_inserted` inchangé, état de la mise en relation
intact. `notify_member_message` étendu : liste du canal sans le rôle déposant, e-mails `message.notification` ou
`message.private_notification` sans libellé, même cycle. Refus : connu du seul déposant, dans son fil, sans e-mail.
**Motif.** RG72, RG74 : aucun message avant la mise à disposition, l'invariant 1 tient par construction.

## 7. File 11
**Décision.** `queues` : `documents`, `{agent,admin}`, sans masse, verrou. `sla_policies` : prise 240, décision 480
minutes ouvrées ; `review_due_at = business_deadline('documents', created_at, 480)`. Entrée : `pending` du commun,
jamais un aparté. Prise exclusive de `claim_expiry_minutes`, libération. AL1, AL2, AL3 lues comme la file 8 (0421) ;
mention « fil clos ».
**Motif.** `15:324`, RG71, cas limite 4.

## 8. Routes et migrations
**Décision.** Membre : `PUT /v1/me/conversations/:id/documents?channel&label&key`, octets bruts, commentaire et nom
d'origine en en-têtes `x-influx-document-comment` et `-filename`, jamais dans l'URL, 10/min ; `GET …/documents` 60/min ;
`GET /v1/me/documents/:documentId/image` 240/min. Agent : mêmes formes sous `/v1/bo/` ; file `GET /v1/bo/documents`,
`POST …/:documentId/claim`, `/release`, `/decision`. Erreurs du portfolio, 413, 429 `upload_quota_exceeded`, 409
plafond, `already_decided` ou prise d'un autre, 503, introuvable sinon. `no-store`, `nosniff` ; aucune image en
réponse de premier niveau, donc ni `Content-Disposition` ni nom servi (le front nomme `<libellé>-<date>.webp`).
`0444`, `0445` : assertions de fin d'état, marqueur I-4.
**Motif.** `23` A4, D60, RG69 ; codes exacts au contrat de 03.

## 9. Questions pour F
**Q1** « Créez-vous le compartiment R2 privé `influx-staging-message-documents` (`r2.dev` désactivé,
`AbortIncompleteMultipartUpload` à 1 jour) et lui étendez-vous les jetons `influx-staging-api` et
`influx-staging-worker` ? Celui de `production` suivra son ouverture. »
(a) oui, recommandé ; (b) non : `portfolio` sous `conversation/` (D99).
Effet : (a) code et CI libres (`s3-double`), dépôt en 503 sur `staging` jusque-là ; (b) E1-2 rompu, sortie par copie.
