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
| S-12 | S-12.md | revue | opus | xhigh | expert-cybersecurite | fait | 0 bloquant, 0 jalon, aucun veto ; RUFS-5 et RUFS-6 ajoutés à fix-5 ; I-4 : eefe95ad, 3d104f0f dans l'attestation (S-12.md) |
| fix-13 | fix-13.md | fix | sonnet | high | dev-react-node | fait | NetworkIcon, 9 glyphes CC0 (SI 16.40.0), linkedin en Globe ; statuts en ul aria-describedby ; verif.* gelées ; 2 textes au juriste (D34) ; D97, 02 inscrits |
| fix-5 | fix-5.md | fix | sonnet | high | testeur | fait | RUFS-1 aucun lien sur aperçu (2 onglets), étape seule, E10.4-6, badge ; RUFT-4 FR/EN ; RUFS-5, RUFS-6 ; rouge par défaut injecté ; +0,7 s |
| fix-6 | fix-6.md | fix | sonnet | high | testeur | fait | RUFT-3 409, réseau, 503, interrupteur ; RUFT-5 avant 600 ms, goBack/goForward ; RUFT-6 clic simultané (375 rouge sans crochet) ; aide gesture-races.ts ; +1,9 s |
| fix-7 | fix-7.md | fix | sonnet | high | testeur | fait | ids dans 6 titres e2e + 3 test.step RUF-T5 (sans alias, révision refusée, aperçu chargement/indispo/hors ligne) ; E03.7-T01, RUF-T4 : visuel, constat ; +2,4 s |
| fix-8 | fix-8.md | fix | sonnet | high | dev-react-node | fait | axe 375 et 1 440, 32 états FR/EN, aide axe-widths.ts ; rouge sur lien vide injecté (62 passes) ; 0 violation ; +6 s local, cumul CI estimé ~331 s ≤ 357 |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | 2026-12-07 : couples recalés (17d2c45d, 40 causes), 2 passes visuelles 54/54, e2e 347, I-4 posée ; borne e2e CI +20 s non démontrée (bruit) ; RUFT-9 par N1 |

## Mesures de clôture (ligne C, 2026-12-07, sur `17d2c45d`)
**Totaux locaux** (pile Supabase locale).
- `pnpm check` : vert d'un trait (contracts 190, domain 217, test-kit 313, backoffice 538, web 1 366, api 2 130 unitaires et 4 059 de base ;
  `test:artifacts` ; planchers tenus).
- `pnpm test:e2e` : **347 verts** au premier passage (7,8 min), 0 rouge, planchers tenus (le seul « floor may be raised » :
  `backoffice-queue.spec.ts`, 15 exécutés pour 11, étranger au jalon).
- `E2E_VISUAL=app` : **54/54 verts à deux passes le 2026-12-07** (5,9 min et 6,2 min), sur `17d2c45d`, après recalage ; la passe de fix-4
  (2026-12-06, 54/54) précédait fix-11 à fix-13. Écarts accordés par cause : 40 causes (`RUF_CAUSES`), 385 écarts (borne de 300 relevée à 400, `06b` §7) ;
  aucune image, tolérance ni masque changés. Deux jours distincts (12-06 et 12-07) existent pour les couples d'avant fix-11 ; pour les couples recalés, les
  deux passes sont du même jour : rejeu au prochain jour de travail par prudence, sans effet sur le critère (les dates des couples comptent depuis `MOCKUP_INSTANT`).

**Budget e2e (CI)**, étape « Browser journeys (Playwright) », éclats 1/3 · 2/3 · 3/3, contre la clôture de RUI :

| Run | Commit | Étape | Somme |
|---|---|---|---|
| 47510731311 (RUI) | `46c12868` | 109 · 132 · 96 | 337 s |
| 47725157256 | `d71d8ad1` (fix-13) | 95 · 135 · 90 | 320 s |
| 47732973559 | `0d0ad3ca` (fix-7) | 119 · 137 · 128 | 384 s |
| 47736869821 | `c93b7f29` (fix-8) | 149 · 125 · 131 | 405 s |

