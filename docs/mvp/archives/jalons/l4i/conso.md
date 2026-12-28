# Consommation du jalon L4I

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| A | opus-5-5 · xhigh | 43 | 16 | 158 | 57 | 915 |
| R testeur | sonnet-5-5 · high | 38 | 17 | 109 | 20 | 500 |
| U | sonnet-5-5 · high | 19 | 28 | 123 | 24 | 422 |
| 01 | opus-5-5 · xhigh | 118 | 16 | 167 | 169 | 2737 |
| 07 | sonnet-5-5 · high | 39 | 16 | 118 | 22 | 578 |
| 06 | sonnet-5-5 · high | 134 | 16 | 167 | 123 | 2580 |
| R cybersecurite | opus-5-5 · xhigh | 56 | 17 | 192 | 38 | 1086 |
| 05 | sonnet-5-5 · high | 113 | 16 | 166 | 102 | 2087 |
| 03 | opus-5-5 · high | 106 | 16 | 166 | 75 | 1963 |
| 02 | opus-5-5 · high | 129 | 16 | 167 | 119 | 2350 |
| constats | opus-5-5 · xhigh | 40 | 19 | 113 | 35 | 601 |
| 04 | sonnet-5-5 · high | 83 | 16 | 164 | 82 | 1664 |
| fix-1 | opus-5-5 · xhigh | 57 | 16 | 165 | 69 | 1057 |
| fix-2 | sonnet-5-5 · high | 19 | 16 | 55 | 12 | 206 |
| fix-3 | sonnet-5-5 · high | 40 | 16 | 104 | 27 | 551 |
| C | sonnet-5-5 · medium | 40 | 16 | 86 | 16 | 418 |

**Total sous-agents** : 16 agents pour 15 lignes, 1074 tours, 19.7 M éq., soit 1232k par agent et 18k par tour.
