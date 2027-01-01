# Consommation du jalon SAG

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| 02 | opus-5-5 · xhigh | 42 | 16 | 167 | 77 | 983 |
| 04 | opus-5-5 · xhigh | 118 | 17 | 166 | 133 | 2465 |
| R testeur | sonnet-5-5 · high | 29 | 17 | 92 | 17 | 473 |
| 08 | opus-5-5 · high | 80 | 17 | 158 | 46 | 1335 |
| 05 | opus-5-5 · high | 66 | 17 | 158 | 70 | 1202 |
| 09 | sonnet-5-5 · high | 19 | 17 | 57 | 8 | 192 |
| 07 | opus-5-5 · high | 18 | 17 | 43 | 5 | 138 |
| 07 | opus-5-5 · high | 59 | 17 | 161 | 56 | 1072 |
| R cybersecurite | opus-5-5 · xhigh | 69 | 18 | 213 | 51 | 1452 |
| 03 | opus-5-5 · high | 126 | 17 | 165 | 125 | 2475 |
| 06 | sonnet-5-5 · high | 36 | 17 | 129 | 35 | 658 |
| 10 | sonnet-5-5 · high | 58 | 17 | 166 | 58 | 977 |
| 02 | opus-5-5 · xhigh | 24 | 17 | 76 | 20 | 334 |
| constats | opus-5-5 · xhigh | 29 | 19 | 93 | 32 | 446 |
| F1 | opus-5-5 · high | 32 | 16 | 98 | 24 | 457 |
| F2 | opus-5-5 · high | 42 | 16 | 88 | 25 | 504 |
| F3 | sonnet-5-5 · high | 16 | 16 | 55 | 10 | 181 |
| C | sonnet-5-5 · medium | 22 | 16 | 50 | 5 | 185 |

**Total sous-agents** : 18 agents pour 15 lignes, 885 tours, 15.5 M éq., soit 863k par agent et 18k par tour.
