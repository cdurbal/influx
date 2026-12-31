# Consommation du jalon SAF

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| 01 | opus-5-5 · high | 48 | 16 | 167 | 121 | 1246 |
| 02 | sonnet-5-5 · high | 22 | 16 | 111 | 62 | 624 |
| 03 | sonnet-5-5 · high | 17 | 16 | 49 | 13 | 182 |
| 04 | sonnet-5-5 · high | 26 | 16 | 122 | 56 | 651 |
| 05 | opus-5-5 · high | 23 | 16 | 108 | 36 | 490 |
| 06 | sonnet-5-5 · high | 21 | 16 | 105 | 32 | 434 |
| 07 | opus-5-5 · high | 24 | 16 | 84 | 27 | 390 |
| R testeur | sonnet-5-5 · high | 28 | 16 | 68 | 15 | 291 |
| R sécurité | opus-5-5 · xhigh | 30 | 17 | 124 | 35 | 557 |
| constats | opus-5-5 · xhigh | 15 | 18 | 74 | 17 | 246 |
| F1 | opus-5-5 · high | 21 | 16 | 84 | 19 | 322 |
| F2 | sonnet-5-5 · high | 13 | 16 | 39 | 5 | 114 |
| C | sonnet-5-5 · medium | 16 | 16 | 43 | 4 | 156 |

**Total sous-agents** : 13 agents pour 11 lignes, 304 tours, 5.7 M éq., soit 439k par agent et 19k par tour.
