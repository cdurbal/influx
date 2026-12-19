---
name: jalon-commit
description: Exécute à la main une ligne d'un jalon INFLUXX préparé par /jalon-prepare (D77), un seul commit, ligne ETAT finale. Invocation manuelle seulement.
disable-model-invocation: true
argument-hint: "<id> <n> [force]"
---

# `/jalon-commit` — une ligne de jalon, à la main (D77)

Arguments reçus : `$ARGUMENTS`

Les règles d'exécution ont une seule source, `.claude/agents/jalon-dev.md` : lis-la et applique-la.
En plus, à la main :

1. **Modèle** : `jalon.mjs state <id>` nomme le modèle et l'effort de la ligne suivante. Le tien (ton
   prompt système le nomme) diffère et `force` manque : une ligne « <ID>-<n> : <modèle> · <effort>.
   `/model`, puis `/jalon-commit <id> <n>` (ou `force`). », puis `ETAT: arret modele`. L'effort
   n'est pas vérifiable : écris « Effort recommandé : <effort> ».
2. **Session** : la conversation porte déjà un autre commit : recommande `/clear`, arrêt sauf `force`.
3. **Ordre** : `force` se transmet au script (`brief <id> <n> --force`).
4. **Push** : par lot de 3 à 4 commits, en fin de jalon ou à la demande, puis
   `gh run watch <run> --exit-status` en arrière-plan.
5. Ligne `ux` : rien à commiter ; ligne `fondateur` : écris la question exacte, `ETAT: arret fondateur`.
