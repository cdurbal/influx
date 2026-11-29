# Exécution du jalon RUC
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | Réponse du 2026-11-28, mot pour mot : « F0 : 1. Oui, démarrage accordé, sans avancer R2B ni R2C en même temps dans le même dossier. 2. Rouge. 3. Un seul fil. 4. Accordé par principe ; liste fermée issue de A, que je valide avant le commit 00 ; tout effet hors liste arrête le jalon. 5. Pile Supabase locale disponible. 6. Oui, chevron au repos sur toute pastille à menu, membres et backoffice. » |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | 38 jumeaux : 01×19, 02×10, 03×2, 06×4, 07×3 ; classes BO à part ; C59 par adaptateurs ; RU-20 = D88 ; effets E0-E8, M1-M2 à valider (F0 Q4) |
| B | B.md | arbitrage | opus | high | expert-ux | fait | Chevron hérité ; Pager écrit si total ; D74 gardée ; C59 : colonne avant dossier, sans lien (RUC) ; zone sans fond, ⬥ ; 7 effets §8 pour F0 Q4 |
| 00 | 00.md | commit | sonnet | medium | expert-ux | fait | Liste F0 Q4 validée (« /jalon-run ruc valider 00 » ; archi §5 corrigée par UX §8) ; D91 ; réponses `06a` §5 ; aucun EN |
| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | 19 jumeaux : .tsx identiques, seules les classes diffèrent (G8b) ; planche BO, G-2 à G-6 ; compteur en retard rouge ; `next.config.ts` : I-4 à poser en R |
| 02 | 02.md | commit | sonnet | high | dev-react-node | fait | 10 jumeaux ; E1, E2 ; radio : note vide masquée ; identité jamais en `<form>` ; fondateur 29-11 : « effets de 02 acceptés » (focus au champ, note sans gras) |
| 03 | 03.md | commit | sonnet | high | dev-react-node | fait | Lien + doubles hors clavier ; 1re col. = État ; cellule : `DENSE_RAISED_CLASSES` ; M2 ; fondateur 29-11 : « effets de 03 acceptés » (2 textes, focus) |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | Un `<nav>` ; compteurs non servis ; CA04 → RUD ; CA10 (`?`), CA12 → RUJ ; 3 alias ; fondateur 29-11 : « effets et renvois de 04 acceptés » |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | C59 : 3 adaptateurs, colonne avant dossier, aucun lien ; décision au dossier ; crochets, journal, serveur : diff vide ; C60 sans appelant ; collant top-9 |
| 06 | 06.md | commit | opus | high | dev-react-node | fait | Zone E13 sans fond ; violet dans `identified-view-classes` seul (G-9) ; C53, C61 sans appelant ; 1 ouverture = 1 `account_read` ; C35, C36, C40, C66 livrés |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | 38/38 jumeaux ; aucune identité hors C62 ; bloquée → RUK ; 2e `<nav>` ancien → R ; fondateur 29-11 : « effets et renvois de 07 acceptés » |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | C67 : modale, touches arrêtées, page liée au chemin ; réduction pendant l'ouverture non testée → R ; fondateur 29-11 : « effets de 08 acceptés » |
| U | ux.md | ux | sonnet | high | expert-ux | fait | 0 bloquant, 6 jalon (U-J1 à J6), 4 avant prod, 6 plus tard ; sans navigateur, axe non prouvé ; correctifs à arbitrer AVANT F1 |
| A2 | A2.md | arbitrage | opus | xhigh | architecte | fait | D92 : la zone défile, pas la fenêtre ; jetons dérivés, sans JS ; fondateur 29-11 : « /jalon-run ruc A2 oui, E-a et E-b acceptés » (ajoutés à fix-1) |
| fix-1 | fix-1.md | fix | opus | high | dev-react-node | fait | Zone défile, fenêtre jamais (document = fenêtre) ; colonne top 32, borne zone−64 ; rappel `auto 1fr` ; EC-1 `lg:relative`, EC-2 marge hors focus |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | Anneau de ligne porté par les cellules, filet vert intact ; lien sans anneau, vu Firefox et WebKit (planche) ; `outline-hidden` : gardé en couleurs forcées |
| fix-3 | fix-3.md | fix | sonnet | medium | dev-react-node | fait | Page gardée : prise en charge dite « éventuelle » ; même phrase dans `fr.ts`, `17b` §1.7, `modele-ux` §7.2 ; aucun autre effet ni EN |
| fix-4 | fix-4.md | fix | sonnet | medium | dev-react-node | fait | C59 32/48 (dossier 704 à 1 440) ; C67 24/24/32 ; retards des files sur `bo-sla-overdue-text`, même valeur ; drapeau de titre sans e2e |
| F1 | F1.md | fondateur | — | — | fondateur | fait | Fondateur 29-11, mot pour mot : « /jalon-run ruc F1 oui, écarts accordés, effets acceptés » (validation sur `staging`) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | RUCT 0/4/3/4, RUCS 0/1/2/3 (bloquant/jalon/avant prod/plus tard) ; fix-5 à fix-7 ; RUCT-4 (budget) et RUCS-1 (I-4 : 87a52036) à C |
| fix-5 | fix-5.md | fix | sonnet | high | testeur | fait | Zone lue aux trois lieux (`support/work-zone.ts`), aucun écran rouge ; cas neuf +0,4 s ; fondateur 29-11 : « valider fix-5 fix-6 fix-7 » |
| fix-6 | fix-6.md | fix | sonnet | high | dev-react-node | fait | Un `<nav>` ; sans voisine, aucun pied ; fondateur 29-11 : « pagination P », puis « effets de fix-6 acceptés » (position au centre, boutons aux bords) |
| fix-7 | fix-7.md | fix | sonnet | high | testeur | fait | `bo-ui.test.ts` : 33 cas, plancher 33 ; valeurs BO par jetons, écart au membre prouvé ; `src/` intact ; fondateur 29-11 : « écrire les tests » |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | critère coché ; check + e2e verts ; `lot3bis-plan.md` non archivé ; fondateur 29-11 : « dépassement du budget e2e accordé » |