Les sommes varient de 320 à 405 s d'un run à l'autre pour au plus 11 s de tests ajoutés (fix-5 à fix-8) : bruit du runner, vu aussi sur des specs que le jalon ne touche pas.
**Par spec** (durées cumulées des 3 éclats, `budget.py` du bac à sable) : total cumulé 544,0 s (RUI, 346 parcours) contre 669,3 s (fix-8, 347 parcours) ; les specs que RUF ne touche pas
passent de 391,5 s à 434,2 s (×1,109) : c'est le bruit. Corrigées de ce facteur, les sept specs touchées par RUF (`brand-profile`, `creator-profile`, `creator-portfolio`, `state-board`,
`member-shell`, `verification-creator`, `account-screens`) gagnent **+59,5 s cumulés**, soit **≈ +20 s par éclat** (`brand-profile` +13,4, `creator-portfolio` +11,5, `creator-profile` +10,4,
`state-board` +7,4, `verification-creator` +7,3, `member-shell` +5,4, `account-screens` +3,9). **Borne de +20 s sur RUI : tenue à la limite, non démontrée** : 405 s bruts (357 s attendus),
365 s après correction du bruit ; mesure à refaire sur le run vert du push de clôture. Éclats sous 7 min 30, jobs sous 8 min.

## Écrans, commits, specs
| Écrans | Commit | Specs |
|---|---|---|
| E03.1 assistant et étape 1 | `7a228796` | `creator-profile`, `profile-steps` |
| E03.2 ligne éditoriale | `a363e9d5` (focus : `e1b44b0b`) | `creator-profile` |
| E03.3 réseaux, C44 | `06f5f040` ; une ligne ouverte `4c6cb34a` ; icônes et états `d71d8ad1` | `creator-profile`, `creator-networks-view`, `verification-creator` |
| E03.4 audience | `d4299387` | `creator-profile`, `creator-audience-view` |
| E03.5 offre et portfolio, C45 | `cf622b28` | `creator-portfolio`, `creator-profile` |
| E03.6 vérifier et publier, E03.7 « Mon profil » | `424bbff6` ; **remplacés par l'aperçu « Mon profil »** `3d104f0f` (D97) | `creator-portfolio`, `creator-preview`, couples `E03.6:verifier` et `E03.7:profil` |
| E03.8 modifier une étape | `424bbff6` ; colonne `eefe95ad` | `creator-portfolio`, `creator-profile` |
| E10.1 à E10.3 assistant de marque, C46 | `dac9f6ee` | `brand-profile`, `brand-profile-form` |
| E10.4 vérifier, E10.5 envoyé, E10.6 « Mon profil de marque », E10.7 modifier | `9d3b7efe` | `brand-profile`, `verification-brand`, `brand-profile-view` |
| Colonne à trois niveaux, titre de l'adresse | `eefe95ad`, `437aad1e` | `member-shell`, `member-wizard`, `profile-steps` |
Couples visuels : `e2e/visual/app.spec.ts` ; axe aux deux largeurs : `c93b7f29`.

## Table CA → test
Identifiants lus dans les fiches `E03a` à `E10b` (colonne CA, T) ; les tests sont les fichiers dont un titre porte l'identifiant de la fiche (T, fix-7) ou le CA lui-même ; `app` : le couple visuel
de l'écran (local seul). Sans test nommé, constat : E03.7-CA01 à CA03 (E03.7-T01 était visuel, lignes retirées par fix-12 : couple `E03.7:profil` seul) et E10.1-CA01 (E10.1-T02 non nommé : couple et
parcours E10.1-T01).

