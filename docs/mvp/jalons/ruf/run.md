# Exécution du jalon RUF
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | 2026-12-05 : « oui à tout, 2 à F1, 7a, pile disponible » |
| P | P.md | arbitrage | sonnet | high | product-owner | fait | manques = missingRequired, compte vérifié hors étape ; aucun délai chiffré ; refusé = « À corriger » ; prénom marque révélé, pas interne |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | ?step= par pushState, état gardé, flush ; table étape/champ ; pages transitoires 02-06, 08 ; format au préfixe 0201 ; aperçu par rôle ; aucun href servi |
| B | B.md | arbitrage | sonnet | high | expert-ux | fait | aucun token neuf ; todo = manque après l'étape ; marque refusée → E10.6 ; badges wrap ; C41/C24 à ouvrir ; vérification en lecture, gestes à E14.1 |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | aucun veto ; 16 clés gelées ; site en marqueur T1 à ajouter (08) ; aucun href servi ; aperçu sans /me/brand-profile ; I-4 : 02, 04, 06, 08, 09 |
| 00 | 00.md | commit | sonnet | medium | product-owner | fait | D96 ; 06, 07, 17, 18 amendés ; 06b §7 : accords F0 seuls, §8 : écarts à soumettre à F1 ; 06 RG84 : textes à écrire en 01 |
| 01 | 01.md | commit | sonnet | high | expert-marketing | fait | textes.md ; 16 gelées intactes ; clés neuves `wizard.*` ; brand `save.*` intact (campagne) ; EC-RUF-01-1 à 6 (P, F1) |
| 02 | 02.md | commit | opus | high | dev-react-node | fait | assistant ?step= + étape 1 ; C41 ouvert, C24 intact (span caché) ; transition jusqu'à 07 ; T4 visuel reporté ; EC-RUF-02-1 à 5 |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | E03.2, repli (3) + compte lu ; couples étape 1 et 2 `submitted` ; tél. et compteur de l'étape 1 ; EC-RUF-03-1 à 6 |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | C44, un seul compte principal, bandes sur lui seul, vérification en lecture vers E14.1, aucun POST ; EC-RUF-04-1 à 6 |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | un réseau à la fois (C22) ; total = somme saisie existante, « Autres » servi et tu tant que la saisie diffère ; étape 4 gelée par elle-même ; EC-RUF-05-1 à 5 |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | C45 + dialogue C27, nom de fichier jamais lu ni montré ; consentement et visage mot pour mot ; droits 3 issues (RG73) ; aucun montant ; EC-RUF-06-1 à 5 |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | revue C20/C42, « Mon profil », étape seule ; états tenus ; course « ‹ Compte » corrigée ; couples E03.6-8 submitted ; EC-RUF-07-1 à 6 |
| 08 | 08.md | commit | opus | high | dev-react-node | fait | C41 marque ?step=1..3 ; C46 : formats visibles seuls envoyés (RU-32) ; site interne, marqueur T1 ; C24 ; transition jusqu'à 09 ; EC-RUF-08-1 à 5 |
| 09 | 09.md | commit | sonnet | high | dev-react-node | fait | revue E10.4, envoyé E10.5, profil E10.6, étape seule E10.7 ; 8 états ; aperçu creator-view seul ; 5 couples submitted ; EC-RUF-09-1 à 6 |
| U | ux.md | ux | sonnet | high | expert-ux | fait | changement demandé : fix-1, fix-2 |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | pied C41 <768 posé par `data-wizard-foot` + env() ; hauteur mesurée pour réserve et scroll-padding ; zone de geste émulée CDP ; C39 non corrigé |
| fix-2 | fix-2.md | fix | sonnet | medium | dev-react-node | fait | notice et annonce au premier saved/idle après flush, rien à retrying ; clés intactes ; e2e +1,2 s ; valider fix-1,fix-2 (2026-12-06) |
| F1 | F1.md | fondateur | — | — | fondateur | fait | 2026-12-06 : « oui à tout, écarts accordés, textes anglais validés » ; écarts en 06b §7 ; AP3, AP5, AP6 adoptés, à joindre aux correctifs de R |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant ; 9 jalon (RUFT-1 à 8, RUFS-1) + AP3, AP5, AP6 → fix-3 à fix-8 ; 5 avant prod., 6 plus tard ; aucun veto ; lecture /me/brand-profile admise |
| fix-3 | fix-3.md | fix | opus | high | dev-react-node | fait | todo en text-tertiary ≥ 3:1 (carte, page) ; « À demander » neutre (brandToRequestToneOf) ; « Facultatif ({n}) » FR/EN ; aucun token, gelées intactes |
| fix-4 | fix-4.md | fix | sonnet | high | testeur | fait | ruf() granted, garde par RUF_CAUSES (41) et borne 300 ; dates E14.1/E14.3, E03.5, E03.8 à MOCKUP_INSTANT ; 2 passes vertes ; 2e jour à C |
| fix-9 | fix-9.md | fix | opus | high | dev-react-node | fait | cause : manques lus avant la réponse du flush, réponses croisées périmées ; boutons après flush, progrès au plus récent départ ; marque idem ; EC-RUF-fix-9-1..3 |
| fix-10 | fix-10.md | fix | sonnet | high | dev-react-node | fait | une ligne C44 ouverte (openId), saisies gardées ; arrivée : erreur d'abord ; aucune ancre C44 ; erreur tardive n'ouvre plus ; EC-RUF-fix-10-1..3 |
| fix-11 | fix-11.md | fix | opus | high | dev-react-node | fait | écran publie ses étapes (contexte membre), colonne 3e niveau, un aria-current ; segments lg:hidden, E10.7 sans ; h1 page.title ; e2e 176 s (3,1 min avant) |
| fix-12 | fix-12.md | fix | opus | high | dev-react-node | fait | aperçu = « Mon profil » (bloc Publier, 5 Modifier, focus rendu) ; moment tenu par geste (heldScreenOf) ; /apercu redirigé ; E03.6, E03.7 retirés ; e2e −14 s |
| S-12 | S-12.md | revue | opus | xhigh | expert-cybersecurite | à faire | sans commit, sur les diffs de fix-12 et du shell de fix-11 : RUBS-4 aucun champ interne, RUBS-5 aucun href/src d'une saisie, aucune lecture neuve ; I-4 de fix-12 |
| fix-13 | fix-13.md | fix | sonnet | high | dev-react-node | à faire | D97 (6) : NetworkIcon, 9 glyphes CC0, linkedin et inconnu en Globe ; statuts variante A, aria-describedby ; verif.* au juriste ; D97 et 02 inscrits ; +2 s |
| fix-5 | fix-5.md | fix | sonnet | high | testeur | à faire | révisé RUF-X : RUFS-1 aucun lien http d'une saisie (aperçu, étape seule, E10.4 à E10.6) ; RUFT-4 aucun montant, FR et EN ; tests seuls, +1 s |
| fix-6 | fix-6.md | fix | sonnet | high | testeur | à faire | révisé RUF-X : RUFT-3 409, réseau, 503 (bloc Publier, envoi marque) ; RUFT-5 saisie puis Continuer, goBack, moment 3 ; RUFT-6 « ‹ Compte » ; +5 s |
| fix-7 | fix-7.md | fix | sonnet | high | testeur | à faire | révisé RUF-X : RUFT-8 identifiants dans les titres, tables CA → test ; sans alias, révision refusée, chargement/indisponible/hors ligne sur l'aperçu ; +3 s |
| fix-8 | fix-8.md | fix | sonnet | high | dev-react-node | à faire | révisé RUF-X : RUFT-2 axe sur assistant, aperçu, étape seule, marque ; 375 et 1 440, FR et EN ; cumul e2e ≤ 357 s en CI, sinon mesure et arrêt |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | |
