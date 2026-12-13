# Exécution du jalon RUH
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | « oui à tout, recommandations retenues » (2026-12-10) : Q5 = a (ligne 10 faite), Q7 hors RUH, Q2 relu à F1 |
| P | P.md | arbitrage | sonnet | high | product-owner | fait | RG16 tient à l'issue (publication), plus à l'envoi ; audience close par conséquence sans RG60 ; carte 3 visuels, profil 8 |
| M | M.md | arbitrage | opus | high | expert-matching | fait | Champs servis seuls : vigilance absente des sélections (non servie), « Profil récent », RG41 règle 2 au profil, E15 ≥ 2 raisons |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | Recherche puis adresse (429) ; 1er visuel au chargement, 2e et 3e au geste, profil 8 ; porte groupée unique, file 2 ouverte au badge, aucun fichier backoffice |
| B | B.md | arbitrage | sonnet | high | expert-ux | fait | Décor inerte en span sans donnée, text-tertiary (jamais text-disabled) ; onFirstGesture ; statuts de réseau neutres ; bouton unique ; C54 date en texte |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | Aucun veto ; 17 clés gelées et phrases de 01 ; « Profil vérifié » refusé (RG13) ; aucune pièce lue avant la propriété ; I-4 + 02, 06, 07 |
| 00 | 00.md | commit | sonnet | medium | product-owner | fait | D101 écrit ; RG4, RG12, RG16, RG41, RG47, RG50, RG61.1, RG104, 17, R02c, R06b §7 amendés ; réseaux en pages (D100) reportés en 07 ; aucun texte réglementaire |
| 01 | 01.md | commit | sonnet | high | expert-marketing | fait | textes.md : 132 nouvelles, 4 modifiées, 22 retirées, 35 gelées RU-30 (17 A, 18 B) ; statuts de réseau, bouton unique, refus groupé ; jamais « Profil vérifié » |
| 02 | 02.md | commit | sonnet | high | dev-react-node | fait | RUH-T1 17 clés ; C30 + C28 câblés ; recherche avant adresse (429 : adresse intacte) ; EC-1 data-criterion→data-pill, jumeaux du backoffice intacts |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | Cartes C31 (1 visuel, 3 au geste), barre « Ma sélection », C26, C32 ; SelectionPanel supprimé ; EC-RUH-03-1 à 4 ; couples proto-recherche reportés |
| 04 | 04.md | commit | opus | high | dev-react-node | fait | Tête, C34 (8 visuels, galerie), C35, C37, badges datés + RG10 ; une lecture par alias ; ShortlistsLink supprimé ; EC-RUH-04-1 : alt = légende (jumeau C34 figé) |
| 05 | 05.md | commit | opus | high | dev-react-node | fait | C36 à C40, encadré C39, barre S42 et bloc sous 1 024 ; 3 boutons, un état ; liste choisie ou créée sans relire le profil ; 4 clés gelées ; EC-RUH-05-1 à 3 |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | C06 `lists` + pile C45 `stack` (3 vignettes, aucune lecture par liste) ; C05 replié ; dernier ajout ; 1 clé gelée ; jumeau RowList figé ; EC-RUH-06-1 à 3 |
| 07 | 07.md | commit | sonnet | high | dev-react-node | fait | C31 cartes + C54 tableau dès 768 px (JS) + C55 nom/campagne ; note 600 ms, un envoi à la fois ; retrait après réponse ; 2 clés gelées ; EC-RUH-07-1 à 5 |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | E09.3 « Et ensuite ? » + page §10, un composant ; shortlistId ou null, 1 appel au double clic ; 4 clés gelées ; états recettables ; EC-RUH-08-1 à 4 |
| 09 | 09.md | commit | opus | high | dev-react-node | fait | ProfileBody (E02b) dans C66, onglets C22, décor inert annoncé ; exemple M §7 ; exacts en après ; CreatorCardView supprimé ; 5 clés gelées ; EC-RUH-09-1 à 4 |
| A2 | A2.md | arbitrage | opus | xhigh | architecte | fait | `published_at` en `firstPublishedMonth` (YYYY-MM UTC, calculé en SQL), couche A, carte = profil ; 0343 sans GRANT ; la 11 en 0344 (EC-37) |
| S2 | S2.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | Accepté sous conditions : mois UTC (ni jour ni durée), ni facette ni tri ; pastille aria-hidden d'aspect unique, en tête ; RUH-T2 réécrite ; I-4 + 09b, 09c |
| 09c | 09c.md | commit | opus | high | dev-react-node | fait | `firstPublishedMonth` (YYYY-MM UTC, SQL) servi carte, profil, sélection, aperçu, agent ; 0343 sans GRANT ; clé au corps de recherche : 400 ; non affiché |
| 09b | 09b.md | commit | opus | high | dev-react-node | fait | D102 ; icône « Profil vérifié » nommée avec le badge daté (C31, E02b, E15) ; pastille aria-hidden d'un aspect ; mois servi UTC en `time` ; RUH-T2 réécrite |
| 10 | 10.md | commit | sonnet | high | dev-react-node | fait | Sélection jointe en file 9 : alias en ordre servi, lien vers la fiche (RG40), « vide » ou absent ; aucun nom de liste, note ni id ; 0 lecture neuve |
| 11 | 11.md | commit | opus | xhigh | dev-react-node | fait | 0344 : porte groupée tout ou rien ; audience hors file 4 avant la propriété ; issue différée (libérée ou close, profil en brouillon) ; file 2 ouverte au badge |
| 11b | 11b.md | commit | sonnet | high | dev-react-node | fait | Réseaux en liste de lignes-liens, page ?step=3&network=code, résolution pure ; 3 clés FR/EN ; visuels E03.3/E03.8 non ré-accordés (E2E_VISUAL=app non lancé) |
| 12 | 12.md | commit | opus | high | dev-react-node | fait | Code au geste et captures sur la page du réseau, statut par ligne ; « Publier » envoie tout en un appel, refus groupé avec focus ; EC-RUH-12-1 à 4 |
| R1 | recette-fondateur-1.md | fix | opus | high | dev-react-node | fait | Tranches courtes, pastille + alias, icônes par thème, logos, badges 2 mots, dates en infobulle (InfoTip) ; 09b et M §7 remplacés ; seuil du « + » = 1 M (fondateur, 2026-12-12) |
| U | ux.md | ux | sonnet | high | expert-ux | fait | 0 bloquant, 1 jalon (RUHU-1), 7 avant production, 6 plus tard ; revue sur le code seul, sans navigateur ; N1 à N3 à soumettre en F1 |
| fix-1 | fix-1.md | fix | sonnet | high | dev-react-node | fait | Cœur de carte : nom constant « Ma sélection : Profil {alias} » + aria-pressed ; 3 boutons à verbe visible sans aria-pressed (2.5.3) ; jumeaux backoffice intacts |
| R2 | recette-fondateur-2.md | fix | sonnet | high | dev-react-node | fait | size-12 = 8 rem (échelle de jetons) : pastille en size-8 ; chiffre seul en grand, unité une fois en petit (EC-RUH-R2-1) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant ; testeur 6 jalon 3 avant prod 6 plus tard ; sécurité 0 jalon 3 avant prod 3 plus tard, aucun veto |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | Option (a) validée : cœur de « Ma sélection » au nom constant + aria-pressed (ShortlistScreen seul, clé de fix-1) ; jumeaux intacts ; axe 0 aux cartes 1 440 |
| fix-3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Planches C54 (rempli, tiret masqué, défile) et C55 (6 états menés par le composant, une fois) en famille list ; aucun composant changé ; EC-RUH-fix-3-1 à 3 |
| fix-4 | fix-4.md | fix | sonnet | high | testeur | fait | RUH-T5 : ajout 409, note 500, demande 429, vérifications illisibles puis Envoyer (RUHU-2 constaté) en page.route ; geste en fonction pure, 6 cas ; +1 s |
| fix-5 | fix-5.md | fix | opus | high | testeur | fait | RUH-T8.5b par routes, 6 filtres rouges ; readEntryView inatteignable (open_request refuse avant, 0344 l. 768), gardé ; relu par cyber au re-read de fix-7 |
| fix-6 | fix-6.md | fix | sonnet | high | testeur | fait | RUH-T6 clavier seul, de la recherche à l'ajout, galerie comprise ; RUH-T7 : liste unique no-price.ts sur les 6 écrans ; cas clavier ~7 s, budget +3 s dépassé |
| fix-7 | fix-7.md | fix | opus | high | dev-react-node | fait | 0345 : since et figuresMeasuredAt au jour UTC (couche A, source unique), contrat z.iso.date(), affichage inchangé, aucune durée calculée ; I-4 à attester |
| R3a | recette-fondateur-3.md | arbitrage | opus | xhigh | product-owner | fait | D103 : F1 en liste (OU, code seul lu) ; pageCount plafonné à max_pages, jamais un compte, absent sous k ; saut direct ; file 9 seul fichier backoffice |
| R3b | recette-fondateur-3.md | fix | sonnet | high | dev-react-node | fait | Main au survol, flèches au focus, position annoncée, color-scheme dark + options en jetons, pastille = un seul groupe ; staging : 3 à 8 visuels par profil |
| R3c | recette-fondateur-3.md | fix | opus | high | dev-react-node | fait | SQL juste : F17 = compte OU audience gardait tout (7FFXP6 compte seul) ; pastille pressée = audience seule, carte au réseau du badge, aide §6 |
| R3d | recette-fondateur-3.md | fix | opus | high | dev-react-node | fait | 0346 : F1 code ou liste (OU), seuil k intact ; vue identifiée et préremplissage à un code ; file 9 un texte par thématique ; cases, Effacer, « Thématique · 2 » |
| R3e | recette-fondateur-3.md | fix | sonnet | high | dev-react-node | fait | 0347 : pageCount = least(max_pages, ceil(compte / page_size)), absent sous k ; ResultsPager « Page n sur N », tous les numéros ; backoffice intact |
| R3g | recette-fondateur-3b.md | fix | sonnet | high | dev-react-node | fait | Lien de langue du shell : segment et requête gardés (memberPageHrefInLanguage), toutes les routes `[id]` ; unitaire par page, EN↔FR e2e au profil ; aucune clé |
| R3f | recette-fondateur-3b.md | fix | sonnet | high | dev-react-node | fait | Observateur du carrousel relancé au remplacement d'un visuel (MutationObserver) dans use-slide-in-view et son jumeau seuls ; gardes G8 intactes ; C34 couverte |
| R3h | recette-fondateur-3b.md | fix | sonnet | high | dev-react-node | fait | Flèches au survol réel `[:hover>&]`, sans média query (photo-card-classes.ts + jumeau) ; e2e hasTouch rouge puis vert ; assertion gif et test unitaire remplacés |
| R3i | recette-fondateur-3b.md | arbitrage | opus | high | architecte | fait | D104 : `@custom-variant hover (&:hover);` dans les deux globals.css, rang mesuré inchangé, vitrine comprise ; EC-R3h-1 accepté ; prompt R3j écrit |
| R3j | recette-fondateur-3b.md | fix | sonnet | high | dev-react-node | fait | D104 : `@custom-variant hover (&:hover);` dans les deux globals.css ; garde des seuils et garde compilée ; e2e hasTouch voit le survol d'un lien de la colonne |
| R4a | recette-fondateur-4.md | arbitrage | opus | high | product-owner | fait | D105 : F6 en OU (country code ou liste, 0348) ; F8 lit references.publicationLanguages (183) ; listes fixes, k intact ; prompts R4b, R4c |
| R4b | recette-fondateur-4.md | fix | sonnet | high | dev-react-node | fait | 0348 : F6 code ou liste (OU), seuil k intact ; vue identifiée et préremplissage à un pays ; file 9 un texte par pays ; TagPicker 20 au plus, un critère par pays |
| R4c | recette-fondateur-4.md | fix | opus | high | dev-react-node | fait | publicationLanguages additive (langues actives) ; F8 au complet en TagPicker 20 au plus ; langues de travail FR et EN ; languageName unique au backoffice |
| R4d | recette-fondateur-4b.md | arbitrage | opus | high | expert-ux | fait | 18 écarts ; corps commun avec la page du créateur ; campagnes par GET /v1/me/campaigns ; aucun jumeau ; F-R4d-1 à 4 au fondateur, non bloquantes |
| R4e | recette-fondateur-4b.md | fix | opus | high | dev-react-node | fait | BrandPageContent commun page et aperçu ; publiées par GET /v1/me/campaigns ; badge court D34 en infobulle ; F-R4d-1 à 4 recommandées ; visuel non relancé |
| R4f | recette-fondateur-4b.md | arbitrage | opus | high | product-owner | fait | D106 amende D96 : accroche 120 car., 1 langue, étape 1, modérée (RG9, RG19), hors complétude ; année UTC 1re publication ; 0349 ; prompt R4g |
| R4g | recette-fondateur-4b.md | fix | opus | xhigh | dev-react-node | fait | 0349, accroche modérée (RG9, RG19), année UTC de la 1re publication, ni lead ni e-mail ; D106 amende D96 ; EC-RUH-R4g-1 à 6 ; visuels à F1 |
| R5a | recette-fondateur-5.md | fix | sonnet | high | dev-react-node | fait | Recherche seule : sans plafond, 4 colonnes dès 1 440 px (chargement compris) ; sélections inchangées ; 12 par page = 3 rangées pleines |
| R6a | recette-fondateur-6.md | arbitrage | opus | high | expert-ux | fait | D107 : « Mes réseaux » (adresse gardée), rangs Compte et Audience, étape 4 en pages, from=networks ; F-R6a-1 à 3 non bloquantes |
| R6b | recette-fondateur-6.md | fix | sonnet | medium | product-owner | fait | 07 RG140-155, CA95-103 ; E03.10 = page audience ; 17, E14, 02c, 06b, 18 RUH-T10 ; from=networks = RG152-153 ; badges courts : D34 |
| R6c | recette-fondateur-6.md | fix | opus | high | dev-react-node | à faire | |
| R6d | recette-fondateur-6.md | fix | sonnet | high | dev-react-node | à faire | |
| R6e | recette-fondateur-6.md | fix | opus | high | dev-react-node | à faire | |
| F1 | F1.md | fondateur | — | — | fondateur | à faire | |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | |
