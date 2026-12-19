# Exécution du jalon RUL
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | 2026-12-18 : « 1.oui 2.oui 3.repporter avant prod 4.oui » ; 05 exécutée, 79b961b7 en R, NVDA avant production |
| 01 | 01.md | commit | sonnet | high | dev-react-node | fait | 02b §4 soldé : 9 lignes migrées ou gardées (raison au corps) ; G-RU, RUL-T2 ; clés gelées sans lecteur gardées (leaveWarning, adminOnly, RG93) ; rendu constant |
| 02 | 02.md | commit | sonnet | high | testeur | fait | 16 couples ; 364 écarts en 14 causes ; seuil 120 lu en causes (fondateur 12-18) ; 5 causes lourdes relues à F1 |
| 03 | 03.md | commit | sonnet | high | testeur | fait | 11 couples ; 167 entrées en 12 des 14 causes ; NON_RECETTABLE 12 états, RUL-T5 ; E20.3 codes (609 l.) et E03.8 modif-4 (642 l.) > 600 |
| 04 | 04.md | commit | sonnet | high | testeur | fait | axe 0 sur 138 couples ; 4 états débordent à 320 px, listés (fix-1) ; AN-2 table de 33 lignes ; clavier ×4 ; +24 s |
| 05 | 05.md | commit | sonnet | medium | testeur | fait | 621 CA : 394 nommés (+4), 10 partiels, 217 sans preuve nommée dans rul/ca.md ; titres seuls ; RUL-T9 ; aucun CA D45/46/48/78 sans garde |
| M | M.md | commit | sonnet | medium | integrateur | fait | RUDS-6 report motivé : repos api 164 MB (2 % de 8 GB) lu sur staging ; charge non pilotable sans compte d agent (mot de passe+TOTP), RULT-M |
| 06 | 06.md | commit | sonnet | medium | expert-ux | fait | 07 §3 « État » : 81 écrans, aucun « fait » avant F1, réserves = 217 CA ; 09 : 11 composants, tous avec module |
| U | ux.md | ux | sonnet | high | expert-ux | fait | RULU-0 à 15 : revue sans navigateur ; 2 défauts JALON (fix-1, fix-2) ; causes à accorder et S02 à décider à F1 |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | RULU-1 vu au rendu : « Liée à » (pas le tri) ; champ borné à sa ligne, valeur coupée ; 3 entrées de reflux retirées ; 1280/1440 inchangés |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | RULU-2 vu au rendu (badge seul, 377 px) : `wrap`, phrase D46 entière ; 320-375 FR/EN ; liste de reflux supprimée ; aucune géométrie à relister |
| F1 | F1.md | fondateur | — | — | fondateur | fait | 2026-12-19 : couples accordés sauf 2 (fix-3, fix-4), RUH « Validés », réserves « Tout accepter », Lot 3bis « validé » |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | S02 en go sans chevron (prop chevron, jumeaux C11 identiques) : Manrope, 44 px ; reste accordé twin/geometry ; 6 écarts funnel submitted (fix-4) |
| fix-4 | fix-4.md | fix | sonnet | high | dev-react-node | fait | « Filtres » en sliders-horizontal, jumeaux C30 (backoffice aussi, G8) ; RUL tout accordé, 4 lignes RUK sans écart retirées ; couples 7/7 |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 11 constats : RULT-1 jalon (fix-5), RULT-2 avant production, RULT-3 à 8 et RULS-1 à 3 plus tard ; aucun bloquant ; 79b961b7 relu, attestation en C |
| fix-5 | fix-5.md | fix | sonnet | high | dev-react-node | fait | fondateur 2026-12-19 : « valider fix-5 » ; RULT-1 soldé : barre sans repère, table `group` sous sa section ; best-practice à 0, 138 couples verts |
| C | cloture.md | cloture | sonnet | medium | — | à faire | dernier jalon du lot : lot3bis-plan archivé, CLAUDE.md §10 |
