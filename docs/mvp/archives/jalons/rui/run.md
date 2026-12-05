# Exécution du jalon RUI
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | « 1 oui, un seul fil ; 2 oui ; 3 oui ; 4 oui ; 5 a ; 6 OK ; 7 oui » (2026-12-04) |
| P | P.md | arbitrage | sonnet | high | product-owner | fait | modele-po.md : aucune demande sans geste ; badges mot pour mot et datés ; aucun délai chiffré ; lien F0 5a hors aperçu marque ; aucune route ni champ |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele-archi.md : aucune route ni champ ; brand-campaigns lu une fois, fiche prête ; parents par commit ; RUDT-6 accordé (05) ; V/CodeBox retiré en 06 |
| B | B.md | arbitrage | sonnet | high | expert-ux | fait | modele-ux.md : E14 sans carte ; badge seul en 1re rangée de l'encadré (3 cases) ; RG96 ouvert avant dépôt (à S) ; aucun token |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | modele-secu.md : aucun veto ; 67 clés gelées ; nom de fichier jamais lu, même à l'envoi ; textes gelés ouverts ; seau 2 unités ; I-4 02 03 05 06 |
| 00 | 00.md | commit | sonnet | medium | product-owner | fait | D95 ; 17, 08 §J, 18 §12.8, 06a, 06b amendés ; 06 intact ; écarts F1 non inscrits en 06b §7 avant accord |
| 01 | 01.md | commit | sonnet | high | expert-marketing | fait | 67 clés gelées égales à fe1cfe8e ; 79 neuves, 8 modifiées, 12 retirées ; EN relu à F1 ; 03 : aucun chiffre servi par /v1/me/verification |
| 02 | 02.md | commit | sonnet | high | dev-react-node | fait | visite : 0 POST, demande au clic seul ; badges mot pour mot ; audience en liens jusqu'à 03 ; RUI-02-D1..D20 en F1 ; budget e2e à mesurer en CI |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | E14.3 une page ; C64 sans nom (slice) ; aucun chiffre à l'octroi (EC-RUI-03-1) ; hub audience en open ; RUI-T2 intercepté ; RUI-03-D1..D12 en F1 |
| 04 | 04.md | commit | sonnet | high | dev-react-node | fait | parent et retour « Mes vérifications » ; erreurs effacées à la saisie ; décision d'un retrait contesté non servie ; RUI-04-D1..D10 en F1 |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | E05b.1 : 1 lecture brand-campaigns, 404 unique, ni site ni contact (RUI-T3) ; C35 tel que livré (EC-RUI-05-1) ; RUDT-6 ; RUI-05-D1..D12 en F1 |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | parcours en gabarit E14, textes D34 intacts, 1 clé neuve ; V/CodeBox et BackToProfile partagé retirés ; spec +1,8 s en local pour +3 s |
| U | ux.md | ux | sonnet | high | expert-ux | fait | ux-constats.md : lu au code, rien vu à l'écran ; 3 « jalon » (fix-1 à fix-3), aucun bloquant ; RUI-0n-Dn en F1, accord recommandé |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | ownershipHeadOf : « condition remplie » si propriété établie, sinon état du compte à reconfirmer ; plancher 112 ; charter-headings laissé à la CI |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | refus d'un renouvellement : badge à rafraîchir au-dessus ; « Redéposer » si restart ou refresh, au clic seul ; plancher 115 ; aucun e2e neuf |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | contestLinks (vue) : retrait sous son bloc si un refus tient les gestes ; une seule décision inchangée ; plancher 15 ; couples E14.1 verts ; aucun e2e neuf |
| F1 | F1.md | fondateur | — | — | fondateur | fait | « les quatre points sont acceptés » (2026-12-05) : écrans, écarts N1-N3 (inscrits en 06b §7 par fix-4), anglais, états sans maquette |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | tests : 0 bloquant, 5 jalon, 2 avant production, 4 plus tard ; sécurité : 0 bloquant, 1 jalon, 3 plus tard ; aucun veto ; fix-4 à fix-7 |
| fix-4 | fix-4.md | fix | sonnet | high | dev-react-node | fait | 125 écarts RUI `granted`, en 06b §7 ; garde rétabli ; visuel : 11/13 exacts, 2 à largeurs datées (EC-RUI-fix-4-1) |
| fix-5 | fix-5.md | fix | sonnet | high | dev-react-node | fait | RUI-T5 : badge, 2 faits, more à l'écran ; fiche 404 sans brand-campaigns ; espace en unitaire ; axe FR 1440, EN 375 ; +1,1 s ; plancher inchangé |
| fix-6 | fix-6.md | fix | sonnet | high | dev-react-node | fait | refus E14.3 : lien et échéance ; renouvellement facebook refusé puis « Redéposer » jusqu’au draft ; 12 passages axe à 0 ; +1,5 à +3,2 s ; plancher inchangé |
| fix-7 | fix-7.md | fix | sonnet | high | testeur | fait | titres : aucun CA de E14 ni E05b.1 sans nom ; CA11, CA12 locaux seuls ; barre 60,4 px et non 57 (RUI-05-D9) ; partiels en annexe ; +0 s |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | critère coché ; check vert ; 346 e2e (2e passage) ; visuel 34/36 (EC-RUI-fix-4-1 reporté) ; CI 337 s contre 344 s ; I-4 attesté ; dossier archivé |

