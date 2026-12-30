# Consommation du jalon SAD

> Milliers de tokens, lus dans les transcripts par `jalon.mjs usage`. « Éq. » : équivalent entrée (écriture de cache ×1,25 ou ×2, lecture ×0,1, sortie ×5), hors écart de prix entre modèles.

| Ligne | Modèle · effort | Tours | Contexte initial | Contexte max | Sortie | Éq. |
|---|---|---|---|---|---|---|
| 01 | opus-5-5 · xhigh | 58 | 17 | 167 | 95 | 1231 |
| 02 | opus-5-5 · high | 70 | 17 | 167 | 59 | 1225 |
| 03 | opus-5-5 · xhigh | 129 | 17 | 167 | 132 | 2445 |
| 07 | sonnet-5-6 · high | 50 | 17 | 167 | 56 | 1201 |
| 03 model correction proposal | opus-5-5 · — | 26 | 20 | 116 | 35 | 514 |
| 06 | opus-5-5 · high | 35 | 17 | 90 | 23 | 466 |
| 03 | opus-5-5 · xhigh | 66 | 18 | 159 | 52 | 1219 |
| 04 | opus-5-5 · xhigh | 183 | 17 | 166 | 175 | 3589 |
| 05 | sonnet-5-6 · high | 20 | 17 | 149 | 32 | 547 |
| R cybersecurite | opus-5-5 · xhigh | 2 | 17 | 22 | 0 | 31 |
| R testeur | sonnet-5-6 · high | 3 | 17 | 27 | 1 | 42 |
| R conformite-rgpd | opus-5-5 · high | 2 | 19 | 20 | 0 | 29 |
| R cybersécurité | opus-5-6 · xhigh | 20 | 18 | 239 | 34 | 720 |
| R conformité RGPD | opus-5-6 · — | 10 | 20 | 250 | 23 | 555 |
| R testeur | sonnet-5-6 · high | 37 | 17 | 192 | 32 | 903 |
| fix-1 | opus-5-5 · high | 67 | 16 | 164 | 46 | 1230 |
| fix-2 | sonnet-5-5 · high | 18 | 16 | 46 | 8 | 161 |
| C | sonnet-5-5 · medium | 13 | 16 | 37 | 3 | 130 |

**Total sous-agents** : 18 agents pour 11 lignes, 809 tours, 16.2 M éq., soit 902k par agent et 20k par tour.
