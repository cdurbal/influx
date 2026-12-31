# Consommation du jalon SAE

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| 01 | sonnet-5-5 · medium | 12 | 16 | 32 | 5 | 96 |
| 02 | sonnet-5-5 · high | 26 | 16 | 129 | 41 | 574 |
| 03 | sonnet-5-5 · medium | 24 | 16 | 39 | 8 | 151 |
| 04 | sonnet-5-5 · high | 44 | 16 | 136 | 49 | 811 |
| 05 | sonnet-5-5 · high | 31 | 16 | 89 | 26 | 425 |
| 06 | sonnet-5-5 · high | 38 | 16 | 123 | 29 | 616 |
| 07 | opus-5-5 · high | 45 | 16 | 102 | 26 | 583 |
| 08 | sonnet-5-5 · high | 31 | 16 | 101 | 22 | 457 |
| 09 | sonnet-5-5 · high | 35 | 16 | 119 | 35 | 600 |
| 09 | sonnet-5-5 · high | 5 | 16 | 28 | 2 | 54 |
| F1 | sonnet-5-5 · medium | 9 | 17 | 31 | 3 | 68 |
| 10 | sonnet-5-5 · high | 43 | 16 | 114 | 26 | 603 |
| 10 | sonnet-5-5 · high | 20 | 17 | 45 | 6 | 155 |
| U | sonnet-5-5 · high | 22 | 28 | 107 | 17 | 381 |
| F1 | sonnet-5-5 · medium | 2 | 17 | 17 | 0 | 25 |
| R cybersec | opus-5-5 · xhigh | 43 | 18 | 88 | 23 | 470 |
| 09 | sonnet-5-5 · high | 9 | 16 | 33 | 3 | 72 |
| R testeur | sonnet-5-5 · high | 27 | 17 | 86 | 16 | 350 |
| constats | opus-5-5 · xhigh | 23 | 18 | 77 | 28 | 348 |
| F2 | opus-5-5 · high | 59 | 16 | 111 | 36 | 935 |
| F3 | sonnet-5-5 · medium | 16 | 16 | 43 | 6 | 175 |
| C | sonnet-5-5 · medium | 35 | 17 | 61 | 12 | 286 |

**Total sous-agents** : 22 agents pour 16 lignes, 599 tours, 8.2 M éq., soit 374k par agent et 14k par tour.