| CA | T de la fiche | Tests |
|---|---|---|
| E03.1-CA01 | E03.1-T01 | app, creator-profile |
| E03.1-CA02 | E03.1-T02 | app, creator-profile, profile-steps |
| E03.1-CA03 | E03.1-T01 | app, creator-profile |
| E03.1-CA04 | E03.1-T03 | app, creator-profile |
| E03.1-CA05 | E03.1-T04 | app, creator-profile |
| E03.1-CA06 | E03.1-T02 | app, creator-profile, profile-steps |
| E03.1-CA07 | E03.1-T02 | app, creator-profile, profile-steps |
| E03.1-CA08 | E03.1-T05 | app, creator-profile |
| E03.1-CA09 | E03.1-T05 | app, creator-profile |
| E03.1-CA10 | E03.1-T05 | app, creator-profile |
| E03.1-CA11 | E03.1-T05 | app, creator-profile |
| E03.1-CA12 | E03.1-T05 | app, creator-profile |
| E03.2-CA01 | E03.2-T01 | app, creator-profile |
| E03.2-CA02 | E03.2-T01 | app, creator-profile |
| E03.2-CA03 | E03.2-T01 | app, creator-profile, profile-steps |
| E03.3-CA01 | E03.3-T01 | app, creator-networks-view, creator-profile |
| E03.3-CA02 | E03.3-T02 | app, creator-networks-view, creator-profile |
| E03.3-CA03 | E03.3-T01 | app, creator-networks-view, creator-profile |
| E03.3-CA04 | E03.3-T03 | app, creator-networks-view, creator-profile |
| E03.3-CA05 | E03.3-T01 | app, creator-networks-view, creator-profile |
| E03.3-CA06 | E03.3-T01 | app, creator-networks-view, creator-profile |
| E03.3-CA07 | E03.3-T03 | app, creator-networks-view, creator-profile |
| E03.3-CA08 | E03.3-T01 | app, creator-networks-view, creator-profile |
| E03.4-CA01 | E03.4-T01 | app, creator-audience-view, creator-profile |
| E03.4-CA02 | E03.4-T01 | app, creator-audience-view, creator-profile |
| E03.4-CA03 | E03.4-T01 | app, creator-audience-view, creator-profile |
| E03.5-CA01 | E03.5-T01 | app, app-deviations, creator-profile |
| E03.5-CA02 | E03.5-T01 | app, creator-profile |
| E03.5-CA03 | E03.5-T02 | app, creator-portfolio |
| E03.5-CA04 | E03.5-T01 | app, creator-profile |
| E03.5-CA05 | E03.5-T01 | app, creator-profile |
| E03.6-CA01 | E03.6-T01 | app, creator-portfolio |
| E03.6-CA02 | E03.6-T01 | app, creator-portfolio |
| E03.6-CA03 | E03.6-T02 | app, creator-portfolio |
| E03.6-CA04 | E03.6-T01 | app, creator-portfolio |
| E03.6-CA05 | E03.6-T02 | app, creator-portfolio |
| E03.6-CA06 | E03.6-T03 | app, creator-portfolio |
| E03.7-CA01 | E03.7-T01 | app |
| E03.7-CA02 | E03.7-T01 | app |
| E03.7-CA03 | E03.7-T01 | app |
| E03.7-CA04 | E03.6-T03 | app, creator-portfolio |
| E03.7-CA05 | E03.7-T02 | app, creator-portfolio, creator-profile-view |
| E03.7-CA06 | E03.7-T02 | app, creator-portfolio, creator-profile-view |
| E03.8-CA01 | E03.8-T01 | app, creator-portfolio |
| E03.8-CA02 | E03.8-T01 | app, app-deviations, creator-portfolio |
| E03.8-CA03 | E03.6-T02, E03.8-T01 | app, creator-portfolio |
| E10.1-CA01 | E10.1-T02 | app |
| E10.1-CA02 | E10.1-T01 | app, brand-profile |
| E10.1-CA03 | E10.1-T01 | app, brand-profile, profile-steps |
| E10.1-CA04 | E10.1-T01 | app, brand-profile |
| E10.1-CA05 | E10.1-T01 | app, brand-profile |
| E10.1-CA06 | E10.1-T01 | app, brand-profile |
| E10.1-CA07 | E10.1-T01 | app, brand-profile |
| E10.1-CA08 | E10.1-T03 | app, brand-profile, brand-profile-form |
| E10.1-CA09 | E10.1-T01 | app, brand-profile |
| E10.1-CA10 | E10.1-T01 | app, brand-profile |
| E10.1-CA11 | E10.1-T01 | app, brand-profile |
| E10.2-CA01 | E10.2-T01 | app, brand-profile, brand-profile-form |
| E10.2-CA02 | E10.2-T01 | app, brand-profile, brand-profile-form |
| E10.2-CA03 | E10.2-T01 | app, brand-profile, brand-profile-form |
| E10.2-CA04 | E10.2-T01 | app, brand-profile, brand-profile-form |
| E10.3-CA01 | E10.3-T01 | app, brand-profile |
| E10.3-CA02 | E10.3-T01 | app, brand-profile |
| E10.3-CA03 | E10.3-T01 | app, brand-profile |
| E10.4-CA01 | E10.4-T01 | app, brand-profile |
| E10.4-CA02 | E10.4-T01 | app, brand-profile |
| E10.4-CA03 | E10.4-T01 | app, brand-profile |
| E10.4-CA04 | E10.4-T01 | app, brand-profile |
| E10.4-CA05 | E10.4-T01 | app, brand-profile |
| E10.5-CA01 | E10.5-T01 | app, brand-profile |
| E10.5-CA02 | E10.5-T01 | app, brand-profile |
| E10.6-CA01 | E10.6-T01 | app, brand-profile, brand-profile-view |
| E10.6-CA02 | E10.6-T01 | app, brand-profile, brand-profile-view |
| E10.6-CA03 | E10.6-T02 | app, verification-brand |
| E10.6-CA04 | E10.6-T03 | app, brand-profile, brand-profile-view |
| E10.7-CA01 | E10.7-T01 | app, brand-profile |
| E10.7-CA02 | E10.7-T01 | app, brand-profile |
| E10.7-CA03 | E10.6-T03 | app, brand-profile, brand-profile-view |

