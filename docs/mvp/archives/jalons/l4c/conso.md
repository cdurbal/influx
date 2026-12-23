# Consommation du jalon L4C

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| A | opus-5-5 · xhigh | 61 | 15 | 165 | 67 | 1147 |
| 01 | opus-5-5 · xhigh | 131 | 15 | 166 | 149 | 2686 |
| 02 | opus-5-5 · high | 143 | 15 | 166 | 118 | 2601 |
| 03 | opus-5-5 · xhigh | 124 | 15 | 167 | 89 | 2235 |
| 05 | sonnet-5-5 · high | 106 | 16 | 166 | 81 | 1977 |
| 04 | sonnet-5-5 · high | 49 | 16 | 159 | 43 | 935 |
| U | sonnet-5-5 · high | 28 | 27 | 126 | 20 | 491 |
| 06 | opus-5-5 · high | 93 | 16 | 165 | 71 | 1758 |
| constats | opus-5-5 · xhigh | 40 | 17 | 125 | 39 | 644 |
| 07 | sonnet-5-5 · high | 44 | 16 | 136 | 36 | 756 |
| R-testeur | sonnet-5-5 · high | 80 | 17 | 148 | 43 | 1105 |
| ci | sonnet-5-5 · high | 7 | 17 | 24 | 3 | 56 |
| constats | opus-5-5 · xhigh | 31 | 17 | 130 | 41 | 616 |
| R-cyber | opus-5-5 · xhigh | 64 | 17 | 181 | 44 | 1207 |
| fix-3 | sonnet-5-5 · high | 13 | 16 | 48 | 8 | 137 |
| fix-1 | sonnet-5-5 · medium | 10 | 16 | 27 | 3 | 69 |
| fix-2 | sonnet-5-5 · high | 13 | 16 | 36 | 6 | 105 |
| fix-4 | sonnet-5-5 · high | 12 | 15 | 40 | 8 | 127 |
| fix-5 | sonnet-5-5 · medium | 10 | 15 | 30 | 5 | 77 |
| fix-6 | sonnet-5-5 · high | 17 | 15 | 50 | 10 | 171 |
| fix-7 | opus-5-5 · xhigh | 54 | 15 | 162 | 48 | 1085 |
| C | sonnet-5-5 · medium | 16 | 15 | 42 | 5 | 164 |
| C | sonnet-5-5 · medium | 3 | 15 | 22 | 1 | 37 |
| fix-7 security review | opus-5-5 · xhigh | 23 | 17 | 73 | 17 | 284 |
| C | sonnet-5-5 · medium | 7 | 17 | 39 | 4 | 87 |
| C | sonnet-5-5 · medium | 2 | 16 | 20 | 1 | 24 |
| C | sonnet-5-5 · medium | 2 | 16 | 21 | 1 | 31 |
| fix-7 0424 review | opus-5-5 · xhigh | 26 | 17 | 79 | 25 | 349 |

**Total sous-agents** : 28 agents pour 18 lignes, 1209 tours, 21.0 M éq., soit 749k par agent et 17k par tour.
