# L4I-U — constats UX : dépôt, carte, file 11
> `expert-ux` · 2026-12-28 · lu : `17:1329-1357`, `17b:587-640`, `17b:1115-1125`, `12` RG65 à RG74, `modele.md` §2 ; code :
> `apps/web/src/components/conversations/` (DocumentComposer, DocumentCard, document-card-view, use-document-draft),
> `apps/backoffice/src/components/` (AgentDocumentCard, DocumentsDecision, DocumentsEntryScreen, DocumentsQueueScreen),
> locales FR/EN. Aucun navigateur ici : mobile 375 px et 1 024 à 1 440 px non vus (voir fin).

**Bloquant : aucun. D46 et RG72 ne sont pas touchés** (arrêt non déclenché). Le nom de fichier n'est jamais rendu côté membre
(carte, brouillon, visionneuse ; téléchargement `<libellé>-<date>.webp`, `document-card-view.ts:357-360` ; miniature lue
localement). Il n'est dessiné qu'à l'agent (`AgentDocumentCard.tsx:133-135`, permis par RG69). Le front ne dessine que ce que
l'API sert : aucun emplacement pour un `pending` d'autrui (`documentEntryOf`, `:297-336`).

## Conforme
- Phrase RG65 mot pour mot selon le canal, FR et EN (`conversations.json:315-318`), dans la boîte d'ajout (`DocumentComposer.tsx:183`).
- Progression : `<progress>` et « Envoi : 42 % » écrit, annulation qui garde le choix (`:294-319`, `use-document-draft.ts:127`).
- Erreurs nommant la contrainte, choix et libellé conservés (`:100-115`) ; `ErrorNotice` en `role="alert"` ; plafond sans parler
  de l'autre partie (`fr:393`).
- « En cours de contrôle » (horloge + texte), refus (alerte + motif écrit + « Visible de vous et d'INFLUXX ») : jamais la
  couleur seule (`DocumentCard.tsx:72-91`).
- Image en grand : `<dialog>` modal, Échap, focus au titre puis rendu à l'ouvreur (`use-modal-dialog.ts`).
- Contrastes calculés sur les surfaces réelles : avertissement `#ffb020` sur carte `#121413`, secondaire `#b4bbb7` sur
  `#1a1d1b`, barre `#1dd68a` sur `#0a0b0a` : tous au-dessus de 4,5:1 (3:1 pour la barre). Aucune valeur en dur.
- File 11 sur `QueueTemplate` : vignette, libellé, réf. MER, déposant, échéance, verrou ; ni nom de fichier ni commentaire.

## Jalon (à corriger avant la clôture de L4I)

**J1 — « Transmettre » d'un clic depuis la carte du fil, sans image vue ni confirmation.**
`AgentDocumentCard.tsx:160-171` appelle `decide("approved")` à l'appui ; l'image ne s'ouvre qu'avec « Voir l'image » (`:152-159`),
sans verrou ni confirmation. L'écran de la file, lui, prend en charge, lit l'image dans la page (`DocumentsBlocks.tsx:113-155`)
et demande une confirmation (`DocumentsDecision.tsx:70-105`). Scénario : l'agent parcourt le fil et appuie par habitude sur
« Transmettre à la marque » ; le document devient lisible de l'autre partie, un contrôle ne se prend qu'une fois (RG73), et
aucune lecture d'image n'est journalisée pour ce contrôle. Correctif : « Transmettre » désactivé avec raison écrite
(`disabledReason` : « Ouvrez l'image avant de la transmettre. ») tant que l'image n'a pas été ouverte dans la session, et même
panneau de confirmation que la file (« Le document deviendra lisible par {partie}. Un contrôle ne se prend qu'une fois. »).
« Refuser » a déjà sa boîte à motif : rien à changer.

**J2 — Membre : le focus se perd après « Déposer » et « Retirer », et rien n'annonce le succès.**
`DocumentComposer.tsx:311-343` : l'aperçu qui porte le bouton focalisé disparaît au succès ou au retrait
(`use-document-draft.ts:119-125`, `165-168`) ; le focus tombe sur `body`. Le succès (« la carte du document dans le fil »,
`17` §4.8) apparaît ailleurs, sans annonce. Scénario : au lecteur d'écran, on dépose et on n'entend rien. Correctif : au succès
et au retrait, focus sur le champ de saisie, plus une ligne `role="status"` du composeur : « Document déposé. INFLUXX le
contrôle avant de le transmettre. » (commun) / « Document ajouté à l'échange privé. » (aparté) / « Document retiré. » ; EN :
« Document uploaded. INFLUXX checks it before passing it on. » / « Document added to the private exchange. » / « Document
removed. ». Le même bloc annonce le passage de « en cours de contrôle » à « transmis » quand la liste sondée change.

**J3 — Taille affichée « 8 Mio », contre la décision de A.**
`modele.md` §2 : « affichés "8 Mo" ». Le code dit « 8 Mio » (`fr/conversations.json:326,390` ; `fr.ts` backoffice `6469`, `6494`)
et « 8 MiB » en EN (`en:326,390`). « Mio » est un jargon pour un créateur sur mobile. Correctif : « 8 Mo au plus » / « 8 MB at
most », dans l'aide et dans l'erreur ; la limite reste celle du serveur.

## Avant production
- **P1** `DocumentComposer.tsx:322-333` : après un échec non réessayable (plafond, quota, fil clos, type), « Déposer le document »
  reste actif et rejoue une requête vouée à l'échec. Le masquer hors `isDocumentRetryable`, garder « Retirer ».
- **P2** Message « type » (`fr:389`) muet sur le PDF, cas le plus courant (`12` RG68). Ajouter : « Pour un PDF, déposez une capture
  ou collez le texte dans le message. » / « For a PDF, upload a screenshot or paste the text in your message. » (reste dans INFLUXX).
- **P3** File 11 : filtre « Libellé » absent (`DocumentsQueueScreen.tsx:96-98`, `17b` §2.7) ; vignette = pastille d'icône
  `role="img"` répétée à chaque ligne (`:47-54`) : la passer en `aria-hidden`. Une vraie vignette relève de A et de L4I-04.
- **P4** Boîte d'ajout : un champ manquant donne une alerte unique en bas (`:241-243`), non liée au champ ; sur 375 px la boîte
  défile et l'alerte peut rester hors de vue. Donner le focus au premier champ en défaut.

## Plus tard
Carte refusée sans issue (« Vous pouvez joindre une autre image. ») · `AgentDocumentCard.tsx:79` repli `?? "la marque"`
inatteignable, préférer « l'autre partie » · zoom de l'image sur mobile.

## À contrôler en navigateur (non vu ici, `dev-react-node`)
(a) 375 px membre : pied du composeur sans masquer l'audience, boîte d'ajout sans défilement horizontal ; (b) 1 024 à 1 440 px
backoffice : sept colonnes de la file sans coupe, noms longs sans débord ; (c) parcours clavier complet, focus visible.

## Tokens et validation
Aucun nouveau token ni couleur. Rien pour le fondateur.
