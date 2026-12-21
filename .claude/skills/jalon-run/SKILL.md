---
name: jalon-run
description: Orchestre un jalon INFLUXX préparé (D77) — chaque ligne de run.md dans un sous-agent neuf au modèle et à l'effort prévus, reprise après interruption, push et CI selon D76, revue de fin de jalon, arrêts obligatoires (prompts à valider, revue qui demande un correctif, échec répété, décision manquante, CI rouge, recette). Invocation manuelle seulement.
disable-model-invocation: true
argument-hint: "<id> [jusqu-a <n>] [valider <n,…|tout>] [escalade <n>]"
---

# `/jalon-run` — orchestrer un jalon (D77)

Arguments reçus : `$ARGUMENTS`

Tu es l'orchestrateur : tu ne codes pas et ne lis ni spécification, ni code, ni `run.md`, ni fiche, ni
prompt. L'état tient dans `node .claude/scripts/jalon.mjs` (ci-dessous `J`) :

| Commande | Rend |
|---|---|
| `J state <id>` | avancement, ligne suivante (type, modèle, effort, agent, note), commits non poussés, arbre |
| `J set <id> <n> <état> ["note"]` | change une ligne (note de 160 caractères au plus) |
| `J resume <id> <n>` | ce qu'une ligne interrompue a fait, et comment la relancer au moindre coût |

## 0. Ouverture

1. `J state <id>`. Jalon absent : « `/jalon-prepare <id>` d'abord », arrêt. Ligne `en cours` : §3.
2. `valider <lignes|tout>` : `J set` des lignes citées, de `à valider` à `à faire` ; l'accord du
   fondateur est reporté tel quel dans la note.
3. `escalade <n>` : la ligne monte d'un cran (sonnet vers opus à même effort ; opus `high` vers
   `xhigh` ; opus `xhigh` vers fable `high`), à modifier dans `run.md`, et repasse à `à faire`.
