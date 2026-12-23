# Consommation du jalon L4B

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| U | sonnet-5-5 · high | 71 | 18 | 166 | 134 | 1731 |
| A | opus-5-5 · xhigh | 39 | 18 | 150 | 58 | 855 |
| ci | sonnet-5-5 · high | 12 | 19 | 35 | 3 | 82 |
| 01 | opus-5-5 · high | 145 | 18 | 166 | 129 | 2865 |
| ci | sonnet-5-5 · high | 11 | 19 | 61 | 5 | 154 |
| 02 | opus-5-5 · xhigh | 161 | 18 | 166 | 136 | 2762 |
| 03 | opus-5-5 · high | 101 | 18 | 165 | 67 | 1552 |
| 04 | sonnet-5-5 · high | 89 | 18 | 162 | 84 | 1594 |
| 05 | opus-5-5 · high | 127 | 18 | 167 | 98 | 2226 |
| 06 | opus-5-5 · high | 127 | 18 | 167 | 103 | 2341 |
| 08 | sonnet-5-5 · high | 63 | 18 | 165 | 56 | 1074 |
| revue-securite | opus-5-5 · xhigh | 56 | 19 | 200 | 53 | 1241 |
| 09 | sonnet-5-5 · high | 74 | 18 | 165 | 50 | 1209 |
| 06 | opus-5-5 · high | 44 | 19 | 91 | 15 | 471 |
| revue-testeur | sonnet-5-5 · high | 31 | 19 | 112 | 21 | 452 |
| 07 | sonnet-5-5 · high | 113 | 18 | 167 | 92 | 2064 |
| ci | sonnet-5-5 · high | 25 | 19 | 49 | 9 | 190 |
| constats | opus-5-5 · xhigh | 21 | 22 | 104 | 30 | 417 |
| fix-2 | opus-5-5 · xhigh | 12 | 18 | 106 | 38 | 399 |
| fix-1 | sonnet-5-5 · high | 15 | 18 | 43 | 6 | 134 |
| C | sonnet-5-5 · medium | 71 | 18 | 101 | 25 | 658 |
| fix-2 | opus-5-5 · xhigh | 31 | 18 | 140 | 62 | 743 |
| fix-3 | opus-5-5 · xhigh | 160 | 18 | 164 | 167 | 3270 |

**Total sous-agents** : 23 agents pour 17 lignes, 1599 tours, 28.5 M éq., soit 1238k par agent et 18k par tour.
