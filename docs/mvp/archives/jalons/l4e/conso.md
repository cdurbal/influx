# Consommation du jalon L4E

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| A | opus-5-5 · xhigh | 32 | 16 | 162 | 69 | 843 |
| 01 | opus-5-5 · high | 83 | 16 | 155 | 94 | 2145 |
| constats | opus-5-5 · xhigh | 19 | 18 | 86 | 27 | 331 |
| 04 | sonnet-5-5 · high | 70 | 16 | 166 | 50 | 1081 |
| fix-3 | sonnet-5-5 · medium | 11 | 17 | 41 | 7 | 111 |
| 08 | sonnet-5-5 · high | 34 | 16 | 105 | 22 | 476 |
| 06 | sonnet-5-5 · high | 68 | 16 | 166 | 44 | 1115 |
| 07 | sonnet-5-5 · high | 110 | 16 | 162 | 62 | 1533 |
| fix-1 | sonnet-5-5 · high | 17 | 17 | 61 | 13 | 216 |
| 05 | sonnet-5-5 · high | 81 | 16 | 158 | 84 | 1604 |
| revue-testeur | sonnet-5-5 · high | 32 | 18 | 77 | 15 | 346 |
| revue-secu | opus-5-5 · xhigh | 50 | 18 | 167 | 32 | 932 |
| 02 | opus-5-5 · high | 84 | 16 | 165 | 72 | 1435 |
| fix-2 | sonnet-5-5 · high | 28 | 17 | 80 | 22 | 360 |
| constats | opus-5-5 · xhigh | 36 | 17 | 126 | 36 | 780 |
| U | sonnet-5-5 · high | 19 | 28 | 143 | 37 | 535 |
| 03 | sonnet-5-5 · high | 79 | 16 | 164 | 51 | 1163 |
| 08 | sonnet-5-5 · high | 11 | 17 | 30 | 3 | 70 |
| fix-4 | sonnet-5-5 · medium | 9 | 16 | 27 | 3 | 70 |
| fix-5 | sonnet-5-5 · high | 28 | 16 | 51 | 12 | 224 |
| C | sonnet-5-5 · medium | 31 | 16 | 67 | 10 | 327 |

**Total sous-agents** : 21 agents pour 19 lignes, 932 tours, 15.7 M éq., soit 747k par agent et 17k par tour.