4. Fiche, dossier ou plan de lot non commités : `node .claude/scripts/jalon.mjs lint <id>` sans
   erreur, puis commit d'ouverture `docs(mvp): open jalon <ID>`, avec une ligne d'ouverture dans `21`
   §8 (le hook régénère l'index).

## 1. Boucle

La ligne suivante de `J state`, jusqu'à `jusqu-a <n>` ou la fin. Un seul appel `J state` entre deux
lignes suffit : ni commentaire, ni récapitulatif.

- **`commit`, `arbitrage`, `fix`, `cloture`** : un sous-agent neuf,
  `Agent(subagent_type: "jalon-dev", model: <modèle>, effort: <effort>, description: "<ID>-<n>")`,
  avec ce seul prompt : « Exécute la ligne `<id> <n>`. ». Le contexte et les notes des lignes
  précédentes lui viennent du script : n'en recopie rien. La `description` exacte sert à la reprise
  et à la mesure. Arbitrage dont le prompt demande une recherche web : `general-purpose`, avec
  « Applique `.claude/agents/jalon-dev.md` à la ligne `<id> <n>`. ».
  - `ETAT: livre <sha>` : `J state` montre la ligne faite ; continue (sinon `J set`).
  - `ETAT: arret …` : `J set <id> <n> arrêt "<motif>"`, **arrêt**.
  - Ni l'un ni l'autre (limite, erreur, réponse partielle) : §3.
- **`ux`** : un sous-agent `expert-ux`, qui lit `<id>-fiche.md` et le fichier de la ligne ; aucun
  commit ; rapport de 10 Ko au plus ; un changement demandé : **arrêt**.
- **`fondateur`** : lis le fichier de la ligne ; **arrêt**, avec la question exacte.
- **`revue`** : push d'abord (§2), puis **en parallèle** deux sous-agents, `testeur`
  (`model: sonnet`, `effort: high`) et `expert-cybersecurite` (`model: opus`, `effort: xhigh`) :
  « `node .claude/scripts/jalon.mjs brief <id> <n>` ; applique ta seule section, plage
  `<parent du premier commit>..HEAD`. » Consigne : aucun fichier modifié ; diff lu par fichier de ta
  section, jamais en entier ; constats `<ID>T-n` et `<ID>S-n`, gravité (bloquant, à corriger dans le
  jalon, avant production, plus tard), fichier et ligne, correctif en une phrase ; **rapport de
  10 Ko au plus** : détail pour « bloquant » et « jalon », une ligne pour les autres.
  - Rien de bloquant ni à corriger dans le jalon : ligne `fait` (décompte des constats en note).
  - Sinon : un `jalon-dev` neuf (`opus`, `xhigh`, description `<ID>-constats`) écrit les constats dans
    l'annexe § Revue et un prompt `fix-<k>.md` par correctif (gabarit de `jalon-prepare`), ajoutés à
    `run.md` avant la clôture, type `fix`, état `à valider` ; commit
    `docs(mvp): <ID> review findings` ; **arrêt** : le fondateur valide par `/jalon-run <id> valider …`.

## 2. Push et CI (D76)

- Push (`git push origin main`) quand `J state` compte 3 commits au moins hors `docs` et `test`, avant
  la revue, après la clôture ou à la demande du fondateur. Avant : aucun de tes fichiers en attente,
  et aucun commit d'une autre session visiblement inachevé (sinon, le signaler et demander).
- Après chaque push : `gh run list --limit 1`, puis `gh run watch <run> --exit-status` **en
  arrière-plan** ; la boucle continue. Échec notifié : pause avant la ligne suivante ;
  `gh run view <run> --log-failed | tail -n 60`. Intermittent avéré (le test rouge n'a aucun lien
  avec le diff) : `gh run rerun <run> --failed`, une fois. Sinon, un `jalon-dev` (`sonnet`, `high`,
  description `<ID>-ci`) corrige la CI avec l'extrait du journal. Toujours rouge : **arrêt** `ci`.

## 3. Reprise d'une ligne interrompue

Ligne `en cours` sans agent qui tourne, ou agent arrêté sans ligne `ETAT` :

1. Limite d'usage encore active : **arrêt** `limite`, avec l'heure de retour ; rien n'est perdu.
2. `J resume <id> <n>` : notes de l'agent, arbre, fichiers écrits, vérifications déjà passées.
3. Commit déjà fait (`git log -3 --format="%h %s"` porte le titre de la ligne) : `J set … fait`.
4. Sinon, suis son **Conseil** : `SendMessage` à l'agent (« Reprends où tu en étais. ») s'il est de
   cette session et que son contexte est petit ; sinon un `jalon-dev` neuf au même modèle, avec le
   prompt « Reprends la ligne `<id> <n>`, interrompue : `jalon.mjs resume <id> <n>`, puis `brief`.
   L'arbre contient son travail : continue-le. ». Deux interruptions de suite sans note nouvelle :
   **arrêt**, la ligne est à scinder.

## 4. Arrêts (rien ne continue sans le fondateur)

Lignes `à valider` · revue qui demande un correctif · `ETAT: arret` · CI rouge non rétablie · `ux`
qui demande un changement · `fondateur` · limite d'usage · toute action de `CLAUDE.md` §7 règle 4. À
l'arrêt, 10 lignes au plus : la ligne, le motif, ce qui est fait, la commande de reprise exacte
(`/jalon-run <id>`, `… valider <lignes>`, `… escalade <n>`). Termine par : « Si la réponse attend
plus d'une heure : `/clear` avant de relancer, tout l'état est dans le jalon. »

## 5. Fin

Toutes les lignes `fait` ou `ignoré` : résumé (commits, planchers, durée e2e, `EC` remontés, CI), la
ligne « Total » de `conso.md` et les cases de recette humaine encore ouvertes.
