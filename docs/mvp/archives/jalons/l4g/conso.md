# Consommation du jalon L4G

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| A | opus-5-5 · xhigh | 42 | 16 | 159 | 93 | 1059 |
| 01 | opus-5-5 · xhigh | 119 | 16 | 166 | 121 | 2228 |
| 02 | opus-5-5 · xhigh | 88 | 16 | 167 | 133 | 2034 |
| 03 | opus-5-5 · high | 98 | 16 | 167 | 107 | 1982 |
| 04 | opus-5-5 · high | 100 | 16 | 161 | 97 | 1847 |
| 07 | sonnet-5-5 · high | 114 | 16 | 164 | 103 | 2059 |
| 09 | sonnet-5-5 · high | 55 | 16 | 158 | 44 | 1203 |
| 08 | sonnet-5-5 · high | 78 | 16 | 166 | 87 | 1493 |
| 04 | opus-5-5 · high | 60 | 16 | 152 | 31 | 973 |
| revue-securite | opus-5-5 · xhigh | 58 | 18 | 201 | 47 | 1247 |
| 10 | sonnet-5-5 · high | 23 | 16 | 74 | 12 | 268 |
| 11 | sonnet-5-5 · high | 27 | 16 | 81 | 19 | 355 |
| 06 | sonnet-5-5 · high | 100 | 16 | 167 | 80 | 1674 |
| 05 | opus-5-5 · high | 104 | 16 | 167 | 82 | 1736 |
| constats | opus-5-5 · xhigh | 21 | 20 | 75 | 26 | 328 |
| revue-testeur | sonnet-5-5 · high | 44 | 17 | 102 | 24 | 533 |
| fix-1 | sonnet-5-5 · high | 60 | 17 | 156 | 54 | 1081 |
| U | sonnet-5-5 · high | 22 | 28 | 147 | 29 | 524 |
| fix-2 | sonnet-5-5 · high | 9 | 16 | 36 | 5 | 92 |
| fix-3 | sonnet-5-5 · high | 32 | 16 | 84 | 17 | 374 |
| C | sonnet-5-5 · medium | 50 | 16 | 95 | 19 | 542 |

**Total sous-agents** : 21 agents pour 19 lignes, 1304 tours, 23.6 M éq., soit 1125k par agent et 18k par tour.
