# Exécution du jalon SAH
| # | Fichier | Type | Modèle | Effort | Agent | État | Note |
|---|---|---|---|---|---|---|---|
| 01 | 01.md | arbitrage | opus | xhigh | architecte | fait | Apercu: creator_open_scores executee par influx_creator (0465, I-4), layerAScoresOf, cle scores a la racine; apres = Couche A seule |
| 02 | 02.md | arbitrage | sonnet | high | expert-ux | fait | modele.md et textes.md : jamais 0/100 (D120), global après les réseaux (D122), vocabulaire D34, porte juriste listée |
| 03 | 03.md | commit | opus | high | expert-database | fait | preview.scores = profiles.creator_open_scores (0465 GRANT EXECUTE a influx_creator) via layerAScoresOf, seul mapping; after sans scores |
| 04 | 04.md | commit | sonnet | medium | dev-react-node | fait | Cles FR/EN de textes.md a leur chemin, 1 test par code (SAH-T3), aucune cle gelee touchee |
| 05 | 05.md | commit | sonnet | high | dev-react-node | fait | Jauge et explication KEO sans traduction, valeur null jamais 0, confiance+periode en InfoTip, SAH-T4 16 cas |
| 06 | 06.md | commit | sonnet | high | dev-react-node | fait | Mes scores en fin de Mes réseaux: Trust/Perf, formats, T1-T6, conseils, global; SAEU-5 sans identifiant |
| 07 | 07.md | commit | opus | high | dev-react-node | fait | Profil marque: scores Couche A servis seuls (Trust/Performance, confiance, periode, codes), global apres reseaux avec disparite; scores obligatoire au contrat |
| 08 | 08.md | commit | sonnet | high | dev-react-node | fait | Apercu: scores servis rendus par la section marque, meme cle avant/apres, note et vide; SAH-T7 +4 (40) |
| 09 | 09.md | commit | sonnet | high | testeur | fait | runSocialScoreTurn + scoredChannelSeed; SAH-E1: Trust partial, Performance computed (Shorts nano), long insufficient (EC-SAH-09-1) |
| 10 | 10.md | commit | sonnet | high | testeur | fait | Matrice d'etats des vues +6 (T4 a T7); SAH-E2 axe FR/EN, 2 cas, vraies routes, 10.1 s |
| 11 | 11.md | commit | sonnet | high | testeur | fait | SAH-E3: 2 parcours synchro->calcul->lecture createur et marque, aucun chiffre brut/format/point/conseil cote marque, carte sans score |
| U | ux.md | ux | sonnet | high | expert-ux | fait | UX rendue, 4 constats jalon passés en fix F1-F4 |
| F1 | fix-1.md | fix | sonnet | medium | dev-react-node | fait | confidence.* renamed Fiabilite/reliability, points.title FR; T3 floor 6 |
| F2 | fix-2.md | fix | sonnet | high | dev-react-node | fait | period is a line under the note (scores.period), tip keeps the reliability sentence; SAH-T4 floor 19 |
| F3 | fix-3.md | fix | sonnet | high | dev-react-node | fait | Conseils après la paire Trust/Performance ; lien « Voir mes scores » (#scores) en tête de « Mes réseaux » non vide ; SAH-E3 à jour |
| F4 | fix-4.md | fix | sonnet | medium | dev-react-node | fait | global gauge draws no label (kind null), card h3 names it; hub spec h2:not(#scores) |
| R | revue.md | revue | — | — | testeur + expert-cybersecurite | fait | 0 bloquant, 2 jalon: F5 SAHT-1 (e2e echec/session/vide de Mes scores), F6 SAHS-1 (attestation de cloture); 7 avant production, 5 plus tard |
| F5 | fix-5.md | fix | sonnet | high | testeur | fait | SAHT-1: 401/failed-retry-empty proven; floor 4; SAH-E2 cap 13 s (total 18.7 s) |
| F6 | fix-6.md | fix | sonnet | low | testeur | fait | cloture.md: plain marker + covers line, check script before push |
| C | cloture.md | cloture | sonnet | medium | testeur | fait | Gates green, e2e budget 16.7 s, review settled, SA-3 handover, SAH archived |
