# Consommation du jalon L4F

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| A | opus-5-5 · xhigh | 34 | 16 | 156 | 90 | 945 |
| 04 | sonnet-5-5 · high | 83 | 16 | 164 | 65 | 1310 |
| 03 | sonnet-5-5 · high | 78 | 16 | 165 | 67 | 1261 |
| 01 | opus-5-5 · xhigh | 207 | 16 | 165 | 231 | 3847 |
| 08 | sonnet-5-5 · high | 38 | 16 | 113 | 28 | 569 |
| 10 | sonnet-5-5 · high | 27 | 16 | 80 | 21 | 355 |
| 10 | sonnet-5-5 · high | 4 | 17 | 28 | 1 | 42 |
| 05 | sonnet-5-5 · high | 90 | 16 | 167 | 64 | 1339 |
| 02 | opus-5-5 · high | 158 | 16 | 167 | 128 | 2766 |
| 06 | sonnet-5-5 · high | 98 | 16 | 165 | 103 | 1868 |
| U revue UX | sonnet-5-5 · high | 24 | 28 | 139 | 35 | 563 |
| 07 | sonnet-5-5 · high | 57 | 16 | 139 | 41 | 933 |
| 09 | sonnet-5-5 · high | 26 | 16 | 82 | 20 | 338 |
| constats | opus-5-5 · xhigh | 37 | 17 | 88 | 29 | 453 |
| C | sonnet-5-5 · medium | 34 | 17 | 70 | 11 | 298 |
| fix-1 | opus-5-5 · high | 24 | 17 | 42 | 8 | 175 |
| UX-fix | sonnet-5-5 · high | 51 | 16 | 145 | 54 | 976 |
| constats | opus-5-5 · xhigh | 18 | 17 | 82 | 18 | 288 |
| revue testeur | sonnet-5-5 · high | 31 | 16 | 94 | 18 | 384 |
| revue cybersecurite | opus-5-5 · xhigh | 48 | 17 | 170 | 36 | 919 |

**Total sous-agents** : 20 agents pour 18 lignes, 1167 tours, 19.6 M éq., soit 982k par agent et 17k par tour.