## Mesures de clôture (ligne C, 2026-12-05, sur `46c12868`)
**Totaux locaux** (pile Supabase locale).
- `pnpm check` : vert d'un trait (contracts 190, domain 217, test-kit 313, backoffice 538, web 1 263, api 2 130
  unitaires et 4 058 de base ; `test:artifacts` backoffice 43, web 56 ; planchers tenus).
- `pnpm test:e2e` : premier passage 342 verts, 1 rouge, 3 non lancés : axe `color-contrast` sur `.py-0`,
  `account.spec.ts:282` (E20.3-T03, « mon compte ») ; la spec seule 13/13, second passage complet **346 verts** (7,4 min),
  planchers tenus. Intermittent, cause non vérifiée (RUI-C-1).
- `E2E_VISUAL=app` : 34 verts, 2 rouges : `E14.1:hub` (S05, S07, S09) et `E14.3:audience-accordee` (S09), les deux de
  EC-RUI-fix-4-1 : mêmes éléments, largeurs à 1,2 px au plus des valeurs accordées (dates semées au jour réel, cause
  probable). Aucun écart d'un autre élément ; aucune tolérance touchée.

**Budget e2e (CI)**, étape « Browser journeys (Playwright) », éclats 1/3 · 2/3 · 3/3, contre la clôture de RUE :

| Run | Commit | Étape | Somme | Job le plus long |
|---|---|---|---|---|
| 47144145346 (RUE) | `dbabd65d` | 131 · 113 · 100 | 344 s | 4 min 45 |
| 47510731311 | `46c12868` | 109 · 132 · 96 | 337 s | 4 min 50 |

Écart −7 s pour +20 s admis : tenu, dans le bruit de la CI (mêmes réserves qu'à RUE ; 47508299859 : 324 s,
47430459689 : 322 s). Parcours : 340 → 343, 0 inattendu, 0 instable. Éclats sous 7 min 30, jobs sous 8 min.
**Par spec** (durées cumulées des blobs de 47510731311 ; RUE entre parenthèses, quand il l'a écrite ; les blobs de RUE
ont expiré) : account 13 parcours 19,5 s (22,7) ; journey-resume 7, 27,6 s (26,6) ; member-shell 24, 26,5 s (28,5) ;
state-board 14, 34,9 s (39,0) ; creator-campaigns 7, 15,2 s ; verification-creator 4, 19,2 s ; verification-hub 1,
2,6 s ; verification-lifecycle 1, 6,9 s ; verification-brand 2, 7,3 s (non écrites par RUE : écart non mesurable par
spec) ; total cumulé 544,0 s (546,9).

## Écrans, commits, specs
| Écrans | Commit | Specs |
|---|---|---|
| E14.1 « Mes vérifications », E14.2 propriété, C52 | `9bc11785` | `verification-hub`, `verification-creator`, `verification-lifecycle` |
| E14.3 audience, C64 | `7722e6cd` | `verification-creator`, `verification-lifecycle` |
| E14.4 contestation | `fc6d75f3` | `verification-lifecycle`, `dispute-view` |
| E05b.1 page de marque | `b02d8850` | `creator-campaigns`, `brand-page-view` |
| Parcours « Marque vérifiée » | `4147566e` | `verification-brand` |
Couples visuels : `e2e/visual/app.spec.ts`.

