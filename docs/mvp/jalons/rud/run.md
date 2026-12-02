# Exécution du jalon RUD
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| F0 | F0.md | fondateur | — | — | fondateur | fait | « 1 oui, 2a, 3 oui, 4 oui aux deux, 5 oui » (2026-11-30) |
| A | A.md | arbitrage | opus | xhigh | architecte | fait | modele-archi.md : 34 questions tranchées, 6 retirées ; migrations 0335+ en ordre de commit (03 si S, 06, 07, 08) ; additif, aucun enum de composant élargi |
| S | S.md | arbitrage | opus | xhigh | expert-cybersecurite | fait | modele-secu.md : aucun veto ; volet visuel 0335 accordé ; S-1 à S-6 (porte à 3 args, alias sans filtre d'adresse, refus validé, base 0327) ; I-4 03 06 07 08 |
| M | M.md | arbitrage | opus | high | expert-matching | fait | modele-matching.md : comparedFactsOf (D/search/open-campaigns), faits topic et audience_country, sujets campaign et brand ; aucun chiffre ; E15 sans appel |
| 00 | 00.md | commit | opus | high | expert-database | fait | 02 §9.4, 03 §3.7 C(43)-C(49), 04, 06 (site web interne), 15 RG42 RG50, R06a §6, R06b §5 §7, D93 ; aucun code, aucune question RU-21 sans réponse |
| 01 | 01.md | commit | opus | high | dev-react-node | fait | overview, attention par file et rôle (RG36, CA63), coupe 20 ; me.displayName sans initiale ; publicName nul sous filtre adresse (S-2) ; AL21 brandName |
| 02 | 02.md | commit | opus | high | dev-react-node | fait | entrées par file du rôle, compte tenu = vide (RG36) ; campagnes sans budget, curseur ≤ 50 ; prénom interne seul ; secteur, grantedBy ; 404 S-10 |
| 03 | 03.md | commit | opus | high | dev-react-node | fait | identité créateur sous le seul history.account_read (S-8, colonnes nommées) ; porte 0335 à 3 args, 1 profiles.visual_read/visuel ; next.label = libellé |
| 04 | 04.md | commit | opus | high | dev-react-node | fait | ligne : headline, topics, coverVisual (vitrine publiée, sans clé) ; campagnes liables admises, ILIKE littéral (S-9) ; agents actifs hors secours, 200 au plus |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | missingCount = missingCampaignFields (une lecture) ; reviews 20 max sans agent ni verrou ; claim null si close ; logo actif seul, 404 S-10, sans journal |
| 06 | 06.md | commit | opus | xhigh | dev-react-node | fait | 0336 : lastAddedAt, visuals {alias, visualId} ≤ 3 des seuls créateurs comptés (S-5), via anonymous_card, aucun GRANT ; E02b-Q2, E14-Q4, E15-Q3 retirées |
| 07a | 07a.md | commit | sonnet | high | dev-react-node | fait | RU-23 : website sorti de campaignBrandViewSchema et de brandPublicViewOf, ligne d'aperçu retirée ; RUD-T10 (schéma strict refuse) ; aucun autre champ |
| 07 | 07.md | commit | opus | xhigh | dev-react-node | fait | 0337 : porte brand_page (S-3 : refus validé, 10 au plus), comparedFacts RU-25, aperçus BO lecture seule, creator_layer_a à agent, admin (S-6), aucun GRANT |
| 08 | 08.md | commit | opus | high | dev-react-node | fait | 0338 : porte recréée depuis 0327 (D85, moteur hors verrou), sélection figée sans GRANT membre, agent aal2 ; sync-failures par paire, codes seuls |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 1 bloquant (RUDT-1, hors ligne, à la clôture), 3 jalon (fix-1, fix-2), 4 avant production, 6 plus tard ; I-4 : 4 commits ; annexe § Revue |
| fix-1 | fix-1.md | fix | opus | high | dev-react-node | fait | RUD-T06 files 3, 5, 6 : 2e entrée, alias lu en base, rouges si label nul ; 3 `if` → précondition + entrée semée ; src intact, planchers 29 et 39 |
| fix-2 | fix-2.md | fix | sonnet | high | dev-react-node | à faire | validé par le fondateur (« /jalon-run rud valider fix-1 fix-2 », 2026-12-02) ; RUDT-3 table RUD-Tnn ; RUDS-1 EC-RUD-07-4, 07-6, 08-5 ; docs seule |
| C | cloture.md | cloture | sonnet | medium | testeur | à faire | |
