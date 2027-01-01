# Consommation du jalon SAH

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| 01 | opus-5-5 · xhigh | 22 | 16 | 87 | 25 | 363 |
| 02 | sonnet-5-5 · high | 33 | 16 | 120 | 40 | 616 |
| 03 | opus-5-5 · high | 62 | 16 | 135 | 35 | 948 |
| 04 | sonnet-5-5 · medium | 26 | 16 | 45 | 9 | 191 |
| 05 | sonnet-5-5 · high | 32 | 16 | 97 | 26 | 465 |
| 06 | sonnet-5-5 · high | 48 | 16 | 124 | 33 | 744 |
| 07 | opus-5-5 · high | 48 | 16 | 120 | 29 | 706 |
| 08 | sonnet-5-5 · high | 22 | 16 | 65 | 12 | 247 |
| 09 | sonnet-5-5 · high | 60 | 16 | 100 | 26 | 651 |
| 10 | sonnet-5-5 · high | 41 | 16 | 126 | 29 | 652 |
| 11 | sonnet-5-5 · high | 26 | 16 | 66 | 13 | 269 |
| U | sonnet-5-5 · high | 11 | 28 | 73 | 19 | 237 |
| F4 | sonnet-5-5 · medium | 9 | 16 | 31 | 3 | 70 |
| R cybersecurite | opus-5-5 · xhigh | 50 | 17 | 109 | 31 | 652 |
| constats | opus-5-5 · xhigh | 24 | 18 | 66 | 21 | 300 |
| F3 | sonnet-5-5 · high | 22 | 16 | 51 | 12 | 198 |
| constats | opus-5-5 · xhigh | 23 | 17 | 100 | 28 | 407 |
| F1 | sonnet-5-5 · medium | 8 | 16 | 31 | 4 | 77 |
| R testeur | sonnet-5-5 · high | 42 | 17 | 88 | 21 | 457 |
| F2 | sonnet-5-5 · high | 17 | 16 | 42 | 7 | 137 |
| F5 | sonnet-5-5 · high | 19 | 16 | 50 | 8 | 174 |
| F6 | sonnet-5-5 · low | 6 | 16 | 28 | 3 | 53 |
| C | sonnet-5-5 · medium | 89 | 16 | 99 | 30 | 855 |

**Total sous-agents** : 23 agents pour 20 lignes, 740 tours, 9.5 M éq., soit 412k par agent et 13k par tour.
