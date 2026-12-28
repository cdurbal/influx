# L4I-F — décisions du fondateur

Questions de la ligne A (`modele.md` §9), recopiées mot pour mot par A avec options, recommandation et effet sur les
lignes 01 à 07. Si §9 dit « aucune », cette ligne passe à `ignoré` avec la note « aucune question ».

P11 est close par A (`modele.md` §1, §2) : avis `expert-cybersecurite` accepté sous conditions vérifiables, aucun
risque renvoyé au fondateur ; 8 Mio au lieu de 10 Mo (alignement technique de `04` §5.7.2). Une seule question.

**Q1** « Créez-vous le compartiment R2 privé `influx-staging-message-documents` (`r2.dev` désactivé,
`AbortIncompleteMultipartUpload` à 1 jour) et lui étendez-vous les jetons `influx-staging-api` et
`influx-staging-worker` ? Celui de `production` suivra son ouverture. »

| Option | Effet |
|---|---|
| (a) **oui (recommandé)** | Lignes 01 à 07 inchangées, locales et CI sur la doublure `s3-double` ; sur `staging`, le dépôt répond 503 jusqu'à la création ; une ligne au runbook `staging` et aux prérequis de `production` |
| (b) non | Dépôt dans `portfolio` sous `conversation/` (comme les photos de campagne, D99) : 01 et 03 changent de clé et de compartiment ; `03` E1-2 rompu (un document privé dans le compartiment lu par les routes de marque) ; en sortir demandera une copie des objets |

Ne bloque aucune ligne : 01 à 07 se codent et se testent sans le compartiment réel.

Réponse du fondateur : Q1 : (a) oui, approuvé par le fondateur le 2026-12-28 ; le compartiment et l'extension des jetons restent à sa charge.