## Table CA → test
Fichiers dont un titre porte l'identifiant (`app` : couple visuel, local seul). Preuves partielles : annexe § Revue.

| CA | Tests |
|---|---|
| E05b.1-CA01 | creator-campaigns |
| E05b.1-CA02 | app, brand-page-view |
| E05b.1-CA03 | creator-campaigns, brand-page-view |
| E05b.1-CA04 | creator-campaigns, app, brand-page-view |
| E05b.1-CA05 | creator-campaigns, brand-page-view |
| E05b.1-CA06 | creator-campaigns, brand-page-view |
| E05b.1-CA07 | creator-campaigns, app |
| E05b.1-CA08 | app, brand-page-view |
| E05b.1-CA09 | app, brand-page-view |
| E05b.1-CA10 | creator-campaigns |
| E05b.1-CA11 | app |
| E05b.1-CA12 | app |
| E05b.1-CA13 | creator-campaigns |
| E05b.1-CA14 | creator-campaigns |
| E05b.1-CA15 | creator-campaigns |
| E05b.1-CA16 | creator-campaigns |
| E14.1-CA01 | account, verification-hub, member-nav |
| E14.1-CA02 | verification-hub, verification-lifecycle, app, verification-hub-view |
| E14.1-CA03 | verification-hub, verification-hub-view |
| E14.1-CA04 | verification-lifecycle, app |
| E14.1-CA05 | verification-hub, app, verification-hub-view |
| E14.1-CA06 | verification-lifecycle, app, verification-hub-view |
| E14.1-CA07 | verification-hub |
| E14.2-CA01 | verification-creator |
| E14.2-CA02 | verification-creator, app |
| E14.2-CA03 | verification-creator, app |
| E14.2-CA04 | verification-creator, app |
| E14.2-CA05 | verification-creator, app |
| E14.2-CA06 | verification-creator, app |
| E14.3-CA01 | verification-creator |
| E14.3-CA02 | verification-creator, app |
| E14.3-CA03 | verification-creator, app, verification-view |
| E14.3-CA04 | couples.ts, verification-creator, app |
| E14.3-CA05 | verification-creator |
| E14.3-CA06 | verification-creator, verification-lifecycle, app |
| E14.3-CA07 | verification-creator, app |
| E14.4-CA01 | verification-lifecycle, app |
| E14.4-CA02 | verification-creator, verification-lifecycle, dispute-view |
| E14.4-CA03 | verification-lifecycle, app |
| E14.4-CA04 | verification-lifecycle, app |
| E14.4-CA05 | verification-creator, verification-lifecycle, app, dispute-view |

## Composants supprimés
`components/verification/CodeBox.tsx` (remplacé par C52, `4147566e`) ; `BackToProfile` partagé retiré de
`JourneyParts` (`4147566e`). `VerificationLineState` et `BrandVerificationBlock` gardés pour RUF.

## Écarts EC
Texte : annexe § Écarts (02-1 à 06, fix-3-1, fix-4-1), annexe § Revue (fix-7-1), `textes.md`, `modele-*.md`, corps de
commit.
- Arbitrages : EC-RUI-P-1 (aucune lecture par campagne) ; EC-RUI-A-1 (attributs sur les lignes de C64) ; EC-RUI-B-1
  (C35 à moins de 4 cases) ; EC-RUI-B-2 (libellés de C64 en propriétés).
- Textes : EC-RUI-01-1 à 01-5.
- Code : EC-RUI-02-1 (soldé par 03), 02-2 à 02-6 ; 03-1 (aucun chiffre à l'octroi) ; 04-1 (redemander après « maintenue »
  seulement si la ligne l'offre) ; 04-2 (aucun bloc de décision sur un retrait contesté) ; 05-1, 05-2 ; 06-1, 06-2.
- Revue : EC-RUI-fix-3-1 ; **fix-4-1 : reporté** (`21` §8, RUI plus tard) ; fix-7-1.
- EC-RUI-02-6 (budget de 02) : soldé par la mesure ci-dessus.

## Soldé ou reporté
`ErrorNotice` sous un champ : soldé pour les écrans de RUI. RUDT-6, part page de marque : soldée (05), reste RUIT-9.
Réserves de fix-7 (E05b.1-CA11, CA12 en visuel local seul, barre de 60,4 px accordée, fin de page non testée) :
reportées (`21` §8).
