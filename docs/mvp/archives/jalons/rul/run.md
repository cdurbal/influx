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
| C | cloture.md | cloture | sonnet | medium | — | fait | 2026-12-19 : RUL et Lot 3bis clos, 9 critères prouvés + F1 « validé » ; visuel 138/138 ×2 ; e2e 383/383 ; reliquat au §8 ; attestation à part |

## Mesures de clôture (C, 2026-12-19)
- **`pnpm check`**, vert en plusieurs temps, base locale remise à zéro avant : format, types, lint, unitaires (domain 217, contracts 195, test-kit 313, backoffice 708, web 1650, api 2148) verts ; base 4205/4206, le rouge (`t9-evidence-unreachable`, balayage des routes, délai de 60 s) vert rejoué seul (19/19) ; `pnpm build` et `test:artifacts` (43, 56) verts.
- **`pnpm test:e2e`** : 1er passage rouge sans `db:publish-terms` après la remise à zéro ; 2e : 379 verts, 1 rouge (`brand-creator-shortlists.spec.ts:620`, focus après création d'une liste, intermittent), 3 non lancés ; rejeu complet sur base neuve : **383/383** (10,8 min), planchers tenus.
- **`E2E_VISUAL=app`** : une première passe à 103/138, les 35 couples du backoffice rouges sur la seule bande « Contrôle par les pairs indisponible » (aucun second administrateur actif après les e2e) ; un administrateur de test réactivé dans la base **locale** ; puis **138/138 et 138/138**.
- **Budget e2e** : annexe § Tests, 945 s contre 953 s, tenu.
- **CI** : `2b25f253` verte (run 50492565365) ; la clôture et l'attestation partent au prochain push.
- **I-4** : attestation `security-reviewed: 2026-12-19 covers 79b961b7`, commit à part après la clôture.