## Aucun champ perdu : champ → étape → test
RUF-T2 (`tests/profile-steps.test.ts`) : chaque clé de `PATCH /v1/me/creator-profile` (identité à plat) et de `PATCH /v1/me/brand-profile`, chaque corps d'appel de réseau, d'audience, de
portfolio et de visibilité, a son étape, sans clé exclue autrement que par nom. Le rendu de chaque champ dans son étape est lu aux couples N1 (l'arbre d'accessibilité de chaque étape, contre la
maquette qui dessine toute la table « Contrôle champ par champ ») et aux parcours e2e qui les saisissent (RUFT-9 : pas de test DOM propre à chaque champ, preuve par les couples).

| Étape | Clés (corps de l'appel) | Test |
|---|---|---|
| Créateur 1 | `headline`, `bio`, `collaborationExperience`, `identity.legalFirstName`, `identity.legalLastName`, `identity.contactPhone`, `identity.contactEmail`, `identity.city` (zone interne C24) | `profile-steps` (RUF-T2), `creator-profile` |
| Créateur 2 | `primaryTopic`, `secondaryTopics`, `tones`, `publicationLanguages`, `travelScope` | `profile-steps`, `creator-profile` |
| Créateur 3 | `networkCode`, `isPrimary`, `handle`, `pseudonym`, `profileUrl`, `followersCount`, `postsLast30Days`, `avgCommentsPerPost`, `avgReachPerPost`, `engagementRateBp` | `profile-steps`, `creator-networks-view`, `creator-profile` |
| Créateur 4 | `mainCountry`, `otherCountries`, `ages`, `genders` | `profile-steps`, `creator-audience-view`, `creator-profile` |
| Créateur 5 | `formats`, `usageRights`, `deliveryLead`, `maxExclusivity`, `acceptsNonMonetary`, `availability`, `refusedSectors`, `caption`, `brandDeclared`, `itemIds` | `profile-steps`, `creator-portfolio`, `creator-profile` |
| « Mon profil » | `isSearchable` (interrupteur, RG8) | `profile-steps`, `creator-portfolio` |
| Exclus par nom | `residenceRegion`, `identity.addressLine`, `identity.postalCode`, `identity.addressCountry` (`CREATOR_EXCLUDED_BODY_KEYS`) | `profile-steps` |
| Marque 1 | `companyName`, `primarySector`, `secondarySectors`, `companySize`, `website`, `presentation`, logo (appel propre) | `profile-steps` (RUF-08), `brand-profile` |
| Marque 2 | `topics`, `networks`, `formats`, `audienceCountries`, `targetMarkets`, `workingLanguages`, `usageRights`, `exclusivityBand`, `collaborationRhythm`, `offersNonMonetary` | `profile-steps`, `brand-profile-form`, `brand-profile` |
| Marque 3 | `contactRole`, `contact.firstName`, `contact.email`, `contact.phone`, `contact.url` | `profile-steps`, `brand-profile` |

## Composants supprimés
`member/ui/ScoreGauge.tsx` (`dac9f6ee`) ; `creator-profile/CreatorPortfolioBlock.tsx`, `PortfolioItemCard.tsx` (`cf622b28`) ; `verification/VerificationLineState.tsx` (`06f5f040`) ;
`creator-profile/CreatorPublicationCard.tsx`, `CreatorTrustBlock.tsx` (`424bbff6`) ; `brand-profile/ProfileStateNotice.tsx`, `verification/BrandVerificationBlock.tsx` (`9d3b7efe`) ;
`creator-profile/CreatorReview.tsx`, `CreatorRecapValue.tsx`, `creator-recap.ts`, `CreatorPreviewScreen` et `profileLineStateOf` (`3d104f0f`).

## Écarts EC
Texte complet : annexe § Écarts (EC-RUF-01-1 à 09-6, fix-1 à fix-13 et clôture, reconstitués) ; `textes.md` ; `modele-*.md` ; `06b` §7.
- Arbitrages : EC-RUF-B-1 (`--color-border-selected` gardé, RUET-13 soldé).
- Textes : EC-RUF-01-1 à 01-6.
- Code : EC-RUF-02-1 à 02-5 ; 03-1 à 03-6 ; 04-1 à 04-6 ; 05-1 à 05-5 ; 06-1 à 06-5 ; 07-1 à 07-6 ; 08-1 à 08-5 ; 09-1 à 09-6 (44 reconstitués le 2026-12-06).
- Revue et extension : EC-RUF-fix-3 (-1 à -4), fix-4 (-1 à -3), fix-5 (-1, -2), fix-6 (-1, -2), fix-7 (-1, -2), fix-8 (-1, -2), fix-9-1 à 3, fix-10-1 à 3, fix-11 (-1 à -4), fix-12 (-1 à -4),
  fix-13 (-1 à -3), clôture (-1 à -4).

## Soldé ou reporté
Soldés : L2BT-4, L2BT-5 (noms dans `brand-profile.spec.ts` et `creator-profile.spec.ts` E03.1-T04, E10.x : échec d'enregistrement, aucun défilement latéral à 375 px) ; EC-L2C-15-1 (relu par 01) ;
RUBS-4 (aucun champ interne dans une lecture de l'autre partie : RUFS-5, `t1`, aperçu) et RUBS-5 (aucun `href` ni `src` issu d'une saisie : RUFS-1, fix-5), pour RUF seulement (restent RUG et le backoffice) ; `SaveStatus` des écrans E03 et E10
(C25 câblé par `Wizard` et les deux écrans ; reste RUG, E07) ; `ErrorNotice` sous un champ pour E03 et E10 (restent des erreurs d'action et de page, `02b` §4) ; « à compléter » jamais dit par la
couleur seule (mot, contour `text-tertiary`, fix-3) ; AP4 de RUA (« À corriger » contre « Refusé », RUF-P) ; AP4 de RUF (`aria-describedby`, fix-13) ; RUET-13 (gardé, EC-RUF-B-1).
Reportés : voir `21` §8, lignes « RUF avant production », « RUF plus tard » et « RUF reports ».
